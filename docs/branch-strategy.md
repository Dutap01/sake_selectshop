# 브랜치 전략 · 커밋 메시지

## 브랜치

| 브랜치 | 쓰임 |
|---|---|
| `main` | 배포. 여기에 push 되면 GitHub Actions 가 프론트엔드(시연 모드)를 Vercel 에 바로 배포한다 (`.github/workflows/deploy.yml`) |
| `feature/작업이름` | 기능 · 수정 작업. `main` 에서 따서 Pull Request 로 합친다 |
| `hotfix/작업이름` | 운영 긴급 수정. 같은 방식 |

- `main` 에 직접 push 하지 않는다 (PR 로만).
- PR 전에: `cd backend && mvn test`, `cd frontend && npm run build && npm test` 가 통과해야 한다.

## 커밋 메시지 (한국어)

```
무엇을 했는지 한 줄 (50자 안팎)

왜 · 어떻게 (필요할 때만). 화면 ID(C-004, A-003)를 적으면 찾기 쉽다.
```

예) `상품 관리: 재고를 줄일 때 판매 모드(매장가 · 소매가)를 고르게 함 (A-003)`
