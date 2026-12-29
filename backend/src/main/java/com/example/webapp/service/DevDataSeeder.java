package com.example.webapp.service;

import static com.example.webapp.jooq.Tables.BREWERY;
import static com.example.webapp.jooq.Tables.IMPORTER;
import static com.example.webapp.jooq.Tables.REGION;
import static com.example.webapp.jooq.Tables.RICE;
import static com.example.webapp.jooq.Tables.SAKE;
import static com.example.webapp.jooq.Tables.SAKE_PHOTO;
import static com.example.webapp.jooq.Tables.SAKE_TAG;
import static com.example.webapp.jooq.Tables.SAKE_TASTE;
import static com.example.webapp.jooq.Tables.SAKE_TYPE;
import static com.example.webapp.jooq.Tables.STOCK_MOVEMENT;
import static com.example.webapp.jooq.Tables.TAG;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;

import org.jooq.DSLContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.webapp.jooq.enums.PriceMode;
import com.example.webapp.jooq.enums.SaleStatus;
import com.example.webapp.jooq.enums.StockReason;

/**
 * 개발용 가상 데이터: 양조장 12 · 수입사 3 · 상품 30종 · 최근 60일 판매 기록.
 * 상품명 · 양조장 · 가격은 모두 가상의 예시다. app.seed.enabled=true 이고 상품이 하나도 없을 때만 넣는다.
 */
@Service
public class DevDataSeeder {

    private static final Logger log = LoggerFactory.getLogger(DevDataSeeder.class);

    private static final String[][] BREWERIES = {
            {"하쿠운도 주조", "白雲堂酒造", "니가타"}, {"미나세가와 양조", "水瀬川醸造", "야마가타"},
            {"쓰키카게 주조", "月影酒造", "아키타"}, {"아오이노 주조", "葵野酒造", "효고"},
            {"가스미다니 양조", "霞谷醸造", "교토"}, {"호시나기 주조", "星凪酒造", "히로시마"},
            {"유키노베 주조", "雪野辺酒造", "나가노"}, {"시오사이 주조", "潮騒酒造", "미야기"},
            {"고노하야마 주조", "木葉山酒造", "후쿠시마"}, {"아카네즈 양조", "茜津醸造", "야마구치"},
            {"하나카제 주조", "花風酒造", "사가"}, {"미쓰보시야 주조", "三星屋酒造", "이시카와"}};

    private static final String[] IMPORTERS = {"한결 트레이딩", "오션브릿지", "사케하우스 코리아"};

