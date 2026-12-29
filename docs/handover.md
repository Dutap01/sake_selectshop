# 인수인계

## 한눈에

| 항목 | 위치 |
|---|---|
| 화면 기능 · 규칙 | `frontend/assets/design-system/화면명세서.html` — 캔버스: 맨 위 화면 가이드 + 화면마다 실제 화면(눌러 볼 수 있음) + 명세서 카드 (앱의 "화면명세서" 버튼) |
| 같은 내용 문서형 | `frontend/assets/design-system/명세서.html` |
| 모양 · 색 · 부품 | `frontend/assets/design-system/디자인가이드.html` |
| DB | `docs/db-schema.md` |
| 배포 · 백업 · 롤백 | `docs/deployment.md` |
| 브랜치 · 커밋 | `docs/branch-strategy.md` |

## 구조

```
backend/   Spring Boot 3 · Java 21 · jOOQ · Flyway
  controller/   REST API — CustomerController(고객, 로그인 없음) · Admin*Controller(/api/admin/**, 세션)
  service/      로직: VisibilityService(자동 SOLD OUT) · ModeService(모드 토큰 · QR) · ProductQueryService(목록 · 패싯 · 상세)
                RecommendService(+ recommend.json) · StockService(재고 이동) · SalesService(집계) · AdminProductService · CsvImportService …
  config/       SecurityConfig(관리자 세션 · CSRF) · SpaWebConfig(SPA 새로고침)
frontend/  React 19 · Vite · TS · Tailwind v4
  src/views/customer · views/admin   화면
  src/components/ui · layout · search · dashboard
  src/stores/modeStore   가격 모드 토큰(기기에 저장) · authStore
  assets/design-system/  디자인 시스템 원본 CSS · JS + 디자인가이드 · 화면명세서
```

## 개발 환경

```bash
./run_docker.sh                 # 개발 컨테이너 진입 (로컬 PostgreSQL 자동 시작)
cd backend && mvn spring-boot:run          # http://localhost:8080 (시드 데이터 자동)
cd frontend && npm install && npm run dev  # http://localhost:5173 (/api → 8080)
```

개발 기본 계정: 관리자 `admin@example.com` / `admin1234`, 직원 PIN `1234`.

## 자주 하는 작업

| 하고 싶은 것 | 어디를 |
|---|---|
| 추천 문항 · 가중치 바꾸기 | `backend/src/main/resources/recommend.json` (재시작) |
| 미결정 사항 기본값 바꾸기 | 관리자 환경설정(A-013) — 코드 기본값은 `SettingService.DEFAULTS` |
| 색 바꾸기 | `assets/design-system/css/common.css` 토큰 + `frontend/src/index.css @theme` (두 곳 같은 값) |
| 고객 배경 시안 전환 | 위 두 곳의 bg · page 그라데이션 (가이드: `<html data-sk-bg="59|89">`) |
| 상품 대량 등록 | 상품 관리 → CSV 양식 → CSV 가져오기 |
| DB 칼럼 추가 | `docs/db-schema.md` "스키마 바꾸는 방법" |
| 화면명세서 · 디자인가이드 고치기 | 내용 `js/spec.js` · `guide.js`, 캔버스 배치 · 화면 주소 `js/canvas.js` (ROUTES), 조각 `parts.js`, 부품 CSS `main.css`, 캔버스 CSS `style.css` 의 cv- |

## 테스트

```bash
cd backend && mvn test          # 단위 + API 통합 (sake_select_test DB, 시드 위에서 @Transactional)
cd frontend && npm run build && npm test
```

## 남은 작업

`docs/v1-plan.md` "남은 일" 참고.

## 소스 · 배포 소유권 이전

1. GitHub 저장소: Settings → General → Transfer ownership 또는 받는 쪽을 Collaborator(Admin)로 추가.
2. 배포: 받는 쪽 Vercel 토큰 · 팀 ID 를 저장소 Secrets(`VERCEL_API` · `VERCEL_ID`)에 넣는다 (`docs/deployment.md`).
3. 실제 운영(백엔드 포함)으로 옮길 때는 관리자 비밀번호 · 직원 PIN 을 바꾸고, 도메인 · 메일(SMTP) 계정 명의를 넘긴다.
