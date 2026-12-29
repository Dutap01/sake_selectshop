package com.example.webapp.service;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import com.example.webapp.jooq.enums.PriceMode;
import com.example.webapp.jooq.enums.TagGroup;
import com.example.webapp.service.RecommendConfig.PriceBand;
import com.example.webapp.service.VisibilityService.ViewState;

/**
 * 고객 목록 · 분류 탭 · 조건 검색(패싯) · 상세 · 비슷한 사케.
 * 응답 가격은 현재 모드 가격 1개만 (Card / Detail).
 */
@Service
public class ProductQueryService {

    /** 조건. taste 는 축 번호(0~5) → 단계(1~5), 선택 단계 ±1 범위로 찾는다 */
    public record ListQuery(String tab, String f, String q, Map<Integer, Integer> taste,
            Set<Long> region, Set<Long> type, Set<Long> brewery, Set<String> price, Set<Long> limit) {

        public static ListQuery empty() {
            return new ListQuery("all", null, null, Map.of(), Set.of(), Set.of(), Set.of(), Set.of(), Set.of());
        }
    }

    public record Facet(String key, String label, int count, boolean selected) {}

    /** taste[축][단계-1] = 그 단계를 골랐을 때의 결과 수 (0 이면 화면에서 잠근다) */
    public record Facets(List<Facet> price, List<Facet> region, List<Facet> type, List<Facet> brewery,
            List<Facet> limit, int[][] taste) {}

    public record TabChip(String key, String label, int count) {}

    public record ListResult(List<Card> items, int total, Facets facets, List<TabChip> tabChips) {}

    public record InfoRow(String label, String value) {}

    public record Detail(String state, String message, Long id, String slug, String name, String nameJa, String tagline,
            String brewery, String region, String type,
            Integer price, Integer volumeMl, LocalDate restockDate, String badge, List<String> photos,
            double[] taste, String tastingNote, List<String> tastingKeywords, List<String> foods, List<String> serveTemps,
            List<InfoRow> info, Double smv, Double acidity, String smvDisplay, String story, List<Card> similar) {}

    private final CatalogService catalog;
    private final SettingService settings;
    private final RecommendConfig config;

    public ProductQueryService(CatalogService catalog, SettingService settings, RecommendConfig config) {
        this.catalog = catalog;
        this.settings = settings;
        this.config = config;
    }

    // ---------------------------------------------------------------- 목록

    public ListResult list(ListQuery q, PriceMode mode) {
        boolean hideSoldOut = "HIDE".equals(settings.get(SettingService.SOLDOUT_DISPLAY));
        List<SakeRow> listed = catalog.loadAll().stream()
                .filter(r -> VisibilityService.listed(r.view(), hideSoldOut))
                .toList();

        List<SakeRow> items = listed.stream().filter(r -> match(r, q, mode, null)).sorted(order()).toList();

        Facets facets = new Facets(
                priceFacet(listed, q, mode),
                facet(listed, q, mode, "region", r -> r.regionActive() ? r.regionId() : null, SakeRow::regionName, q.region()),
                facet(listed, q, mode, "type", r -> r.typeActive() ? r.typeId() : null, SakeRow::typeName, q.type()),
                facet(listed, q, mode, "brewery", r -> r.breweryActive() ? r.breweryId() : null, SakeRow::breweryName, q.brewery()),
                limitFacet(listed, q, mode),
                tasteFacet(listed, q, mode));

        return new ListResult(items.stream().map(r -> Card.of(r, mode)).toList(), items.size(), facets,
                tabChips(listed, q.tab()));
    }

    private static Comparator<SakeRow> order() {
        return Comparator.comparingInt((SakeRow r) -> VisibilityService.listOrder(r.view()))
                .thenComparing(r -> !r.staffPick())
                .thenComparingInt(SakeRow::typeOrder)
                .thenComparing(SakeRow::name);
    }

