# DB 구조 요약

PostgreSQL 16 · 스키마는 Flyway SQL(`backend/src/main/resources/db/migration/`)이 원본이고, 빌드할 때 이 스키마에서 jOOQ 코드(`target/generated-sources/jooq`, git 에 올리지 않음)를 만든다.

| 파일 | 내용 |
|---|---|
| `V1__init.sql` | 전체 테이블 · enum |
| `V2__base_master.sql` | 기본 마스터 (지역 · 종류 · 사용쌀 · 태그) — 운영에도 들어감 |

양조장 · 수입사 · 상품은 운영에서는 CSV 가져오기(A-003), 개발에서는 `DevDataSeeder`(가상 상품 30종 + 판매 기록 + 병 그림 사진, `app.seed.enabled=true` 일 때만)로 넣는다.

## enum

| 이름 | 값 |
|---|---|
| `sale_status` | `ON_SALE` 판매중 · `SOLD_OUT` · `RESTOCK_SOON` 재입고 예정 · `SEASON_END` 시즌 종료 · `HIDDEN` 비노출 |
| `price_mode` | `DINE` 매장가 · `RETAIL` 소매가 (서버 안에서만. 고객 화면에는 불투명 토큰) |
| `stock_reason` | `SALE` 판매 · `RESTOCK` 입고 · `DAMAGE` 파손 · `TASTING` 시음 · `ADJUST` 조정 |
| `tag_group` | `STYLE` · `PAIRING` · `TARGET` · `SEASON` · `ETC` |

## 테이블

| 테이블 | 설명 |
|---|---|
| `sake` | 상품. `slug`(첫 저장 때 한 번, 변경 불가) · 두 가격(`dine_price` · `retail_price`, 한쪽 이상) · `stock` · `status`(운영자가 고른 값) · `restock_date` · `gift_box` · `staff_pick` · 설명 · 키워드 · 음식 · 온도(text[]) |
| `sake_taste` | 맛 6축 (1~5, 0.5 단위). 행이 없으면 "맛점수 없는 상품" |
| `sake_photo` | 사진 최대 5장, `is_main` 대표 1장. 파일은 `app.upload-dir` (배포: 볼륨 `sake_select-uploads`) |
| `tag` · `sake_tag` | 추천 태그. `visible` = 고객 칩 노출, `active=false` = 숨김(사용 중이라 삭제 못 함) |
| `region` · `brewery` · `sake_type` · `importer` · `rice` | 마스터. `active=false` = 숨김. 양조장 → 지역 연결 |
| `stock_movement` | 재고 이동. 판매(SALE)는 `unit_price` · `price_mode` 를 함께 저장. 판매량 · 매출은 SALE 만 집계 |
| `qr_code` | QR 코드 ↔ (상품, 가격 모드). 재발급하면 이전 코드 `revoked` → 기본 모드 |
| `setting` | key/value 설정 (A-013). 기본값은 `SettingService.DEFAULTS` |
| `admin_account` | 관리자 1행 (`id = 1` 고정). 실패 횟수 · 잠금 · 재설정 토큰 |
| `change_log` | 변경 이력 (기기 = 관리자 / 시스템). 90일 지나면 지움 |
| `reco_log` | 추천 실행 로그 (응답 조합 · 결과 · 상세 클릭 · 기기 종류. 개인정보 없음) — 확장(A-012) 대비 |

## 계산값 (DB 에 저장하지 않음)

- **고객 노출 상태**: `status = ON_SALE AND stock <= 0` → SOLD OUT (`VisibilityService`). 운영자가 고른 `status` 는 그대로.
- **현재 모드 가격**: 요청 헤더 `X-Sake-Pm`(토큰) → 모드 → 가격 1개 (`ModeService`, `Card`).

## 스키마 바꾸는 방법

1. 이미 적용된 `V1` · `V2` 는 고치지 않는다. 새 파일 `V3__무엇을_바꾸는지.sql` 을 만든다.
2. 개발 컨테이너에서 `cd backend && mvn compile` → 개발 DB 에 마이그레이션 + jOOQ 코드 다시 생성.
3. 테스트 DB(`sake_select_test`)는 앱 테스트가 시작할 때 Flyway 가 자동 적용.
4. 개발 중에 V1 자체를 고쳐야 하면 `pg_local reset` 으로 개발 DB 를 지우고 다시 만든다.
5. 배포하면 앱이 시작할 때 Flyway 가 운영 DB 에 새 버전만 적용한다.
