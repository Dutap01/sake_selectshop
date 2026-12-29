-- 사케 셀렉트 V1 스키마
-- 원칙: 상품 · 마스터는 실제 삭제하지 않는다(상태 · 숨김으로). 재고 변경은 모두 stock_movement 에 남긴다.

CREATE TYPE sale_status AS ENUM ('ON_SALE', 'SOLD_OUT', 'RESTOCK_SOON', 'SEASON_END', 'HIDDEN');
CREATE TYPE price_mode AS ENUM ('DINE', 'RETAIL');
CREATE TYPE stock_reason AS ENUM ('SALE', 'RESTOCK', 'DAMAGE', 'TASTING', 'ADJUST');
CREATE TYPE tag_group AS ENUM ('STYLE', 'PAIRING', 'TARGET', 'SEASON', 'ETC');

-- ---------- 마스터 ----------
-- 지역: 현(県) 단위, province = 지방 그룹(도호쿠 · 간사이 …)
CREATE TABLE region (
    id          BIGSERIAL PRIMARY KEY,
    name        VARCHAR(40)  NOT NULL UNIQUE,
    province    VARCHAR(40)  NOT NULL,
    sort_order  INT          NOT NULL DEFAULT 0,
    active      BOOLEAN      NOT NULL DEFAULT TRUE
);

CREATE TABLE brewery (
    id          BIGSERIAL PRIMARY KEY,
    name        VARCHAR(80)  NOT NULL UNIQUE,
    name_ja     VARCHAR(80),
    region_id   BIGINT       NOT NULL REFERENCES region(id),
    sort_order  INT          NOT NULL DEFAULT 0,
    active      BOOLEAN      NOT NULL DEFAULT TRUE
);

CREATE TABLE sake_type (
    id          BIGSERIAL PRIMARY KEY,
    name        VARCHAR(40)  NOT NULL UNIQUE,
    sort_order  INT          NOT NULL DEFAULT 0,
    active      BOOLEAN      NOT NULL DEFAULT TRUE
);

CREATE TABLE importer (
    id          BIGSERIAL PRIMARY KEY,
    name        VARCHAR(80)  NOT NULL UNIQUE,
    sort_order  INT          NOT NULL DEFAULT 0,
    active      BOOLEAN      NOT NULL DEFAULT TRUE
);

CREATE TABLE rice (
    id          BIGSERIAL PRIMARY KEY,
    name        VARCHAR(40)  NOT NULL UNIQUE,
    sort_order  INT          NOT NULL DEFAULT 0,
    active      BOOLEAN      NOT NULL DEFAULT TRUE
);

-- 태그: visible = 고객 화면 칩 노출, active = false 면 숨김(사용 중이라 삭제 못 한 태그)
CREATE TABLE tag (
    id          BIGSERIAL PRIMARY KEY,
    name        VARCHAR(40)  NOT NULL UNIQUE,
    grp         tag_group    NOT NULL,
    visible     BOOLEAN      NOT NULL DEFAULT TRUE,
    sort_order  INT          NOT NULL DEFAULT 0,
    active      BOOLEAN      NOT NULL DEFAULT TRUE
);

