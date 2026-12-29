package com.example.webapp.service;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;

import com.example.webapp.jooq.enums.PriceMode;
import com.example.webapp.jooq.enums.SaleStatus;
import com.example.webapp.jooq.enums.TagGroup;

/** 고객 화면 · 추천 계산에 쓰는 상품 한 줄 (마스터 이름 · 맛 · 태그 · 사진 포함). 두 가격을 모두 갖고 있으므로 그대로 응답하지 않는다. */
public record SakeRow(
        long id, String slug, String name, String nameJa,
        Long breweryId, String breweryName, boolean breweryActive,
        Long regionId, String regionName, boolean regionActive,
        Long typeId, String typeName, int typeOrder, boolean typeActive,
        String importerName, String riceName,
        Double polishingRatio, Double abv, Integer volumeMl, Double smv, Double acidity,
        String tagline, String description, String tastingNote,
        List<String> tastingKeywords, List<String> foodPairing, List<String> serveTemps,
        Integer dinePrice, Integer retailPrice, int stock, SaleStatus status, LocalDate restockDate,
        boolean giftBox, boolean staffPick,
        double[] taste, List<TagRef> tags, List<String> photos) {

    public record TagRef(long id, String name, TagGroup grp, boolean visible) {}

    public Integer price(PriceMode mode) {
        return mode == PriceMode.DINE ? dinePrice : retailPrice;
    }

    public VisibilityService.ViewState view() {
        return VisibilityService.of(status, stock);
    }

    public boolean hasTag(String tagName) {
        return tags.stream().anyMatch(t -> t.name().equals(tagName));
    }

    public Set<String> tagNames() {
        return tags.stream().map(TagRef::name).collect(java.util.stream.Collectors.toSet());
    }

    public String mainPhoto() {
        return photos.isEmpty() ? null : photos.get(0);
    }
}
