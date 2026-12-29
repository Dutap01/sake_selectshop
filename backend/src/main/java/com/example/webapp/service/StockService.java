package com.example.webapp.service;

import static com.example.webapp.jooq.Tables.SAKE;
import static com.example.webapp.jooq.Tables.STOCK_MOVEMENT;

import java.time.OffsetDateTime;

import org.jooq.DSLContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.webapp.jooq.enums.PriceMode;
import com.example.webapp.jooq.enums.SaleStatus;
import com.example.webapp.jooq.enums.StockReason;

/**
 * 재고 변경은 모두 stock_movement 로 남긴다 (5-5).
 * 판매(SALE)는 판매 시점 가격과 모드를 함께 저장해 매출을 계산한다.
 * 판매중 상품의 재고가 0 을 넘나들면 "고객 노출 상태" 시스템 변경을 이력에 남긴다 (자동 SOLD OUT).
 */
@Service
public class StockService {

    public record MoveResult(int before, int after) {}

    private final DSLContext dsl;
    private final ChangeLogService changeLog;

    public StockService(DSLContext dsl, ChangeLogService changeLog) {
        this.dsl = dsl;
        this.changeLog = changeLog;
    }

    public static String reasonLabel(StockReason r) {
        return switch (r) {
            case SALE -> "판매";
            case RESTOCK -> "입고";
            case DAMAGE -> "파손";
            case TASTING -> "시음";
            case ADJUST -> "조정";
        };
    }

    @Transactional
    public MoveResult move(long sakeId, int delta, StockReason reason, PriceMode saleMode, String device) {
        return move(sakeId, delta, reason, saleMode, device, null);
    }

    /** at: 기록 시각 (시드 데이터용, null 이면 지금) */
    @Transactional
    public MoveResult move(long sakeId, int delta, StockReason reason, PriceMode saleMode, String device, OffsetDateTime at) {
        var sake = dsl.select(SAKE.STOCK, SAKE.STATUS, SAKE.DINE_PRICE, SAKE.RETAIL_PRICE)
                .from(SAKE).where(SAKE.ID.eq(sakeId)).forUpdate().fetchOptional()
                .orElseThrow(() -> new NotFoundException("상품을 찾을 수 없습니다."));
        int before = sake.value1();
        if (delta == 0) return new MoveResult(before, before);
        int after = before + delta;
        if (after < 0) throw new BadRequestException("재고가 0병보다 적어질 수 없습니다.");

        Integer unitPrice = null;
        PriceMode mode = null;
        if (reason == StockReason.SALE) {
            mode = saleMode == null ? PriceMode.DINE : saleMode;
            Integer dine = sake.value3();
            Integer retail = sake.value4();
            unitPrice = mode == PriceMode.DINE ? (dine != null ? dine : retail) : (retail != null ? retail : dine);
        }
        var insert = dsl.insertInto(STOCK_MOVEMENT)
                .set(STOCK_MOVEMENT.SAKE_ID, sakeId)
                .set(STOCK_MOVEMENT.DELTA, delta)
                .set(STOCK_MOVEMENT.REASON, reason)
                .set(STOCK_MOVEMENT.UNIT_PRICE, unitPrice)
                .set(STOCK_MOVEMENT.PRICE_MODE, mode)
                .set(STOCK_MOVEMENT.DEVICE, device);
        if (at != null) insert = insert.set(STOCK_MOVEMENT.CREATED_AT, at);
        insert.execute();
        dsl.update(SAKE).set(SAKE.STOCK, after).set(SAKE.UPDATED_AT, OffsetDateTime.now()).where(SAKE.ID.eq(sakeId)).execute();

        if (at == null) {
            changeLog.log(device, sakeId, "재고 (" + reasonLabel(reason) + ")", before + "병", after + "병");
            if (sake.value2() == SaleStatus.ON_SALE) {
                if (before > 0 && after <= 0) changeLog.log(ChangeLogService.SYSTEM, sakeId, "고객 노출 상태", "판매중", "SOLD OUT");
                if (before <= 0 && after > 0) changeLog.log(ChangeLogService.SYSTEM, sakeId, "고객 노출 상태", "SOLD OUT", "판매중");
            }
        }
        return new MoveResult(before, after);
    }
}