    /**
     * 이름, 일본어명, 양조장, 종류, 쌀, 정미율, 도수, 용량, 일본주도, 산도, 맛(단 드 산 감 바 향), 소매가, 매장가(-1 자동 · 0 없음),
     * 재고, 상태, 태그, 한 줄 문구, 기프트박스, 직원추천, 소매가 없음 여부(Y)
     */
    private static final String[][] SAKES = {
            {"하쿠운 준마이 다이긴조", "白雲 純米大吟醸", "0", "준마이 다이긴조", "야마다니시키", "40", "16", "720", "2", "1.3", "3,3,3,2,2,5", "68000", "-1", "8", "ON_SALE", "선물|흰살생선|초밥", "멜론 향이 피어나는 맑은 대표 다이긴조", "Y", "Y"},
            {"하쿠운 혼조조 카라구치", "白雲 本醸造 辛口", "0", "혼조조", "고햐쿠만고쿠", "65", "15.5", "720", "7", "1.2", "1.5,5,2.5,2,2,1.5", "24000", "-1", "14", "ON_SALE", "입문|구이|튀김", "매일 곁에 두는 깔끔한 드라이", "N", "N"},
            {"미나세 준마이 긴조", "水瀬 純米吟醸", "1", "준마이 긴조", "미야마니시키", "55", "15", "720", "3", "1.4", "2.5,3.5,3,2.5,2.5,4", "38000", "-1", "6", "ON_SALE", "흰살생선|입문", "산뜻한 과일향과 맑은 끝맛", "N", "N"},
            {"미나세 나마자케 하루", "水瀬 生酒 春", "1", "준마이 긴조", "오마치", "55", "16", "720", "1", "1.6", "3,3,3.5,2.5,2.5,4.5", "42000", "-1", "0", "ON_SALE", "무여과 생주|계절 한정|와인 애호가", "봄에만 만나는 생동감 있는 생주", "N", "N"},
            {"쓰키카게 야마하이 준마이", "月影 山廃純米", "2", "준마이", "미야마니시키", "65", "16", "720", "2", "2.0", "2,3,3.5,4.5,4.5,2", "33000", "-1", "9", "ON_SALE", "숙성|구이|애호가", "산미와 감칠맛이 겹겹이 쌓인 야마하이", "N", "N"},
            {"쓰키카게 다이긴조 시즈쿠", "月影 大吟醸 雫", "2", "다이긴조", "야마다니시키", "35", "16.5", "720", "4", "1.1", "2.5,3.5,2.5,2,2,5", "125000", "-1", "2", "ON_SALE", "한정|선물|애호가", "한 방울씩 받아낸 귀한 시즈쿠", "Y", "Y"},
            {"아오이노 특별 준마이", "葵野 特別純米", "3", "특별 준마이", "야마다니시키", "60", "15.5", "720", "3", "1.5", "2.5,3.5,3,3.5,3.5,2.5", "29000", "-1", "11", "ON_SALE", "초밥|참치|입문", "어떤 요리에도 어울리는 균형감", "N", "N"},
            {"아오이노 준마이 다이긴조 고쿠", "葵野 純米大吟醸 極", "3", "준마이 다이긴조", "야마다니시키", "40", "16", "720", "1", "1.3", "3,3,3,2.5,2.5,4.5", "89000", "-1", "4", "ON_SALE", "선물|흰살생선", "비단처럼 매끄러운 최상급 한 병", "Y", "N"},
            {"가스미 니고리", "霞 にごり", "4", "니고리", "고햐쿠만고쿠", "70", "14", "720", "-8", "1.6", "4.5,1.5,2.5,3,4,2.5", "27000", "-1", "7", "ON_SALE", "디저트|입문", "쌀의 단맛이 부드러운 하얀 니고리", "N", "N"},
            {"가스미 준마이 긴조 이와이", "霞 純米吟醸 祝", "4", "준마이 긴조", "기타 쌀", "50", "15", "720", "2", "1.3", "3,3,2.5,2.5,2.5,4", "46000", "-1", "5", "ON_SALE", "흰살생선|초밥|선물", "단정하고 우아한 교토의 맛", "Y", "N"},
            {"호시나기 준마이", "星凪 純米", "5", "준마이", "기타 쌀", "65", "15", "720", "4", "1.4", "2,4,2.5,3.5,3,2", "26000", "-1", "13", "ON_SALE", "구이|튀김|입문", "구이와 함께 편하게 즐기는 식중주", "N", "N"},
            {"호시나기 긴조 나쓰", "星凪 吟醸 夏", "5", "긴조", "고햐쿠만고쿠", "55", "14.5", "720", "5", "1.3", "2,4.5,3,2,1.5,3", "35000", "-1", "3", "ON_SALE", "계절 한정|흰살생선", "시원하게 즐기는 가벼운 여름 긴조", "N", "N"},
            {"유키노베 준마이 긴조", "雪野辺 純米吟醸", "6", "준마이 긴조", "미야마니시키", "55", "15.5", "720", "2", "1.5", "3,3,3.5,2.5,2.5,4", "39000", "-1", "10", "ON_SALE", "와인 애호가|흰살생선", "청사과 같은 산미가 경쾌한 한 잔", "N", "N"},
            {"유키노베 히야오로시", "雪野辺 ひやおろし", "6", "준마이", "미야마니시키", "60", "16", "720", "3", "1.6", "2.5,3,3,4.5,4,2", "37000", "-1", "0", "RESTOCK_SOON", "계절 한정|숙성|구이", "가을에 무르익는 숙성의 감칠맛", "N", "N"},
            {"시오사이 혼조조", "潮騒 本醸造", "7", "혼조조", "기타 쌀", "65", "15", "720", "6", "1.2", "1.5,4.5,2.5,2.5,2,1.5", "22000", "-1", "18", "ON_SALE", "참치|구이|입문", "바닷가 양조장의 시원한 드라이", "N", "N"},
            {"시오사이 준마이 다이긴조", "潮騒 純米大吟醸", "7", "준마이 다이긴조", "야마다니시키", "45", "16", "720", "3", "1.2", "2.5,3.5,2.5,2,2,4.5", "72000", "-1", "3", "ON_SALE", "흰살생선|선물", "투명한 향과 깨끗한 여운", "Y", "N"},
            {"고노하 준마이", "木葉 純米", "8", "준마이", "기타 쌀", "60", "15.5", "720", "1", "1.5", "3,3,3,4,4,2.5", "28000", "-1", "8", "ON_SALE", "참치|구이", "쌀의 풍미가 살아 있는 묵직한 준마이", "N", "N"},
            {"고노하 스파클링", "木葉 スパークリング", "8", "스파클링", "기타 쌀", "70", "11", "500", "-20", "2.4", "4.5,1.5,4,2,1.5,4", "32000", "-1", "6", "ON_SALE", "발포|디저트|와인 애호가|입문", "톡 터지는 기포, 첫 잔으로 좋은 사케", "N", "N"},
            {"아카네즈 준마이 다이긴조 니와리산부", "茜津 純米大吟醸 二割三分", "9", "준마이 다이긴조", "야마다니시키", "23", "16", "720", "4", "1.2", "3,3,2.5,2,2,5", "158000", "-1", "1", "ON_SALE", "한정|선물|애호가", "23%까지 깎아 낸 투명한 향", "Y", "Y"},
            {"아카네즈 준마이 긴조", "茜津 純米吟醸", "9", "준마이 긴조", "야마다니시키", "50", "16", "720", "3", "1.4", "3,3,3,2.5,2.5,4.5", "49000", "-1", "7", "ON_SALE", "와인 애호가|흰살생선|입문", "화사한 향을 처음 만나기 좋은 한 병", "N", "N"},
            {"하나카제 준마이 긴조 나마", "花風 純米吟醸 生", "10", "준마이 긴조", "야마다니시키", "55", "16", "720", "-1", "1.8", "3.5,2.5,3.5,3,3,4.5", "44000", "-1", "4", "ON_SALE", "무여과 생주|와인 애호가|한정", "새콤달콤한 과일 같은 생원주", "N", "Y"},
            {"하나카제 특별 혼조조", "花風 特別本醸造", "10", "혼조조", "기타 쌀", "60", "15", "720", "4", "1.3", "2,4,2.5,3,2.5,2", "23000", "-1", "0", "SOLD_OUT", "구이|튀김", "튀김과 잘 맞는 산뜻한 혼조조", "N", "N"},
            {"미쓰보시 야마하이 준마이", "三星 山廃純米", "11", "준마이", "고햐쿠만고쿠", "60", "16", "720", "5", "1.9", "2,3.5,4,4.5,4.5,2", "36000", "-1", "5", "ON_SALE", "숙성|참치|애호가", "데워 마셔도 좋은 힘 있는 야마하이", "N", "Y", "Y"},
            {"미쓰보시 다이긴조", "三星 大吟醸", "11", "다이긴조", "야마다니시키", "40", "16", "720", "5", "1.1", "2.5,4,2.5,2,2,4.5", "96000", "-1", "2", "ON_SALE", "선물|흰살생선", "예를 갖춘 선물로 좋은 다이긴조", "Y", "N"},
            {"하쿠운 고슈", "白雲 古酒", "0", "준마이", "고햐쿠만고쿠", "65", "17", "500", "2", "2.1", "3.5,2.5,3.5,4.5,5,3", "62000", "-1", "2", "ON_SALE", "숙성|한정|애호가|디저트", "5년의 시간이 만든 호박색 고슈", "Y", "N"},
            {"미나세 혼조조", "水瀬 本醸造", "1", "혼조조", "기타 쌀", "65", "15", "1800", "5", "1.2", "2,4,2.5,2.5,2,1.5", "31000", "0", "9", "ON_SALE", "입문|튀김", "넉넉한 한 되 병, 모임에 좋은 사케", "N", "N"},
            {"가스미 준마이 다이긴조 유키", "霞 純米大吟醸 雪", "4", "준마이 다이긴조", "야마다니시키", "45", "15.5", "720", "2", "1.3", "3,3,3,2,2,5", "78000", "-1", "0", "SEASON_END", "계절 한정|선물", "겨울에만 빚는 눈처럼 고운 맛", "Y", "N"},
            {"쓰키카게 준마이 긴조", "月影 純米吟醸", "2", "준마이 긴조", "미야마니시키", "55", "15.5", "720", "3", "1.4", "", "36000", "-1", "6", "HIDDEN", "", "", "N", "N"},
            {"유키노베 시보리타테", "雪野辺 しぼりたて", "6", "준마이 긴조", "미야마니시키", "55", "17", "720", "2", "1.7", "3,3,3.5,3,3,4", "41000", "-1", "5", "ON_SALE", "무여과 생주|계절 한정", "갓 짜낸 겨울 첫 술의 생기", "N", "N"},
            {"시오사이 발포 니고리", "潮騒 発泡にごり", "7", "스파클링", "기타 쌀", "65", "12", "500", "-15", "2.2", "4,2,3.5,2.5,3,3.5", "34000", "-1", "4", "ON_SALE", "발포|디저트|입문|계절 한정", "크리미한 기포의 겨울 한정 니고리", "Y", "N"}};

