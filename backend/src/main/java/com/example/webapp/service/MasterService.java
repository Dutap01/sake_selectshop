package com.example.webapp.service;

import static com.example.webapp.jooq.Tables.BREWERY;
import static com.example.webapp.jooq.Tables.IMPORTER;
import static com.example.webapp.jooq.Tables.REGION;
import static com.example.webapp.jooq.Tables.RICE;
import static com.example.webapp.jooq.Tables.SAKE;
import static com.example.webapp.jooq.Tables.SAKE_TYPE;

import java.util.List;
import java.util.Map;

import org.jooq.DSLContext;
import org.jooq.Field;
import org.jooq.Table;
import org.jooq.TableField;
import org.jooq.impl.DSL;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

/**
 * 마스터 데이터(A-008): 지역(지방 그룹) · 종류 · 수입사 · 양조장(지역 연결) · 사용쌀.
 * 사용 상품이 0개일 때만 삭제, 그 외에는 숨김(active = false).
 */
@Service
public class MasterService {

    public record Item(long id, String name, String nameJa, String province, Long regionId, String regionName,
            int sortOrder, boolean active, int usage) {}

    public record Upsert(String name, String nameJa, String province, Long regionId, Integer sortOrder, Boolean active) {}

    public record DeleteResult(boolean deleted, boolean hidden, String message) {}

    private record Kind(Table<?> table, Field<Long> id, Field<String> name, Field<Integer> sort, Field<Boolean> active,
            TableField<?, Long> sakeRef, String label) {}

    private final Map<String, Kind> kinds;
    private final DSLContext dsl;

    public MasterService(DSLContext dsl) {
        this.dsl = dsl;
        this.kinds = Map.of(
                "region", new Kind(REGION, REGION.ID, REGION.NAME, REGION.SORT_ORDER, REGION.ACTIVE, SAKE.REGION_ID, "지역"),
                "type", new Kind(SAKE_TYPE, SAKE_TYPE.ID, SAKE_TYPE.NAME, SAKE_TYPE.SORT_ORDER, SAKE_TYPE.ACTIVE, SAKE.TYPE_ID, "종류"),
                "importer", new Kind(IMPORTER, IMPORTER.ID, IMPORTER.NAME, IMPORTER.SORT_ORDER, IMPORTER.ACTIVE, SAKE.IMPORTER_ID, "수입사"),
                "brewery", new Kind(BREWERY, BREWERY.ID, BREWERY.NAME, BREWERY.SORT_ORDER, BREWERY.ACTIVE, SAKE.BREWERY_ID, "양조장"),
                "rice", new Kind(RICE, RICE.ID, RICE.NAME, RICE.SORT_ORDER, RICE.ACTIVE, SAKE.RICE_ID, "사용쌀"));
    }

    private Kind kind(String k) {
        Kind kind = kinds.get(k);
        if (kind == null) throw new NotFoundException("알 수 없는 마스터 종류입니다.");
        return kind;
    }

    public List<Item> list(String k) {
        Kind kind = kind(k);
        Field<Integer> usage = DSL.field(DSL.selectCount().from(SAKE).where(kind.sakeRef().eq(kind.id())));
        if ("brewery".equals(k)) {
            return dsl.select(BREWERY.ID, BREWERY.NAME, BREWERY.NAME_JA, BREWERY.REGION_ID, REGION.NAME, BREWERY.SORT_ORDER, BREWERY.ACTIVE, usage)
                    .from(BREWERY).leftJoin(REGION).on(REGION.ID.eq(BREWERY.REGION_ID))
                    .orderBy(BREWERY.SORT_ORDER, BREWERY.NAME)
                    .fetch(r -> new Item(r.value1(), r.value2(), r.value3(), null, r.value4(), r.value5(), r.value6(), r.value7(), r.value8()));
        }
        if ("region".equals(k)) {
            Field<Integer> regionUsage = DSL.field(DSL.selectCount().from(SAKE).where(SAKE.REGION_ID.eq(REGION.ID)));
            return dsl.select(REGION.ID, REGION.NAME, REGION.PROVINCE, REGION.SORT_ORDER, REGION.ACTIVE, regionUsage)
                    .from(REGION).orderBy(REGION.SORT_ORDER, REGION.NAME)
                    .fetch(r -> new Item(r.value1(), r.value2(), null, r.value3(), null, null, r.value4(), r.value5(), r.value6()));
        }
        return dsl.select(kind.id(), kind.name(), kind.sort(), kind.active(), usage).from(kind.table())
                .orderBy(kind.sort(), kind.name())
                .fetch(r -> new Item(r.value1(), r.value2(), null, null, null, null, r.value3(), r.value4(), r.value5()));
    }