    /** skip = 패싯 계산 때 빼는 분류 ("region", "taste:3" …) */
    boolean match(SakeRow r, ListQuery q, PriceMode mode, String skip) {
        if (!"tab".equals(skip) && !matchTab(r, q.tab(), q.f())) return false;
        if (StringUtils.hasText(q.q())) {
            String needle = q.q().trim().toLowerCase(Locale.ROOT);
            if (!(contains(r.name(), needle) || contains(r.nameJa(), needle) || contains(r.breweryName(), needle))) return false;
        }
        for (var e : q.taste().entrySet()) {
            if (("taste:" + e.getKey()).equals(skip)) continue;
            if (r.taste() == null || Math.abs(r.taste()[e.getKey()] - e.getValue()) > 1.0) return false;
        }
        if (!"region".equals(skip) && !q.region().isEmpty() && !q.region().contains(r.regionId())) return false;
        if (!"type".equals(skip) && !q.type().isEmpty() && !q.type().contains(r.typeId())) return false;
        if (!"brewery".equals(skip) && !q.brewery().isEmpty() && !q.brewery().contains(r.breweryId())) return false;
        if (!"price".equals(skip) && !q.price().isEmpty()) {
            Integer p = r.price(mode);
            if (p == null || q.price().stream().map(config::band).noneMatch(b -> b.isPresent() && b.get().contains(p))) return false;
        }
        if (!"limit".equals(skip) && !q.limit().isEmpty()
                && r.tags().stream().noneMatch(t -> q.limit().contains(t.id()))) return false;
        return true;
    }

    private boolean matchTab(SakeRow r, String tab, String f) {
        if (tab == null) return true;
        boolean chip = StringUtils.hasText(f);
        return switch (tab) {
            case "region" -> !chip || f.equals(String.valueOf(r.regionId()));
            case "brewery" -> !chip || f.equals(String.valueOf(r.breweryId()));
            case "type" -> !chip || f.equals(String.valueOf(r.typeId()));
            case "limit" -> chip
                    ? r.tags().stream().anyMatch(t -> f.equals(String.valueOf(t.id())))
                    : r.tags().stream().anyMatch(t -> t.grp() == TagGroup.SEASON);
            default -> !chip || config.classify(r.taste()).map(s -> s.key().equals(f)).orElse(false);
        };
    }

    private static boolean contains(String s, String needle) {
        return s != null && s.toLowerCase(Locale.ROOT).contains(needle);
    }

    private List<Facet> facet(List<SakeRow> rows, ListQuery q, PriceMode mode, String cat,
            Function<SakeRow, Long> key, Function<SakeRow, String> label, Set<Long> selected) {
        Map<Long, String> labels = new HashMap<>();
        Map<Long, Integer> counts = new HashMap<>();
        for (SakeRow r : rows) {
            Long k = key.apply(r);
            if (k == null) continue;
            labels.put(k, label.apply(r));
            if (match(r, q, mode, cat)) counts.merge(k, 1, Integer::sum);
        }
        return labels.entrySet().stream()
                .map(e -> new Facet(String.valueOf(e.getKey()), e.getValue(), counts.getOrDefault(e.getKey(), 0),
                        selected.contains(e.getKey())))
                .filter(x -> x.count() > 0 || x.selected()) // 결과가 0개가 되는 칩은 숨김
                .sorted(Comparator.comparing(Facet::label))
                .toList();
    }

    private List<Facet> priceFacet(List<SakeRow> rows, ListQuery q, PriceMode mode) {
        List<Facet> out = new ArrayList<>();
        for (PriceBand b : config.root().priceBands()) {
            int n = 0;
            for (SakeRow r : rows) {
                Integer p = r.price(mode);
                if (p != null && b.contains(p) && match(r, q, mode, "price")) n++;
            }
            boolean sel = q.price().contains(b.key());
            if (n > 0 || sel) out.add(new Facet(b.key(), b.label(), n, sel));
        }
        return out;
    }

