package com.example.webapp.service;

import static com.example.webapp.jooq.Tables.BREWERY;
import static com.example.webapp.jooq.Tables.SAKE;
import static com.example.webapp.jooq.Tables.SAKE_PHOTO;
import static com.example.webapp.jooq.Tables.SAKE_TAG;
import static com.example.webapp.jooq.Tables.SAKE_TASTE;

import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

import org.jooq.DSLContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import com.example.webapp.jooq.enums.PriceMode;
import com.example.webapp.jooq.enums.SaleStatus;
import com.example.webapp.jooq.enums.StockReason;

/**
 * 관리자 상품 관리(A-003) · 등록 · 수정(A-004).
 * 실제 삭제는 없다 (판매상태로 노출만 바꾼다). 필수가 비면 판매중 · SOLD OUT · 재입고 예정으로 저장할 수 없다(비노출로 임시 저장).
 */
@Service
public class AdminProductService {

    public static final int MAX_PHOTOS = 5;
    public static final Set<String> TEMPS = Set.of("차갑게", "상온", "따뜻하게");
    private static final Set<SaleStatus> NEEDS_COMPLETE = Set.of(SaleStatus.ON_SALE, SaleStatus.SOLD_OUT, SaleStatus.RESTOCK_SOON);

    public record ProductForm(
            String name, String nameJa, Long breweryId, Long regionId, Long typeId, Long importerId, Long riceId,
            BigDecimal polishingRatio, BigDecimal abv, Integer volumeMl, BigDecimal smv, BigDecimal acidity,
            String tagline, String description, String tastingNote,
            List<String> tastingKeywords, List<String> foodPairing, List<String> serveTemps,
            List<Double> taste, List<Long> tagIds,
            Integer dinePrice, Integer retailPrice, Integer stock, SaleStatus status, LocalDate restockDate,
            Boolean giftBox, Boolean staffPick) {}

    public record PhotoView(long id, String url, boolean main) {}

    public record ProductDetail(long id, String slug, ProductForm form, List<PhotoView> photos, String view,
            List<String> missing) {}

    public record AdminRow(long id, String slug, String name, String nameJa, String brewery, String type, String region,
            Integer dinePrice, Integer retailPrice, int stock, SaleStatus status, LocalDate restockDate,
            String view, String viewLabel, List<String> missing, boolean hasTaste, String photo,
            boolean giftBox, boolean staffPick) {}

    public record BulkItem(long id, Integer dinePrice, Integer retailPrice, SaleStatus status, LocalDate restockDate,
            Integer stockDelta, StockReason reason, PriceMode saleMode) {}

    private final DSLContext dsl;
    private final CatalogService catalog;
    private final StockService stock;
    private final ChangeLogService changeLog;
    private final PhotoService photos;

    public AdminProductService(DSLContext dsl, CatalogService catalog, StockService stock, ChangeLogService changeLog,
            PhotoService photos) {
        this.dsl = dsl;
        this.catalog = catalog;
        this.stock = stock;
        this.changeLog = changeLog;
        this.photos = photos;
    }

    // ---------------------------------------------------------------- 목록

    public List<AdminRow> list() {
        return catalog.loadAll().stream()
                .sorted(Comparator.comparingInt(SakeRow::typeOrder).thenComparing(SakeRow::name))
                .map(r -> new AdminRow(r.id(), r.slug(), r.name(), r.nameJa(), r.breweryName(), r.typeName(), r.regionName(),
                        r.dinePrice(), r.retailPrice(), r.stock(), r.status(), r.restockDate(),
                        r.view().name(), VisibilityService.label(r.view()), missing(r), r.taste() != null,
                        Card.photoUrl(r.mainPhoto()), r.giftBox(), r.staffPick()))
                .toList();
    }

    /** 필수 항목 중 비어 있는 것 (9장) */
    public static List<String> missing(SakeRow r) {
        return missing(r.name(), r.nameJa(), r.photos().size(), r.breweryId(), r.regionId(), r.typeId(),
                r.abv(), r.volumeMl(), r.description(), r.tastingNote(), r.taste() != null, r.dinePrice(), r.retailPrice());
    }

