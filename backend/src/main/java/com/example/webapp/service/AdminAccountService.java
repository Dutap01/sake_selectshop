package com.example.webapp.service;

import static com.example.webapp.jooq.Tables.ADMIN_ACCOUNT;

import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.UUID;

import org.jooq.DSLContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

/**
 * 관리자 계정(1개). 5회 틀리면 10분 잠금, 비밀번호 재설정 메일 링크 30분.
 * 메일 서버(MAIL_HOST)가 비어 있으면 메일 대신 서버 로그에 재설정 링크를 남긴다.
 */
@Service
public class AdminAccountService {

    private static final Logger log = LoggerFactory.getLogger(AdminAccountService.class);

    public sealed interface LoginResult permits Success, Failure {}

    public record Success(String email) implements LoginResult {}

    public record Failure(String message, boolean locked) implements LoginResult {}

    private final DSLContext dsl;
    private final PasswordEncoder encoder;
    private final ObjectProvider<JavaMailSender> mail;
    private final String mailHost;
    private final String baseUrl;
    private final int maxFailures;
    private final int lockMinutes;
    private final int resetMinutes;

    public AdminAccountService(DSLContext dsl, PasswordEncoder encoder, ObjectProvider<JavaMailSender> mail,
            @Value("${spring.mail.host:}") String mailHost,
            @Value("${app.public-base-url}") String baseUrl,
            @Value("${app.security.admin-max-failures:5}") int maxFailures,
            @Value("${app.security.admin-lock-minutes:10}") int lockMinutes,
            @Value("${app.security.reset-token-minutes:30}") int resetMinutes) {
        this.dsl = dsl;
        this.encoder = encoder;
        this.mail = mail;
        this.mailHost = mailHost;
        this.baseUrl = baseUrl;
        this.maxFailures = maxFailures;
        this.lockMinutes = lockMinutes;
        this.resetMinutes = resetMinutes;
    }

    /** 최초 실행 시 계정 생성 (계정이 이미 있으면 아무것도 하지 않는다) */
    public void bootstrap(String email, String password) {
        if (dsl.fetchExists(ADMIN_ACCOUNT)) return;
        if (!StringUtils.hasText(email) || !StringUtils.hasText(password)) {
            log.warn("관리자 계정이 없습니다. ADMIN_EMAIL / ADMIN_PASSWORD 환경변수를 설정하고 다시 시작하세요.");
            return;
        }
        dsl.insertInto(ADMIN_ACCOUNT).set(ADMIN_ACCOUNT.ID, (short) 1).set(ADMIN_ACCOUNT.EMAIL, email.trim())
                .set(ADMIN_ACCOUNT.PASSWORD_HASH, encoder.encode(password)).execute();
        log.info("관리자 계정을 만들었습니다: {}", email);
    }

    /**
     * 배포 설정으로 관리자 비밀번호를 한 번 바꾼다 (테스트 서버용).
     * hashB64 = "{bcrypt}…" 해시를 base64 로 (env 파일에서 $ 가 풀리지 않게). 평문 비밀번호는 git · 서버 어디에도 두지 않는다.
     * 같은 해시는 한 번만 적용 — 그 뒤 관리자가 환경설정에서 비밀번호를 바꾸면 다시 덮어쓰지 않는다.
     */
    @Transactional
    public void applyPasswordHash(String hashB64, SettingService settings) {
        if (!StringUtils.hasText(hashB64) || !dsl.fetchExists(ADMIN_ACCOUNT)) return;
        if (hashB64.trim().equals(settings.get(APPLIED_HASH))) return;
        String hash;
        try {
            hash = new String(java.util.Base64.getDecoder().decode(hashB64.trim()), java.nio.charset.StandardCharsets.UTF_8);
        } catch (IllegalArgumentException e) {
            log.warn("ADMIN_PASSWORD_HASH_B64 값이 base64 가 아닙니다. 무시합니다.");
            return;
        }
        if (!hash.startsWith("{bcrypt}")) {
            log.warn("ADMIN_PASSWORD_HASH_B64 는 {bcrypt} 해시여야 합니다. 무시합니다.");
            return;
        }
        dsl.update(ADMIN_ACCOUNT).set(ADMIN_ACCOUNT.PASSWORD_HASH, hash).set(ADMIN_ACCOUNT.FAILED_COUNT, 0)
                .setNull(ADMIN_ACCOUNT.LOCKED_UNTIL).set(ADMIN_ACCOUNT.UPDATED_AT, OffsetDateTime.now()).execute();
        settings.put(APPLIED_HASH, hashB64.trim());
        log.info("배포 설정(ADMIN_PASSWORD_HASH_B64)으로 관리자 비밀번호를 바꿨습니다.");
    }