    private final DSLContext dsl;
    private final PhotoService photos;

    public DevDataSeeder(DSLContext dsl, PhotoService photos) {
        this.dsl = dsl;
        this.photos = photos;
    }

    /**
     * 가상 상품에 자리 표시 사진(병 그림)을 한 장씩 넣는다 — 사진은 필수 항목이라 없으면 "정보 미완성"이 된다.
     * 시드 상품 중 사진이 없는 것만 (관리자가 등록한 상품은 건드리지 않는다). 이미 만든 개발 DB 도 채운다.
     */
    @Transactional
    public void ensureSeedPhotos() {
        String[] colors = {"#2E2410", "#4A3A17", "#5A4C2E", "#3A2D10", "#6B5330"};
        int n = 0;
        for (int i = 0; i < SAKES.length; i++) {
            String slug = slug(SAKES[i][0]);
            Long id = dsl.select(SAKE.ID).from(SAKE).where(SAKE.SLUG.eq(slug)).fetchOne(SAKE.ID);
            if (id == null || dsl.fetchExists(SAKE_PHOTO, SAKE_PHOTO.SAKE_ID.eq(id))) continue;
            try {
                String file = photos.store(id, new java.io.ByteArrayInputStream(bottlePng(colors[i % colors.length], SAKES[i][0])));
                dsl.insertInto(SAKE_PHOTO).set(SAKE_PHOTO.SAKE_ID, id).set(SAKE_PHOTO.FILE_NAME, file)
                        .set(SAKE_PHOTO.SORT_ORDER, 0).set(SAKE_PHOTO.IS_MAIN, true).execute();
                n++;
            } catch (java.io.IOException e) {
                log.warn("시드 사진을 만들지 못했습니다: {}", e.getMessage());
            }
        }
        if (n > 0) log.info("개발용 시드 사진 {}장을 만들었습니다 (병 그림)", n);
    }

