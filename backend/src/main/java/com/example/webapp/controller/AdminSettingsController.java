package com.example.webapp.controller;

import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.webapp.service.BadRequestException;
import com.example.webapp.service.SettingService;
import com.example.webapp.service.StaffService;

/** 환경설정(A-013). 직원 PIN 은 따로 (저장된 값은 해시라 내려주지 않는다) */
@RestController
@RequestMapping("/api/admin/settings")
public class AdminSettingsController {

    public record PinRequest(String pin) {}

    private static final Map<String, Pattern> RULES = Map.ofEntries(
            Map.entry(SettingService.KIOSK_DEFAULT_MODE, Pattern.compile("DINE|RETAIL")),
            Map.entry(SettingService.PHONE_DEFAULT_MODE, Pattern.compile("DINE|RETAIL")),
            Map.entry(SettingService.GIFT_PRICE_MODE, Pattern.compile("CURRENT|RETAIL")),
            Map.entry(SettingService.SOLDOUT_DISPLAY, Pattern.compile("DIM|HIDE")),
            Map.entry(SettingService.SMV_DISPLAY, Pattern.compile("SHOW|COLLAPSE|HIDE")),
            Map.entry(SettingService.PHOTO_BG, Pattern.compile("#F3EEE6|#FFFFFF|#D9C7AE|#8A6A4A")),
            Map.entry(SettingService.LOW_STOCK, Pattern.compile("\\d{1,3}")),
            Map.entry(SettingService.IDLE_RESET, Pattern.compile("true|false")),
            Map.entry(SettingService.IDLE_SECONDS, Pattern.compile("[3-9]\\d|[1-5]\\d\\d|600")),
            Map.entry(SettingService.TABLE_QR, Pattern.compile("true|false")),
            Map.entry(SettingService.STORE_NAME, Pattern.compile("(?s).{1,40}")),
            Map.entry(SettingService.HOME_LABEL, Pattern.compile("(?s).{0,40}")),
            Map.entry(SettingService.HOME_TITLE, Pattern.compile("(?s).{1,80}")),
            Map.entry(SettingService.HOME_SUBTITLE, Pattern.compile("(?s).{0,120}")));

    private final SettingService settings;
    private final StaffService staff;

    public AdminSettingsController(SettingService settings, StaffService staff) {
        this.settings = settings;
        this.staff = staff;
    }

    @GetMapping
    public Map<String, String> get() {
        return settings.editable();
    }

    @PutMapping
    public Map<String, String> put(@RequestBody Map<String, String> body) {
        for (var e : body.entrySet()) {
            Pattern p = RULES.get(e.getKey());
            if (p == null) throw new BadRequestException("알 수 없는 설정입니다: " + e.getKey());
            if (e.getValue() == null || !p.matcher(e.getValue()).matches()) {
                throw new BadRequestException("설정값이 올바르지 않습니다: " + e.getKey());
            }
        }
        body.forEach(settings::put);
        return settings.editable();
    }

    @PutMapping("/pin")
    public Map<String, String> pin(@RequestBody PinRequest body) {
        staff.changePin(body.pin());
        return Map.of("message", "직원 PIN 을 바꿨습니다.");
    }

    static List<String> keys() {
        return List.copyOf(RULES.keySet());
    }
}
