package com.example.webapp.service;

import static com.example.webapp.jooq.Tables.QR_CODE;

import java.security.SecureRandom;
import java.util.Optional;

import org.jooq.DSLContext;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import com.example.webapp.jooq.enums.PriceMode;

import jakarta.servlet.http.HttpServletRequest;

/**
 * 가격 모드(매장가 / 소매가) 결정. QR 코드 → 모드 매핑도 여기서 한다.
 *
 * <p>모드는 손님 화면 주소 · 응답에 DINE/RETAIL 글자로 드러나지 않게 불투명 토큰으로만 오간다.
 * 토큰 ↔ 모드 매핑은 setting 테이블(mode.token.*)에만 있다.
 * <ul>
 *   <li>요청 헤더 {@value #TOKEN_HEADER}: 기기에 저장된 토큰 (직원 모드 · QR 로 정해짐)</li>
 *   <li>요청 헤더 {@value #DEVICE_HEADER}: kiosk(매장 iPad) | phone. 토큰이 없을 때 어느 기본값을 쓸지 정한다</li>
 * </ul>
 */
@Service
public class ModeService {

    public static final String TOKEN_HEADER = "X-Sake-Pm";
    public static final String DEVICE_HEADER = "X-Sake-Device";
    private static final String ALPHABET = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    public record ModeInfo(String token, String label, String footer) {}

    private final SettingService settings;
    private final DSLContext dsl;

    public ModeService(SettingService settings, DSLContext dsl) {
        this.settings = settings;
        this.dsl = dsl;
    }

    /** 처음 실행 시 모드별 토큰을 만든다 (BootstrapRunner) */
    public void ensureTokens() {
        for (PriceMode m : PriceMode.values()) {
            if (!settings.has(SettingService.MODE_TOKEN_PREFIX + m.name())) {
                settings.put(SettingService.MODE_TOKEN_PREFIX + m.name(), randomCode(12));
            }
        }
    }

    public String tokenOf(PriceMode mode) {
        return settings.get(SettingService.MODE_TOKEN_PREFIX + mode.name());
    }

    public Optional<PriceMode> fromToken(String token) {
        if (!StringUtils.hasText(token)) return Optional.empty();
        for (PriceMode m : PriceMode.values()) {
            if (token.equals(tokenOf(m))) return Optional.of(m);
        }
        return Optional.empty();
    }

    public boolean isKiosk(HttpServletRequest req) {
        return "kiosk".equals(req.getHeader(DEVICE_HEADER));
    }

    public PriceMode defaultMode(boolean kiosk) {
        return settings.getMode(kiosk ? SettingService.KIOSK_DEFAULT_MODE : SettingService.PHONE_DEFAULT_MODE);
    }

    public PriceMode resolve(HttpServletRequest req) {
        return fromToken(req.getHeader(TOKEN_HEADER)).orElseGet(() -> defaultMode(isKiosk(req)));
    }

    public ModeInfo info(PriceMode mode) {
        return mode == PriceMode.DINE
                ? new ModeInfo(tokenOf(mode), "매장 식사", "표시 가격은 매장에서 식사와 함께 즐기실 때의 가격입니다.")
                : new ModeInfo(tokenOf(mode), "병 구매 · 테이크아웃", "표시 가격은 병으로 구매해 가져가실 때의 가격입니다.");
    }

    /** QR 코드 → 모드. 코드가 없거나 재발급으로 폐기됐거나 다른 상품의 코드면 empty (기본 모드) */
    public Optional<PriceMode> fromQr(long sakeId, String code) {
        if (!StringUtils.hasText(code)) return Optional.empty();
        return dsl.select(QR_CODE.PRICE_MODE).from(QR_CODE)
                .where(QR_CODE.CODE.eq(code), QR_CODE.SAKE_ID.eq(sakeId), QR_CODE.REVOKED.isFalse())
                .fetchOptional(QR_CODE.PRICE_MODE);
    }

    public static String randomCode(int len) {
        StringBuilder sb = new StringBuilder(len);
        for (int i = 0; i < len; i++) sb.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length())));
        return sb.toString();
    }
}