    static List<String> missing(String name, String nameJa, int photoCount, Long brewery, Long region, Long type,
            Object abv, Integer volume, String description, String tastingNote, boolean taste, Integer dine, Integer retail) {
        List<String> m = new ArrayList<>();
        if (!StringUtils.hasText(name)) m.add("제품명");
        if (!StringUtils.hasText(nameJa)) m.add("일본어명");
        if (photoCount == 0) m.add("제품 사진");
        if (brewery == null) m.add("양조장");
        if (region == null) m.add("생산지역");
        if (type == null) m.add("종류");
        if (abv == null) m.add("알코올 도수");
        if (volume == null) m.add("용량");
        if (!StringUtils.hasText(description)) m.add("상세설명");
        if (!StringUtils.hasText(tastingNote)) m.add("테이스팅 노트");
        if (!taste) m.add("맛 6축");
        if (dine == null && retail == null) m.add("가격(매장가 · 소매가 중 하나)");
        return m;
    }

    private static void checkComplete(SaleStatus status, List<String> missing) {
        if (status != null && NEEDS_COMPLETE.contains(status) && !missing.isEmpty()) {
            throw new BadRequestException("필수 항목(" + String.join(", ", missing)
                    + ")이 비어 있어 " + statusLabel(status) + "(으)로 저장할 수 없습니다. 비노출로 임시 저장하세요.");
        }
    }

    public static String statusLabel(SaleStatus s) {
        return switch (s) {
            case ON_SALE -> "판매중";
            case SOLD_OUT -> "SOLD OUT";
            case RESTOCK_SOON -> "재입고 예정";
            case SEASON_END -> "시즌 종료";
            case HIDDEN -> "비노출";
        };
    }

    // ---------------------------------------------------------------- 표에서 바로 수정 (일괄 저장)

    @Transactional
    public void bulkSave(List<BulkItem> items) {
        for (BulkItem it : items) {
            SakeRow r = catalog.byId(it.id()).orElseThrow(() -> new NotFoundException("상품을 찾을 수 없습니다: " + it.id()));
            checkPrice(it.dinePrice(), "매장가");
            checkPrice(it.retailPrice(), "소매가");
            List<String> missing = missing(r.name(), r.nameJa(), r.photos().size(), r.breweryId(), r.regionId(), r.typeId(),
                    r.abv(), r.volumeMl(), r.description(), r.tastingNote(), r.taste() != null, it.dinePrice(), it.retailPrice());
            SaleStatus status = it.status() == null ? r.status() : it.status();
            // 필수 항목 검사는 판매상태를 바꿀 때만 (이미 판매중인 상품의 재고 · 가격만 고치는 것은 막지 않는다)
            if (status != r.status()) checkComplete(status, missing);
            if (it.dinePrice() == null && it.retailPrice() == null && NEEDS_COMPLETE.contains(status)) {
                throw new BadRequestException(r.name() + ": 매장가 · 소매가 중 하나는 있어야 합니다.");
            }
            dsl.update(SAKE)
                    .set(SAKE.DINE_PRICE, it.dinePrice())
                    .set(SAKE.RETAIL_PRICE, it.retailPrice())
                    .set(SAKE.STATUS, status)
                    .set(SAKE.RESTOCK_DATE, it.restockDate())
                    .set(SAKE.UPDATED_AT, OffsetDateTime.now())
                    .where(SAKE.ID.eq(r.id())).execute();
            changeLog.log(ChangeLogService.ADMIN, r.id(), "매장가", won(r.dinePrice()), won(it.dinePrice()));
            changeLog.log(ChangeLogService.ADMIN, r.id(), "소매가", won(r.retailPrice()), won(it.retailPrice()));
            changeLog.log(ChangeLogService.ADMIN, r.id(), "판매상태", statusLabel(r.status()), statusLabel(status));
            changeLog.log(ChangeLogService.ADMIN, r.id(), "재입고 예정일", r.restockDate(), it.restockDate());
            if (it.stockDelta() != null && it.stockDelta() != 0) {
                StockReason reason = it.reason() != null ? it.reason() : (it.stockDelta() < 0 ? StockReason.SALE : StockReason.RESTOCK);
                stock.move(r.id(), it.stockDelta(), reason, it.saleMode(), ChangeLogService.ADMIN);
            }
        }
    }