    /** 아이보리 바탕 + 병 그림 (3:4) */
    static byte[] bottlePng(String hex, String name) throws java.io.IOException {
        int w = 900, h = 1200;
        var img = new java.awt.image.BufferedImage(w, h, java.awt.image.BufferedImage.TYPE_INT_RGB);
        var g = img.createGraphics();
        g.setRenderingHint(java.awt.RenderingHints.KEY_ANTIALIASING, java.awt.RenderingHints.VALUE_ANTIALIAS_ON);
        g.setColor(java.awt.Color.decode("#F3EEE6"));
        g.fillRect(0, 0, w, h);
        var body = new java.awt.geom.Path2D.Double();
        body.moveTo(400, 120); body.lineTo(500, 120); body.lineTo(500, 330);
        body.curveTo(500, 380, 600, 400, 600, 500); body.lineTo(600, 1040);
        body.quadTo(600, 1080, 560, 1080); body.lineTo(340, 1080); body.quadTo(300, 1080, 300, 1040);
        body.lineTo(300, 500); body.curveTo(300, 400, 400, 380, 400, 330); body.closePath();
        g.setColor(java.awt.Color.decode(hex));
        g.fill(body);
        g.setColor(java.awt.Color.decode("#C9B38A"));
        g.fillRoundRect(392, 80, 116, 70, 16, 16);
        g.setColor(java.awt.Color.decode("#F3EEE6"));
        g.fillRect(340, 620, 220, 300);
        g.setColor(java.awt.Color.decode(hex));
        g.setStroke(new java.awt.BasicStroke(10));
        g.drawLine(450, 660, 450, 860);
        g.drawLine(410, 720, 490, 720);
        g.drawLine(410, 790, 490, 790);
        g.setColor(java.awt.Color.decode("#B0453A"));
        g.fillOval(438, 870, 24, 24);
        g.dispose();
        var out = new java.io.ByteArrayOutputStream();
        javax.imageio.ImageIO.write(img, "png", out);
        return out.toByteArray();
    }

