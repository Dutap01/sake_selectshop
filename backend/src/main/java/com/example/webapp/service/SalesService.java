package com.example.webapp.service;

import static com.example.webapp.jooq.Tables.SAKE;
import static com.example.webapp.jooq.Tables.SAKE_TASTE;
import static com.example.webapp.jooq.Tables.SAKE_TYPE;
import static com.example.webapp.jooq.Tables.STOCK_MOVEMENT;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.jooq.DSLContext;
import org.jooq.Field;
import org.jooq.impl.DSL;
import org.springframework.stereotype.Service;

import com.example.webapp.jooq.enums.SaleStatus;
import com.example.webapp.jooq.enums.StockReason;

/**
 * 판매 집계 (대시보드 A-002 · 판매 현황 A-005).
 * 판매량 · 매출은 reason = SALE 기록만 센다. 매출 = 판매 수량 × 판매 시점 가격.
 * POS 연동으로 바꿀 때는 이 클래스의 집계 쿼리만 바꾸면 된다.
 */
@Service
public class SalesService {

    public static final ZoneId ZONE = ZoneId.of("Asia/Seoul");

    public enum Range { DAY, WEEK, MONTH;
        public static Range parse(String s) {
            try {
                return s == null ? DAY : Range.valueOf(s.toUpperCase());
            } catch (IllegalArgumentException e) {
                throw new BadRequestException("기간은 day · week · month 중 하나입니다.");
            }
        }
    }

    public record Period(OffsetDateTime start, OffsetDateTime end, OffsetDateTime prevStart, OffsetDateTime prevEnd,
            String label, String compareLabel) {}

    public record Bucket(String label, long revenue, long qty) {}

    public record TopItem(long id, String name, String type, long qty, long revenue, double share) {}

    public record LowStock(long id, String name, int stock) {}

    public record TypeShare(String type, long revenue, double share) {}

    public record Dashboard(String range, String periodLabel, String compareLabel,
            long revenue, long revenuePrev, long qty, long qtyPrev,
            int lowStockCount, int soldOutCount, int missingTasteCount, int lowStockThreshold,
            List<Bucket> trend, List<LowStock> lowStock, List<TopItem> top) {}

    public record Sales(String range, String periodLabel, String compareLabel, long revenue, long revenuePrev, long qty, long qtyPrev,
            long avgPrice, String topName, List<TopItem> rows, List<TypeShare> types) {}

    private static final Field<Integer> QTY = DSL.field("-{0}", Integer.class, STOCK_MOVEMENT.DELTA);
    private static final Field<Long> REVENUE = DSL.field("-{0}::bigint * coalesce({1}, 0)", Long.class,
            STOCK_MOVEMENT.DELTA, STOCK_MOVEMENT.UNIT_PRICE);

    private final DSLContext dsl;
    private final SettingService settings;

    public SalesService(DSLContext dsl, SettingService settings) {
        this.dsl = dsl;
        this.settings = settings;
    }

    public static Period period(Range range, LocalDate today) {
        return switch (range) {
            case DAY -> new Period(at(today), at(today.plusDays(1)), at(today.minusDays(1)), at(today),
                    "오늘 (" + today.getMonthValue() + "월 " + today.getDayOfMonth() + "일)", "어제 대비");
            case WEEK -> {
                LocalDate mon = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
                LocalDate sun = mon.plusDays(6);
                yield new Period(at(mon), at(mon.plusDays(7)), at(mon.minusDays(7)), at(mon),
                        "이번 주 (" + mon.getMonthValue() + "/" + mon.getDayOfMonth() + " ~ " + sun.getMonthValue() + "/" + sun.getDayOfMonth() + ")",
                        "지난주 대비");
            }
            case MONTH -> {
                LocalDate first = today.withDayOfMonth(1);
                yield new Period(at(first), at(first.plusMonths(1)), at(first.minusMonths(1)), at(first),
                        today.getYear() + "년 " + today.getMonthValue() + "월", "지난달 대비");
            }
        };
    }