    private static String won(Integer v) {
        return v == null ? null : String.format("%,d원", v);
    }

    private static void checkPrice(Integer p, String label) {
        if (p != null && p < 0) throw new BadRequestException(label + "는 0원 이상이어야 합니다.");
    }

    // ---------------------------------------------------------------- 등록 · 수정

    public ProductDetail get(long id) {
        SakeRow r = catalog.byId(id).orElseThrow(() -> new NotFoundException("상품을 찾을 수 없습니다."));
        var s = dsl.selectFrom(SAKE).where(SAKE.ID.eq(id)).fetchOne();
        List<Long> tagIds = dsl.select(SAKE_TAG.TAG_ID).from(SAKE_TAG).where(SAKE_TAG.SAKE_ID.eq(id)).fetch(SAKE_TAG.TAG_ID);
        List<Double> taste = r.taste() == null ? null : java.util.Arrays.stream(r.taste()).boxed().toList();
        ProductForm form = new ProductForm(s.getName(), s.getNameJa(), s.getBreweryId(), s.getRegionId(), s.getTypeId(),
                s.getImporterId(), s.getRiceId(), s.getPolishingRatio(), s.getAbv(), s.getVolumeMl(), s.getSmv(), s.getAcidity(),
                s.getTagline(), s.getDescription(), s.getTastingNote(),
                List.of(s.getTastingKeywords()), List.of(s.getFoodPairing()), List.of(s.getServeTemps()),
                taste, tagIds, s.getDinePrice(), s.getRetailPrice(), s.getStock(), s.getStatus(), s.getRestockDate(),
                s.getGiftBox(), s.getStaffPick());
        List<PhotoView> pv = dsl.selectFrom(SAKE_PHOTO).where(SAKE_PHOTO.SAKE_ID.eq(id))
                .orderBy(SAKE_PHOTO.IS_MAIN.desc(), SAKE_PHOTO.SORT_ORDER, SAKE_PHOTO.ID)
                .fetch(p -> new PhotoView(p.getId(), Card.photoUrl(p.getFileName()), p.getIsMain()));
        return new ProductDetail(id, s.getSlug(), form, pv, r.view().name(), missing(r));
    }

    private void validate(ProductForm f) {
        if (!StringUtils.hasText(f.name())) throw new BadRequestException("제품명을 입력하세요.");
        if (f.tagline() != null && f.tagline().length() > 40) throw new BadRequestException("한 줄 문구는 40자 이내입니다.");
        checkPrice(f.dinePrice(), "매장가");
        checkPrice(f.retailPrice(), "소매가");
        if (f.stock() != null && f.stock() < 0) throw new BadRequestException("재고는 0병 이상이어야 합니다.");
        if (f.taste() != null && !f.taste().isEmpty()) {
            if (f.taste().size() != 6) throw new BadRequestException("맛 점수는 6축 모두 입력하세요.");
            for (Double v : f.taste()) {
                if (v == null || v < 1 || v > 5 || Math.round(v * 2) != v * 2) {
                    throw new BadRequestException("맛 점수는 1~5, 0.5 단위입니다.");
                }
            }
        }
        if (f.serveTemps() != null && !TEMPS.containsAll(f.serveTemps())) {
            throw new BadRequestException("추천 온도는 차갑게 · 상온 · 따뜻하게 중에서 고르세요.");
        }
    }

    private Long regionOf(Long breweryId, Long regionId) {
        if (breweryId == null) return regionId;
        Long r = dsl.select(BREWERY.REGION_ID).from(BREWERY).where(BREWERY.ID.eq(breweryId)).fetchOne(BREWERY.REGION_ID);
        return r != null ? r : regionId;
    }

    private boolean hasTaste(ProductForm f) {
        return f.taste() != null && f.taste().size() == 6;
    }