-- ---------- 상품 ----------
CREATE TABLE sake (
    id               BIGSERIAL PRIMARY KEY,
    slug             VARCHAR(120) NOT NULL UNIQUE,          -- 첫 저장 때 만들고 바꾸지 않는다
    name             VARCHAR(120) NOT NULL,
    name_ja          VARCHAR(120),
    brewery_id       BIGINT REFERENCES brewery(id),
    region_id        BIGINT REFERENCES region(id),
    type_id          BIGINT REFERENCES sake_type(id),
    importer_id      BIGINT REFERENCES importer(id),
    rice_id          BIGINT REFERENCES rice(id),
    polishing_ratio  NUMERIC(4,1),                          -- 정미율 %
    abv              NUMERIC(4,1),                          -- 알코올 도수 %
    volume_ml        INT,
    smv              NUMERIC(4,1),                          -- 일본주도
    acidity          NUMERIC(3,1),                          -- 산도
    tagline          VARCHAR(40),                           -- 한 줄 문구 (추천 결과 설명)
    description      TEXT,                                  -- 상세설명 (이야기)
    tasting_note     TEXT,
    tasting_keywords TEXT[]       NOT NULL DEFAULT '{}',
    food_pairing     TEXT[]       NOT NULL DEFAULT '{}',    -- 어울리는 음식
    serve_temps      TEXT[]       NOT NULL DEFAULT '{}',    -- 차갑게 · 상온 · 따뜻하게
    dine_price       INT CHECK (dine_price IS NULL OR dine_price >= 0),     -- 매장가 (원)
    retail_price     INT CHECK (retail_price IS NULL OR retail_price >= 0), -- 소매가 (원)
    stock            INT          NOT NULL DEFAULT 0,       -- 병 단위. stock_movement 합계와 같게 유지
    status           sale_status  NOT NULL DEFAULT 'HIDDEN',-- 운영자가 고른 상태 (고객 노출 상태는 계산값)
    restock_date     DATE,
    gift_box         BOOLEAN      NOT NULL DEFAULT FALSE,
    staff_pick       BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX sake_status_idx ON sake(status);

-- 맛 6축 (1~5, 0.5 단위). 행이 없으면 "맛점수 없는 상품"
CREATE TABLE sake_taste (
    sake_id  BIGINT PRIMARY KEY REFERENCES sake(id),
    sweet    NUMERIC(2,1) NOT NULL CHECK (sweet  BETWEEN 1 AND 5),
    dry      NUMERIC(2,1) NOT NULL CHECK (dry    BETWEEN 1 AND 5),
    acid     NUMERIC(2,1) NOT NULL CHECK (acid   BETWEEN 1 AND 5),
    umami    NUMERIC(2,1) NOT NULL CHECK (umami  BETWEEN 1 AND 5),
    body     NUMERIC(2,1) NOT NULL CHECK (body   BETWEEN 1 AND 5),
    aroma    NUMERIC(2,1) NOT NULL CHECK (aroma  BETWEEN 1 AND 5)
);

-- 사진 최대 5장, is_main = 대표 1장. file_name 은 업로드 폴더 안의 파일 이름
CREATE TABLE sake_photo (
    id          BIGSERIAL PRIMARY KEY,
    sake_id     BIGINT       NOT NULL REFERENCES sake(id),
    file_name   VARCHAR(200) NOT NULL,
    sort_order  INT          NOT NULL DEFAULT 0,
    is_main     BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX sake_photo_sake_idx ON sake_photo(sake_id);

CREATE TABLE sake_tag (
    sake_id  BIGINT NOT NULL REFERENCES sake(id),
    tag_id   BIGINT NOT NULL REFERENCES tag(id),
    PRIMARY KEY (sake_id, tag_id)
);

-- ---------- 재고 · 판매 ----------
-- 판매량 · 매출은 reason = SALE 만 집계. 매출 = -delta × unit_price (판매 시점 가격과 모드를 함께 저장)
CREATE TABLE stock_movement (
    id          BIGSERIAL PRIMARY KEY,
    sake_id     BIGINT       NOT NULL REFERENCES sake(id),
    delta       INT          NOT NULL,
    reason      stock_reason NOT NULL,
    unit_price  INT,
    price_mode  price_mode,
    device      VARCHAR(40),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX stock_movement_created_idx ON stock_movement(created_at);
CREATE INDEX stock_movement_sake_idx ON stock_movement(sake_id);

-- ---------- QR ----------
-- code ↔ (상품, 가격 모드). 모드는 서버에만 있다. 재발급하면 이전 코드는 revoked → 기본 모드로 처리
CREATE TABLE qr_code (
    code        VARCHAR(16)  PRIMARY KEY,
    sake_id     BIGINT       NOT NULL REFERENCES sake(id),
    price_mode  price_mode   NOT NULL,
    revoked     BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX qr_code_active_uq ON qr_code(sake_id, price_mode) WHERE NOT revoked;

-- ---------- 설정 · 계정 ----------
CREATE TABLE setting (
    key         VARCHAR(60)  PRIMARY KEY,
    value       TEXT         NOT NULL,
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- 관리자 계정은 1개만
CREATE TABLE admin_account (
    id               SMALLINT     PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    email            VARCHAR(120) NOT NULL,
    password_hash    VARCHAR(200) NOT NULL,
    failed_count     INT          NOT NULL DEFAULT 0,
    locked_until     TIMESTAMPTZ,
    reset_token      VARCHAR(80),
    reset_expires_at TIMESTAMPTZ,
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- ---------- 이력 ----------
-- 변경 이력 (90일 보관). device: admin / system(자동 SOLD OUT 등)
CREATE TABLE change_log (
    id          BIGSERIAL PRIMARY KEY,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    device      VARCHAR(40)  NOT NULL,
    sake_id     BIGINT       REFERENCES sake(id),
    field       VARCHAR(40)  NOT NULL,
    before_value TEXT,
    after_value  TEXT
);
CREATE INDEX change_log_created_idx ON change_log(created_at);

-- 추천 실행 로그 (확장 대비, 개인정보 없음)
CREATE TABLE reco_log (
    id               BIGSERIAL PRIMARY KEY,
    flow             VARCHAR(20)  NOT NULL,
    answers          JSONB        NOT NULL,
    result_ids       BIGINT[]     NOT NULL DEFAULT '{}',
    clicked_sake_id  BIGINT,
    device_type      VARCHAR(20),
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT now()
);
