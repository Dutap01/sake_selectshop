package com.example.webapp.service;

import static com.example.webapp.jooq.Tables.BREWERY;
import static com.example.webapp.jooq.Tables.SAKE;
import static com.example.webapp.jooq.Tables.TAG;

import java.math.BigDecimal;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.Charset;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.jooq.DSLContext;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import com.example.webapp.jooq.enums.SaleStatus;

/**
 * CSV 가져오기 (초기 150~200종). 첫 줄은 머리글(아래 HEADERS 이름).
 * 제품명 + 양조장이 같은 상품이 있으면 수정, 없으면 등록. 없는 마스터(양조장 · 종류 등)는 새로 만든다.
 * 목록 값(키워드 · 태그 · 음식 · 온도)은 | 로 구분. 사진은 CSV 로 넣을 수 없으므로 새 상품은 비노출로 들어간다.
 */
@Service
public class CsvImportService {

    public static final List<String> HEADERS = List.of(
            "제품명", "일본어명", "양조장", "지역", "종류", "수입사", "사용쌀", "정미율", "도수", "용량", "일본주도", "산도",
            "한줄문구", "상세설명", "테이스팅노트", "테이스팅키워드", "단맛", "드라이", "산미", "감칠맛", "바디", "향",
            "태그", "어울리는음식", "추천온도", "매장가", "소매가", "재고", "판매상태", "재입고예정일", "기프트박스", "직원추천");

    public record RowMessage(int line, String name, String message) {}

    public record ImportResult(int created, int updated, int failed, List<RowMessage> messages) {}

    private final DSLContext dsl;
    private final AdminProductService products;
    private final MasterService masters;

    public CsvImportService(DSLContext dsl, AdminProductService products, MasterService masters) {
        this.dsl = dsl;
        this.products = products;
        this.masters = masters;
    }

    public ImportResult importCsv(byte[] bytes) {
        List<List<String>> rows = parse(decode(bytes));
        if (rows.isEmpty()) throw new BadRequestException("CSV 가 비어 있습니다.");
        List<String> header = rows.get(0).stream().map(String::trim).toList();
        if (!header.contains("제품명")) throw new BadRequestException("첫 줄에 머리글(제품명 …)이 있어야 합니다.");
        Map<String, Integer> idx = new HashMap<>();
        for (int i = 0; i < header.size(); i++) idx.put(header.get(i), i);

        int created = 0, updated = 0, failed = 0;
        List<RowMessage> messages = new ArrayList<>();
        for (int i = 1; i < rows.size(); i++) {
            List<String> row = rows.get(i);
            if (row.stream().allMatch(s -> s.isBlank())) continue;
            int line = i + 1;
            String name = get(row, idx, "제품명");
            try {
                if (!StringUtils.hasText(name)) throw new BadRequestException("제품명이 비어 있습니다.");
                Long regionId = masters.findOrCreate("region", get(row, idx, "지역"), null);
                Long breweryId = masters.findOrCreate("brewery", get(row, idx, "양조장"), regionId);
                if (breweryId != null && regionId == null) {
                    regionId = dsl.select(BREWERY.REGION_ID).from(BREWERY).where(BREWERY.ID.eq(breweryId)).fetchOne(BREWERY.REGION_ID);
                }
                List<Double> taste = taste(row, idx);
                List<Long> tagIds = new ArrayList<>();
                for (String t : list(get(row, idx, "태그"))) {
                    Long tagId = dsl.select(TAG.ID).from(TAG).where(TAG.NAME.eq(t)).fetchOne(TAG.ID);
                    if (tagId == null) messages.add(new RowMessage(line, name, "없는 태그 '" + t + "'는 건너뜀 (태그 화면에서 먼저 만드세요)"));
                    else tagIds.add(tagId);
                }
                SaleStatus status = status(get(row, idx, "판매상태"));
                Long existing = dsl.select(SAKE.ID).from(SAKE)
                        .where(SAKE.NAME.eq(name.trim()), breweryId == null ? SAKE.BREWERY_ID.isNull() : SAKE.BREWERY_ID.eq(breweryId))
                        .fetchOne(SAKE.ID);
                int photoCount = existing == null ? 0 : products.get(existing).photos().size();
                List<String> missing = AdminProductService.missing(name, get(row, idx, "일본어명"), photoCount, breweryId, regionId,
                        null, dec(get(row, idx, "도수")), integer(get(row, idx, "용량")), get(row, idx, "상세설명"),
                        get(row, idx, "테이스팅노트"), taste != null, integer(get(row, idx, "매장가")), integer(get(row, idx, "소매가")));
                Long typeId = masters.findOrCreate("type", get(row, idx, "종류"), null);
                if (typeId != null) missing.remove("종류");
                if (status != SaleStatus.HIDDEN && status != SaleStatus.SEASON_END && !missing.isEmpty()) {
                    messages.add(new RowMessage(line, name, "필수 항목(" + String.join(", ", missing) + ")이 비어 비노출로 저장"));
                    status = SaleStatus.HIDDEN;
                }
                var form = new AdminProductService.ProductForm(name.trim(), get(row, idx, "일본어명"), breweryId, regionId, typeId,
                        masters.findOrCreate("importer", get(row, idx, "수입사"), null),
                        masters.findOrCreate("rice", get(row, idx, "사용쌀"), null),
                        dec(get(row, idx, "정미율")), dec(get(row, idx, "도수")), integer(get(row, idx, "용량")),
                        dec(get(row, idx, "일본주도")), dec(get(row, idx, "산도")),
                        get(row, idx, "한줄문구"), get(row, idx, "상세설명"), get(row, idx, "테이스팅노트"),
                        list(get(row, idx, "테이스팅키워드")), list(get(row, idx, "어울리는음식")), list(get(row, idx, "추천온도")),
                        taste, tagIds, integer(get(row, idx, "매장가")), integer(get(row, idx, "소매가")),
                        integer(get(row, idx, "재고")), status, date(get(row, idx, "재입고예정일")),
                        bool(get(row, idx, "기프트박스")), bool(get(row, idx, "직원추천")));
                if (existing == null) {
                    products.create(form);
                    created++;
                } else {
                    products.update(existing, form);
                    updated++;
                }
            } catch (RuntimeException e) {
                failed++;
                messages.add(new RowMessage(line, name, e instanceof BadRequestException || e instanceof NumberFormatException
                        ? e.getMessage() : "저장 실패: " + e.getMessage()));
            }
        }
        return new ImportResult(created, updated, failed, messages);
    }

