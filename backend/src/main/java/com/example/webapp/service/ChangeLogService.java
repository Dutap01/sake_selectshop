package com.example.webapp.service;

import static com.example.webapp.jooq.Tables.CHANGE_LOG;
import static com.example.webapp.jooq.Tables.SAKE;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Objects;

import org.jooq.Condition;
import org.jooq.DSLContext;
import org.jooq.impl.DSL;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

/** 변경 이력(A-014): 시각 · 기기 · 상품 · 항목 · 변경 전 → 후. 자동 SOLD OUT 같은 시스템 변경 포함, 90일 보관 */
@Service
public class ChangeLogService {

    public static final String ADMIN = "관리자";
    public static final String SYSTEM = "시스템";

    public record Entry(long id, OffsetDateTime at, String device, Long sakeId, String sakeName, String field,
            String before, String after) {}

    private final DSLContext dsl;
    private final int keepDays;

    public ChangeLogService(DSLContext dsl, @Value("${app.history.keep-days:90}") int keepDays) {
        this.dsl = dsl;
        this.keepDays = keepDays;
    }

    public void log(String device, Long sakeId, String field, Object before, Object after) {
        String b = before == null ? null : before.toString();
        String a = after == null ? null : after.toString();
        if (Objects.equals(b, a)) return;
        dsl.insertInto(CHANGE_LOG)
                .set(CHANGE_LOG.DEVICE, device)
                .set(CHANGE_LOG.SAKE_ID, sakeId)
                .set(CHANGE_LOG.FIELD, field)
                .set(CHANGE_LOG.BEFORE_VALUE, b)
                .set(CHANGE_LOG.AFTER_VALUE, a)
                .execute();
    }

    public List<Entry> list(int days, String q) {
        Condition cond = CHANGE_LOG.CREATED_AT.ge(OffsetDateTime.now().minusDays(Math.max(1, Math.min(days, keepDays))));
        if (StringUtils.hasText(q)) {
            String like = "%" + q.trim() + "%";
            cond = cond.and(SAKE.NAME.likeIgnoreCase(like).or(CHANGE_LOG.FIELD.likeIgnoreCase(like)));
        }
        return dsl.select(CHANGE_LOG.ID, CHANGE_LOG.CREATED_AT, CHANGE_LOG.DEVICE, CHANGE_LOG.SAKE_ID, SAKE.NAME,
                        CHANGE_LOG.FIELD, CHANGE_LOG.BEFORE_VALUE, CHANGE_LOG.AFTER_VALUE)
                .from(CHANGE_LOG).leftJoin(SAKE).on(SAKE.ID.eq(CHANGE_LOG.SAKE_ID))
                .where(cond)
                .orderBy(CHANGE_LOG.CREATED_AT.desc(), CHANGE_LOG.ID.desc())
                .limit(2000)
                .fetch(r -> new Entry(r.value1(), r.value2(), r.value3(), r.value4(), r.value5(), r.value6(), r.value7(), r.value8()));
    }

    /** 매일 04:30 보관 기간이 지난 이력 삭제 */
    @Scheduled(cron = "0 30 4 * * *", zone = "Asia/Seoul")
    public int purge() {
        return dsl.deleteFrom(CHANGE_LOG)
                .where(CHANGE_LOG.CREATED_AT.lt(DSL.currentOffsetDateTime().minus(DSL.inline(keepDays))))
                .execute();
    }
}
