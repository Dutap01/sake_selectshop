package com.example.webapp.service;

import org.springframework.stereotype.Service;

import com.example.webapp.jooq.enums.PriceMode;
import com.example.webapp.jooq.enums.SaleStatus;

/**
 * 고객 노출 상태 계산 (5-1).
 * 운영자가 고른 상태값은 그대로 두고, 고객에게 보이는 상태만 계산한다.
 * 자동 SOLD OUT: 판매중 AND 재고 ≤ 0 → SOLD OUT, 재고가 1 이상이 되면 다시 판매중.
 */
@Service
public class VisibilityService {

    public enum ViewState { ON_SALE, SOLD_OUT, RESTOCK_SOON, SEASON_END, HIDDEN }

    public static ViewState of(SaleStatus status, int stock) {
        return switch (status) {
            case ON_SALE -> stock <= 0 ? ViewState.SOLD_OUT : ViewState.ON_SALE;
            case SOLD_OUT -> ViewState.SOLD_OUT;
            case RESTOCK_SOON -> ViewState.RESTOCK_SOON;
            case SEASON_END -> ViewState.SEASON_END;
            case HIDDEN -> ViewState.HIDDEN;
        };
    }

    /** 목록 · 검색에 보이는가. SOLD OUT 은 설정(흐리게/숨김)에 따른다 */
    public static boolean listed(ViewState v, boolean hideSoldOut) {
        return switch (v) {
            case ON_SALE, RESTOCK_SOON -> true;
            case SOLD_OUT -> !hideSoldOut;
            case SEASON_END, HIDDEN -> false;
        };
    }

    /** 추천 · 비슷한 사케 대상: 판매중 · 재고 > 0 · 현재 모드 가격 있음 */
    public static boolean recommendable(SakeRow r, PriceMode mode) {
        return r.view() == ViewState.ON_SALE && r.stock() > 0 && r.price(mode) != null;
    }

    /** 목록 정렬용: SOLD OUT 은 맨 뒤 */
    public static int listOrder(ViewState v) {
        return v == ViewState.SOLD_OUT ? 1 : 0;
    }

    public static String label(ViewState v) {
        return switch (v) {
            case ON_SALE -> "판매중";
            case SOLD_OUT -> "SOLD OUT";
            case RESTOCK_SOON -> "재입고 예정";
            case SEASON_END -> "시즌 종료";
            case HIDDEN -> "비노출";
        };
    }
}