    @Transactional
    public void seedIfEmpty() {
        if (dsl.fetchExists(SAKE)) {
            ensureSeedPhotos();
            return;
        }
        List<Long> breweryIds = new ArrayList<>();
        int order = 0;
        for (String[] b : BREWERIES) {
            Long regionId = dsl.select(REGION.ID).from(REGION).where(REGION.NAME.eq(b[2])).fetchOne(REGION.ID);
            breweryIds.add(dsl.insertInto(BREWERY).set(BREWERY.NAME, b[0]).set(BREWERY.NAME_JA, b[1])
                    .set(BREWERY.REGION_ID, regionId).set(BREWERY.SORT_ORDER, order++ * 10).returning(BREWERY.ID).fetchOne(BREWERY.ID));
        }
        List<Long> importerIds = new ArrayList<>();
        for (String im : IMPORTERS) {
            importerIds.add(dsl.insertInto(IMPORTER).set(IMPORTER.NAME, im).returning(IMPORTER.ID).fetchOne(IMPORTER.ID));
        }
        Random rnd = new Random(42);
        OffsetDateTime now = OffsetDateTime.now(SalesService.ZONE);
        int n = 0;
        for (String[] s : SAKES) {
            int bi = Integer.parseInt(s[2]);
            long breweryId = breweryIds.get(bi);
            Long regionId = dsl.select(BREWERY.REGION_ID).from(BREWERY).where(BREWERY.ID.eq(breweryId)).fetchOne(BREWERY.REGION_ID);
            int retail = Integer.parseInt(s[11]);
            int dineRaw = Integer.parseInt(s[12]);
            Integer dine = dineRaw == 0 ? null : dineRaw > 0 ? dineRaw : (int) (Math.round(retail * 1.6 / 1000.0) * 1000);
            Integer retailPrice = s.length > 19 && "Y".equals(s[19]) ? null : retail;
            String style = style(s[10]);
            boolean hasTaste = !s[10].isEmpty();
            long id = dsl.insertInto(SAKE)
                    .set(SAKE.SLUG, slug(s[0]))
                    .set(SAKE.NAME, s[0]).set(SAKE.NAME_JA, s[1])
                    .set(SAKE.BREWERY_ID, breweryId).set(SAKE.REGION_ID, regionId)
                    .set(SAKE.TYPE_ID, dsl.select(SAKE_TYPE.ID).from(SAKE_TYPE).where(SAKE_TYPE.NAME.eq(s[3])).fetchOne(SAKE_TYPE.ID))
                    .set(SAKE.IMPORTER_ID, importerIds.get(n % importerIds.size()))
                    .set(SAKE.RICE_ID, dsl.select(RICE.ID).from(RICE).where(RICE.NAME.eq(s[4])).fetchOne(RICE.ID))
                    .set(SAKE.POLISHING_RATIO, new BigDecimal(s[5])).set(SAKE.ABV, new BigDecimal(s[6]))
                    .set(SAKE.VOLUME_ML, Integer.parseInt(s[7])).set(SAKE.SMV, new BigDecimal(s[8])).set(SAKE.ACIDITY, new BigDecimal(s[9]))
                    .set(SAKE.TAGLINE, s[16].isEmpty() ? null : s[16])
                    .set(SAKE.DESCRIPTION, story(s[0], BREWERIES[bi][0], BREWERIES[bi][2]))
                    .set(SAKE.TASTING_NOTE, hasTaste ? note(style) : null)
                    .set(SAKE.TASTING_KEYWORDS, keywords(style))
                    .set(SAKE.FOOD_PAIRING, foods(style))
                    .set(SAKE.SERVE_TEMPS, temps(style))
                    .set(SAKE.DINE_PRICE, dine).set(SAKE.RETAIL_PRICE, retailPrice)
                    .set(SAKE.STATUS, SaleStatus.valueOf(s[14]))
                    .set(SAKE.RESTOCK_DATE, "RESTOCK_SOON".equals(s[14]) ? LocalDate.now(SalesService.ZONE).plusDays(9) : null)
                    .set(SAKE.GIFT_BOX, "Y".equals(s[17])).set(SAKE.STAFF_PICK, "Y".equals(s[18]))
                    .returning(SAKE.ID).fetchOne(SAKE.ID);
            if (hasTaste) {
                String[] t = s[10].split(",");
                dsl.insertInto(SAKE_TASTE).set(SAKE_TASTE.SAKE_ID, id)
                        .set(SAKE_TASTE.SWEET, new BigDecimal(t[0])).set(SAKE_TASTE.DRY, new BigDecimal(t[1]))
                        .set(SAKE_TASTE.ACID, new BigDecimal(t[2])).set(SAKE_TASTE.UMAMI, new BigDecimal(t[3]))
                        .set(SAKE_TASTE.BODY, new BigDecimal(t[4])).set(SAKE_TASTE.AROMA, new BigDecimal(t[5])).execute();
            }
            if (!s[15].isEmpty()) {
                for (String tag : s[15].split("\\|")) {
                    Long tagId = dsl.select(TAG.ID).from(TAG).where(TAG.NAME.eq(tag)).fetchOne(TAG.ID);
                    if (tagId != null) dsl.insertInto(SAKE_TAG).set(SAKE_TAG.SAKE_ID, id).set(SAKE_TAG.TAG_ID, tagId).execute();
                }
            }
            // 판매 기록: 60일 전 입고 → 판매(SALE) → 최종 재고
            int finalStock = Integer.parseInt(s[13]);
            int sold = 0;
            if (!"HIDDEN".equals(s[14])) {
                int sales = 6 + rnd.nextInt(24);
                for (int k = 0; k < sales; k++) {
                    int qty = rnd.nextInt(5) == 0 ? 2 : 1;
                    OffsetDateTime at = now.minusDays(rnd.nextInt(60)).withHour(12 + rnd.nextInt(11)).withMinute(rnd.nextInt(60));
                    if (at.isAfter(now)) at = now.minusMinutes(5 + rnd.nextInt(120));
                    PriceMode mode = rnd.nextInt(10) < 7 ? PriceMode.DINE : PriceMode.RETAIL;
                    Integer price = mode == PriceMode.DINE ? (dine != null ? dine : retailPrice) : (retailPrice != null ? retailPrice : dine);
                    dsl.insertInto(STOCK_MOVEMENT).set(STOCK_MOVEMENT.SAKE_ID, id).set(STOCK_MOVEMENT.DELTA, -qty)
                            .set(STOCK_MOVEMENT.REASON, StockReason.SALE).set(STOCK_MOVEMENT.UNIT_PRICE, price)
                            .set(STOCK_MOVEMENT.PRICE_MODE, mode).set(STOCK_MOVEMENT.DEVICE, "시드")
                            .set(STOCK_MOVEMENT.CREATED_AT, at).execute();
                    sold += qty;
                }
            }
            dsl.insertInto(STOCK_MOVEMENT).set(STOCK_MOVEMENT.SAKE_ID, id).set(STOCK_MOVEMENT.DELTA, finalStock + sold)
                    .set(STOCK_MOVEMENT.REASON, StockReason.RESTOCK).set(STOCK_MOVEMENT.DEVICE, "시드")
                    .set(STOCK_MOVEMENT.CREATED_AT, now.minusDays(61)).execute();
            dsl.update(SAKE).set(SAKE.STOCK, finalStock).where(SAKE.ID.eq(id)).execute();
            n++;
        }
        log.info("개발용 시드 데이터: 상품 {}종을 넣었습니다 (모두 가상의 예시)", n);
        ensureSeedPhotos();
    }

