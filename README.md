# 사케 셀렉트

**도메인: https://sake-tap.vercel.app** (시연 모드 — 백엔드 없이 브라우저 안의 예시 데이터로 동작)

오마카세 매장용 사케 셀렉트숍 — 매장 iPad 에서 손님이 사케를 찾고 추천받고, 진열대 · 테이블 QR 로 휴대폰에서 상세를 보는 웹 앱과 관리자 화면.

- **화면명세서** · **디자인가이드**: `frontend/assets/design-system/` (앱 실행 후 `/assets/design-system/화면명세서.html`)
- 문서: [`docs/`](docs/) — 배포 · 브랜치 · 인수인계 · V1 계획 · DB 구조

## 실행

```bash
# 개발 (Docker 개발 컨테이너)
./run_docker.sh
cd backend && mvn spring-boot:run           # :8080
cd frontend && npm install && npm run dev   # :5173
```

시연 모드로 띄우기 (백엔드 없이): `cd frontend && VITE_DEMO=1 npm run dev`
— 관리자 화면도 같은 계정으로 들어가지고, 고친 내용은 그 브라우저(localStorage)에만 남는다.

개발 기본 계정: 관리자 `admin@example.com` / `admin1234`, 직원 PIN `1234`. 상품 · 양조장 · 가격 시드는 모두 가상의 예시.

## 기술

Java 21 · Spring Boot 3 · jOOQ · Flyway · PostgreSQL 16 / React 19 · Vite · TypeScript · Tailwind CSS v4 · TanStack Query · Zustand · recharts / Docker · GitHub Actions · Vercel
