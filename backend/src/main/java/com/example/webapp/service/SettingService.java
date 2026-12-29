package com.example.webapp.service;

import static com.example.webapp.jooq.Tables.SETTING;

import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.Map;

import org.jooq.DSLContext;
import org.springframework.stereotype.Service;

import com.example.webapp.jooq.enums.PriceMode;

/**
 * 환경설정(A-013) key/value. DB 에 값이 없으면 DEFAULTS 를 쓴다.
 * 11장 "미결정 사항"의 기본값도 모두 여기에 모아 두고 관리자 화면에서 바꾼다.
 */
@Service
public class SettingService {

    public static final String KIOSK_DEFAULT_MODE = "mode.kiosk_default";
    public static final String PHONE_DEFAULT_MODE = "mode.phone_default";
    public static final String GIFT_PRICE_MODE = "mode.gift_price";       // CURRENT | RETAIL
    public static final String STAFF_PIN_HASH = "staff.pin_hash";
    public static final String SOLDOUT_DISPLAY = "display.soldout";       // DIM | HIDE
    public static final String SMV_DISPLAY = "display.smv";               // SHOW | COLLAPSE | HIDE
    public static final String PHOTO_BG = "display.photo_bg";
    public static final String LOW_STOCK = "stock.low_threshold";
    public static final String IDLE_RESET = "kiosk.idle_reset";
    public static final String IDLE_SECONDS = "kiosk.idle_seconds";
    public static final String STORE_NAME = "store.name";
    public static final String HOME_LABEL = "home.label";
    public static final String HOME_TITLE = "home.title";
    public static final String HOME_SUBTITLE = "home.subtitle";
    public static final String TABLE_QR = "qr.table_enabled";
    public static final String MODE_TOKEN_PREFIX = "mode.token.";

    /** 관리자 화면에서 고칠 수 있는 설정과 기본값 (순서 = 화면 순서) */
    public static final Map<String, String> DEFAULTS = new LinkedHashMap<>();
    static {
        DEFAULTS.put(KIOSK_DEFAULT_MODE, "DINE");
        DEFAULTS.put(PHONE_DEFAULT_MODE, "RETAIL");
        DEFAULTS.put(GIFT_PRICE_MODE, "CURRENT");
        DEFAULTS.put(SOLDOUT_DISPLAY, "DIM");
        DEFAULTS.put(SMV_DISPLAY, "COLLAPSE");
        DEFAULTS.put(PHOTO_BG, "#F3EEE6");
        DEFAULTS.put(LOW_STOCK, "3");
        DEFAULTS.put(IDLE_RESET, "false");
        DEFAULTS.put(IDLE_SECONDS, "90");
        DEFAULTS.put(TABLE_QR, "true");
        DEFAULTS.put(STORE_NAME, "사케 셀렉트");
        DEFAULTS.put(HOME_LABEL, "SAKE SELECTION");
        DEFAULTS.put(HOME_TITLE, "오늘의 한 잔을\n함께 찾아 드립니다");
        DEFAULTS.put(HOME_SUBTITLE, "취향과 음식, 선물에 맞춰 사케를 골라 보세요.");
    }

    private final DSLContext dsl;

    public SettingService(DSLContext dsl) {
        this.dsl = dsl;
    }

    public String get(String key) {
        String v = dsl.select(SETTING.VALUE).from(SETTING).where(SETTING.KEY.eq(key)).fetchOne(SETTING.VALUE);
        return v != null ? v : DEFAULTS.get(key);
    }

    public int getInt(String key) {
        try {
            return Integer.parseInt(get(key).trim());
        } catch (RuntimeException e) {
            return Integer.parseInt(DEFAULTS.get(key));
        }
    }

    public boolean getBool(String key) {
        return Boolean.parseBoolean(get(key));
    }

    public PriceMode getMode(String key) {
        try {
            return PriceMode.valueOf(get(key));
        } catch (RuntimeException e) {
            return PriceMode.valueOf(DEFAULTS.get(key));
        }
    }

    /** DEFAULTS 키 전부의 현재 값 */
    public Map<String, String> editable() {
        Map<String, String> out = new LinkedHashMap<>(DEFAULTS);
        dsl.selectFrom(SETTING).where(SETTING.KEY.in(DEFAULTS.keySet()))
                .forEach(r -> out.put(r.getKey(), r.getValue()));
        return out;
    }

    public void put(String key, String value) {
        dsl.insertInto(SETTING).set(SETTING.KEY, key).set(SETTING.VALUE, value)
                .onConflict(SETTING.KEY).doUpdate()
                .set(SETTING.VALUE, value).set(SETTING.UPDATED_AT, OffsetDateTime.now())
                .execute();
    }

    public boolean has(String key) {
        return dsl.fetchExists(SETTING, SETTING.KEY.eq(key));
    }
}
