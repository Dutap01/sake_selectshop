package com.example.webapp;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import com.example.webapp.config.SecurityConfig;
import com.example.webapp.jooq.enums.PriceMode;
import com.example.webapp.service.CatalogService;
import com.example.webapp.service.ModeService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

/**
 * API 통합 테스트 (개발 컨테이너의 sake_select_test DB + 가상 시드 30종).
 * 각 테스트는 @Transactional 로 되돌린다.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class ApiIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired ModeService modes;
    @Autowired CatalogService catalog;

    private JsonNode body(org.springframework.test.web.servlet.ResultActions r) throws Exception {
        return json.readTree(r.andReturn().getResponse().getContentAsString());
    }

    @Test
    void 고객_응답에는_가격이_하나만_있고_모드_글자가_없다() throws Exception {
        String text = mvc.perform(get("/api/products")).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat(text).doesNotContainIgnoringCase("dine").doesNotContainIgnoringCase("retail");
        JsonNode first = json.readTree(text).get("items").get(0);
        assertThat(first.has("price")).isTrue();
        assertThat(first.has("dinePrice")).isFalse();
        assertThat(first.has("retailPrice")).isFalse();
    }

    @Test
    void 모드_토큰에_따라_가격이_바뀐다() throws Exception {
        var row = catalog.loadAll().stream().filter(r -> r.dinePrice() != null && r.retailPrice() != null
                && !r.dinePrice().equals(r.retailPrice())).findFirst().orElseThrow();
        JsonNode dine = body(mvc.perform(get("/api/products/" + row.slug()).header(ModeService.TOKEN_HEADER, modes.tokenOf(PriceMode.DINE))));
        JsonNode retail = body(mvc.perform(get("/api/products/" + row.slug()).header(ModeService.TOKEN_HEADER, modes.tokenOf(PriceMode.RETAIL))));
        assertThat(dine.get("price").asInt()).isEqualTo(row.dinePrice());
        assertThat(retail.get("price").asInt()).isEqualTo(row.retailPrice());
    }

    @Test
    void 추천은_3에서5개_판매중_상품만() throws Exception {
        String req = json.writeValueAsString(Map.of("flow", "taste",
                "answers", Map.of("exp", "some", "style", "fruity", "aroma", "bright", "budget", "skip")));
        JsonNode r = body(mvc.perform(post("/api/recommend").with(csrf()).contentType(MediaType.APPLICATION_JSON).content(req))
                .andExpect(status().isOk()));
        JsonNode items = r.get("items");
        assertThat(items.size()).isBetween(3, 5);
        items.forEach(it -> assertThat(it.get("card").get("state").asText()).isEqualTo("ON_SALE"));
    }

    @Test
    void 직원_PIN_5회_틀리면_잠긴다() throws Exception {
        String wrong = json.writeValueAsString(Map.of("pin", "0000"));
        JsonNode last = null;
        for (int i = 0; i < 5; i++) {
            last = body(mvc.perform(post("/api/staff/verify-pin").with(csrf()).with(r -> { r.setRemoteAddr("10.9.9.9"); return r; })
                    .contentType(MediaType.APPLICATION_JSON).content(wrong)));
        }
        assertThat(last.get("locked").asBoolean()).isTrue();
        // 잠긴 동안에는 맞는 PIN 도 거절
        JsonNode ok = body(mvc.perform(post("/api/staff/verify-pin").with(csrf()).with(r -> { r.setRemoteAddr("10.9.9.9"); return r; })
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("pin", "1234")))));
        assertThat(ok.get("ok").asBoolean()).isFalse();
    }

    @Test
    void 직원_PIN_맞으면_모드_선택지는_불투명_토큰() throws Exception {
        JsonNode r = body(mvc.perform(post("/api/staff/verify-pin").with(csrf()).with(req -> { req.setRemoteAddr("10.8.8.8"); return req; })
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("pin", "1234")))));
        assertThat(r.get("ok").asBoolean()).isTrue();
        assertThat(r.get("options").toString()).doesNotContainIgnoringCase("dine").doesNotContainIgnoringCase("retail");
    }

    @Test
    void 관리자_API는_로그인이_필요하다() throws Exception {
        mvc.perform(get("/api/admin/products")).andExpect(status().isUnauthorized());
    }

    @Test
    void 재고가_0이_되면_자동_SOLD_OUT_운영자_상태는_그대로() throws Exception {
        var row = catalog.loadAll().stream().filter(r -> r.status().name().equals("ON_SALE") && r.stock() > 0).findFirst().orElseThrow();
        var item = new java.util.HashMap<String, Object>();
        item.put("id", row.id());
        item.put("dinePrice", row.dinePrice());
        item.put("retailPrice", row.retailPrice());
        item.put("status", "ON_SALE");
        item.put("stockDelta", -row.stock());
        item.put("reason", "SALE");
        item.put("saleMode", "RETAIL");
        mvc.perform(post("/api/admin/products/bulk").with(csrf()).with(user("admin").roles(SecurityConfig.ROLE))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("items", List.of(item)))))
                .andExpect(status().isOk());
        var after = catalog.byId(row.id()).orElseThrow();
        assertThat(after.stock()).isZero();
        assertThat(after.status().name()).isEqualTo("ON_SALE");
        mvc.perform(get("/api/products/" + row.slug())).andExpect(jsonPath("$.state").value("SOLD_OUT"));

        // 판매 기록은 매출로 집계된다 (판매 시점 소매가 × 수량)
        JsonNode sales = body(mvc.perform(get("/api/admin/sales?range=day").with(user("admin").roles(SecurityConfig.ROLE))));
        JsonNode mine = null;
        for (JsonNode r : sales.get("rows")) if (r.get("id").asLong() == row.id()) mine = r;
        assertThat(mine).isNotNull();
        assertThat(mine.get("revenue").asLong()).isGreaterThanOrEqualTo((long) row.stock() * row.retailPrice());
    }
}