    private static String slug(String name) {
        return name.toLowerCase().replaceAll("[^\\p{IsAlphabetic}\\p{IsDigit}]+", "-").replaceAll("^-+|-+$", "");
    }

    private static String style(String taste) {
        if (taste.isEmpty()) return "light";
        String[] t = taste.split(",");
        double sweet = Double.parseDouble(t[0]), dry = Double.parseDouble(t[1]), umami = Double.parseDouble(t[3]),
                aroma = Double.parseDouble(t[5]);
        if (aroma >= 4.5) return "fruity";
        if (sweet >= 4) return "sweet";
        if (umami >= 4) return "rich";
        return dry >= 4 ? "light" : "fruity";
    }

    private static String note(String style) {
        return switch (style) {
            case "fruity" -> "잔을 들면 멜론과 청사과 같은 향이 먼저 퍼지고, 입안에서는 은은한 단맛과 산미가 균형을 이룹니다. 끝맛은 맑고 깔끔하게 사라집니다.";
            case "sweet" -> "부드러운 쌀의 단맛이 먼저 느껴지고 둥근 질감이 이어집니다. 산미가 단맛을 받쳐 주어 무겁지 않게 마무리됩니다.";
            case "rich" -> "구운 쌀과 견과류를 떠올리게 하는 고소한 향, 입안을 채우는 감칠맛과 묵직한 바디가 특징입니다. 데우면 풍미가 더 살아납니다.";
            default -> "향은 차분하고 맛은 드라이합니다. 가벼운 산미와 함께 군더더기 없이 깔끔하게 끝나 음식 맛을 해치지 않습니다.";
        };
    }