    private List<Facet> limitFacet(List<SakeRow> rows, ListQuery q, PriceMode mode) {
        Map<Long, String> labels = new LinkedHashMap<>();
        Map<Long, Integer> counts = new HashMap<>();
        for (SakeRow r : rows) {
            boolean m = match(r, q, mode, "limit");
            for (var t : r.tags()) {
                if (t.grp() != TagGroup.SEASON || !t.visible()) continue;
                labels.put(t.id(), t.name());
                if (m) counts.merge(t.id(), 1, Integer::sum);
            }
        }
        return labels.entrySet().stream()
                .map(e -> new Facet(String.valueOf(e.getKey()), e.getValue(), counts.getOrDefault(e.getKey(), 0),
                        q.limit().contains(e.getKey())))
                .filter(x -> x.count() > 0 || x.selected())
                .toList();
    }

    private int[][] tasteFacet(List<SakeRow> rows, ListQuery q, PriceMode mode) {
        int[][] out = new int[6][5];
        for (int axis = 0; axis < 6; axis++) {
            String skip = "taste:" + axis;
            for (SakeRow r : rows) {
                if (r.taste() == null || !match(r, q, mode, skip)) continue;
                for (int level = 1; level <= 5; level++) {
                    if (Math.abs(r.taste()[axis] - level) <= 1.0) out[axis][level - 1]++;
                }
            }
        }
        return out;
    }

    /** 분류 탭의 칩 한 줄. "사용" 상태 + 노출 상품 1개 이상인 것만 */
    private List<TabChip> tabChips(List<SakeRow> listed, String tab) {
        if (tab == null) tab = "all";
        Map<String, String> labels = new LinkedHashMap<>();
        Map<String, Integer> counts = new HashMap<>();
        Map<String, Integer> orders = new HashMap<>();
        for (SakeRow r : listed) {
            switch (tab) {
                case "region" -> { if (r.regionActive() && r.regionId() != null) add(labels, counts, r.regionId().toString(), r.regionName()); }
                case "brewery" -> { if (r.breweryActive() && r.breweryId() != null) add(labels, counts, r.breweryId().toString(), r.breweryName()); }
                case "type" -> {
                    if (r.typeActive() && r.typeId() != null) {
                        add(labels, counts, r.typeId().toString(), r.typeName());
                        orders.put(r.typeId().toString(), r.typeOrder());
                    }
                }
                case "limit" -> r.tags().stream().filter(t -> t.grp() == TagGroup.SEASON && t.visible())
                        .forEach(t -> add(labels, counts, String.valueOf(t.id()), t.name()));
                default -> config.classify(r.taste()).ifPresent(s -> add(labels, counts, s.key(), s.label()));
            }
        }
        List<TabChip> chips = labels.entrySet().stream()
                .map(e -> new TabChip(e.getKey(), e.getValue(), counts.get(e.getKey()))).collect(Collectors.toCollection(ArrayList::new));
        if ("all".equals(tab) || !List.of("region", "brewery", "type", "limit").contains(tab)) {
            List<String> styleOrder = config.root().styles().stream().map(RecommendConfig.Style::key).toList();
            chips.sort(Comparator.comparingInt(c -> styleOrder.indexOf(c.key())));
        } else if ("type".equals(tab)) {
            chips.sort(Comparator.comparingInt(c -> orders.getOrDefault(c.key(), 999)));
        } else if (!"limit".equals(tab)) {
            chips.sort(Comparator.comparing(TabChip::label));
        }
        return chips;
    }

    private static void add(Map<String, String> labels, Map<String, Integer> counts, String key, String label) {
        labels.put(key, label);
        counts.merge(key, 1, Integer::sum);
    }

    // ---------------------------------------------------------------- 상세

    public Detail detail(String slug, PriceMode mode) {
        return catalog.bySlug(slug).map(r -> detail(r, mode)).orElseThrow(() -> new NotFoundException("상품을 찾을 수 없습니다."));
    }