    private static String get(List<String> row, Map<String, Integer> idx, String col) {
        Integer i = idx.get(col);
        if (i == null || i >= row.size()) return null;
        String v = row.get(i).trim();
        return v.isEmpty() ? null : v;
    }

    private static List<Double> taste(List<String> row, Map<String, Integer> idx) {
        List<Double> out = new ArrayList<>();
        for (String c : List.of("단맛", "드라이", "산미", "감칠맛", "바디", "향")) {
            String v = get(row, idx, c);
            if (v == null) return null;
            out.add(Double.parseDouble(v));
        }
        return out;
    }

    private static List<String> list(String v) {
        if (v == null) return List.of();
        return Arrays.stream(v.split("\\|")).map(String::trim).filter(s -> !s.isEmpty()).toList();
    }

    private static Integer integer(String v) {
        if (v == null) return null;
        String digits = v.replaceAll("[,원\\sml병]", "");
        if (digits.isEmpty()) return null;
        try {
            return (int) Math.round(Double.parseDouble(digits));
        } catch (NumberFormatException e) {
            throw new BadRequestException("숫자가 아닙니다: " + v);
        }
    }

    private static BigDecimal dec(String v) {
        if (v == null) return null;
        try {
            return new BigDecimal(v.replaceAll("[%\\s]", ""));
        } catch (NumberFormatException e) {
            throw new BadRequestException("숫자가 아닙니다: " + v);
        }
    }

    private static LocalDate date(String v) {
        if (v == null) return null;
        try {
            return LocalDate.parse(v.replace('.', '-').replace('/', '-'));
        } catch (RuntimeException e) {
            throw new BadRequestException("날짜 형식(2026-12-05)이 아닙니다: " + v);
        }
    }

    private static Boolean bool(String v) {
        if (v == null) return false;
        return List.of("y", "yes", "true", "1", "o", "예", "있음").contains(v.trim().toLowerCase());
    }

    static SaleStatus status(String v) {
        if (v == null) return SaleStatus.HIDDEN;
        String s = v.trim().replace(" ", "").toUpperCase();
        return switch (s) {
            case "판매중", "ON_SALE" -> SaleStatus.ON_SALE;
            case "SOLDOUT", "SOLD_OUT", "품절" -> SaleStatus.SOLD_OUT;
            case "재입고예정", "RESTOCK_SOON" -> SaleStatus.RESTOCK_SOON;
            case "시즌종료", "SEASON_END" -> SaleStatus.SEASON_END;
            case "비노출", "HIDDEN" -> SaleStatus.HIDDEN;
            default -> throw new BadRequestException("판매상태를 알 수 없습니다: " + v);
        };
    }

    /** UTF-8(BOM 포함) 우선, 깨지면 엑셀 기본 CP949 로 읽는다 */
    static String decode(byte[] bytes) {
        try {
            String s = StandardCharsets.UTF_8.newDecoder()
                    .onMalformedInput(CodingErrorAction.REPORT).onUnmappableCharacter(CodingErrorAction.REPORT)
                    .decode(ByteBuffer.wrap(bytes)).toString();
            return s.startsWith("﻿") ? s.substring(1) : s;
        } catch (CharacterCodingException e) {
            return new String(bytes, Charset.forName("MS949"));
        }
    }

    /** RFC 4180 CSV (따옴표 · 줄바꿈 포함 칸 지원) */
    static List<List<String>> parse(String text) {
        List<List<String>> rows = new ArrayList<>();
        List<String> row = new ArrayList<>();
        StringBuilder cell = new StringBuilder();
        boolean quoted = false;
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (quoted) {
                if (c == '"') {
                    if (i + 1 < text.length() && text.charAt(i + 1) == '"') {
                        cell.append('"');
                        i++;
                    } else {
                        quoted = false;
                    }
                } else {
                    cell.append(c);
                }
            } else if (c == '"') {
                quoted = true;
            } else if (c == ',') {
                row.add(cell.toString());
                cell.setLength(0);
            } else if (c == '\n' || c == '\r') {
                if (c == '\r' && i + 1 < text.length() && text.charAt(i + 1) == '\n') i++;
                row.add(cell.toString());
                cell.setLength(0);
                rows.add(row);
                row = new ArrayList<>();
            } else {
                cell.append(c);
            }
        }
        if (cell.length() > 0 || !row.isEmpty()) {
            row.add(cell.toString());
            rows.add(row);
        }
        return rows;
    }
}