    private static String[] keywords(String style) {
        return switch (style) {
            case "fruity" -> new String[] {"멜론", "청사과", "꽃향"};
            case "sweet" -> new String[] {"쌀의 단맛", "부드러움", "크림"};
            case "rich" -> new String[] {"감칠맛", "고소함", "묵직함"};
            default -> new String[] {"드라이", "깔끔함", "청량감"};
        };
    }

    private static String[] foods(String style) {
        return switch (style) {
            case "fruity" -> new String[] {"흰살생선 회", "카르파초", "니기리"};
            case "sweet" -> new String[] {"과일", "치즈", "디저트"};
            case "rich" -> new String[] {"생선구이", "참치 뱃살", "장어"};
            default -> new String[] {"초밥", "덴푸라", "조개구이"};
        };
    }

    private static String[] temps(String style) {
        return switch (style) {
            case "rich" -> new String[] {"상온", "따뜻하게"};
            case "light" -> new String[] {"차갑게", "상온"};
            default -> new String[] {"차갑게"};
        };
    }

    private static String story(String name, String brewery, String region) {
        return region + "의 " + brewery + "가 빚은 " + name + "입니다. 지역의 맑은 물과 쌀로 작은 탱크에서 천천히 발효시켜, "
                + "양조장이 지켜 온 맛을 한 병에 담았습니다. (가상의 예시 상품입니다)";
    }
}