    @Transactional
    public long create(ProductForm f) {
        validate(f);
        Long regionId = regionOf(f.breweryId(), f.regionId());
        SaleStatus status = f.status() == null ? SaleStatus.HIDDEN : f.status();
        checkComplete(status, missing(f.name(), f.nameJa(), 0, f.breweryId(), regionId, f.typeId(), f.abv(), f.volumeMl(),
                f.description(), f.tastingNote(), hasTaste(f), f.dinePrice(), f.retailPrice()));
        long id = dsl.insertInto(SAKE)
                .set(SAKE.SLUG, uniqueSlug(f.name()))
                .set(SAKE.NAME, f.name().trim())
                .set(SAKE.STATUS, status)
                .returning(SAKE.ID).fetchOne(SAKE.ID);
        write(id, f, regionId, status);
        int initial = f.stock() == null ? 0 : f.stock();
        if (initial > 0) stock.move(id, initial, StockReason.RESTOCK, null, ChangeLogService.ADMIN);
        changeLog.log(ChangeLogService.ADMIN, id, "상품 등록", null, f.name().trim());
        return id;
    }

    @Transactional
    public void update(long id, ProductForm f) {
        validate(f);
        SakeRow before = catalog.byId(id).orElseThrow(() -> new NotFoundException("상품을 찾을 수 없습니다."));
        Long regionId = regionOf(f.breweryId(), f.regionId());
        SaleStatus status = f.status() == null ? before.status() : f.status();
        checkComplete(status, missing(f.name(), f.nameJa(), before.photos().size(), f.breweryId(), regionId, f.typeId(),
                f.abv(), f.volumeMl(), f.description(), f.tastingNote(), hasTaste(f), f.dinePrice(), f.retailPrice()));
        write(id, f, regionId, status);
        if (f.stock() != null && f.stock() != before.stock()) {
            int delta = f.stock() - before.stock();
            stock.move(id, delta, delta > 0 ? StockReason.RESTOCK : StockReason.ADJUST, null, ChangeLogService.ADMIN);
        }
        SakeRow after = catalog.byId(id).orElseThrow();
        logDiff(before, after);
    }

    private void logDiff(SakeRow b, SakeRow a) {
        Map<String, Object[]> diffs = new LinkedHashMap<>();
        diffs.put("제품명", new Object[] {b.name(), a.name()});
        diffs.put("일본어명", new Object[] {b.nameJa(), a.nameJa()});
        diffs.put("양조장", new Object[] {b.breweryName(), a.breweryName()});
        diffs.put("종류", new Object[] {b.typeName(), a.typeName()});
        diffs.put("매장가", new Object[] {won(b.dinePrice()), won(a.dinePrice())});
        diffs.put("소매가", new Object[] {won(b.retailPrice()), won(a.retailPrice())});
        diffs.put("판매상태", new Object[] {statusLabel(b.status()), statusLabel(a.status())});
        diffs.put("재입고 예정일", new Object[] {b.restockDate(), a.restockDate()});
        diffs.put("한 줄 문구", new Object[] {b.tagline(), a.tagline()});
        diffs.put("맛 6축", new Object[] {tasteText(b.taste()), tasteText(a.taste())});
        diffs.put("추천 태그", new Object[] {String.join(", ", b.tags().stream().map(SakeRow.TagRef::name).toList()),
                String.join(", ", a.tags().stream().map(SakeRow.TagRef::name).toList())});
        diffs.put("기프트박스", new Object[] {b.giftBox(), a.giftBox()});
        diffs.put("직원 추천", new Object[] {b.staffPick(), a.staffPick()});
        diffs.forEach((k, v) -> changeLog.log(ChangeLogService.ADMIN, a.id(), k, v[0], v[1]));
        if (!Objects.equals(b.description(), a.description())) changeLog.log(ChangeLogService.ADMIN, a.id(), "상세설명", "(이전 내용)", "(수정됨)");
        if (!Objects.equals(b.tastingNote(), a.tastingNote())) changeLog.log(ChangeLogService.ADMIN, a.id(), "테이스팅 노트", "(이전 내용)", "(수정됨)");
    }

