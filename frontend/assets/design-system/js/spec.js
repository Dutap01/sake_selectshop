/* ==========================================================================
   spec.js — 화면명세서 내용 (window.SPEC · window.GUIDE)
   - 화면명세서.html(캔버스)은 canvas.js 가 window.SPEC 으로 그린다 : 맨 위 화면 가이드 + 화면마다 실제 화면 + 명세서 카드
   - window.GUIDE 는 같은 내용을 ui.js 문서 틀로 그릴 때 쓴다 (디자인가이드와 같은 형식)
   - 화면 하나 = 항목 하나 { id: "c-home" … } — 디자인가이드의 "쓰는 화면" 링크가 #/c-home 으로 들어온다
   - 예시 두 가지 : 1) 화면 모양 — main.css 클래스로 그린 기획 화면 (기기 폭 iframe)
                    2) 실제 화면 — 실행 중인 앱 주소(live)를 같은 폭으로 띄움 (서버가 켜져 있어야 보임)
   - 서버 상태 · 추천 문항 · 상세 예시 주소는 고객 API 에서 실시간으로 읽는다
   ========================================================================== */
(function () {
  const P = window.SKP;
  const ic = (n, c = "") => window.SK.ic(n, c);
  const S = P.SAKES;
  const table = (head, rows) => `<table class="gd-table"><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</table>`;
  const ul = (list) => `<ul style="display:grid;gap:.6rem;list-style:disc;padding-left:2rem;font-size:1.4rem;line-height:1.6;color:var(--gd-fg-2)">${list.map((x) => `<li>${x}</li>`).join("")}</ul>`;
  const note = (t, warn) => `<div class="gd-note ${warn ? "gd-note--warn" : ""}">${t}</div>`;
  const rules = (list) => `<div class="gd-rules">${list.map(([ok, t, d]) => `<div class="gd-rule gd-rule--${ok ? "ok" : "no"}"><b>${ic(ok ? "check" : "close", "sk-ic--sm")}${t}</b>${d || ""}</div>`).join("")}</div>`;

  /* 실시간 값 (고객 API) */
  const live = { up: null, store: "", mode: "", detail: "/", flows: null };
  async function load() {
    const get = (u) => fetch(u, { headers: { Accept: "application/json", "X-Sake-Device": "kiosk" } }).then((r) => (r.ok ? r.json() : Promise.reject(r.status)));
    try {
      const boot = await get("/api/boot");
      live.up = true; live.store = boot.storeName; live.mode = boot.mode.label;
      const list = await get("/api/products");
      const first = list.items.find((s) => s.state === "ON_SALE") || list.items[0];
      if (first) live.detail = "/sake/" + encodeURIComponent(first.slug);
      live.flows = await get("/api/recommend/flows");
    } catch (e) {
      live.up = false;
    }
    if (window.GUIDE_UI) window.GUIDE_UI.render();
    if (window.SPEC_ONLOAD) window.SPEC_ONLOAD(live);
  }
  const status = () => live.up === null ? note("서버 확인 중…") : live.up
    ? note(`<b>서버 연결됨</b> · ${live.store} · 이 기기의 현재 모드: <b>${live.mode}</b> — 아래 "실제 화면"은 지금 실행 중인 앱입니다.`)
    : note("<b>서버에 연결할 수 없습니다.</b> \"실제 화면\" · 실시간 문항은 앱을 실행한 뒤 보입니다 (run_docker.sh → mvn spring-boot:run · npm run dev). 기획 화면 모양은 그대로 볼 수 있어요.", true);

  /* 화면 항목 만들기 */
  const screen = (o) => ({
    icon: o.icon || "box",
    short: o.short,
    desc: `<b>${o.path}</b>${o.phase ? ` · <code>${o.phase}</code>` : ""}<br>${o.desc || ""}`,
    id: o.id, title: `${o.no} ${o.name}`,
    render: () => `<h2 class="gd-h2">기능</h2>${ul(o.features)}${o.rules ? `<h2 class="gd-h2">규칙</h2>${ul(o.rules)}` : ""}${o.api ? `<h2 class="gd-h2">연결 API</h2>${table(["메서드 · 주소", "설명"], o.api)}` : ""}${o.extra ? o.extra() : ""}${o.examples && o.examples.some((x) => x.live) ? `<h2 class="gd-h2">화면</h2>${status()}` : ""}`,
    examples: o.examples || [],
    screens: o.guide,
    specHead: ["디자인가이드 부품", "앱 컴포넌트", "비고"],
    spec: o.parts,
  });
  const liveEx = (route, frame = "ipad", h = 800, title = "실제 화면") => ({ title, frame, frameH: h, live: route });

  const G = (window.GUIDE = {});
  G.name = "사케 셀렉트 명세서";
  G.searchHint = "찾기 (예: C-004, 상품 관리)";
  G.intro = "화면별 기능 · 규칙 · 경로 · 연결 API. 화면명세서(캔버스)와 같은 내용을 문서로 정리했습니다 — 화면을 한 판에 펼쳐 눌러 보려면 <a href=\"화면명세서.html\"><b>화면명세서</b></a>. 각 화면에는 <b>기획 화면 모양</b>과 <b>실제 화면</b>을 함께 둡니다. 부품 모양 · 색은 <a href=\"디자인가이드.html\" target=\"_blank\"><b>디자인가이드</b></a>에서. 상품명 · 양조장 · 가격은 모두 가상의 예시입니다.";

  G.groups = [
    /* ═══════════ 개요 · 규칙 ═══════════ */
    { title: "공통 규칙", items: [
      { id: "overview", title: "프로젝트 개요", icon: "home", short: "1장 · 사용처 · 사람 · 기술",
        render: () => status() + table(["항목", "내용"], [["사용처", "오마카세 매장. 매장 iPad(가로 1280)에서 손님이 직접 사케를 찾고 추천받음. 진열대 · 테이블 QR 로 손님 휴대폰에서 상품 상세를 봄"], ["손님", "로그인 · 회원가입 없음 (오프라인 매장 전용)"], ["직원", "관리자 화면에 들어가지 않음. 고객 화면 하단 \"직원 모드\"(PIN)로 기기의 가격 모드만 바꿈"], ["관리자", "계정 1개, 권한 구분 없음"], ["상품 수", "초기 150~200종 (CSV 가져오기)"], ["핵심 기능", "설문형 추천(취향 · 음식 · 선물), 분류 탭, 조건 검색(맛 6축 슬라이더 + 분류 칩), 상품 상세, 매장가/소매가 이중 가격, 자동 SOLD OUT, 재고 · 판매 관리, 판매 현황"], ["백엔드", "Java 21 · Spring Boot 3 (Maven) · jOOQ · Flyway · PostgreSQL 16"], ["프론트엔드", "React 19 · Vite · TypeScript · Tailwind CSS v4 · TanStack Query · Zustand · React Router · recharts"], ["배포", "GitHub Actions (main push) → Vercel — 프론트엔드만 시연 모드(브라우저 안 예시 데이터)로. 백엔드는 코드만"]]) + `<h2 class="gd-h2">화면 한눈에</h2><div class="gd-screens">${[...CUSTOMER, ...ADMIN].map((s) => `<a href="#/${s.id}"><b>${s.no}</b>${s.name}</a>`).join("")}</div>` },
      { id: "rule-status", title: "판매상태 5종 · 고객 노출", icon: "alert", short: "5-1 · 자동 SOLD OUT",
        desc: "DB 삭제 기능 없음. 상태로 노출만 바꾼다. 고객에게 보이는 상태는 계산값 (backend service/VisibilityService).",
        render: () => table(["상태", "목록 · 검색", "상세 (URL · QR)", "추천"], [[P.pill("판매중"), "노출", "노출, 현재 모드 가격 1개", "대상"], [P.pill("SOLD OUT"), "맨 뒤 + 흐림 + \"SOLD OUT\" 배지 (설정으로 숨김 가능)", "배지 + 가격 취소선 + 안내 + 비슷한 사케", "제외"], [P.pill("재입고 예정"), "노출 + \"재입고 예정 12/5\" 배지", "노출 + 예정일", "제외"], [P.pill("시즌 종료"), "숨김", "\"이번 시즌 판매가 끝났습니다\" + 비슷한 사케", "제외"], [P.pill("비노출"), "숨김", "\"현재 안내하지 않는 상품\"", "제외"]]).replace('class="gd-table"', 'class="gd-table sk-admin" style="background:#fff"') + `<h2 class="gd-h2">자동 SOLD OUT</h2>` + rules([[1, "판매중 AND 재고 ≤ 0 → SOLD OUT", "재고가 1 이상이 되면 자동으로 판매중. 운영자가 고른 상태값 자체는 바꾸지 않는다"], [1, "배지 우선순위", "SOLD OUT → 재입고 예정 → 계절 한정/한정"], [1, "시스템 변경도 이력에", "재고가 0 을 넘나들면 \"고객 노출 상태\" 변경을 변경 이력(시스템)으로"], [0, "상품 · 마스터 실제 삭제", "상태 · 숨김으로만 (마스터는 사용 상품 0개일 때만 삭제)"]]) },
      { id: "rule-price", title: "가격 모드 · 기기별 결정", icon: "tag", short: "5-2 · 5-3 · 서버가 1개만",
        render: () => `<h2 class="gd-h2">매장가 / 소매가</h2>` + ul(["상품마다 <b>매장가</b>(식사와 함께) · <b>소매가</b>(병 구매 · 테이크아웃) 둘 다 저장 — 한쪽 이상 필수, 원 단위 정수", "손님 화면에는 현재 모드 가격 하나만. <b>서버가 모드에 맞는 가격 하나만 응답</b> (개발자 도구로도 다른 가격이 안 보임)", "현재 모드 가격이 비어 있으면 \"가격 문의\", 추천 대상에서 제외", "가격대 필터 · 조건 검색 가격대 · 추천 예산 · 정렬은 모두 현재 모드 가격 기준"]) + `<h2 class="gd-h2">기기별 모드</h2>` + table(["기기", "정하는 방법", "없으면"], [["매장 iPad", "직원 모드(C-010)에서 고른 모드를 기기에 저장 (새로고침해도 유지)", "관리자 기본값 (A-013 · 기본 매장가)"], ["손님 휴대폰", "QR 자리마다 주소가 다름 <code>/s/{id}?c={코드}</code> — 진열대 QR → 소매가, 테이블 QR → 매장가. 그 브라우저에 저장, 다른 QR 을 찍으면 새 QR 의 모드로", "관리자 기본값 (A-013 · 권장 소매가)"], ["재발급된 예전 QR", "코드가 폐기됨", "관리자 기본값"]]) + rules([[1, "모드는 불투명 토큰으로", "요청 헤더 X-Sake-Pm. 코드 ↔ 모드 매핑은 서버에만"], [0, "주소 · 응답에 dine / retail", "고객 화면 주소 · 응답 어디에도 드러나지 않게"]]) },
      { id: "rule-staff", title: "직원 모드 · 재고 · 판매 기록", icon: "lock", short: "5-4 · 5-5",
        render: () => `<h2 class="gd-h2">직원 모드 (C-010)</h2>` + ul(["진입: 모든 고객 화면 하단 바의 골드 테두리 \"직원 모드\" 버튼(자물쇠). 로고는 홈 이동용이라 진입점이 아님", "PIN 4자리 (A-013 에서 설정, 개발 기본값 1234). 5회 틀리면 1분 잠금 (서버 판단)", "모드 선택: 매장 식사 / 병 구매·테이크아웃 → 안내 띠 + 모든 가격 · 가격대 필터 · 하단 문구 갱신", "선택 기능: 90초 무입력 시 홈으로 자동 초기화 (설정)", "휴대폰 화면에는 보이지 않음 (매장 iPad 에서만)"]) + `<h2 class="gd-h2">재고 · 판매 기록</h2>` + ul(["재고 변경은 <code>stock_movement</code> 로 남김 — 사유 SALE(판매) · RESTOCK(입고) · DAMAGE(파손) · TASTING(시음) · ADJUST(조정)", "판매량 · 매출은 SALE 만 집계. 매출 = 판매 수량 × 판매 시점 가격 (가격과 모드를 함께 저장)", "POS 연동 없음 — 집계 쿼리는 service/SalesService 한 곳에 (나중에 대체 가능)"]) },
      { id: "rule-reco", title: "추천 로직 (설문형, AI 없음)", icon: "sparkle", short: "6장 · recommend.json",
        desc: "질문 · 선택지 · 가중치는 <code>backend/src/main/resources/recommend.json</code>. 관리자 편집 화면(A-009)은 확장 범위 — 같은 JSON 구조를 쓴다.",
        render: () => `<h2 class="gd-h2">문항 (서버 실시간)</h2>${live.flows ? `<div class="gd-grid">${live.flows.map((f) => `<div class="gd-card" style="padding:1.6rem;align-content:start"><b style="font-size:1.5rem">${f.title}</b><span style="font-size:1.2rem;color:var(--gd-fg-3)">/find/${f.key} · ${f.label}</span><ol style="list-style:decimal;padding-left:1.8rem;margin-top:.8rem;display:grid;gap:.6rem;font-size:1.3rem">${f.questions.map((q) => `<li><b>${q.title}</b><br><span style="color:var(--gd-fg-2)">${q.options.map((o) => o.label).join(" · ")} · 잘 모르겠어요</span></li>`).join("")}</ol></div>`).join("")}</div>` : status()}
          <h2 class="gd-h2">맛 스타일 → 목표 벡터</h2>${table(["선택지", "단맛 · 드라이 · 산미 · 감칠맛 · 바디 · 향"], [["가볍고 깔끔", "2, 4, 3, 2, 2, 2"], ["화사한 과일향", "3, 3, 3, 2, 2, 5"], ["부드럽고 달콤", "4, 2, 2, 3, 3, 3"], ["진하고 감칠맛", "2, 3, 3, 5, 5, 2"]])}
          <h2 class="gd-h2">계산</h2>${table(["단계", "규칙"], [["거르기", "판매중 · 재고 &gt; 0 · 현재 모드 가격이 예산 구간 안 · (선물에서 기프트박스 선택 시) gift_box"], ["맛유사도", "1 − Σ wᵢ·|목표ᵢ − 상품ᵢ| / (4·Σ wᵢ)  ·  \"잘 모르겠어요\" = 그 문항 가중치 0"], ["태그점수", "일치 태그 수 / 요구 태그 수 (요구 없음 0.5)"], ["총점", "0.6·맛유사도 + 0.3·태그점수 + 보너스 (선물 0.4 / 0.5)"], ["보너스", "직원 추천 +0.05 · 입문자×입문 태그 +0.05 · 애호가×한정/계절 +0.05"], ["정렬 · 다양성", "같은 양조장 최대 2종, 가격대 다른 상품 1종 이상. 1위 ≥ 0.6 이면 5개, 아니면 3개"], ["부족할 때", "예산 ±20% → 스타일 조건 제거 → 직원 추천순, \"조건을 조금 넓혀 찾았어요\""]])}` },
      { id: "rule-search", title: "조건 검색 규칙", icon: "search", short: "7장 · 패싯 · URL 동기화",
        render: () => ul(["맛 6축: 선 위 점 5개를 눌러 1~5단계, 골드 동그라미가 이동. 같은 점 다시 누르면 해제. 선택 단계 <b>±1 범위</b>. \"맛 초기화\"는 맛만 해제", "분류 칩: 가격대(3만 미만 / 3~5만 / 5~10만 / 10만 이상, 현재 모드 가격) · 지역 · 종류 · 양조장 · 계절·한정. 다중 선택 — <b>같은 분류 OR, 분류끼리 AND</b>", "각 칩에 결과 수. 결과가 0개가 되는 칩은 숨기고, 0개가 되는 맛 단계는 잠근다 (서버 패싯 계산)", "이름으로 찾기: 한글명 · 일본어명 · 양조장 부분 일치, 개수에도 반영", "하단: 전체 초기화 / \"n개 사케 보기\"(실시간) → 닫히고 목록으로", "적용 후: 목록 제목 \"조건 검색 결과\", 조건 칩 [향 4단계 ×]로 하나씩 해제, 조건 바꾸기 / 모두 지우기. 상단 탭을 누르면 조건 해제", "URL 동기화 <code>?q=&amp;taste=1:4,5:4&amp;region=&amp;price=</code>"]) },
    ] },
  ];

  /* ═══════════ 고객 화면 ═══════════ */
  const CUSTOMER = [
    { id: "c-home", no: "C-001", name: "홈", icon: "home", path: "/", short: "첫 화면 · 사케 찾기 3종 · 계절 한정 · 목록",
      features: ["상단 바: 로고(→ 맨 위) · 추천받기 · 탭 5개(전체 사케 · 지역 · 양조장 · 종류 · 계절·한정) · 조건 검색 — 스크롤해도 고정", "첫 화면 문구: 골드 영문 라벨 + 명조 큰 제목 (A-013 에서 수정) + 대표 병 이미지", "사케 찾기 3종 (취향 / 음식 / 선물) — 가는 선으로 구분, hover 밝은 갈색", "아래로 이번 계절 · 한정 4종 → 전체 사케 목록 → 하단 바 (매장명 · 모드 문구 · 화면명세서 · 직원 모드)"],
      rules: ["모바일(600px 이하): 상단 바 1줄 로고 + 2줄 가로 스크롤 메뉴, 대표 병 이미지 숨김, 사케 찾기 카드 대신 골드 테두리 [사케 추천받기 →] 버튼 1개 → /find", "매장 iPad 자동 초기화(설정): N초 무입력 → 홈"],
      api: [["GET /api/boot", "매장명 · 첫 화면 문구 · 모드 문구 · 사진 칸 배경 · 자동 초기화"], ["GET /api/recommend/flows", "사케 찾기 3종 문구"], ["GET /api/products?tab=limit", "이번 계절 · 한정"]],
      parts: [["sk-head · sk-hero · sk-finder", "CustomerShell · HomeView", ""], ["sk-card · sk-cards", "SakeCard", ""], ["sk-foot", "CustomerShell 하단 바", "직원 모드는 iPad 만"]],
      guide: [["매장 틀", "홈 · 상단 바", "home"], ["사케 부품", "상품 카드", "card"]],
      examples: [{ title: "기획 화면 — iPad 1280", frame: "ipad", frameH: 1500, html: () => P.head("", { search: P.search() }) + P.hero() + P.finder() + P.section("SEASONAL · LIMITED", "이번 계절 · 한정", "", P.cards(S.slice(0, 4)), { more: "전체 보기" }) + `<div style="height:5.6rem"></div>` + P.foot() }, { title: "기획 화면 — 휴대폰 390", frame: "phone", frameH: 1100, html: () => P.head("") + P.hero() + P.section("SEASONAL · LIMITED", "이번 계절 · 한정", "", P.cards(S.slice(0, 2)), { more: "전체" }) }, liveEx("/"), liveEx("/", "phone", 844, "실제 화면 — 휴대폰")] },
    { id: "c-list", no: "C-002", name: "목록 · 분류 탭", icon: "grid", path: "/#all?tab=all|region|brewery|type|limit&f=", short: "탭 → 칩 한 줄 → 카드",
      features: ["탭을 누르면 목록으로 내려가며 골드 밑줄. 제목 + 건수", "탭에 맞는 칩 한 줄 (하나만 선택, 골드 바탕). 전체 탭 = 맛 스타일 칩 (맛 점수로 자동 분류)", "상품 카드: 아이보리 사진 칸 + 분류 · 지역, 명조 이름, 일본어명, 양조장, 골드 가격", "SOLD OUT: 맨 뒤 + 흐림 + 배지 (설정으로 숨김)"],
      rules: ["카드 4열(iPad) / 2열(모바일)", "탭 · 칩에는 \"사용\" 상태 + 노출 상품 1개 이상인 마스터만", "로딩(스켈레톤) · 빈 상태 · 오류"],
      api: [["GET /api/products?tab=&f=", "목록 + 탭 칩 개수"]],
      parts: [["sk-tabs · sk-chips --single", "CustomerShell 탭 · ListView", ""], ["sk-card", "SakeCard", ""]],
      guide: [["기본 부품", "칩", "chip"], ["기본 부품", "탭", "tabs"]],
      examples: [{ title: "기획 화면 — iPad", frame: "ipad", frameH: 1000, html: () => P.head("지역") + P.section("BY REGION", "지역", "30종", P.cards([S[0], S[4], S[1], S[3]]), { chips: P.chips([["전체", null, true], ["니가타", 6], ["야마가타", 4], ["아키타", 3], ["교토", 3]], { single: true }), right: `<button class="sk-btn sk-btn--gold sk-btn--sm">${ic("filter", "sk-ic--sm")}조건 검색</button>` }) }, liveEx("/?tab=region#all")] },
    { id: "c-search", no: "C-003", name: "조건 검색", icon: "search", path: "펼침 창 (상단 바 · 목록 제목 옆 버튼)", short: "이름 → 맛 → 분류 · n개 사케 보기",
      features: ["상단 바 \"조건 검색\" → 페이지 이동 없이 버튼 바로 아래 작은 창 (iPad 폭 600px, 최대 높이 720px, 내부 스크롤, 1열: 이름 → 맛 → 분류)", "뒤 화면 살짝 어둡게, 바깥 클릭 · × · 버튼 재클릭으로 닫힘. 목록 제목 옆 \"조건 검색\"은 같은 창을 목록 위에서", "적용 후: 제목 \"조건 검색 결과\", 조건 칩 [향 4단계 ×], 조건 바꾸기 / 모두 지우기"],
      rules: ["규칙 전체는 <a href=\"#/rule-search\">조건 검색 규칙</a>", "모바일은 아래에서 올라오는 전체 폭"],
      api: [["GET /api/products?q=&taste=&region=&type=&brewery=&price=&limit=", "목록 + 패싯(칩 · 맛 단계별 결과 수)"]],
      parts: [["sk-search · sk-taste · sk-chips", "SearchPanel · TasteSlider · Chip", "패싯 = 서버"]],
      guide: [["사케 부품", "조건 검색 창", "search"], ["사케 부품", "맛 슬라이더", "taste"]],
      examples: [{ title: "기획 화면 — 창", dark: true, stageStyle: "justify-content:center", html: () => P.search({ static: true }) }, liveEx("/?taste=6:4#all", "ipad", 800, "실제 화면 — 조건 적용된 목록")] },
    { id: "c-detail", no: "C-004", name: "상품 상세", icon: "bottle", path: "/sake/{slug} · QR /s/{id}?c={코드}", short: "사진 · 가격 1개 · 맛 · 비슷한 사케",
      features: ["‹ 뒤로 · 로고 · [사케 추천받기], 경로", "사진 최대 5장 (썸네일 선택 골드 외곽선)", "이름 · 일본어명 · 한 줄 소개, 가격 (현재 모드 1개 + 용량)", "맛 성향: 6축 레이더 ↔ 막대 전환", "테이스팅 노트 · 어울리는 음식(골드 칩) · 추천 온도", "상품 정보 표 (일본주도 · 산도는 설정 — 기본 ⓘ 접기), 이야기", "비슷한 사케 4개 — 판매중 · 재고 &gt; 0 중 맛 유사도 + 태그 일치 상위 (iPad 4열 / 모바일 2열)"],
      rules: ["SOLD OUT: 배지 + 가격 취소선 + 안내 + 비슷한 사케 (대체 추천)", "시즌 종료: \"이번 시즌 판매가 끝났습니다\" + 비슷한 사케 · 비노출은 C-009", "추천 결과에서 들어오면 \"‹ 추천 결과로\" → 같은 결과 화면 (응답을 URL 에 유지)", "모바일: 세로 1열"],
      api: [["GET /api/products/{slug}", "상세 + 비슷한 사케 4 (가격 1개)"], ["GET /api/s/{id}?c=", "QR 진입 → 모드 토큰을 정해 주고 /sake/{slug} 로"]],
      parts: [["sk-gallery · sk-radar · sk-tag · sk-info · sk-notice", "DetailView · TasteRadar", ""]],
      guide: [["사케 부품", "사진 갤러리 · 상세", "gallery"], ["사케 부품", "맛 레이더", "radar"]],
      examples: [{ title: "기획 화면 — iPad", frame: "ipad", frameH: 980, html: () => P.subhead() + P.detail() }, { title: "기획 화면 — SOLD OUT", frame: "ipad", frameH: 980, html: () => P.subhead() + P.detail({ ...S[3], taste: S[3].taste }, { notice: `<div class="sk-notice sk-notice--soldout">${ic("info")}지금은 SOLD OUT 이에요. 아래 비슷한 사케를 확인해 보세요.</div>` }) }, { title: "실제 화면", frame: "ipad", frameH: 900, get live() { return live.detail; } }, { title: "실제 화면 — 휴대폰", frame: "phone", frameH: 844, get live() { return live.detail; } }] },
    { id: "c-quiz", no: "C-005~007", name: "설문 (취향 · 음식 · 선물)", icon: "sparkle", path: "/find · /find/taste · /find/food · /find/gift", short: "n / 4 · 2×2 · 고르면 바로 다음",
      features: ["진행 'n / 4' + 진행 막대", "선택 카드 2~4개 (iPad 2×2, 모바일 세로), 고르면 바로 다음", "모든 문항에 \"이전\" · \"잘 모르겠어요\" (그 문항 가중치 0)", "모바일: \"어떻게 찾아 드릴까요?\" 선택 페이지 (01 취향 · 02 음식 · 03 선물 세로 목록) → 문항. 첫 문항의 \"이전\"은 선택 페이지로"],
      rules: ["문항 · 선택지 · 값은 <a href=\"#/rule-reco\">추천 로직</a> (recommend.json)"],
      api: [["GET /api/recommend/flows", "플로우 · 문항 · 선택지"]],
      parts: [["sk-quiz · sk-progress · sk-picklist", "QuizView · ProgressBar", ""]],
      guide: [["사케 부품", "설문", "quiz"]],
      examples: [{ title: "기획 화면 — iPad", frame: "ipad", frameH: 800, html: () => P.subhead("처음으로", "") + `<div class="sk-wrap" style="padding-top:4rem">${P.quiz()}</div>` }, { title: "기획 화면 — 모바일 선택 페이지", frame: "phone", frameH: 700, html: () => P.subhead("처음으로", "") + `<div class="sk-wrap" style="padding-top:3.2rem"><h1 class="sk-h1" style="font-size:2.8rem;margin-bottom:2.4rem">어떻게 찾아 드릴까요?</h1><div class="sk-picklist">${[["01", "내 취향에 맞는 사케 찾기"], ["02", "음식과 어울리는 사케 찾기"], ["03", "선물용 사케 찾기"]].map(([n, t]) => `<a><em>${n}</em><b>${t}</b>${ic("right", "sk-ic--sm")}</a>`).join("")}</div></div>` }, liveEx("/find/taste"), liveEx("/find", "phone", 844, "실제 화면 — 휴대폰")] },
    { id: "c-result", no: "C-008", name: "추천 결과", icon: "star", path: "/result?flow=taste&a=exp:some,style:fruity,…", short: "요약 → 1위 → 2~5위 · 이유 칩",
      features: ["결과 요약 (고른 스타일 한 줄) → 1위 큰 카드 (사진 · 이름 · 현재 모드 가격 · 이유 칩 \"맛 ✓ 예산 ✓ 페어링 ✓\") → 2~5위", "모든 결과 카드에 2줄 이내 설명 (상품의 \"한 줄 문구\") + 추천 이유 칩", "완화했으면 \"조건을 조금 넓혀 찾았어요\"", "면책 문구, 다시 하기, 전체 보기"],
      rules: ["결과 → 상세 → \"‹ 추천 결과로\" = 같은 결과 (응답을 URL 에 유지, 홈으로 나가지 않음)", "상세 클릭은 추천 로그(reco_log)에 남김 — 개인정보 없음"],
      api: [["POST /api/recommend", "플로우 + 응답 → 결과 3~5 + 이유 + 완화 여부"], ["POST /api/recommend/{logId}/click", "결과에서 상세를 열었을 때"]],
      parts: [["sk-result · sk-card--row · sk-tag", "ResultView", ""]],
      guide: [["사케 부품", "추천 결과", "result"]],
      examples: [{ title: "기획 화면 — iPad", frame: "ipad", frameH: 1200, html: () => P.subhead("다시 하기", "") + `<div class="sk-wrap" style="padding:4rem var(--sk-gutter)">${P.result()}</div>` }, liveEx("/result?flow=taste&a=" + encodeURIComponent("exp:some,style:fruity,aroma:bright,budget:p2"), "ipad", 1000)] },
    { id: "c-hidden", no: "C-009", name: "비노출 안내", icon: "info", path: "/sake/{slug} (비노출 상품)", short: "현재 안내하지 않는 상품",
      features: ["\"현재 안내하지 않는 상품\" 안내 + 처음으로", "시즌 종료 상품은 C-004 에서 \"이번 시즌 판매가 끝났습니다\" + 비슷한 사케"],
      rules: ["비노출 상품의 주소는 고객 API 로 알 수 없어 실제 화면 예시는 없다 — 관리자 상품 관리에서 판매상태를 비노출로 바꾼 뒤 그 주소로 확인"],
      examples: [{ title: "기획 화면", frame: "ipad", frameH: 560, html: () => P.subhead() + `<div class="sk-empty" style="min-height:40rem"><span class="sk-empty__icon">${ic("info", "sk-ic--lg")}</span><b class="sk-empty__title">현재 안내하지 않는 상품입니다</b><span class="sk-empty__desc">다른 사케를 둘러보세요.</span><a class="sk-btn sk-btn--gold">처음으로</a></div>` }] },
    { id: "c-staff", no: "C-010", name: "직원 모드", icon: "lock", path: "오버레이 (하단 바 \"직원 모드\")", short: "PIN → 매장 식사 / 병 구매",
      features: ["PIN 4자리 키패드 (골드 테두리 원형), 입력 수만큼 점이 골드로", "5회 틀리면 1분 잠금", "모드 선택 → 적용 시 안내 띠 + 모든 가격 · 가격대 필터 · 하단 문구 갱신"],
      rules: ["규칙 전체는 <a href=\"#/rule-staff\">직원 모드 · 재고</a>", "휴대폰(QR 진입 · 600px 이하)에는 버튼 없음"],
      api: [["POST /api/staff/verify-pin", "PIN 확인 · 잠금 · 모드 선택지(불투명 토큰)"]],
      parts: [["sk-pin · sk-staff · sk-toast", "PinPad · StaffView · Toast", ""]],
      guide: [["사케 부품", "직원 모드 PIN", "pin"]],
      examples: [{ title: "기획 화면 (PIN 1234 로 눌러 보기)", dark: true, stageStyle: "justify-content:center;gap:3.2rem", html: () => P.staff() + P.staffModes() }] },
  ];

  /* ═══════════ 관리자 화면 ═══════════ */
  const adEx = (on, title, desc, acts, body, h = 900) => ({ title: "기획 화면 — PC", frame: "pc", admin: true, frameH: h, html: () => P.ad(on, title, desc, acts, body) });
  const ADMIN = [
    { id: "a-login", no: "A-001", name: "로그인", icon: "user", path: "/admin/login", phase: "1차", short: "5회 틀리면 10분 잠금 · 세션 12시간",
      features: ["이메일 · 비밀번호", "5회 틀리면 10분 잠금", "비밀번호 재설정 — 메일 링크 30분 (메일 설정이 없으면 서버 로그에 링크)", "세션 12시간"],
      api: [["POST /api/admin/auth/login · logout", "로그인 · 로그아웃"], ["POST /api/admin/auth/reset-request · reset", "재설정 메일 · 새 비밀번호"]],
      examples: [{ title: "기획 화면", admin: true, stageStyle: "justify-content:center", html: `<div class="sk-ad-card" style="width:42rem;padding:3.6rem"><p class="sk-t-label" style="color:var(--sk-gold-ink)">SAKE SELECT</p><h1 class="sk-h2" style="margin:.8rem 0 2.4rem">관리자 로그인</h1><div style="display:grid;gap:1.6rem"><div class="sk-field"><label class="sk-field__label">이메일</label><input class="sk-input"></div><div class="sk-field"><label class="sk-field__label">비밀번호</label><input class="sk-input" type="password"></div><button class="sk-btn sk-btn--dark sk-btn--block">로그인</button><button class="sk-btn sk-btn--ghost">비밀번호를 잊으셨나요?</button></div></div>` }, liveEx("/admin/login", "pc", 800)] },
    { id: "a-dashboard", no: "A-002", name: "대시보드", icon: "grid", path: "/admin", phase: "1차", short: "숫자 4개 · 매출 추이 · 재고 · TOP 5 · 확인할 일",
      features: ["상단: 제목 + 기간(비교 기준) + 일간/주간/월간 + <b>화면명세서</b> 버튼", "숫자 4개: 매출(진갈색 강조) · 판매량 · 재고 부족(3병 이하, 누르면 상품 관리 필터) · SOLD OUT", "3칸: 매출 추이 막대 (일간 시간대 / 주간 요일 / 월간 주, 최고 칸 진갈색, 누르면 그 칸 매출) · 재고 적은 순 5개 (0병 빨강, 누르면 상품) · 많이 팔린 사케 TOP 5 (판매량 · 매출, \"판매 현황 ›\")", "하단 \"확인할 일\" 칩: 재고 3병 이하 · SOLD OUT · 맛점수 없는 상품 개수 → 해당 화면"],
      rules: ["수익이 아닌 \"매출\"로 표기", "카드는 작게, 카드 안에 그라데이션 없음"],
      api: [["GET /api/admin/dashboard?range=day|week|month", "숫자 · 추이 · 재고 · TOP 5"]],
      parts: [["sk-stat · sk-chart · sk-ad-card", "DashboardView · dashboard/Charts (recharts)", "빗금 = SVG pattern"]],
      guide: [["관리자", "숫자 카드 · 차트", "ad-stat"]],
      examples: [adEx("대시보드", "대시보드", "오늘 (11월 26일) · 어제 대비", `<a class="sk-btn sk-btn--sm">${ic("info", "sk-ic--sm")}화면명세서</a>${P.seg(["일간", "주간", "월간"], "일간")}`, `<div class="sk-stats">${P.stat("매출", "83만 원", "어제 대비 ▲ 88.7%", "sk-stat--strong")}${P.stat("판매량", "8병", "어제 대비 ▲ 0%")}${P.stat("재고 부족 (3병 이하)", "6종", "누르면 상품 관리", "is-warn")}${P.stat("SOLD OUT", "2종", "자동 SOLD OUT 포함", "is-warn")}</div><div class="sk-row-grid" style="margin-top:1.6rem"><div class="sk-ad-card sk-span-6"><p class="sk-ad-card__title">시간대별 매출</p>${P.chart()}</div><div class="sk-ad-card sk-span-6"><p class="sk-ad-card__title">재고 적은 순<a>상품 관리 ›</a></p>${S.slice(0, 5).map((s, i) => `<div style="display:flex;justify-content:space-between;padding:1.2rem 0;border-top:.1rem solid var(--sk-line)"><span>${s.name}</span><b style="color:${i === 0 ? "var(--sk-warn)" : "inherit"}">${i}병</b></div>`).join("")}</div></div><div class="sk-ad-card" style="margin-top:1.6rem;display:flex;gap:1rem;align-items:center"><b>확인할 일</b>${P.chips([["재고 3병 이하", 6], ["SOLD OUT", 2], ["맛점수 없는 상품", 1]])}</div>`), liveEx("/admin", "pc", 900)] },
    { id: "a-sales", no: "A-005", name: "판매 현황", icon: "chart", path: "/admin/sales", phase: "1차", short: "요약 · 순위표 · 종류별 비중",
      features: ["기간 전환 (일간 · 주간 · 월간)", "요약: 매출 · 판매량 · 평균 판매가 · 가장 많이 팔린 사케", "상품별 판매 순위표: 판매량 막대 · 병 · 매출 · 매출 비중, 판매량순 ↔ 매출순, 상위 3개 진갈색", "종류별 매출 비중"],
      api: [["GET /api/admin/sales?range=&sort=qty|sales", "요약 · 순위 · 종류별"]],
      guide: [["관리자", "숫자 카드 · 차트", "ad-stat"]],
      examples: [adEx("판매 현황", "판매 현황", "이번 주 (11/23 ~ 11/29) · 지난주 대비", P.seg(["일간", "주간", "월간"], "주간"), `<div class="sk-stats">${P.stat("매출", "412만 원", "지난주 대비 ▲ 6.1%", "sk-stat--strong")}${P.stat("판매량", "64병", "")}${P.stat("평균 판매가", "64,400원", "매출 ÷ 판매량")}${P.stat("가장 많이 팔린 사케", "하쿠운 혼조조", "판매량 기준")}</div><div class="sk-ad-card" style="margin-top:1.6rem"><p class="sk-ad-card__title">상품별 판매 순위 ${P.seg(["판매량순", "매출순"], "판매량순")}</p>${S.slice(0, 5).map((s, i) => `<div style="display:grid;grid-template-columns:3rem 1fr 30% 5rem 10rem;gap:1.2rem;align-items:center;padding:1rem 0;border-top:.1rem solid var(--sk-line)"><b>${i + 1}</b><span>${s.name}</span><div class="sk-hbar ${i < 3 ? "sk-hbar--dark" : ""}"><i style="width:${100 - i * 16}%"></i></div><b>${12 - i * 2}병</b><span>${((12 - i * 2) * 45000).toLocaleString()}원</span></div>`).join("")}</div>`), liveEx("/admin/sales", "pc", 900)] },
    { id: "a-products", no: "A-003", name: "상품 관리 (재고 · 가격 · 상태)", icon: "box", path: "/admin/products?q=&filter=", phase: "1차", short: "표에서 바로 수정 · n건 저장 · CSV",
      features: ["필터 칩 + 건수: 판매중 / SOLD OUT / 재고 3병 이하 / 재입고 예정 / 시즌 종료·비노출 / 정보 미완성", "표에서 바로 수정: 소매가 · 매장가 입력, 재고 [−][숫자][+] (직접 입력 가능, 줄일 때 사유: 판매 / 파손 / 시음 / 조정, 기본 판매 — 판매는 매장가 · 소매가 중 판매 가격)", "판매상태 드롭다운, 고객 화면 결과 (계산값)", "고친 행 연한 갈색, \"n건 저장\", 되돌리기", "여러 개 선택 → 상태 일괄 변경, 매장가 = 소매가 × 배율 (1,000원 반올림)", "CSV 양식 내려받기 · CSV 가져오기 (결과: 등록 · 수정 · 실패 행)"],
      rules: ["저장 안 하고 나가면 확인 창", "iPad 대응: 입력 높이 44px", "상품 삭제 기능 없음 — 판매상태로 노출만", "필수 항목이 비면 판매중으로 바꿀 수 없음 (재고 · 가격만 고치는 것은 가능)"],
      api: [["GET /api/admin/products", "목록 (두 가격 모두 — 관리자만)"], ["POST /api/admin/products/bulk", "가격 · 재고 이동 · 상태 일괄 저장"], ["POST /api/admin/products/import · GET import-template", "CSV 가져오기 · 양식"]],
      guide: [["관리자", "표 · 바로 수정", "ad-table"]],
      examples: [adEx("상품 관리", "상품 관리", "재고 · 가격 · 판매상태를 표에서 바로 고치고 한 번에 저장합니다.", `<a class="sk-btn sk-btn--ghost sk-btn--sm">CSV 양식</a><a class="sk-btn sk-btn--sm">CSV 가져오기</a><a class="sk-btn sk-btn--dark sk-btn--sm">+ 상품 등록</a>`, `${P.chips([["전체", 30, true], ["판매중", 25], ["SOLD OUT", 2], ["재고 3병 이하", 6], ["재입고 예정", 1], ["시즌 종료 · 비노출", 2], ["정보 미완성", 1]], { single: true })}<table class="sk-table" style="margin-top:1.6rem"><tr><th>상품</th><th>소매가</th><th>매장가</th><th>재고</th><th>판매상태</th><th>고객 화면</th></tr><tr><td><b>${S[0].name}</b><span class="sk-table__sub">${S[0].type} · ${S[0].brew}</span></td><td><input class="sk-input" value="68,000" style="width:11rem;text-align:right"></td><td><input class="sk-input" value="109,000" style="width:11rem;text-align:right"></td><td>${P.qty(8)}</td><td>${P.pill("판매중")}</td><td>${P.pill("판매중")}</td></tr><tr class="is-dirty"><td><b>${S[3].name}</b><span class="sk-table__sub">${S[3].type} · ${S[3].brew}</span></td><td><input class="sk-input" value="27,000" style="width:11rem;text-align:right"></td><td><input class="sk-input" value="43,000" style="width:11rem;text-align:right"></td><td>${P.qty(0, { reason: true })}</td><td>${P.pill("판매중")}</td><td>${P.pill("SOLD OUT")}</td></tr></table><div class="sk-savebar"><div class="sk-savebar__in">1건 변경됨<button class="sk-btn sk-btn--ghost sk-btn--sm">되돌리기</button><button class="sk-btn sk-btn--gold-fill sk-btn--sm">1건 저장</button></div></div>`), liveEx("/admin/products", "pc", 900)] },
    { id: "a-edit", no: "A-004", name: "상품 등록 · 수정", icon: "bottle", path: "/admin/products/new · /admin/products/{id}", phase: "1차", short: "9장 필드 · 맛 0.5 단위 + 레이더",
      features: ["상품 필드 전부 (아래 표)", "맛 6축 슬라이더 (0.5 단위) + 실시간 레이더 — 단맛 · 드라이가 함께 높으면 안내", "마스터 드롭다운 + \"+ 새 항목\". 양조장을 고르면 지역 자동", "고객 화면 미리보기 문구 (관리자라 두 모드 가격을 함께 보여 줌)"],
      rules: ["필수가 비면 판매중 저장 불가 → \"비노출로 임시 저장\"", "slug 는 첫 저장 때 만들고 바꾸지 않음", "사진 최대 5장, 대표 1장, 3:4 자동 리사이즈"],
      api: [["GET · POST · PUT /api/admin/products/{id}", "읽기 · 등록 · 수정"], ["POST /api/admin/products/{id}/photos · PUT …/main · DELETE", "사진 올리기 · 대표 · 지우기"]],
      extra: () => `<h2 class="gd-h2">상품 필드 (9장)</h2>` + table(["필드", "필수", "비고"], [["제품명 · 일본어명", "●", "slug 자동 (변경 불가)"], ["제품 사진", "●", "최대 5장, 대표 1장, 3:4 자동 리사이즈"], ["양조장 · 생산지역", "●", "마스터, 양조장 고르면 지역 자동"], ["종류 · 수입사 · 사용쌀", "● / ○ / ○", "마스터"], ["정미율 · 알코올 도수 · 용량", "○ · ● · ●", "% · % · ml"], ["일본주도 · 산도", "선택", "고객 노출은 설정"], ["상세설명 · 테이스팅 노트", "●", "본문 + 키워드 칩"], ["한 줄 문구", "선택", "40자, 추천 결과 설명"], ["맛 6축", "●", "1~5 (0.5 단위)"], ["추천 태그", "○", "스타일 · 페어링 · 대상 · 계절 · 한정 · 선물"], ["어울리는 음식 · 추천 온도", "선택", "차갑게 · 상온 · 따뜻하게"], ["매장가 · 소매가", "한쪽 이상", "원 단위 정수"], ["재고수량 · 판매상태", "●", "병 단위 / 5종"], ["재입고 예정일 · 기프트박스 · 직원 추천", "선택", "date / boolean / boolean"]]),
      examples: [adEx("상품 관리", "하쿠운 준마이 다이긴조", "주소 /sake/하쿠운-준마이-다이긴조 (첫 저장 때 정해지고 바뀌지 않습니다)", "", `<div class="sk-row-grid"><div class="sk-ad-card sk-span-8"><p class="sk-ad-card__title">맛 6축</p><div style="display:grid;grid-template-columns:1fr 24rem;gap:2rem;align-items:center"><div style="--sk-ink:#1C1B19">${P.tastes({ 0: 3, 1: 3, 2: 3, 3: 2, 4: 2, 5: 5 })}</div><div style="--sk-ink:#1C1B19;--sk-line:#E6DFD2">${P.radar(S[0].taste, 240)}</div></div></div><div class="sk-ad-card sk-span-4"><p class="sk-ad-card__title">가격 · 재고 · 상태</p><div style="display:grid;gap:1.2rem"><div class="sk-field"><label class="sk-field__label">소매가 (원)</label><input class="sk-input" value="68000"></div><div class="sk-field"><label class="sk-field__label">매장가 (원)</label><input class="sk-input" value="109000"></div><button class="sk-btn sk-btn--dark sk-btn--block">저장</button></div></div></div>`), liveEx("/admin/products/new", "pc", 900)] },
    { id: "a-tags", no: "A-007", name: "맛점수 · 태그", icon: "tag", path: "/admin/tags?tab=taste|tags", phase: "1차", short: "맛점수 일괄 편집 · 태그 마스터",
      features: ["맛점수 일괄 편집 표: 상품 × 6축, 종류순, 단맛 + 드라이 ≥ 8 이면 \"점검\"", "태그 마스터: 그룹 (스타일 · 페어링 · 대상 · 시즌 · 기타), 고객 칩 노출 여부, 순서", "사용 중인 태그는 삭제 대신 숨김"],
      api: [["GET · PUT /api/admin/tastes", "맛점수 표"], ["GET · POST · PUT · DELETE /api/admin/tags", "태그 (사용 중이면 숨김)"]],
      examples: [liveEx("/admin/tags", "pc", 900)] },
    { id: "a-masters", no: "A-008", name: "마스터 데이터", icon: "menu", path: "/admin/masters?tab=region|type|importer|brewery|rice", phase: "1차", short: "지역 · 종류 · 수입사 · 양조장 · 사용쌀",
      features: ["지역 (지방 그룹) · 종류 · 수입사 · 양조장 (지역 연결) · 사용쌀", "사용 상품 0개일 때만 삭제, 그 외 숨김"],
      rules: ["고객 탭 · 칩은 \"사용\" 상태 + 노출 상품 1개 이상만", "양조장 지역을 바꾸면 그 양조장 상품의 생산지역도 함께"],
      api: [["GET · POST · PUT · DELETE /api/admin/masters/{kind}", "kind = region · type · importer · brewery · rice"]],
      examples: [liveEx("/admin/masters?tab=brewery", "pc", 900)] },
    { id: "a-qr", no: "A-011", name: "QR 출력", icon: "qr", path: "/admin/qr", phase: "1차", short: "진열대 / 테이블 · A4 3×4 · 가격 없음",
      features: ["진열대용 (소매) / 테이블용 (매장) 선택", "상품 선택 → A4 라벨 (3×4) 인쇄 · PDF 저장", "라벨: 갈색 바탕 + QR + 상품명 + 안내, 가격 인쇄 안 함"],
      rules: ["id 기반 주소 (/s/{id}?c=코드) 라 상품명이 바뀌어도 QR 유지", "코드 재발급 시 예전 QR 은 기본 모드", "테이블용은 환경설정에서 끌 수 있음"],
      api: [["GET /api/admin/qr?mode=RETAIL|DINE", "상품 · 현재 코드"], ["POST /api/admin/qr", "코드 만들기 · 재발급"]],
      guide: [["관리자", "QR 라벨", "ad-qr"]],
      examples: [{ title: "라벨 (예시 무늬)", admin: true, html: () => `<div style="display:grid;grid-template-columns:repeat(3,14rem);gap:1rem">${S.slice(0, 3).map((s, i) => P.qrLabel(s, i + 1)).join("")}</div>` }, liveEx("/admin/qr", "pc", 900)] },
    { id: "a-settings", no: "A-013", name: "환경설정", icon: "settings", path: "/admin/settings", phase: "1차", short: "모드 기본값 · PIN · 표시 · 재고 기준",
      features: ["매장 iPad 기본 모드 · 휴대폰 기본 모드 (권장 소매) · 선물 추천 가격 · 테이블 QR 사용", "직원 PIN", "SOLD OUT 처리 (흐리게 / 숨김) · 일본주도 · 산도 표시 · 사진 칸 배경색 4종", "재고 경고 기준 (기본 3병) · iPad 자동 초기화 (기본 90초)", "매장명 · 홈 첫 화면 문구", "관리자 비밀번호 변경 (맨 아래)"],
      api: [["GET · PUT /api/admin/settings", "설정값"], ["PUT /api/admin/settings/pin", "직원 PIN"], ["PUT /api/admin/auth/password", "비밀번호"]],
      examples: [liveEx("/admin/settings", "pc", 900)] },
    { id: "a-history", no: "A-014", name: "변경 이력", icon: "history", path: "/admin/history", phase: "선택", short: "시스템 변경 포함 · 90일 · CSV",
      features: ["시각 · 기기 · 상품 · 항목 · 변경 전 → 후", "자동 SOLD OUT 같은 시스템 변경 포함", "90일 보관, CSV 내려받기"],
      api: [["GET /api/admin/history?days=&q=", "이력"]],
      examples: [liveEx("/admin/history", "pc", 900)] },
    { id: "a-ext", no: "A-009 · A-012", name: "추천 설정 · 추천 분석 (확장)", icon: "sparkle", path: "/admin/recommend · /admin/analytics", phase: "확장", short: "1차에서 만들지 않음",
      features: ["A-009 추천 설정: 만들지 않음 — recommend.json 과 같은 구조를 편집하도록 설계", "A-012 추천 분석: 만들지 않음 — reco_log 테이블 (응답 조합 · 결과 상품 · 상세 클릭 · 기기 종류 · 시각, 개인정보 없음)만 쌓음", "사이드바에는 비활성으로만 표시"] },
  ];

  G.groups.push(
    { title: "고객 화면", items: CUSTOMER.map(screen) },
    { title: "관리자 화면", items: ADMIN.map(screen) },
    { title: "부록", items: [
      { id: "defaults", title: "미결정 사항 → 기본값", icon: "settings", short: "11장 · 모두 설정값",
        render: () => table(["항목", "기본값", "바꾸는 곳"], [["SOLD OUT 상품을 목록에 흐리게 / 숨김", "흐리게, 맨 뒤", "A-013 · display.soldout"], ["QR 없이 들어온 휴대폰 기본 가격", "소매가", "A-013 · mode.phone_default"], ["선물 추천은 모드와 상관없이 소매가?", "현재 모드 가격", "A-013 · mode.gift_price"], ["가격 비노출 방식", "서버가 1개만 응답", "고정 (서버)"], ["일본주도 · 산도 손님 노출", "ⓘ 접기", "A-013 · display.smv"], ["전체 탭 맛 스타일 칩", "맛 점수로 자동 분류", "recommend.json styles"], ["테이블 QR 사용 여부", "진열대 · 테이블 2종 모두", "A-013 · qr.table_enabled"], ["고객 배경색", "#231B07 (#59402B · #89613A 는 토큰 교체)", "common.css [data-sk-bg] · src/index.css"], ["재고 감소 사유", "판매 / 파손 / 시음 / 조정 (기본 판매)", "A-003 표"]]) },
      { id: "dont", title: "하지 말 것", icon: "close", short: "13장",
        render: () => `<div class="gd-rules">${[["손님 로그인 · 회원가입", "관리자 다중 계정 · 권한 화면도 만들지 않는다"], ["한 화면에 매장가 · 소매가", "관리자 제외. API 응답에도 두 가격을 함께 내리지 않는다"], ["상품 · 마스터 실제 삭제", "상태 · 숨김으로"], ["관리자 카드 안 그라데이션", "고객 배경에 다른 색상(골드 등)을 겹친 그라데이션도"], ["AI · 외부 추천 API", "점수 공식만"]].map(([t, d]) => `<div class="gd-rule gd-rule--no"><b>${ic("close", "sk-ic--sm")}${t}</b>${d}</div>`).join("")}</div>` },
    ] },
  );

  // 캔버스(canvas.js)에서 쓰는 데이터
  window.SPEC = { CUSTOMER, ADMIN, live, status, guide: G.groups[0].items, appendix: G.groups[G.groups.length - 1].items };

  load();
})();
