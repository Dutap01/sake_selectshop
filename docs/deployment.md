# 배포 가이드

## 구조

```
GitHub (main push) → GitHub Actions (.github/workflows/deploy.yml)
   └─ frontend: VITE_DEMO=1 npm run build → dist → Vercel CLI 로 프로덕션 배포

https://sake-tap.vercel.app   (Vercel 프로젝트 이름: sake-tap)
```

- 배포되는 것은 **프론트엔드(시연 모드)뿐**이다. 백엔드(Spring Boot · PostgreSQL)는 코드로만 올려 둔다.
- 시연 모드(`VITE_DEMO=1`)에서는 `src/api/client.ts` 가 `/api` 를 부르지 않고 `src/demo/server.ts`(백엔드 서비스 로직을 TS 로 옮긴 것)가 브라우저 안에서 답한다.
  - 예시 데이터: `src/demo/seed.json` — 개발 시드(가상 상품 30종 · 최근 60일 판매)를 실제 백엔드에서 뽑은 것. 판매 · 이력 시각은 연 시각 기준으로 옮겨진다.
  - 상품 사진: `public/demo-photos/` (시드 병 이미지).
  - 고친 내용은 그 브라우저의 localStorage 에만 저장된다. 관리자 계정 `admin@example.com` / `admin1234`, 직원 PIN `1234`.
  - CSV 가져오기 · 비밀번호 재설정 메일은 시연 모드에서 동작하지 않는다. 사진은 브라우저에서 줄여 localStorage 에 넣는다.
  - 백엔드 규칙(추천 · 집계 · 노출 상태 등)을 바꾸면 `src/demo/server.ts` 도 같이 맞춘다. `src/demo/server.test.ts` 가 주요 주소를 확인한다.
- 디자인가이드 · 화면명세서(`frontend/assets/design-system/*.html`)는 빌드 때 `dist/assets/design-system/` 로 복사되어 `/assets/design-system/화면명세서.html` 로 열린다.
- `frontend/vercel.json`: 없는 경로는 모두 `index.html` 로 돌려 SPA 라우팅 (`/s/{id}?c=코드` QR 주소 포함).

## 필요한 GitHub Secrets

| 이름 | 값 |
|---|---|
| `VERCEL_API` | Vercel 토큰 (Account Settings → Tokens) |
| `VERCEL_ID` | Vercel 팀 ID (Team Settings → General → Team ID) |

Vercel 프로젝트는 첫 배포 때 없으면 만들어진다 (Git 연결 없이 CLI 배포만 사용).

## 시연 데이터 다시 뽑기

백엔드 시드(`DevDataSeeder`)를 바꿨다면 개발 컨테이너에서 백엔드를 띄워 시드가 들어간 뒤 `setting-script/export_demo_seed.sh` 를 실행해 `seed.json` · `demo-photos/` 를 다시 만든다.

## 실제 운영으로 옮길 때 (백엔드 포함)

- `application-prod.yml` 의 환경변수(SPRING_DATASOURCE_* · ADMIN_EMAIL · ADMIN_PASSWORD · PUBLIC_BASE_URL · MAIL_*)를 채워 jar 를 실행한다.
- 직원 PIN 기본값은 `1234` — 환경설정에서 꼭 바꾼다. HTTPS 뒤에서는 `SESSION_COOKIE_SECURE=true`.
- QR 라벨은 접속한 주소(`{도메인}/s/{id}?c=코드`)로 만들어지므로 운영 도메인으로 접속한 관리자 화면에서 인쇄한다.

## 화면명세서 버튼 숨기기

고객 화면 하단 · 관리자 대시보드의 "화면명세서" 버튼은 빌드 환경변수 `VITE_SHOW_SPEC_LINK=false` 로 숨긴다.
