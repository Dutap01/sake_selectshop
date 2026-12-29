package com.example.webapp.service;

/** 맛 6축 계산 */
public final class TasteMath {

    private TasteMath() {}

    /**
     * 맛유사도 = 1 − Σ wᵢ·|목표ᵢ − 상품ᵢ| / (4·Σ wᵢ).
     * 가중치 합이 0(스타일 조건 없음)이거나 상품 맛점수가 없으면 중립값 fallback.
     */
    public static double similarity(double[] target, double[] weights, double[] taste, double fallback) {
        if (taste == null) return fallback;
        double sumW = 0, sum = 0;
        for (int i = 0; i < 6; i++) {
            sumW += weights[i];
            sum += weights[i] * Math.abs(target[i] - taste[i]);
        }
        if (sumW <= 0) return fallback;
        return 1 - sum / (4 * sumW);
    }

    public static double[] ones() {
        return new double[] {1, 1, 1, 1, 1, 1};
    }
}
