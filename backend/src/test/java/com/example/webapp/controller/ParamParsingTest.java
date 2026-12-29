package com.example.webapp.controller;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** 조건 검색 URL 파라미터 해석 (?taste=1:4,5:4) */
class ParamParsingTest {

    @Test
    void 맛_파라미터는_축번호1부터_단계1에서5() {
        var m = CustomerController.parseTaste("1:4,6:2,7:3,2:9,x:1,3");
        assertThat(m).containsExactlyInAnyOrderEntriesOf(java.util.Map.of(0, 4, 5, 2));
        assertThat(CustomerController.parseTaste(null)).isEmpty();
    }

    @Test
    void 아이디_목록() {
        assertThat(CustomerController.ids("3, 5,abc,,7")).containsExactlyInAnyOrder(3L, 5L, 7L);
        assertThat(CustomerController.strings("p1,p2,")).containsExactlyInAnyOrder("p1", "p2");
    }
}
