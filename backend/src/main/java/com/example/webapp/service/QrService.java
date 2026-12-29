package com.example.webapp.service;

import static com.example.webapp.jooq.Tables.QR_CODE;
import static com.example.webapp.jooq.Tables.SAKE;

import java.util.ArrayList;
import java.util.List;

import org.jooq.DSLContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.webapp.jooq.enums.PriceMode;
import com.example.webapp.jooq.enums.SaleStatus;

/**
 * QR 출력(A-011). 진열대용(소매) / 테이블용(매장). 주소는 /s/{id}?c={코드} — id 기반이라 상품명이 바뀌어도 QR 유지.
 * 코드를 재발급하면 이전 코드는 폐기되어 기본 모드로 열린다.
 */
@Service
public class QrService {

    public record QrItem(long sakeId, String name, String nameJa, String status, String code, String path) {}

    private final DSLContext dsl;
    private final SettingService settings;

    public QrService(DSLContext dsl, SettingService settings) {
        this.dsl = dsl;
        this.settings = settings;
    }

    private void checkMode(PriceMode mode) {
        if (mode == PriceMode.DINE && !settings.getBool(SettingService.TABLE_QR)) {
            throw new BadRequestException("테이블용 QR 을 쓰지 않도록 설정되어 있습니다 (환경설정).");
        }
    }

    public List<QrItem> list(PriceMode mode) {
        return dsl.select(SAKE.ID, SAKE.NAME, SAKE.NAME_JA, SAKE.STATUS, QR_CODE.CODE)
                .from(SAKE)
                .leftJoin(QR_CODE).on(QR_CODE.SAKE_ID.eq(SAKE.ID), QR_CODE.PRICE_MODE.eq(mode), QR_CODE.REVOKED.isFalse())
                .where(SAKE.STATUS.ne(SaleStatus.HIDDEN))
                .orderBy(SAKE.NAME)
                .fetch(r -> new QrItem(r.value1(), r.value2(), r.value3(), AdminProductService.statusLabel(r.value4()),
                        r.value5(), r.value5() == null ? null : path(r.value1(), r.value5())));
    }

    @Transactional
    public List<QrItem> issue(List<Long> sakeIds, PriceMode mode, boolean reissue) {
        checkMode(mode);
        List<QrItem> out = new ArrayList<>();
        for (Long id : sakeIds) {
            var s = dsl.select(SAKE.NAME, SAKE.NAME_JA, SAKE.STATUS).from(SAKE).where(SAKE.ID.eq(id)).fetchOptional()
                    .orElseThrow(() -> new NotFoundException("상품을 찾을 수 없습니다: " + id));
            String code = dsl.select(QR_CODE.CODE).from(QR_CODE)
                    .where(QR_CODE.SAKE_ID.eq(id), QR_CODE.PRICE_MODE.eq(mode), QR_CODE.REVOKED.isFalse())
                    .fetchOne(QR_CODE.CODE);
            if (code == null || reissue) {
                dsl.update(QR_CODE).set(QR_CODE.REVOKED, true)
                        .where(QR_CODE.SAKE_ID.eq(id), QR_CODE.PRICE_MODE.eq(mode), QR_CODE.REVOKED.isFalse()).execute();
                do {
                    code = ModeService.randomCode(8);
                } while (dsl.fetchExists(QR_CODE, QR_CODE.CODE.eq(code)));
                dsl.insertInto(QR_CODE).set(QR_CODE.CODE, code).set(QR_CODE.SAKE_ID, id).set(QR_CODE.PRICE_MODE, mode).execute();
            }
            out.add(new QrItem(id, s.value1(), s.value2(), AdminProductService.statusLabel(s.value3()), code, path(id, code)));
        }
        return out;
    }

    static String path(long id, String code) {
        return "/s/" + id + "?c=" + code;
    }
}
