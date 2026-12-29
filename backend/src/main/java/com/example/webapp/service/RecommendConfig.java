package com.example.webapp.service;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.List;
import java.util.Optional;

import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;

/**
 * recommend.json (설문 문항 · 선택지 · 가중치). 1차는 파일로 고정, 추천 설정 화면(A-009, 확장)도 같은 구조를 쓴다.
 * 축 순서: 단맛 · 드라이 · 산미 · 감칠맛 · 바디 · 향
 */
@Component
public class RecommendConfig {

    public record Root(List<String> axes, List<Style> styles, List<PriceBand> priceBands, Scoring scoring, List<Flow> flows) {}

    public record Style(String key, String label, double[] vector) {}

    public record PriceBand(String key, String label, int min, Integer max) {
        public boolean contains(int price) {
            return price >= min && (max == null || price <= max);
        }
    }

    public record Bonus(double staffPick, double beginnerTag, double enthusiastLimited) {}

    public record Scoring(double tasteWeight, double tagWeight, double noTagScore, Bonus bonus,
            String beginnerTag, List<String> limitedTags, int maxPerBrewery,
            double wideThreshold, int wideCount, int narrowCount, double budgetRelax, double tasteCheckThreshold,
            double minTasteSimilarity) {}

    public record Flow(String key, String title, String label, String description,
            Double tasteWeight, Double tagWeight, List<Question> questions) {}

    public record Question(String key, String title, boolean summary, String type, List<Option> options) {}

    public record AxisValue(int index, double value) {}

    public record AxisWeight(int index, double weight) {}

    public record Option(String key, String label, String desc, String profile, List<String> tags,
            double[] vector, String style, AxisValue axis, AxisWeight axisWeight, Boolean giftBox) {}

    private final Root root;

    public RecommendConfig() {
        this(new ClassPathResource("recommend.json"));
    }

    RecommendConfig(ClassPathResource res) {
        ObjectMapper om = new ObjectMapper().configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);
        try (InputStream in = res.getInputStream()) {
            this.root = om.readValue(in, Root.class);
        } catch (IOException e) {
            throw new UncheckedIOException("recommend.json 을 읽을 수 없습니다", e);
        }
    }

    public Root root() {
        return root;
    }

    public Optional<Flow> flow(String key) {
        return root.flows().stream().filter(f -> f.key().equals(key)).findFirst();
    }

    public Optional<Style> style(String key) {
        return root.styles().stream().filter(s -> s.key().equals(key)).findFirst();
    }

    public Optional<PriceBand> band(String key) {
        return root.priceBands().stream().filter(b -> b.key().equals(key)).findFirst();
    }

    /** 맛 점수로 가장 가까운 스타일 (전체 탭 맛 스타일 칩 자동 분류) */
    public Optional<Style> classify(double[] taste) {
        if (taste == null) return Optional.empty();
        Style best = null;
        double bestDist = Double.MAX_VALUE;
        for (Style s : root.styles()) {
            double dist = 0;
            for (int i = 0; i < 6; i++) dist += Math.abs(s.vector()[i] - taste[i]);
            if (dist < bestDist) {
                bestDist = dist;
                best = s;
            }
        }
        return Optional.ofNullable(best);
    }
}
