package com.example.webapp.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.image.BufferedImage;
import java.time.LocalDate;

import org.junit.jupiter.api.Test;

import com.example.webapp.jooq.enums.SaleStatus;
import com.example.webapp.service.VisibilityService.ViewState;

/** 도메인 규칙 단위 테스트 (DB 없음) */
class DomainRulesTest {

    @Test
    void 판매중_재고0이면_고객에게는_SOLD_OUT() {
        assertThat(VisibilityService.of(SaleStatus.ON_SALE, 0)).isEqualTo(ViewState.SOLD_OUT);
        assertThat(VisibilityService.of(SaleStatus.ON_SALE, -1)).isEqualTo(ViewState.SOLD_OUT);
        assertThat(VisibilityService.of(SaleStatus.ON_SALE, 1)).isEqualTo(ViewState.ON_SALE);
        // 재입고 예정 · 시즌 종료 · 비노출은 재고와 상관없이 그대로
        assertThat(VisibilityService.of(SaleStatus.RESTOCK_SOON, 0)).isEqualTo(ViewState.RESTOCK_SOON);
        assertThat(VisibilityService.of(SaleStatus.HIDDEN, 5)).isEqualTo(ViewState.HIDDEN);
    }

    @Test
    void 목록_노출_규칙() {
        assertThat(VisibilityService.listed(ViewState.ON_SALE, false)).isTrue();
        assertThat(VisibilityService.listed(ViewState.RESTOCK_SOON, false)).isTrue();
        assertThat(VisibilityService.listed(ViewState.SOLD_OUT, false)).isTrue();
        assertThat(VisibilityService.listed(ViewState.SOLD_OUT, true)).isFalse(); // 설정: 숨김
        assertThat(VisibilityService.listed(ViewState.SEASON_END, false)).isFalse();
        assertThat(VisibilityService.listed(ViewState.HIDDEN, false)).isFalse();
        assertThat(VisibilityService.listOrder(ViewState.SOLD_OUT)).isGreaterThan(VisibilityService.listOrder(ViewState.ON_SALE));
    }

    @Test
    void 맛유사도_공식() {
        double[] t = {2, 4, 3, 2, 2, 2};
        assertThat(TasteMath.similarity(t, TasteMath.ones(), t, 0.5)).isEqualTo(1.0);
        double[] far = {5, 1, 5, 5, 5, 5}; // 모든 축이 3 이상 차이
        assertThat(TasteMath.similarity(t, TasteMath.ones(), far, 0.5)).isLessThan(0.3);
        // 가중치 0 축은 무시
        double[] w = {0, 0, 0, 0, 0, 1};
        double[] sameAroma = {5, 1, 5, 5, 5, 2};
        assertThat(TasteMath.similarity(t, w, sameAroma, 0.5)).isEqualTo(1.0);
        // 가중치 합 0 · 맛점수 없음 → 중립값
        assertThat(TasteMath.similarity(t, new double[6], t, 0.5)).isEqualTo(0.5);
        assertThat(TasteMath.similarity(t, TasteMath.ones(), null, 0.5)).isEqualTo(0.5);
    }

    @Test
    void 기간_계산() {
        LocalDate thu = LocalDate.of(2026, 11, 26);
        var week = SalesService.period(SalesService.Range.WEEK, thu);
        assertThat(week.start().toLocalDate()).isEqualTo(LocalDate.of(2026, 11, 23)); // 월요일
        assertThat(week.compareLabel()).isEqualTo("지난주 대비");
        var month = SalesService.period(SalesService.Range.MONTH, thu);
        assertThat(month.start().toLocalDate()).isEqualTo(LocalDate.of(2026, 11, 1));
        assertThat(month.prevStart().toLocalDate()).isEqualTo(LocalDate.of(2026, 10, 1));
    }

    @Test
    void 사진은_3대4로_리사이즈() {
        BufferedImage wide = new BufferedImage(1600, 900, BufferedImage.TYPE_INT_RGB);
        BufferedImage out = PhotoService.resize(wide);
        assertThat(out.getWidth()).isEqualTo(PhotoService.WIDTH);
        assertThat(out.getHeight()).isEqualTo(PhotoService.HEIGHT);
        assertThat(PhotoService.WIDTH * 4).isEqualTo(PhotoService.HEIGHT * 3);
    }
}
