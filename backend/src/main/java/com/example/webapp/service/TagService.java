package com.example.webapp.service;

import static com.example.webapp.jooq.Tables.SAKE;
import static com.example.webapp.jooq.Tables.SAKE_TAG;
import static com.example.webapp.jooq.Tables.SAKE_TASTE;
import static com.example.webapp.jooq.Tables.SAKE_TYPE;
import static com.example.webapp.jooq.Tables.TAG;

import java.math.BigDecimal;
import java.util.List;

import org.jooq.DSLContext;
import org.jooq.Field;
import org.jooq.impl.DSL;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import com.example.webapp.jooq.enums.TagGroup;

/** 맛점수 · 태그(A-007). 태그는 사용 중이면 삭제 대신 숨김 */
@Service
public class TagService {

    public record TagItem(long id, String name, TagGroup grp, boolean visible, int sortOrder, boolean active, int usage) {}

    public record TagUpsert(String name, TagGroup grp, Boolean visible, Integer sortOrder, Boolean active) {}

    public record TasteRow(long sakeId, String name, String type, String status, List<Double> taste) {}

    public record TasteSave(long sakeId, List<Double> taste) {}

    private final DSLContext dsl;
    private final AdminProductService products;
    private final ChangeLogService changeLog;

    public TagService(DSLContext dsl, AdminProductService products, ChangeLogService changeLog) {
        this.dsl = dsl;
        this.products = products;
        this.changeLog = changeLog;
    }

    public List<TagItem> list() {
        Field<Integer> usage = DSL.field(DSL.selectCount().from(SAKE_TAG).where(SAKE_TAG.TAG_ID.eq(TAG.ID)));
        return dsl.select(TAG.ID, TAG.NAME, TAG.GRP, TAG.VISIBLE, TAG.SORT_ORDER, TAG.ACTIVE, usage).from(TAG)
                .orderBy(TAG.GRP, TAG.SORT_ORDER, TAG.NAME)
                .fetch(r -> new TagItem(r.value1(), r.value2(), r.value3(), r.value4(), r.value5(), r.value6(), r.value7()));
    }

    private void validate(TagUpsert u, Long id) {
        if (u == null || !StringUtils.hasText(u.name())) throw new BadRequestException("태그 이름을 입력하세요.");
        if (u.grp() == null) throw new BadRequestException("태그 그룹을 고르세요.");
        var dup = TAG.NAME.eq(u.name().trim());
        if (id != null) dup = dup.and(TAG.ID.ne(id));
        if (dsl.fetchExists(TAG, dup)) throw new BadRequestException("같은 이름의 태그가 있습니다.");
    }

    public long create(TagUpsert u) {
        validate(u, null);
        return dsl.insertInto(TAG).set(TAG.NAME, u.name().trim()).set(TAG.GRP, u.grp())
                .set(TAG.VISIBLE, u.visible() == null || u.visible())
                .set(TAG.SORT_ORDER, u.sortOrder() == null ? 0 : u.sortOrder())
                .returning(TAG.ID).fetchOne(TAG.ID);
    }

    public void update(long id, TagUpsert u) {
        validate(u, id);
        int n = dsl.update(TAG).set(TAG.NAME, u.name().trim()).set(TAG.GRP, u.grp())
                .set(TAG.VISIBLE, u.visible() == null || u.visible())
                .set(TAG.SORT_ORDER, u.sortOrder() == null ? 0 : u.sortOrder())
                .set(TAG.ACTIVE, u.active() == null || u.active())
                .where(TAG.ID.eq(id)).execute();
        if (n == 0) throw new NotFoundException("태그를 찾을 수 없습니다.");
    }

    @Transactional
    public MasterService.DeleteResult delete(long id) {
        if (dsl.fetchExists(SAKE_TAG, SAKE_TAG.TAG_ID.eq(id))) {
            dsl.update(TAG).set(TAG.ACTIVE, false).where(TAG.ID.eq(id)).execute();
            return new MasterService.DeleteResult(false, true, "사용 중인 태그라 삭제하지 않고 숨겼습니다.");
        }
        dsl.deleteFrom(TAG).where(TAG.ID.eq(id)).execute();
        return new MasterService.DeleteResult(true, false, "태그를 삭제했습니다.");
    }

    /** 맛점수 일괄 편집 표 (종류순) */
    public List<TasteRow> tastes() {
        return dsl.select(SAKE.ID, SAKE.NAME, SAKE_TYPE.NAME, SAKE.STATUS,
                        SAKE_TASTE.SWEET, SAKE_TASTE.DRY, SAKE_TASTE.ACID, SAKE_TASTE.UMAMI, SAKE_TASTE.BODY, SAKE_TASTE.AROMA)
                .from(SAKE)
                .leftJoin(SAKE_TYPE).on(SAKE_TYPE.ID.eq(SAKE.TYPE_ID))
                .leftJoin(SAKE_TASTE).on(SAKE_TASTE.SAKE_ID.eq(SAKE.ID))
                .orderBy(DSL.coalesce(SAKE_TYPE.SORT_ORDER, DSL.inline(999)), SAKE.NAME)
                .fetch(r -> new TasteRow(r.value1(), r.value2(), r.value3(), AdminProductService.statusLabel(r.value4()),
                        r.value5() == null ? null : List.of(d(r.value5()), d(r.value6()), d(r.value7()), d(r.value8()), d(r.value9()), d(r.value10()))));
    }

    private static Double d(BigDecimal b) {
        return b.doubleValue();
    }

    @Transactional
    public void saveTastes(List<TasteSave> rows) {
        for (TasteSave t : rows) {
            if (t.taste() == null || t.taste().size() != 6) throw new BadRequestException("맛 점수는 6축 모두 입력하세요.");
            for (Double v : t.taste()) {
                if (v == null || v < 1 || v > 5 || Math.round(v * 2) != v * 2) throw new BadRequestException("맛 점수는 1~5, 0.5 단위입니다.");
            }
            String before = dsl.select(DSL.concat(SAKE_TASTE.SWEET.cast(String.class), DSL.inline(" · "), SAKE_TASTE.DRY.cast(String.class),
                    DSL.inline(" · "), SAKE_TASTE.ACID.cast(String.class), DSL.inline(" · "), SAKE_TASTE.UMAMI.cast(String.class),
                    DSL.inline(" · "), SAKE_TASTE.BODY.cast(String.class), DSL.inline(" · "), SAKE_TASTE.AROMA.cast(String.class)))
                    .from(SAKE_TASTE).where(SAKE_TASTE.SAKE_ID.eq(t.sakeId())).fetchOne(0, String.class);
            products.saveTaste(t.sakeId(), t.taste());
            changeLog.log(ChangeLogService.ADMIN, t.sakeId(), "맛 6축", before,
                    String.join(" · ", t.taste().stream().map(v -> String.format("%.1f", v)).toList()));
        }
    }
}
