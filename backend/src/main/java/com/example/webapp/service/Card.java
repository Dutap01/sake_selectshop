package com.example.webapp.service;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;

import com.example.webapp.jooq.enums.PriceMode;

/**
 * 손님 화면 상품 카드. 가격은 현재 모드 가격 1개만 담는다 (null = 가격 문의).
 * badge 우선순위: SOLD OUT → 재입고 예정 → 계절 한정/한정.
 */
public record Card(long id, String slug, String name, String nameJa, String brewery, String region, String type,
        Integer price, Integer volumeMl, String state, LocalDate restockDate, String badge, String photo, String tagline) {

    private static final DateTimeFormatter MD = DateTimeFormatter.ofPattern("M/d");

    public static Card of(SakeRow r, PriceMode mode) {
        var view = r.view();
        String badge = null;
        if (view == VisibilityService.ViewState.SOLD_OUT) {
            badge = "SOLD OUT";
        } else if (view == VisibilityService.ViewState.RESTOCK_SOON) {
            badge = r.restockDate() == null ? "재입고 예정" : "재입고 예정 " + r.restockDate().format(MD);
        } else if (r.hasTag("계절 한정")) {
            badge = "계절 한정";
        } else if (r.hasTag("한정")) {
            badge = "한정";
        }
        return new Card(r.id(), r.slug(), r.name(), r.nameJa(), r.breweryName(), r.regionName(), r.typeName(),
                r.price(mode), r.volumeMl(), view.name(), r.restockDate(), badge, photoUrl(r.mainPhoto()), r.tagline());
    }

    public static String photoUrl(String fileName) {
        return fileName == null ? null : "/api/photos/" + fileName;
    }
}