    public Detail detail(SakeRow r, PriceMode mode) {
        ViewState v = r.view();
        List<String> photos = r.photos().stream().map(Card::photoUrl).toList();
        if (v == ViewState.HIDDEN) {
            return new Detail(v.name(), "현재 안내하지 않는 상품입니다.", null, r.slug(), null, null, null, null, null, null,
                    null, null, null, null, List.of(), null, null, List.of(), List.of(), List.of(), List.of(),
                    null, null, null, null, List.of());
        }
        List<Card> similar = similar(r, mode, 4);
        if (v == ViewState.SEASON_END) {
            return new Detail(v.name(), "이번 시즌 판매가 끝났습니다.", r.id(), r.slug(), r.name(), r.nameJa(), r.tagline(),
                    r.breweryName(), r.regionName(), r.typeName(), null, r.volumeMl(), null, null, photos,
                    null, null, List.of(), List.of(), List.of(), List.of(), null, null, null, null, similar);
        }
        String smvDisplay = settings.get(SettingService.SMV_DISPLAY);
        boolean showSmv = !"HIDE".equals(smvDisplay);
        String message = v == ViewState.SOLD_OUT ? "지금은 SOLD OUT 된 사케입니다. 비슷한 사케를 함께 안내해 드려요."
                : v == ViewState.RESTOCK_SOON ? "곧 다시 들어올 예정입니다." : null;
        Card card = Card.of(r, mode);
        return new Detail(v.name(), message, r.id(), r.slug(), r.name(), r.nameJa(), r.tagline(),
                r.breweryName(), r.regionName(), r.typeName(),
                r.price(mode), r.volumeMl(), r.restockDate(), card.badge(), photos,
                r.taste(), r.tastingNote(), r.tastingKeywords(), r.foodPairing(), r.serveTemps(),
                info(r), showSmv ? r.smv() : null, showSmv ? r.acidity() : null, smvDisplay,
                r.description(), similar);
    }

    private static List<InfoRow> info(SakeRow r) {
        List<InfoRow> rows = new ArrayList<>();
        addInfo(rows, "양조장", r.breweryName());
        addInfo(rows, "지역", r.regionName());
        addInfo(rows, "종류", r.typeName());
        addInfo(rows, "사용쌀", r.riceName());
        addInfo(rows, "정미율", r.polishingRatio() == null ? null : num(r.polishingRatio()) + "%");
        addInfo(rows, "알코올 도수", r.abv() == null ? null : num(r.abv()) + "%");
        addInfo(rows, "용량", r.volumeMl() == null ? null : r.volumeMl() + "ml");
        addInfo(rows, "수입사", r.importerName());
        return rows;
    }

    private static void addInfo(List<InfoRow> rows, String label, String value) {
        if (StringUtils.hasText(value)) rows.add(new InfoRow(label, value));
    }

    private static String num(double d) {
        return d == Math.floor(d) ? String.valueOf((long) d) : String.valueOf(d);
    }

    /** 비슷한 사케: 판매중 · 재고 > 0 중 맛 유사도 + 태그 일치 상위 */
    public List<Card> similar(SakeRow base, PriceMode mode, int n) {
        Set<Long> baseTags = new HashSet<>();
        base.tags().forEach(t -> baseTags.add(t.id()));
        return catalog.loadAll().stream()
                .filter(r -> r.id() != base.id())
                .filter(r -> r.view() == ViewState.ON_SALE && r.stock() > 0)
                .map(r -> {
                    double sim = base.taste() == null ? 0.5
                            : TasteMath.similarity(base.taste(), TasteMath.ones(), r.taste(), 0.5);
                    long common = r.tags().stream().filter(t -> baseTags.contains(t.id())).count();
                    double tag = baseTags.isEmpty() ? 0.5 : (double) common / baseTags.size();
                    return Map.entry(r, 0.6 * sim + 0.4 * tag);
                })
                .sorted(Map.Entry.<SakeRow, Double>comparingByValue().reversed())
                .limit(n)
                .map(e -> Card.of(e.getKey(), mode))
                .toList();
    }
}