    private static String tasteText(double[] t) {
        if (t == null) return null;
        StringBuilder sb = new StringBuilder();
        for (double v : t) sb.append(sb.isEmpty() ? "" : " · ").append(v == Math.floor(v) ? String.valueOf((int) v) : String.valueOf(v));
        return sb.toString();
    }

    private void write(long id, ProductForm f, Long regionId, SaleStatus status) {
        dsl.update(SAKE)
                .set(SAKE.NAME, f.name().trim())
                .set(SAKE.NAME_JA, trim(f.nameJa()))
                .set(SAKE.BREWERY_ID, f.breweryId())
                .set(SAKE.REGION_ID, regionId)
                .set(SAKE.TYPE_ID, f.typeId())
                .set(SAKE.IMPORTER_ID, f.importerId())
                .set(SAKE.RICE_ID, f.riceId())
                .set(SAKE.POLISHING_RATIO, f.polishingRatio())
                .set(SAKE.ABV, f.abv())
                .set(SAKE.VOLUME_ML, f.volumeMl())
                .set(SAKE.SMV, f.smv())
                .set(SAKE.ACIDITY, f.acidity())
                .set(SAKE.TAGLINE, trim(f.tagline()))
                .set(SAKE.DESCRIPTION, trim(f.description()))
                .set(SAKE.TASTING_NOTE, trim(f.tastingNote()))
                .set(SAKE.TASTING_KEYWORDS, arr(f.tastingKeywords()))
                .set(SAKE.FOOD_PAIRING, arr(f.foodPairing()))
                .set(SAKE.SERVE_TEMPS, arr(f.serveTemps()))
                .set(SAKE.DINE_PRICE, f.dinePrice())
                .set(SAKE.RETAIL_PRICE, f.retailPrice())
                .set(SAKE.STATUS, status)
                .set(SAKE.RESTOCK_DATE, f.restockDate())
                .set(SAKE.GIFT_BOX, Boolean.TRUE.equals(f.giftBox()))
                .set(SAKE.STAFF_PICK, Boolean.TRUE.equals(f.staffPick()))
                .set(SAKE.UPDATED_AT, OffsetDateTime.now())
                .where(SAKE.ID.eq(id)).execute();
        saveTaste(id, hasTaste(f) ? f.taste() : null);
        dsl.deleteFrom(SAKE_TAG).where(SAKE_TAG.SAKE_ID.eq(id)).execute();
        if (f.tagIds() != null) {
            for (Long t : Set.copyOf(f.tagIds())) {
                dsl.insertInto(SAKE_TAG).set(SAKE_TAG.SAKE_ID, id).set(SAKE_TAG.TAG_ID, t).execute();
            }
        }
    }

    public void saveTaste(long id, List<Double> t) {
        if (t == null) {
            dsl.deleteFrom(SAKE_TASTE).where(SAKE_TASTE.SAKE_ID.eq(id)).execute();
            return;
        }
        BigDecimal[] v = t.stream().map(BigDecimal::valueOf).toArray(BigDecimal[]::new);
        dsl.insertInto(SAKE_TASTE)
                .set(SAKE_TASTE.SAKE_ID, id).set(SAKE_TASTE.SWEET, v[0]).set(SAKE_TASTE.DRY, v[1]).set(SAKE_TASTE.ACID, v[2])
                .set(SAKE_TASTE.UMAMI, v[3]).set(SAKE_TASTE.BODY, v[4]).set(SAKE_TASTE.AROMA, v[5])
                .onConflict(SAKE_TASTE.SAKE_ID).doUpdate()
                .set(SAKE_TASTE.SWEET, v[0]).set(SAKE_TASTE.DRY, v[1]).set(SAKE_TASTE.ACID, v[2])
                .set(SAKE_TASTE.UMAMI, v[3]).set(SAKE_TASTE.BODY, v[4]).set(SAKE_TASTE.AROMA, v[5])
                .execute();
    }

    private static String trim(String s) {
        return StringUtils.hasText(s) ? s.trim() : null;
    }

    private static String[] arr(List<String> l) {
        return l == null ? new String[0] : l.stream().filter(StringUtils::hasText).map(String::trim).distinct().toArray(String[]::new);
    }

