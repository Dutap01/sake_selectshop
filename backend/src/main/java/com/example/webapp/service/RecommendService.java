package com.example.webapp.service;

import static com.example.webapp.jooq.Tables.RECO_LOG;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

import org.jooq.DSLContext;
import org.jooq.JSONB;
import org.springframework.stereotype.Service;

import com.example.webapp.jooq.enums.PriceMode;
import com.example.webapp.service.RecommendConfig.Flow;
import com.example.webapp.service.RecommendConfig.Option;
import com.example.webapp.service.RecommendConfig.PriceBand;
import com.example.webapp.service.RecommendConfig.Question;
import com.example.webapp.service.RecommendConfig.Scoring;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

/**
 * 설문형 추천 (6장, AI 없음 — 점수 공식만).
 * 거르기 → 점수 → 다양성(양조장 최대 2, 가격대 다른 상품 1종 이상) → 부족하면 완화.
 */
@Service
public class RecommendService {

    public static final String SKIP = "skip";

    public record OptionView(String key, String label, String desc) {}

    public record QuestionView(String key, String title, List<OptionView> options) {}

    public record FlowView(String key, String title, String label, String description, List<QuestionView> questions) {}

    public record ResultItem(Card card, double score, List<String> reasons) {}

    public record Result(Long logId, String flow, String title, String summary, boolean relaxed, List<ResultItem> items) {}

    /** 응답에서 만든 조건 */
    public record Criteria(double[] target, double[] weights, boolean styleGiven, List<String> tags,
            PriceBand budget, boolean giftBox, String profile) {}

    record Scored(SakeRow row, double score, double similarity, int matchedTags) {}

    private final RecommendConfig config;
    private final CatalogService catalog;
    private final SettingService settings;
    private final DSLContext dsl;
    private final ObjectMapper objectMapper;

    public RecommendService(RecommendConfig config, CatalogService catalog, SettingService settings,
            DSLContext dsl, ObjectMapper objectMapper) {
        this.config = config;
        this.catalog = catalog;
        this.settings = settings;
        this.dsl = dsl;
        this.objectMapper = objectMapper;
    }

    /** 화면에 보낼 문항 (가중치는 보내지 않는다) */
    public List<FlowView> flows() {
        return config.root().flows().stream().map(f -> new FlowView(f.key(), f.title(), f.label(), f.description(),
                f.questions().stream().map(q -> new QuestionView(q.key(), q.title(), optionsOf(q).stream()
                        .map(o -> new OptionView(o.key(), o.label(), o.desc())).toList())).toList())).toList();
    }

    private List<Option> optionsOf(Question q) {
        if ("budget".equals(q.type())) {
            return config.root().priceBands().stream()
                    .map(b -> new Option(b.key(), b.label(), null, null, null, null, null, null, null, null)).toList();
        }
        return q.options();
    }

    public PriceMode modeFor(String flowKey, PriceMode current) {
        if ("gift".equals(flowKey) && "RETAIL".equals(settings.get(SettingService.GIFT_PRICE_MODE))) {
            return PriceMode.RETAIL;
        }
        return current;
    }

    public Result recommend(String flowKey, Map<String, String> answers, PriceMode currentMode, String deviceType) {
        Flow flow = config.flow(flowKey).orElseThrow(() -> new BadRequestException("알 수 없는 추천 유형입니다."));
        PriceMode mode = modeFor(flowKey, currentMode);
        Map<String, String> safeAnswers = answers == null ? Map.of() : answers;
        Criteria c = criteria(flow, safeAnswers);
        List<SakeRow> pool = catalog.loadAll().stream()
                .filter(r -> VisibilityService.recommendable(r, mode))
                .filter(r -> !c.giftBox() || r.giftBox())
                .toList();
        Result r = compute(flow, c, pool, mode, summary(flow, safeAnswers));
        Long logId = log(flowKey, safeAnswers, r, deviceType);
        return new Result(logId, r.flow(), r.title(), r.summary(), r.relaxed(), r.items());
    }

    /** 점수 계산 본체 (DB 없이 테스트 가능) */
    Result compute(Flow flow, Criteria c, List<SakeRow> pool, PriceMode mode, String summary) {
        Scoring s = config.root().scoring();
        // 결과가 3개(상품이 그보다 적으면 전부)에 못 미치면 한 단계씩 완화
        int need = Math.min(s.narrowCount(), pool.size());
        List<Scored> picked = List.of();
        boolean relaxed = true;
        for (int level = 0; level <= 3; level++) {
            picked = select(flow, c, pool, mode, level);
            if (picked.size() >= need) {
                relaxed = level > 0;
                break;
            }
        }
        boolean food = "food".equals(flow.key());
        List<ResultItem> items = picked.stream().map(x -> new ResultItem(Card.of(x.row(), mode), round(x.score()),
                reasons(c, x, mode, food))).toList();
        return new Result(null, flow.key(), flow.title(), summary, relaxed && !items.isEmpty(), items);
    }