    private static OffsetDateTime at(LocalDate d) {
        return d.atStartOfDay(ZONE).toOffsetDateTime();
    }

    private long[] totals(OffsetDateTime from, OffsetDateTime to) {
        var r = dsl.select(DSL.coalesce(DSL.sum(QTY), DSL.inline(java.math.BigDecimal.ZERO)),
                        DSL.coalesce(DSL.sum(REVENUE), DSL.inline(java.math.BigDecimal.ZERO)))
                .from(STOCK_MOVEMENT)
                .where(STOCK_MOVEMENT.REASON.eq(StockReason.SALE), STOCK_MOVEMENT.CREATED_AT.ge(from), STOCK_MOVEMENT.CREATED_AT.lt(to))
                .fetchOne();
        return new long[] {r.value1().longValue(), r.value2().longValue()};
    }

    /** 매출 추이: 일간 = 시간대, 주간 = 요일, 월간 = 주 */
    List<Bucket> trend(Range range, Period p) {
        var rows = dsl.select(STOCK_MOVEMENT.CREATED_AT, QTY, REVENUE).from(STOCK_MOVEMENT)
                .where(STOCK_MOVEMENT.REASON.eq(StockReason.SALE), STOCK_MOVEMENT.CREATED_AT.ge(p.start()), STOCK_MOVEMENT.CREATED_AT.lt(p.end()))
                .fetch();
        Map<Integer, long[]> acc = new LinkedHashMap<>();
        int from;
        int to;
        switch (range) {
            case DAY -> { from = 12; to = 23; }
            case WEEK -> { from = 1; to = 7; }
            default -> {
                LocalDate first = p.start().atZoneSameInstant(ZONE).toLocalDate();
                from = 1;
                to = (first.lengthOfMonth() - 1) / 7 + 1;
            }
        }
        for (var r : rows) {
            ZonedDateTime t = r.value1().atZoneSameInstant(ZONE);
            int k = switch (range) {
                case DAY -> t.getHour();
                case WEEK -> t.getDayOfWeek().getValue();
                default -> (t.getDayOfMonth() - 1) / 7 + 1;
            };
            from = Math.min(from, k);
            to = Math.max(to, k);
            long[] a = acc.computeIfAbsent(k, x -> new long[2]);
            a[0] += r.value3();
            a[1] += r.value2();
        }
        String[] days = {"", "월", "화", "수", "목", "금", "토", "일"};
        List<Bucket> out = new ArrayList<>();
        for (int k = from; k <= to; k++) {
            long[] a = acc.getOrDefault(k, new long[2]);
            String label = switch (range) {
                case DAY -> k + "시";
                case WEEK -> days[k];
                default -> k + "주";
            };
            out.add(new Bucket(label, a[0], a[1]));
        }
        return out;
    }

    List<TopItem> top(Period p, String sort, int limit) {
        var rows = dsl.select(SAKE.ID, SAKE.NAME, SAKE_TYPE.NAME, DSL.sum(QTY), DSL.sum(REVENUE))
                .from(STOCK_MOVEMENT)
                .join(SAKE).on(SAKE.ID.eq(STOCK_MOVEMENT.SAKE_ID))
                .leftJoin(SAKE_TYPE).on(SAKE_TYPE.ID.eq(SAKE.TYPE_ID))
                .where(STOCK_MOVEMENT.REASON.eq(StockReason.SALE), STOCK_MOVEMENT.CREATED_AT.ge(p.start()), STOCK_MOVEMENT.CREATED_AT.lt(p.end()))
                .groupBy(SAKE.ID, SAKE.NAME, SAKE_TYPE.NAME)
                .fetch();
        long total = rows.stream().mapToLong(r -> r.value5().longValue()).sum();
        Comparator<TopItem> cmp = "sales".equals(sort)
                ? Comparator.comparingLong(TopItem::revenue).reversed().thenComparing(Comparator.comparingLong(TopItem::qty).reversed())
                : Comparator.comparingLong(TopItem::qty).reversed().thenComparing(Comparator.comparingLong(TopItem::revenue).reversed());
        return rows.stream()
                .map(r -> new TopItem(r.value1(), r.value2(), r.value3(), r.value4().longValue(), r.value5().longValue(),
                        total == 0 ? 0 : Math.round(r.value5().doubleValue() * 1000 / total) / 10.0))
                .sorted(cmp.thenComparing(TopItem::name))
                .limit(limit)
                .toList();
    }