    static final String APPLIED_HASH = "admin.applied_password_hash";

    @Transactional
    public LoginResult login(String email, String password) {
        var acc = dsl.selectFrom(ADMIN_ACCOUNT).forUpdate().fetchOne();
        OffsetDateTime now = OffsetDateTime.now();
        if (acc == null) return new Failure("관리자 계정이 아직 없습니다.", false);
        if (acc.getLockedUntil() != null && acc.getLockedUntil().isAfter(now)) {
            long min = Math.max(1, Duration.between(now, acc.getLockedUntil()).toMinutes() + 1);
            return new Failure("로그인을 " + maxFailures + "회 잘못해 잠겼습니다. 약 " + min + "분 뒤 다시 시도하세요.", true);
        }
        boolean ok = email != null && acc.getEmail().equalsIgnoreCase(email.trim())
                && password != null && encoder.matches(password, acc.getPasswordHash());
        if (ok) {
            acc.setFailedCount(0);
            acc.setLockedUntil(null);
            acc.store();
            return new Success(acc.getEmail());
        }
        int fails = acc.getFailedCount() + 1;
        if (fails >= maxFailures) {
            acc.setFailedCount(0);
            acc.setLockedUntil(now.plusMinutes(lockMinutes));
            acc.store();
            return new Failure("로그인을 " + maxFailures + "회 잘못해 " + lockMinutes + "분 동안 잠겼습니다.", true);
        }
        acc.setFailedCount(fails);
        acc.store();
        return new Failure("이메일 또는 비밀번호가 올바르지 않습니다. (남은 시도 " + (maxFailures - fails) + "회)", false);
    }

    /** 재설정 링크 요청. 이메일이 맞지 않아도 같은 응답 (계정 존재 여부를 드러내지 않음) */
    @Transactional
    public void requestReset(String email) {
        var acc = dsl.selectFrom(ADMIN_ACCOUNT).fetchOne();
        if (acc == null || email == null || !acc.getEmail().equalsIgnoreCase(email.trim())) return;
        String token = UUID.randomUUID().toString().replace("-", "") + UUID.randomUUID().toString().replace("-", "");
        acc.setResetToken(token);
        acc.setResetExpiresAt(OffsetDateTime.now().plusMinutes(resetMinutes));
        acc.store();
        String link = baseUrl.replaceAll("/+$", "") + "/admin/reset-password?token=" + token;
        JavaMailSender sender = StringUtils.hasText(mailHost) ? mail.getIfAvailable() : null;
        if (sender == null) {
            log.info("[비밀번호 재설정] 메일 서버가 설정되지 않아 링크를 로그에 남깁니다 ({}분 유효): {}", resetMinutes, link);
            return;
        }
        SimpleMailMessage msg = new SimpleMailMessage();
        msg.setTo(acc.getEmail());
        msg.setSubject("[사케 셀렉트] 관리자 비밀번호 재설정");
        msg.setText("아래 링크에서 새 비밀번호를 정하세요. 링크는 " + resetMinutes + "분 동안만 유효합니다.\n\n" + link);
        try {
            sender.send(msg);
        } catch (RuntimeException e) {
            log.warn("재설정 메일 발송 실패: {} (링크: {})", e.getMessage(), link);
        }
    }

    @Transactional
    public void resetPassword(String token, String newPassword) {
        checkPassword(newPassword);
        var acc = dsl.selectFrom(ADMIN_ACCOUNT).forUpdate().fetchOne();
        if (acc == null || token == null || !token.equals(acc.getResetToken())
                || acc.getResetExpiresAt() == null || acc.getResetExpiresAt().isBefore(OffsetDateTime.now())) {
            throw new BadRequestException("재설정 링크가 올바르지 않거나 만료되었습니다. 다시 요청하세요.");
        }
        acc.setPasswordHash(encoder.encode(newPassword));
        acc.setResetToken(null);
        acc.setResetExpiresAt(null);
        acc.setFailedCount(0);
        acc.setLockedUntil(null);
        acc.setUpdatedAt(OffsetDateTime.now());
        acc.store();
    }

    @Transactional
    public void changePassword(String current, String newPassword) {
        checkPassword(newPassword);
        var acc = dsl.selectFrom(ADMIN_ACCOUNT).forUpdate().fetchOne();
        if (acc == null || current == null || !encoder.matches(current, acc.getPasswordHash())) {
            throw new BadRequestException("현재 비밀번호가 올바르지 않습니다.");
        }
        acc.setPasswordHash(encoder.encode(newPassword));
        acc.setUpdatedAt(OffsetDateTime.now());
        acc.store();
    }

    private static void checkPassword(String pw) {
        if (pw == null || pw.length() < 8) throw new BadRequestException("비밀번호는 8자 이상입니다.");
    }
}