    private List<String> reasons(Criteria c, Scored x, PriceMode mode, boolean food) {
        Scoring s = config.root().scoring();
        List<String> out = new ArrayList<>();
        if (c.styleGiven() && x.similarity() >= s.tasteCheckThreshold()) out.add("맛");
        Integer price = x.row().price(mode);
        if (c.budget() != null && price != null && c.budget().contains(price)) out.add("예산");
        if (food && x.matchedTags() > 0) out.add("페어링");
        return out;
    }

    /**
     * level 0: 원래 조건 / 1: 예산 ±20% / 2: + 스타일 조건 제거 / 3: 직원 추천순 (예산 무시)
     */
    List<Scored> select(Flow flow, Criteria c, List<SakeRow> pool, PriceMode mode, int level) {
        Scoring s = config.root().scoring();
        boolean useStyle = level < 2;
        PriceBand budget = c.budget();
        if (budget != null && level >= 1) {
            budget = new PriceBand(budget.key(), budget.label(), (int) Math.floor(budget.min() * (1 - s.budgetRelax())),
                    budget.max() == null ? null : (int) Math.ceil(budget.max() * (1 + s.budgetRelax())));
        }
        if (level == 3) budget = null;
        final PriceBand b = budget;
        List<Scored> scored = pool.stream()
                .filter(r -> b == null || b.contains(r.price(mode)))
                .map(r -> score(flow, c, r, useStyle))
                .filter(x -> !useStyle || !c.styleGiven() || x.similarity() >= s.minTasteSimilarity())
                .sorted(level == 3
                        ? Comparator.comparing((Scored x) -> !x.row().staffPick()).thenComparing(Scored::score, Comparator.reverseOrder())
                        : Comparator.comparing(Scored::score, Comparator.reverseOrder())
                                .thenComparing(x -> !x.row().staffPick()).thenComparing(x -> x.row().id()))
                .toList();
        return diversify(scored, mode);
    }

    Scored score(Flow flow, Criteria c, SakeRow r, boolean useStyle) {
        Scoring s = config.root().scoring();
        double tw = flow.tasteWeight() != null ? flow.tasteWeight() : s.tasteWeight();
        double gw = flow.tagWeight() != null ? flow.tagWeight() : s.tagWeight();
        double[] weights = useStyle ? c.weights() : new double[6];
        double sim = TasteMath.similarity(c.target(), weights, r.taste(), 0.5);
        double simForReason = TasteMath.similarity(c.target(), c.weights(), r.taste(), 0.5);
        int matched = 0;
        Set<String> names = r.tagNames();
        for (String req : c.tags()) {
            for (String alt : req.split("\\|")) {
                if (names.contains(alt.trim())) {
                    matched++;
                    break;
                }
            }
        }
        double tagScore = c.tags().isEmpty() ? s.noTagScore() : (double) matched / c.tags().size();
        double bonus = 0;
        if (r.staffPick()) bonus += s.bonus().staffPick();
        if ("beginner".equals(c.profile()) && names.contains(s.beginnerTag())) bonus += s.bonus().beginnerTag();
        if ("enthusiast".equals(c.profile()) && s.limitedTags().stream().anyMatch(names::contains)) {
            bonus += s.bonus().enthusiastLimited();
        }
        return new Scored(r, tw * sim + gw * tagScore + bonus, simForReason, matched);
    }

