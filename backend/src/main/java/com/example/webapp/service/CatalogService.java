package com.example.webapp.service;

import static com.example.webapp.jooq.Tables.BREWERY;
import static com.example.webapp.jooq.Tables.IMPORTER;
import static com.example.webapp.jooq.Tables.REGION;
import static com.example.webapp.jooq.Tables.RICE;
import static com.example.webapp.jooq.Tables.SAKE;
import static com.example.webapp.jooq.Tables.SAKE_PHOTO;
import static com.example.webapp.jooq.Tables.SAKE_TAG;
import static com.example.webapp.jooq.Tables.SAKE_TASTE;
import static com.example.webapp.jooq.Tables.SAKE_TYPE;
import static com.example.webapp.jooq.Tables.TAG;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.jooq.Condition;
import org.jooq.DSLContext;
import org.jooq.Record;
import org.jooq.impl.DSL;
import org.springframework.stereotype.Service;

/** 상품을 마스터 · 맛 · 태그 · 사진과 함께 읽는다 (상품 150~200종이라 한 번에 메모리로 읽어 계산) */
@Service
public class CatalogService {

    private final DSLContext dsl;

    public CatalogService(DSLContext dsl) {
        this.dsl = dsl;
    }

    public List<SakeRow> loadAll() {
        return load(DSL.noCondition());
    }

    public Optional<SakeRow> bySlug(String slug) {
        return load(SAKE.SLUG.eq(slug)).stream().findFirst();
    }

    public Optional<SakeRow> byId(long id) {
        return load(SAKE.ID.eq(id)).stream().findFirst();
    }

    private List<SakeRow> load(Condition cond) {
        var rows = dsl.select(SAKE.asterisk(),
                        BREWERY.NAME, BREWERY.ACTIVE, REGION.NAME, REGION.ACTIVE,
                        SAKE_TYPE.NAME, SAKE_TYPE.SORT_ORDER, SAKE_TYPE.ACTIVE, IMPORTER.NAME, RICE.NAME,
                        SAKE_TASTE.SWEET, SAKE_TASTE.DRY, SAKE_TASTE.ACID, SAKE_TASTE.UMAMI, SAKE_TASTE.BODY, SAKE_TASTE.AROMA)
                .from(SAKE)
                .leftJoin(BREWERY).on(BREWERY.ID.eq(SAKE.BREWERY_ID))
                .leftJoin(REGION).on(REGION.ID.eq(SAKE.REGION_ID))
                .leftJoin(SAKE_TYPE).on(SAKE_TYPE.ID.eq(SAKE.TYPE_ID))
                .leftJoin(IMPORTER).on(IMPORTER.ID.eq(SAKE.IMPORTER_ID))
                .leftJoin(RICE).on(RICE.ID.eq(SAKE.RICE_ID))
                .leftJoin(SAKE_TASTE).on(SAKE_TASTE.SAKE_ID.eq(SAKE.ID))
                .where(cond)
                .orderBy(SAKE.ID)
                .fetch();
        if (rows.isEmpty()) return List.of();
        List<Long> ids = rows.map(r -> r.get(SAKE.ID));

        Map<Long, List<SakeRow.TagRef>> tags = new HashMap<>();
        dsl.select(SAKE_TAG.SAKE_ID, TAG.ID, TAG.NAME, TAG.GRP, TAG.VISIBLE)
                .from(SAKE_TAG).join(TAG).on(TAG.ID.eq(SAKE_TAG.TAG_ID))
                .where(SAKE_TAG.SAKE_ID.in(ids), TAG.ACTIVE.isTrue())
                .orderBy(TAG.SORT_ORDER, TAG.ID)
                .forEach(r -> tags.computeIfAbsent(r.value1(), k -> new ArrayList<>())
                        .add(new SakeRow.TagRef(r.value2(), r.value3(), r.value4(), r.value5())));

        Map<Long, List<String>> photos = new HashMap<>();
        dsl.select(SAKE_PHOTO.SAKE_ID, SAKE_PHOTO.FILE_NAME).from(SAKE_PHOTO)
                .where(SAKE_PHOTO.SAKE_ID.in(ids))
                .orderBy(SAKE_PHOTO.IS_MAIN.desc(), SAKE_PHOTO.SORT_ORDER, SAKE_PHOTO.ID)
                .forEach(r -> photos.computeIfAbsent(r.value1(), k -> new ArrayList<>()).add(r.value2()));

        return rows.map(r -> toRow(r, tags.getOrDefault(r.get(SAKE.ID), List.of()),
                photos.getOrDefault(r.get(SAKE.ID), List.of())));
    }

    private static SakeRow toRow(Record r, List<SakeRow.TagRef> tags, List<String> photos) {
        double[] taste = r.get(SAKE_TASTE.SWEET) == null ? null : new double[] {
                d(r.get(SAKE_TASTE.SWEET)), d(r.get(SAKE_TASTE.DRY)), d(r.get(SAKE_TASTE.ACID)),
                d(r.get(SAKE_TASTE.UMAMI)), d(r.get(SAKE_TASTE.BODY)), d(r.get(SAKE_TASTE.AROMA)) };
        return new SakeRow(
                r.get(SAKE.ID), r.get(SAKE.SLUG), r.get(SAKE.NAME), r.get(SAKE.NAME_JA),
                r.get(SAKE.BREWERY_ID), r.get(BREWERY.NAME), bool(r.get(BREWERY.ACTIVE)),
                r.get(SAKE.REGION_ID), r.get(REGION.NAME), bool(r.get(REGION.ACTIVE)),
                r.get(SAKE.TYPE_ID), r.get(SAKE_TYPE.NAME),
                r.get(SAKE_TYPE.SORT_ORDER) == null ? 999 : r.get(SAKE_TYPE.SORT_ORDER), bool(r.get(SAKE_TYPE.ACTIVE)),
                r.get(IMPORTER.NAME), r.get(RICE.NAME),
                dn(r.get(SAKE.POLISHING_RATIO)), dn(r.get(SAKE.ABV)), r.get(SAKE.VOLUME_ML),
                dn(r.get(SAKE.SMV)), dn(r.get(SAKE.ACIDITY)),
                r.get(SAKE.TAGLINE), r.get(SAKE.DESCRIPTION), r.get(SAKE.TASTING_NOTE),
                list(r.get(SAKE.TASTING_KEYWORDS)), list(r.get(SAKE.FOOD_PAIRING)), list(r.get(SAKE.SERVE_TEMPS)),
                r.get(SAKE.DINE_PRICE), r.get(SAKE.RETAIL_PRICE), r.get(SAKE.STOCK), r.get(SAKE.STATUS),
                r.get(SAKE.RESTOCK_DATE), r.get(SAKE.GIFT_BOX), r.get(SAKE.STAFF_PICK),
                taste, tags, photos);
    }

    private static boolean bool(Boolean b) {
        return b != null && b;
    }

    private static double d(BigDecimal b) {
        return b.doubleValue();
    }

    private static Double dn(BigDecimal b) {
        return b == null ? null : b.doubleValue();
    }

    private static List<String> list(String[] arr) {
        return arr == null ? List.of() : Arrays.asList(arr);
    }
}