    public Dashboard dashboard(Range range, LocalDate today) {
        Period p = period(range, today);
        long[] now = totals(p.start(), p.end());
        long[] prev = totals(p.prevStart(), p.prevEnd());
        int threshold = settings.getInt(SettingService.LOW_STOCK);
        int lowCount = dsl.fetchCount(SAKE, SAKE.STATUS.eq(SaleStatus.ON_SALE), SAKE.STOCK.gt(0), SAKE.STOCK.le(threshold));
        int soldOut = dsl.fetchCount(SAKE, SAKE.STATUS.eq(SaleStatus.SOLD_OUT)
                .or(SAKE.STATUS.eq(SaleStatus.ON_SALE).and(SAKE.STOCK.le(0))));
        int missingTaste = dsl.fetchCount(SAKE, DSL.notExists(DSL.selectOne().from(SAKE_TASTE).where(SAKE_TASTE.SAKE_ID.eq(SAKE.ID))));
        List<LowStock> low = dsl.select(SAKE.ID, SAKE.NAME, SAKE.STOCK).from(SAKE)
                .where(SAKE.STATUS.eq(SaleStatus.ON_SALE))
                .orderBy(SAKE.STOCK, SAKE.NAME).limit(5)
                .fetch(r -> new LowStock(r.value1(), r.value2(), r.value3()));
        return new Dashboard(range.name().toLowerCase(), p.label(), p.compareLabel(), now[1], prev[1], now[0], prev[0],
                lowCount, soldOut, missingTaste, threshold, trend(range, p), low, top(p, "qty", 5));
    }

    public Sales sales(Range range, String sort, LocalDate today) {
        Period p = period(range, today);
        long[] now = totals(p.start(), p.end());
        long[] prev = totals(p.prevStart(), p.prevEnd());
        List<TopItem> rows = top(p, sort, 500);
        String topName = top(p, "qty", 1).stream().findFirst().map(TopItem::name).orElse(null);
        var typeRows = dsl.select(DSL.coalesce(SAKE_TYPE.NAME, DSL.inline("미분류")), DSL.sum(REVENUE))
                .from(STOCK_MOVEMENT)
                .join(SAKE).on(SAKE.ID.eq(STOCK_MOVEMENT.SAKE_ID))
                .leftJoin(SAKE_TYPE).on(SAKE_TYPE.ID.eq(SAKE.TYPE_ID))
                .where(STOCK_MOVEMENT.REASON.eq(StockReason.SALE), STOCK_MOVEMENT.CREATED_AT.ge(p.start()), STOCK_MOVEMENT.CREATED_AT.lt(p.end()))
                .groupBy(SAKE_TYPE.NAME)
                .fetch();
        long total = now[1];
        List<TypeShare> types = typeRows.stream()
                .map(r -> new TypeShare(r.value1(), r.value2().longValue(),
                        total == 0 ? 0 : Math.round(r.value2().doubleValue() * 1000 / total) / 10.0))
                .sorted(Comparator.comparingLong(TypeShare::revenue).reversed())
                .toList();
        return new Sales(range.name().toLowerCase(), p.label(), p.compareLabel(), now[1], prev[1], now[0], prev[0],
                now[0] == 0 ? 0 : Math.round((double) now[1] / now[0]), topName, rows, types);
    }
}
