package com.example.webapp.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/** 시작할 때 한 번: 가격 모드 토큰 · 직원 PIN 기본값(1234) · 관리자 계정 · 개발 시드 */
@Component
public class BootstrapRunner implements ApplicationRunner {

    public static final String DEFAULT_PIN = "1234";

    private final ModeService modes;
    private final SettingService settings;
    private final PasswordEncoder encoder;
    private final AdminAccountService accounts;
    private final DevDataSeeder seeder;
    private final boolean seed;
    private final String adminEmail;
    private final String adminPassword;
    private final String adminPasswordHash;

    public BootstrapRunner(ModeService modes, SettingService settings, PasswordEncoder encoder, AdminAccountService accounts,
            DevDataSeeder seeder,
            @Value("${app.seed.enabled:false}") boolean seed,
            @Value("${app.bootstrap.admin-email:}") String adminEmail,
            @Value("${app.bootstrap.admin-password:}") String adminPassword,
            @Value("${app.bootstrap.admin-password-hash-b64:}") String adminPasswordHash) {
        this.modes = modes;
        this.settings = settings;
        this.encoder = encoder;
        this.accounts = accounts;
        this.seeder = seeder;
        this.seed = seed;
        this.adminEmail = adminEmail;
        this.adminPassword = adminPassword;
        this.adminPasswordHash = adminPasswordHash;
    }

    @Override
    public void run(ApplicationArguments args) {
        modes.ensureTokens();
        if (!settings.has(SettingService.STAFF_PIN_HASH)) {
            settings.put(SettingService.STAFF_PIN_HASH, encoder.encode(DEFAULT_PIN));
        }
        accounts.bootstrap(adminEmail, adminPassword);
        accounts.applyPasswordHash(adminPasswordHash, settings);
        if (seed) seeder.seedIfEmpty();
    }
}