    /** 같은 양조장 최대 2종, 가격대가 다른 상품 1종 이상, 1위 점수 0.6 이상이면 5개 아니면 3개 */
    List<Scored> diversify(List<Scored> sorted, PriceMode mode) {
        Scoring s = config.root().scoring();
        if (sorted.isEmpty()) return List.of();
        int count = sorted.get(0).score() >= s.wideThreshold() ? s.wideCount() : s.narrowCount();
        List<Scored> picked = new ArrayList<>();
        Map<Long, Integer> perBrewery = new HashMap<>();
        for (Scored x : sorted) {
            if (picked.size() >= count) break;
            Long br = x.row().breweryId();
            if (br != null && perBrewery.getOrDefault(br, 0) >= s.maxPerBrewery()) continue;
            picked.add(x);
            if (br != null) perBrewery.merge(br, 1, Integer::sum);
        }
        if (picked.size() >= 2) {
            Set<String> bands = new LinkedHashSet<>();
            for (Scored x : picked) bands.add(bandOf(x.row().price(mode)));
            if (bands.size() == 1) {
                String only = bands.iterator().next();
                Scored last = picked.get(picked.size() - 1);
                for (Scored x : sorted) {
                    if (picked.contains(x) || Objects.equals(bandOf(x.row().price(mode)), only)) continue;
                    Long br = x.row().breweryId();
                    int used = br == null ? 0 : perBrewery.getOrDefault(br, 0)
                            - (Objects.equals(br, last.row().breweryId()) ? 1 : 0);
                    if (br != null && used >= s.maxPerBrewery()) continue;
                    picked.set(picked.size() - 1, x);
                    break;
                }
            }
        }
        return picked;
    }

    private String bandOf(Integer price) {
        if (price == null) return null;
        return config.root().priceBands().stream().filter(b -> b.contains(price)).map(PriceBand::key).findFirst().orElse(null);
    }

    Criteria criteria(Flow flow, Map<String, String> answers) {
        double[] target = {3, 3, 3, 3, 3, 3};
        double[] weights = new double[6];
        boolean styleGiven = false;
        List<String> tags = new ArrayList<>();
        PriceBand budget = null;
        boolean giftBox = false;
        String profile = null;
        List<Option> chosen = new ArrayList<>();
        for (Question q : flow.questions()) {
            String a = answers.get(q.key());
            if (a == null || SKIP.equals(a)) continue; // "잘 모르겠어요" = 그 문항 가중치 0
            if ("budget".equals(q.type())) {
                budget = config.band(a).orElse(null);
                continue;
            }
            q.options().stream().filter(o -> o.key().equals(a)).findFirst().ifPresent(chosen::add);
        }
        // 1차: 벡터 (뒤 문항이 앞 문항을 덮는다: 음식 → 맛 방향)
        for (Option o : chosen) {
            double[] v = o.style() != null ? config.style(o.style()).map(RecommendConfig.Style::vector).orElse(null) : o.vector();
            if (v != null) {
                target = v.clone();
                weights = TasteMath.ones();
                styleGiven = true;
            }
        }
        // 2차: 축 하나 지정 · 가중치 조정, 태그, 선물 조건
        for (Option o : chosen) {
            if (o.axis() != null) {
                target[o.axis().index()] = o.axis().value();
                weights[o.axis().index()] = 1;
                styleGiven = true;
            }
            if (o.axisWeight() != null) weights[o.axisWeight().index()] = o.axisWeight().weight();
            if (o.tags() != null) for (String t : o.tags()) if (!tags.contains(t)) tags.add(t);
            if (Boolean.TRUE.equals(o.giftBox())) giftBox = true;
            if (o.profile() != null) profile = o.profile();
        }
        return new Criteria(target, weights, styleGiven, tags, budget, giftBox, profile);
    }

    String summary(Flow flow, Map<String, String> answers) {
        List<String> parts = new ArrayList<>();
        for (Question q : flow.questions()) {
            String a = answers.get(q.key());
            if (!q.summary() || a == null || SKIP.equals(a)) continue;
            optionsOf(q).stream().filter(o -> o.key().equals(a)).findFirst().ifPresent(o -> parts.add(o.label()));
        }
        return parts.isEmpty() ? "추천 조건 없이 고른 사케" : String.join(" · ", parts);
    }

    private Long log(String flow, Map<String, String> answers, Result r, String deviceType) {
        try {
            Long[] ids = r.items().stream().map(i -> i.card().id()).toArray(Long[]::new);
            return dsl.insertInto(RECO_LOG)
                    .set(RECO_LOG.FLOW, flow)
                    .set(RECO_LOG.ANSWERS, JSONB.valueOf(objectMapper.writeValueAsString(new LinkedHashMap<>(answers))))
                    .set(RECO_LOG.RESULT_IDS, ids)
                    .set(RECO_LOG.DEVICE_TYPE, deviceType)
                    .returning(RECO_LOG.ID).fetchOne(RECO_LOG.ID);
        } catch (JsonProcessingException e) {
            return null;
        }
    }

    /** 결과 → 상세 클릭 기록 */
    public void logClick(long logId, long sakeId) {
        dsl.update(RECO_LOG).set(RECO_LOG.CLICKED_SAKE_ID, sakeId).where(RECO_LOG.ID.eq(logId)).execute();
    }

    private static double round(double v) {
        return Math.round(v * 1000) / 1000.0;
    }
}