    @Transactional
    public long create(String k, Upsert u) {
        Kind kind = kind(k);
        validate(k, kind, u, null);
        return switch (k) {
            case "region" -> dsl.insertInto(REGION).set(REGION.NAME, u.name().trim()).set(REGION.PROVINCE, u.province().trim())
                    .set(REGION.SORT_ORDER, sort(u)).returning(REGION.ID).fetchOne(REGION.ID);
            case "brewery" -> dsl.insertInto(BREWERY).set(BREWERY.NAME, u.name().trim()).set(BREWERY.NAME_JA, u.nameJa())
                    .set(BREWERY.REGION_ID, u.regionId()).set(BREWERY.SORT_ORDER, sort(u)).returning(BREWERY.ID).fetchOne(BREWERY.ID);
            default -> dsl.insertInto(kind.table()).set(kind.name(), u.name().trim()).set(kind.sort(), sort(u))
                    .returning(kind.id()).fetchOne(kind.id());
        };
    }

    @Transactional
    public void update(String k, long id, Upsert u) {
        Kind kind = kind(k);
        validate(k, kind, u, id);
        var q = dsl.update(kind.table()).set(kind.name(), u.name().trim()).set(kind.sort(), sort(u))
                .set(kind.active(), u.active() == null || u.active());
        if ("region".equals(k)) q = q.set(REGION.PROVINCE, u.province().trim());
        if ("brewery".equals(k)) {
            q = q.set(BREWERY.NAME_JA, u.nameJa()).set(BREWERY.REGION_ID, u.regionId());
        }
        if (q.where(kind.id().eq(id)).execute() == 0) throw new NotFoundException(kind.label() + "을(를) 찾을 수 없습니다.");
        if ("brewery".equals(k)) {
            // 양조장 → 지역 자동: 이 양조장 상품의 지역도 함께 맞춘다
            dsl.update(SAKE).set(SAKE.REGION_ID, u.regionId()).where(SAKE.BREWERY_ID.eq(id)).execute();
        }
    }

    private void validate(String k, Kind kind, Upsert u, Long id) {
        if (u == null || !StringUtils.hasText(u.name())) throw new BadRequestException("이름을 입력하세요.");
        if ("region".equals(k) && !StringUtils.hasText(u.province())) throw new BadRequestException("지방 그룹을 입력하세요.");
        if ("brewery".equals(k) && u.regionId() == null) throw new BadRequestException("양조장의 지역을 고르세요.");
        var dup = kind.name().eq(u.name().trim());
        if (id != null) dup = dup.and(kind.id().ne(id));
        if (dsl.fetchExists(kind.table(), dup)) throw new BadRequestException("같은 이름의 " + kind.label() + "이(가) 있습니다.");
    }

    private static int sort(Upsert u) {
        return u.sortOrder() == null ? 0 : u.sortOrder();
    }

    /** 사용 상품이 없을 때만 실제 삭제, 있으면 숨김 */
    @Transactional
    public DeleteResult delete(String k, long id) {
        Kind kind = kind(k);
        int usage = dsl.fetchCount(SAKE, kind.sakeRef().eq(id));
        if ("region".equals(k)) usage += dsl.fetchCount(BREWERY, BREWERY.REGION_ID.eq(id));
        if (usage > 0) {
            dsl.update(kind.table()).set(kind.active(), false).where(kind.id().eq(id)).execute();
            return new DeleteResult(false, true, "사용 중인 " + kind.label() + "이라 삭제하지 않고 숨겼습니다.");
        }
        dsl.deleteFrom(kind.table()).where(kind.id().eq(id)).execute();
        return new DeleteResult(true, false, kind.label() + "을(를) 삭제했습니다.");
    }

    /** 이름으로 찾고 없으면 만든다 (CSV 가져오기) */
    public Long findOrCreate(String k, String name, Long regionId) {
        if (!StringUtils.hasText(name)) return null;
        Kind kind = kind(k);
        Long id = dsl.select(kind.id()).from(kind.table()).where(kind.name().eq(name.trim())).fetchOne(kind.id());
        if (id != null) return id;
        if ("brewery".equals(k) && regionId == null) throw new BadRequestException("새 양조장 '" + name + "'의 지역이 비어 있습니다.");
        if ("region".equals(k)) return create(k, new Upsert(name, null, "기타", null, 999, true));
        return create(k, new Upsert(name, null, null, regionId, 999, true));
    }
}