    /** slug 는 첫 저장 때 한 번 만들고 바꾸지 않는다 */
    String uniqueSlug(String name) {
        String base = name.trim().toLowerCase(Locale.ROOT)
                .replaceAll("[^\\p{IsAlphabetic}\\p{IsDigit}]+", "-")
                .replaceAll("^-+|-+$", "");
        if (base.isEmpty()) base = "sake";
        if (base.length() > 100) base = base.substring(0, 100);
        String slug = base;
        for (int i = 2; dsl.fetchExists(SAKE, SAKE.SLUG.eq(slug)); i++) slug = base + "-" + i;
        return slug;
    }

    // ---------------------------------------------------------------- 사진

    @Transactional
    public List<PhotoView> addPhotos(long id, List<MultipartFile> files) throws IOException {
        if (!dsl.fetchExists(SAKE, SAKE.ID.eq(id))) throw new NotFoundException("상품을 찾을 수 없습니다.");
        int existing = dsl.fetchCount(SAKE_PHOTO, SAKE_PHOTO.SAKE_ID.eq(id));
        if (existing + files.size() > MAX_PHOTOS) throw new BadRequestException("사진은 최대 " + MAX_PHOTOS + "장입니다.");
        int order = existing;
        for (MultipartFile file : files) {
            String name;
            try (InputStream in = file.getInputStream()) {
                name = photos.store(id, in);
            }
            dsl.insertInto(SAKE_PHOTO).set(SAKE_PHOTO.SAKE_ID, id).set(SAKE_PHOTO.FILE_NAME, name)
                    .set(SAKE_PHOTO.SORT_ORDER, order).set(SAKE_PHOTO.IS_MAIN, order == 0).execute();
            order++;
        }
        changeLog.log(ChangeLogService.ADMIN, id, "제품 사진", existing + "장", order + "장");
        return get(id).photos();
    }

    @Transactional
    public List<PhotoView> setMainPhoto(long id, long photoId) {
        if (!dsl.fetchExists(SAKE_PHOTO, SAKE_PHOTO.ID.eq(photoId), SAKE_PHOTO.SAKE_ID.eq(id))) {
            throw new NotFoundException("사진을 찾을 수 없습니다.");
        }
        dsl.update(SAKE_PHOTO).set(SAKE_PHOTO.IS_MAIN, SAKE_PHOTO.ID.eq(photoId)).where(SAKE_PHOTO.SAKE_ID.eq(id)).execute();
        return get(id).photos();
    }

    @Transactional
    public List<PhotoView> removePhoto(long id, long photoId) {
        var p = dsl.selectFrom(SAKE_PHOTO).where(SAKE_PHOTO.ID.eq(photoId), SAKE_PHOTO.SAKE_ID.eq(id)).fetchOptional()
                .orElseThrow(() -> new NotFoundException("사진을 찾을 수 없습니다."));
        SakeRow r = catalog.byId(id).orElseThrow();
        if (r.photos().size() == 1 && NEEDS_COMPLETE.contains(r.status())) {
            throw new BadRequestException("고객에게 보이는 상품은 사진이 1장 이상 있어야 합니다. 판매상태를 비노출로 바꾼 뒤 지우세요.");
        }
        dsl.deleteFrom(SAKE_PHOTO).where(SAKE_PHOTO.ID.eq(photoId)).execute();
        photos.delete(p.getFileName());
        if (p.getIsMain()) {
            dsl.update(SAKE_PHOTO).set(SAKE_PHOTO.IS_MAIN, true)
                    .where(SAKE_PHOTO.ID.eq(dsl.select(SAKE_PHOTO.ID).from(SAKE_PHOTO).where(SAKE_PHOTO.SAKE_ID.eq(id))
                            .orderBy(SAKE_PHOTO.SORT_ORDER, SAKE_PHOTO.ID).limit(1)))
                    .execute();
        }
        changeLog.log(ChangeLogService.ADMIN, id, "제품 사진", r.photos().size() + "장", (r.photos().size() - 1) + "장");
        return get(id).photos();
    }
}
