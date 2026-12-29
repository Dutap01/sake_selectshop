package com.example.webapp.service;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import com.example.webapp.jooq.enums.PriceMode;

/**
 * 직원 모드(C-010) PIN 확인. 5회 틀리면 1분 잠금 (요청 주소별, 메모리 보관).
 * 맞으면 기기에 저장할 모드 선택지(불투명 토큰)를 돌려준다.
 */
@Service
public class StaffService {

    public record ModeOption(String token, String label, String description) {}

    public record PinResult(boolean ok, boolean locked, int remainingSeconds, int attemptsLeft, List<ModeOption> options) {}

    private record Attempt(int fails, Instant lockedUntil) {}

    private final Map<String, Attempt> attempts = new ConcurrentHashMap<>();
    private final SettingService settings;
    private final ModeService modes;
    private final PasswordEncoder encoder;
    private final int maxFailures;
    private final int lockSeconds;

    public StaffService(SettingService settings, ModeService modes, PasswordEncoder encoder,
            @Value("${app.security.pin-max-failures:5}") int maxFailures,
            @Value("${app.security.pin-lock-seconds:60}") int lockSeconds) {
        this.settings = settings;
        this.modes = modes;
        this.encoder = encoder;
        this.maxFailures = maxFailures;
        this.lockSeconds = lockSeconds;
    }

    public PinResult verify(String clientKey, String pin) {
        Instant now = Instant.now();
        Attempt a = attempts.getOrDefault(clientKey, new Attempt(0, null));
        if (a.lockedUntil() != null && a.lockedUntil().isAfter(now)) {
            return new PinResult(false, true, (int) (a.lockedUntil().getEpochSecond() - now.getEpochSecond()) + 1, 0, List.of());
        }
        if (a.lockedUntil() != null) a = new Attempt(0, null); // 잠금 끝남
        String hash = settings.get(SettingService.STAFF_PIN_HASH);
        boolean ok = pin != null && pin.matches("\\d{4}") && hash != null && encoder.matches(pin, hash);
        if (ok) {
            attempts.remove(clientKey);
            return new PinResult(true, false, 0, maxFailures, options());
        }
        int fails = a.fails() + 1;
        if (fails >= maxFailures) {
            attempts.put(clientKey, new Attempt(0, now.plusSeconds(lockSeconds)));
            return new PinResult(false, true, lockSeconds, 0, List.of());
        }
        attempts.put(clientKey, new Attempt(fails, null));
        return new PinResult(false, false, 0, maxFailures - fails, List.of());
    }

    public List<ModeOption> options() {
        return List.of(
                new ModeOption(modes.tokenOf(PriceMode.DINE), "매장 식사", "매장에서 식사와 함께 드실 때의 가격"),
                new ModeOption(modes.tokenOf(PriceMode.RETAIL), "병 구매 · 테이크아웃", "병으로 구매해 가져가실 때의 가격"));
    }

    public void changePin(String pin) {
        if (pin == null || !pin.matches("\\d{4}")) throw new BadRequestException("직원 PIN 은 숫자 4자리입니다.");
        settings.put(SettingService.STAFF_PIN_HASH, encoder.encode(pin));
        attempts.clear();
    }
}
