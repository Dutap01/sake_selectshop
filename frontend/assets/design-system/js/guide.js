/* ==========================================================================
   guide.js — 스타일가이드 내용 (window.GUIDE) · 그리기는 ui.js · 아이콘은 icons.js · 조각은 parts.js
   - 모든 예시는 앱과 같은 클래스(css/main.css)로 그린다 → 가이드와 화면이 어긋나지 않는다
   - 항목 : { id, title, short, desc, cls, icon, thumb, render(), after(root), examples[], spec[[…]], specHead, rules[[ok, 제목, 설명]], screens[[번호, 이름, 명세서 항목 id]] }
   - 예시 : { title, desc, html | () => html, col, dark, admin, frame:"ipad"|"tablet"|"phone"|"pc", frameH, minH, stageStyle, motion[[이름, 값]], replay, onReplay, h2 }
   ========================================================================== */
(function () {
  const P = window.SKP;
  const ic = (n, c = "") => window.SK.ic(n, c);
  const tree = (t) => `<div class="gd-tree">${t.replace(/(#.*)$/gm, '<span class="c">$1</span>')}</div>`;
  // 색 견본 : [[토큰, 글자, 글자색]] — 값은 after() 에서 getComputedStyle 로 채움
  const sw = (list, admin) => `<div class="gd-swatches${admin ? " sk-admin" : ""}" ${admin ? 'style="background:none"' : ""}>${list.map(([v, label, on]) => `<div class="gd-swatch"><div class="gd-swatch__chip" style="background:var(${v});color:${on || "var(--sk-ink)"}">${label || "Aa"}</div><div class="gd-swatch__name"><b>${v}</b><span data-css="${v}"></span></div></div>`).join("")}</div>`;
  const fillCss = (root) => root.querySelectorAll("[data-css]").forEach((el) => (el.textContent = getComputedStyle(el.closest(".sk-admin") || document.documentElement).getPropertyValue(el.dataset.css).trim()));
  // 상태 격자 : [[이름, 클래스, html], …]
  const ST = (cells, w) => `<div class="gd-states"${w ? ` style="--gd-state-w:${w}"` : ""}>${cells.map(([label, code, html]) => `<div class="gd-states__cell"><div class="gd-states__view">${html}</div><div class="gd-states__label">${label}${code ? `<code>${code}</code>` : ""}</div></div>`).join("")}</div>`;
  const table = (head, rows) => `<table class="gd-table"><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</table>`;
  const checklist = (key, list) => `<ol class="gd-checklist">${list.map((t, i) => `<li data-ck="${key}-${i}"><span>${t}</span></li>`).join("")}</ol>`;
  const M = (dur, ease, more) => [["시간", dur], ["곡선", ease], ...(more ? [["거리 · 크기", more]] : [])];
  const S = P.SAKES;

  const G = (window.GUIDE = {});
  G.name = "사케 셀렉트 디자인가이드";
  G.searchHint = "찾기 (예: 버튼, sk-card)";
  G.intro = "오마카세 매장 사케 셀렉트(매장 iPad 가로 1280 · 진열 · 테이블 QR 휴대폰 · 관리자)의 디자인 시스템이에요. <b>Burnt Umber Noir 갈색 + 골드 · 명조 제목</b>을 <code>css/common.css</code> · <code>css/main.css</code> · <code>js/sk.js</code> 로 정리했어요. 화면별 기능 · 규칙은 <a href=\"화면명세서.html\" target=\"_blank\"><b>화면명세서</b></a>에서. 상품명 · 양조장 · 가격은 모두 가상의 예시예요.";

  G.groups = [
    /* ═══════════ 시작하기 ═══════════ */
    { title: "시작하기", items: [
      { id: "files", title: "파일 · 불러오는 순서", icon: "box", short: "common → main → style · icons → sk",
        desc: "세 개의 CSS 와 JS 몇 개로 앱 퍼블리싱 · 화면명세서 · 디자인가이드가 같은 모양을 쓴다. React 앱은 같은 토큰 값을 <code>src/index.css</code> 의 <code>@theme</code> 로 둔다.",
        render: () => tree(`frontend/assets/design-system/
├── css/
│   ├── common.css     # 토큰 · 초기화 · 글자 · 아이콘 · 그리드 · 움직임 (가장 먼저)
│   ├── main.css       # 화면 부품 (기본 → 사케 → 매장 틀 → 관리자)
│   ├── style.css      # 문서 화면 전용 (gd-) — 앱은 쓰지 않음
│   └── print.css      # QR 라벨 A4 인쇄 (앱이 import)
├── js/
│   ├── icons.js       # 아이콘 스프라이트 · SK.ic()
│   ├── sk.js          # 부품 동작 (data-sk-*) — 바닐라, 라이브러리 없음
│   ├── parts.js       # 문서용 화면 조각 (SKP)
│   ├── guide.js       # 이 디자인가이드 내용
│   ├── spec.js        # 화면명세서 · 명세서 내용 (화면 · 규칙)
│   ├── canvas.js      # 화면명세서 캔버스 (이동 · 확대 · 실제 화면 프레임 · 명세서 카드)
│   └── ui.js          # 디자인가이드 · 명세서 문서 틀
├── img/  fonts/
├── 디자인가이드.html
├── 화면명세서.html     # 캔버스
└── 명세서.html         # 같은 내용 문서형`) + `<h2 class="gd-h2">HTML 에서</h2>` + tree(`<link rel="stylesheet" href="css/common.css">
<link rel="stylesheet" href="css/main.css">
<script src="js/icons.js"></script>          # body 맨 앞에 아이콘 스프라이트
…화면…
<script src="js/sk.js"></script>             # 끝에서 — DOMContentLoaded 에 SK.init()`) },
      { id: "naming", title: "이름 짓기", icon: "tag", short: "sk-블록__자식--변형 · is-상태 · data-sk-*",
        desc: "블록 하나 = 규칙 하나. 자식 · 변형 · 상태 · 기기 조건을 블록 안에 중첩한다. 동작은 클래스가 아니라 <code>data-sk-*</code> 속성으로 붙인다.",
        render: () => table(["모양", "예", "뜻"], [
          ["<code>.sk-{블록}</code>", "<code>.sk-card</code>", "부품 하나"],
          ["<code>__자식</code>", "<code>.sk-card__name</code>", "그 블록 안에서만"],
          ["<code>--변형</code>", "<code>.sk-card--row</code> · <code>.sk-btn--gold-fill</code>", "모양이 다른 같은 부품"],
          ["<code>.is-상태</code>", "<code>is-on · is-soldout · is-locked · is-dirty</code>", "지금 상태 (JS 가 바꿈)"],
          ["<code>[data-sk-*]</code>", "<code>data-sk-taste · data-sk-pin · data-sk-pop</code>", "sk.js 동작 연결"],
          ["<code>--sk-*</code>", "<code>--sk-gold · --sk-touch</code>", "토큰 (common.css)"],
        ]),
        rules: [[1, "상태는 is- 로", "is-soldout · is-on — 화면 상태를 그대로 읽을 수 있게"], [0, "블록 밖에서 자식 클래스", ".sk-card__name 을 다른 블록 안에서 쓰지 않는다 — 독립 블록(.sk-price · .sk-badge)으로"]] },
      { id: "units", title: "단위 · 기준점", icon: "grid", short: "1rem = 10px · 600px 이하 = 폰",
        desc: "뿌리 글자 62.5% → <code>1rem = 10px</code>. 크기 · 간격 · 글자는 rem, 폭 · 비율은 %, 기준점은 em.",
        render: () => table(["기준점", "폭", "쓰임"], [["iPad 가로", "1280px (기준)", "매장 iPad — 상품 카드 4열, 상세 2열"], ["<code>56.25em</code>", "900px 이하", "iPad 세로 · 관리자 사이드바 숨김, 카드 3열"], ["<code>37.5em</code>", "600px 이하", "휴대폰 — 상단 바 2줄, 카드 2열, 상세 1열, 조건 검색 전체 폭"]]) },
    ] },

    /* ═══════════ 기초 ═══════════ */
    { title: "기초", items: [
      { id: "color", title: "색", icon: "sparkle", short: "갈색 바탕 · 골드 하나 · SOLD OUT 빨강",
        thumb: () => `<div style="display:flex;gap:.6rem">${["--sk-bg", "--sk-hover", "--sk-gold", "--sk-photo", "--sk-soldout"].map((v) => `<i style="width:3.2rem;height:3.2rem;border-radius:50%;background:var(${v});box-shadow:0 0 0 .1rem rgb(255 255 255 / .2)"></i>`).join("")}</div>`,
        desc: "선택된 것은 <b>모두 골드</b>(<code>--sk-gold</code>) — 탭 밑줄 · 칩 · 슬라이더 · 주요 버튼 · 테두리 · 가격. 바탕은 같은 갈색 계열 그라데이션만.",
        render: () => `<h2 class="gd-h2">고객</h2>${sw([["--sk-bg", "바탕", "#ECECEC"], ["--sk-bg-2", "면", "#ECECEC"], ["--sk-hover", "hover", "#ECECEC"], ["--sk-line", "선", "#ECECEC"], ["--sk-line-2", "진한 선", "#ECECEC"], ["--sk-ink", "글자", "#231B07"], ["--sk-ink-2", "보조", "#231B07"], ["--sk-gold", "선택", "#231B07"], ["--sk-photo", "사진 칸", "#231B07"], ["--sk-soldout", "SOLD OUT", "#fff"]])}
          <h2 class="gd-h2">관리자 <small style="font-weight:400;color:var(--gd-fg-3)">.sk-admin 안에서 글자 · 선 토큰을 덮어씀</small></h2>${sw([["--sk-ink", "글자", "#fff"], ["--sk-ink-2", "보조", "#fff"], ["--sk-line", "선"], ["--sk-gold-ink", "진한 골드", "#fff"], ["--sk-warn", "경고", "#fff"], ["--sk-warn-soft", "경고 바탕", "#B0453A"]], true)}`,
        rules: [[1, "선택은 골드 하나로", "탭 · 칩 · 슬라이더 · 주요 버튼 모두 같은 골드"], [0, "바탕에 다른 색을 겹친 그라데이션", "골드 빛을 겹치면 색이 탁해 보여요 — 같은 갈색 계열 밝기만"], [1, "빨강은 SOLD OUT · 경고만", "재고 부족 · 0병 · 오류 문구"], [0, "\"품절\"", "표기는 항상 SOLD OUT"]],
        after: fillCss },
      { id: "gradient", title: "그라데이션 · 배경 시안", icon: "sparkle", short: "같은 계열만 · #59 · #89 시안",
        desc: "페이지 · 조건 검색 창 · 관리자 바탕 · 사이드바에만 쓴다. 관리자 카드 안에는 쓰지 않는다. 배경 비교 시안(#59402B · #89613A)은 <code>&lt;html data-sk-bg=\"59|89\"&gt;</code> — 토큰만 바뀐다.",
        examples: [
          { title: "고객 페이지 · 조건 검색 창", html: `<div style="flex:1;min-height:12rem;border-radius:1.2rem;background:var(--sk-page-grad);padding:1.6rem"><code style="color:var(--sk-gold)">--sk-page-grad</code></div><div style="flex:1;min-height:12rem;border-radius:1.2rem;background:var(--sk-panel-grad);box-shadow:inset 0 0 0 .1rem var(--sk-gold);padding:1.6rem"><code style="color:var(--sk-gold)">--sk-panel-grad</code></div>` },
          { title: "배경 시안 바꿔 보기", desc: "이 페이지 전체에 적용", html: `<div class="sk-seg sk-seg--dark" data-sk-toggle-group="single" id="bg-switch"><button type="button" class="is-on" aria-pressed="true" data-sk-value="">#231B07 (기본)</button><button type="button" aria-pressed="false" data-sk-value="59">#59402B</button><button type="button" aria-pressed="false" data-sk-value="89">#89613A</button></div>${P.cards(S.slice(0, 2))}` },
          { title: "관리자 바탕 · 사이드바", admin: true, html: `<div style="flex:1;min-height:12rem;border-radius:1.2rem;background:linear-gradient(155deg,#FCF9F3 0%,#F3EDE2 50%,#E9DFCC 100%);box-shadow:inset 0 0 0 .1rem #E6DFD2;padding:1.6rem">--sk-ad-grad</div><div style="flex:1;min-height:12rem;border-radius:1.2rem;background:linear-gradient(180deg,#3A2D10 0%,#231B07 42%,#160F03 100%);color:#fff;padding:1.6rem">--sk-ad-side</div>` },
        ],
        after: () => { const seg = document.getElementById("bg-switch"); if (seg) seg.addEventListener("sk:change", (e) => { if (e.detail.value) document.documentElement.dataset.skBg = e.detail.value; else delete document.documentElement.dataset.skBg; }); } },
      { id: "type", title: "글꼴", icon: "menu", short: "명조 제목 · 고딕 본문",
        desc: "고객 제목 · 상품명은 Noto Serif KR(가늘게 300), 본문은 Noto Sans KR. 관리자 제목은 고딕.",
        render: () => `<div class="gd-type">${[["sk-h-hero · 5.6rem", "오늘의 한 잔을 함께 찾아 드립니다", "font-family:var(--sk-font-serif);font-size:4.4rem;font-weight:300"], ["sk-h1 · 4rem", "하쿠운 준마이 다이긴조", "font-family:var(--sk-font-serif);font-size:3.2rem;font-weight:300"], ["sk-h2 · 2.8rem", "이번 계절 · 한정", "font-family:var(--sk-font-serif);font-size:2.8rem;font-weight:300"], ["sk-h3 · 1.8rem", "조건 검색", "font-size:1.8rem;font-weight:500"], ["fs-md · 1.5rem", "버튼 · 카드 이름 · 본문", "font-size:1.5rem"], ["sk-t-label · 1.1rem", "SEASONAL · LIMITED", "font-size:1.1rem;letter-spacing:.24em;color:var(--sk-gold-ink)"]].map(([c, t, st]) => `<div class="gd-type__row"><code>${c}</code><span style="${st}">${t}</span></div>`).join("")}</div>` },
      { id: "shape", title: "간격 · 모양 · 높이감", icon: "grid", short: "4 단위 · 고객 각진 선 · 관리자 둥근 카드",
        desc: "간격은 4 단위(<code>--sk-sp-*</code>). 고객 카드 · 사진 칸은 각지고 가는 선으로 나누고, 관리자 카드는 반경 2rem 흰 반투명.",
        render: () => `<div class="gd-scale">${[4, 8, 12, 16, 20, 24, 32, 40, 56].map((n) => `<div class="gd-scale__item"><i style="width:${n / 10}rem;height:${n / 10}rem"></i>${n}</div>`).join("")}</div>` + table(["토큰", "값", "쓰임"], [["<code>--sk-r-card</code>", "0", "고객 카드 · 사진 칸"], ["<code>--sk-r-ad</code>", "2rem", "관리자 카드"], ["<code>--sk-r-pill</code>", "99.9rem", "버튼 · 칩 · 배지"], ["<code>--sk-touch</code>", "4.4rem", "누르는 곳 최소 높이 (iPad)"], ["<code>--sk-elev-1~4</code>", "그림자", "1 관리자 카드 · 2 메뉴 · 3 조건 검색 창 · 4 직원 모드"]]) },
      { id: "icon", title: "아이콘", icon: "star", short: "선 아이콘 24 · currentColor",
        desc: "<code>&lt;svg class=\"sk-ic\"&gt;&lt;use href=\"#i-search\"/&gt;&lt;/svg&gt;</code> 또는 <code>SK.ic(\"search\")</code>. 색은 글자색을 따른다.",
        render: () => `<div class="gd-grid" style="grid-template-columns:repeat(auto-fill,minmax(10rem,1fr))">${window.SK.icons.map((n) => `<div class="gd-card" style="justify-items:center;padding:1.6rem;gap:.6rem">${ic(n)}<code style="font-size:1.1rem">${n}</code></div>`).join("")}</div>` },
      { id: "a11y", title: "접근성 · 손가락", icon: "user", short: "44 · 초점 고리 · 움직임 줄이기",
        desc: "매장 iPad 는 손가락으로 누른다. 누르는 곳은 4.4rem 이상, 키보드 초점은 골드 2px 고리, OS 의 움직임 줄이기를 따른다.",
        render: () => checklist("a11y", ["누르는 곳은 모두 <b>4.4rem</b> 이상 (점 · 아이콘 버튼은 투명 영역으로 넓힘)", "초점 고리는 키보드일 때만 — <code>:focus-visible</code>", "색만으로 구분하지 않기 — SOLD OUT 은 배지 글자 + 흐림 + 취소선", "아이콘만 있는 버튼엔 <code>aria-label</code>", "잠긴 맛 단계 · 0개 칩은 이유를 aria-label 로 (결과 없음)", "<code>prefers-reduced-motion</code> 이면 나타남 · 이동을 끈다"]) },
    ] },

    /* ═══════════ 움직임 ═══════════ */
    { title: "움직임", items: [
      { id: "motion", title: "시간 · 곡선", icon: "clock", short: "0.1 ~ 0.6s · standard · emphasized",
        desc: "움직임은 상태가 바뀐 걸 알려 줄 때만. 토큰(<code>--sk-dur-*</code> · <code>--sk-ease-*</code>)만 쓴다.",
        render: () => `<div class="gd-curves">${[["standard", ".2,0,0,1", "색 · 흐림 · 대부분"], ["emphasized", ".2,.8,.2,1", "들어옴 · 슬라이더 동그라미 · 탭 밑줄"], ["exit", ".4,0,1,1", "사라짐"], ["spring", ".34,1.56,.64,1", "스위치 · PIN 점"]].map(([n, v, d]) => { const [a, b, c, e] = v.split(",").map(Number); return `<div class="gd-curve"><svg viewBox="0 0 100 60" preserveAspectRatio="none"><line x1="0" y1="60" x2="100" y2="0"/><path d="M0 60 C ${a * 100} ${60 - b * 60}, ${c * 100} ${60 - e * 60}, 100 0"/></svg><b>--sk-ease-${n}</b><span>${d}</span><div class="gd-curve__track"><i class="gd-curve__dot" style="transition:left .6s cubic-bezier(${v})"></i></div></div>`; }).join("")}</div>` + table(["토큰", "값", "쓰임"], [["--sk-dur-instant", ".1s", "누름"], ["--sk-dur-fast", ".15s", "색 · 칩"], ["--sk-dur-base", ".25s", "창 열고 닫기 · 슬라이더"], ["--sk-dur-slow", ".4s", "나타남 · 갤러리"], ["--sk-dur-slower", ".6s", "첫 화면"]].map((r) => [`<code>${r[0]}</code>`, r[1], r[2]])) },
      { id: "reveal", title: "나타남", icon: "sparkle", short: "data-sk-reveal · 스크롤로 들어오면",
        examples: [{ title: "구역 나타남", replay: true, motion: M(".4s", "emphasized", "1.6rem 위로"), html: () => `<div data-sk-reveal style="flex:1">${P.cards(S.slice(0, 4))}</div>` }] },
    ] },

    /* ═══════════ 기본 부품 ═══════════ */
    { title: "기본 부품", items: [
      { id: "button", title: "버튼", cls: "sk-btn", icon: "box", short: "테두리형 · 핵심 하나만 골드 채움",
        desc: "고객 화면 버튼은 테두리형. <b>골드 채움(--gold-fill)은 화면에 하나</b> — \"n개 사케 보기\" · \"적용\". 관리자 주 버튼은 진갈색(--dark).",
        examples: [
          { title: "종류", html: `<button class="sk-btn">기본</button><button class="sk-btn sk-btn--gold">사케 추천받기</button><button class="sk-btn sk-btn--gold-fill">12개 사케 보기</button><button class="sk-btn sk-btn--ghost">잘 모르겠어요</button><button class="sk-btn sk-btn--gold sk-btn--sm">${ic("lock", "sk-ic--sm")}직원 모드</button>` },
          { title: "상태", html: () => ST([["기본", "", `<button class="sk-btn sk-btn--gold">추천받기</button>`], ["hover", ".is-hover", `<button class="sk-btn sk-btn--gold is-hover">추천받기</button>`], ["초점", ".is-focus", `<button class="sk-btn sk-btn--gold is-focus">추천받기</button>`], ["누름", ".is-active", `<button class="sk-btn sk-btn--gold is-active">추천받기</button>`], ["로딩", ".is-loading", `<button class="sk-btn sk-btn--gold-fill is-loading">저장</button>`], ["비활성", ":disabled", `<button class="sk-btn" disabled>추천받기</button>`]]) },
          { title: "관리자", admin: true, html: `<button class="sk-btn sk-btn--dark">저장</button><button class="sk-btn sk-btn--gold-fill">3건 저장</button><button class="sk-btn">CSV 가져오기</button><button class="sk-btn sk-btn--ghost">되돌리기</button><button class="sk-btn sk-btn--danger">숨기기</button>` },
        ],
        spec: [["sk-btn", "4.8rem · 패딩 0 2.2rem", "테두리 0.1rem --sk-line"], ["--gold · --gold-fill", "골드 테두리 · 골드 바탕", "채움은 화면에 하나"], ["--sm · --lg · --block", "3.6 · 5.4rem · 100%", ""], ["--dark · --danger", "관리자 주 버튼 · 위험", ""]],
        rules: [[1, "핵심 버튼 하나만 채움", "나머지는 테두리형"], [0, "버튼 높이 4.4rem 미만", "--sm(3.6rem)은 마우스 위주 관리자 표 안에서만"]] },
      { id: "chip", title: "칩", cls: "sk-chip", icon: "tag", short: "선택 = 골드 바탕 · 개수 · 0개면 숨김",
        desc: "분류 칩은 다중 선택 — 같은 분류 OR, 분류끼리 AND. 결과 수를 붙이고 결과가 0개가 되는 칩은 숨긴다. 탭 칩은 하나만(single).",
        examples: [
          { title: "다중 선택 (조건 검색 가격대)", html: () => P.chips([["3만 원 미만", 7], ["3~5만 원", 12, true], ["5~10만 원", 8], ["10만 원 이상", 3]]) },
          { title: "하나만 (목록 탭 칩)", html: () => P.chips([["전체", null, true], ["가볍고 깔끔", 8], ["화사한 과일향", 9], ["부드럽고 달콤", 6], ["진하고 감칠맛", 7]], { single: true }) },
          { title: "적용된 조건 [향 4단계 ×]", html: `<div class="sk-applied"><button class="sk-chip">향 4단계<span class="sk-chip__x">${ic("close", "sk-ic--xs")}</span></button><button class="sk-chip">3~5만 원<span class="sk-chip__x">${ic("close", "sk-ic--xs")}</span></button><button class="sk-btn sk-btn--ghost sk-btn--sm">조건 바꾸기</button><button class="sk-btn sk-btn--ghost sk-btn--sm">모두 지우기</button></div>` },
          { title: "읽기 전용 꼬리표 (음식 · 추천 이유)", html: `<span class="sk-tag">흰살생선 회</span><span class="sk-tag">맛 ✓</span><span class="sk-tag">예산 ✓</span><span class="sk-tag">페어링 ✓</span><span class="sk-tag sk-tag--solid">차갑게</span>` },
        ],
        spec: [["sk-chip", "3.4rem · 패딩 0 1.4rem", "선택 is-on / aria-pressed"], ["__n", "1.1rem 보조 글자", "결과 수"], ["sk-tag", "3rem 골드 테두리", "누르지 않는 표시"]],
        screens: [["C-002", "목록 · 분류 탭", "c-list"], ["C-003", "조건 검색", "c-search"], ["C-004", "상품 상세", "c-detail"]] },
      { id: "field", title: "입력 칸", cls: "sk-field · sk-input", icon: "menu", short: "4.4rem · 오류 빨강 + 흔들림",
        examples: [
          { title: "고객 (이름으로 찾기)", html: `<div class="sk-field" style="flex:1"><label class="sk-field__label">이름으로 찾기</label><input class="sk-input sk-input--pill" placeholder="한글명 · 일본어명 · 양조장"></div>` },
          { title: "관리자 · 확인", admin: true, html: `<form data-sk-validate style="display:grid;gap:1.6rem;flex:1;grid-template-columns:1fr 1fr" onsubmit="event.preventDefault()"><div class="sk-field"><label class="sk-field__label" for="g-name">제품명<span class="sk-field__req">●</span></label><input class="sk-input" id="g-name" required></div><div class="sk-field"><label class="sk-field__label" for="g-line">한 줄 문구</label><input class="sk-input" id="g-line" maxlength="60" data-sk-field-count="40" value="멜론 향이 피어나는 맑은 대표 다이긴조"><span class="sk-field__count"></span></div><button class="sk-btn sk-btn--dark" type="submit">저장</button></form>` },
        ],
        rules: [[1, "필수는 ● (빨강)", "필수가 비면 판매중 저장 불가 → 비노출로 임시 저장"], [0, "placeholder 를 라벨 대신", "라벨은 항상 위에"]] },
      { id: "select", title: "고르기 · 스위치 · 묶음 버튼", cls: "sk-select · sk-switch · sk-seg", icon: "down", short: "드롭다운 · 켜고 끄기 · 일간/주간/월간",
        examples: [{ title: "관리자", admin: true, html: `<div class="sk-select" data-sk-dropdown><button type="button" class="sk-select__btn" data-sk-dropdown-toggle><span data-sk-dropdown-label>판매중</span>${ic("down", "sk-ic--sm")}</button><div class="sk-select__list" role="listbox">${["판매중", "SOLD OUT", "재입고 예정", "시즌 종료", "비노출"].map((s, i) => `<div class="sk-select__opt ${i === 0 ? "is-on" : ""}" role="option" data-sk-value="${s}">${s}</div>`).join("")}</div></div><button type="button" class="sk-switch is-on" aria-pressed="true" data-sk-toggle-group><i class="sk-switch__track"></i>직원 추천</button>${P.seg(["일간", "주간", "월간"], "일간")}` }],
        spec: [["sk-select", "4.4rem · 방향키 · Esc", "sk.js data-sk-dropdown"], ["sk-switch", "4.8 × 2.8rem", "is-on"], ["sk-seg", "3.6rem 칸", "선택 진갈색 (--dark 는 골드)"]] },
      { id: "tabs", title: "탭", cls: "sk-tabs", icon: "menu", short: "골드 밑줄이 미끄러짐",
        examples: [{ title: "상단 바 탭", motion: M(".25s", "emphasized", "밑줄 이동"), html: `<div class="sk-tabs" data-sk-tabs data-sk-ink>${["전체 사케", "지역", "양조장", "종류", "계절·한정"].map((t, i) => `<a class="sk-tabs__tab ${i === 0 ? "is-on" : ""}" data-sk-tab>${t}</a>`).join("")}</div>` }],
        screens: [["C-001", "홈", "c-home"], ["C-002", "목록 · 분류 탭", "c-list"]] },
      { id: "acc", title: "접기 · 도움말", cls: "sk-acc · sk-tip", icon: "info", short: "일본주도 · 산도 ⓘ 접기",
        desc: "일본주도 · 산도 손님 노출은 설정값 — 기본 \"ⓘ 접기\".",
        examples: [{ title: "상세 정보 표 아래", col: true, html: `<div class="sk-acc" data-sk-accordion><div class="sk-acc__item"><button type="button" class="sk-acc__head">ⓘ 일본주도 · 산도 ${ic("down", "sk-ic--sm")}</button><div class="sk-acc__body"><div><table class="sk-info"><tr><th>일본주도</th><td>+2 (조금 드라이)</td></tr><tr><th>산도</th><td>1.3</td></tr></table></div></div></div></div><span class="sk-tip">${ic("info", "sk-ic--sm")}가격 문의?<span class="sk-tip__box">현재 모드 가격이 정해지지 않은 상품이에요. 직원에게 물어 보세요.</span></span>` }] },
      { id: "toast", title: "안내 띠 · 확인 창 · 로딩", cls: "sk-toast · sk-modal · sk-loading", icon: "alert", short: "SK.toast · SK.confirm · SK.loading",
        examples: [
          { title: "눌러 보기", html: `<button class="sk-btn sk-btn--gold" onclick="SK.toast('매장 식사 가격으로 바꿨습니다', {root: this.closest('.gd-example__stage')})">안내 띠</button><button class="sk-btn" onclick="SK.confirm({title:'저장하지 않고 나갈까요?', desc:'고친 3건이 사라집니다.', ok:'나가기', danger:true, root:this.closest('.gd-example__stage')})">확인 창</button><button class="sk-btn" onclick="const s=this.closest('.gd-example__stage');SK.loading(true,'저장 중이에요',s);setTimeout(()=>SK.loading(false,'',s),1200)">로딩 막</button>`, stageStyle: "min-height:24rem", motion: M(".25s", "emphasized", "위에서 1.6rem") },
        ] },
      { id: "states", title: "로딩 · 빈 상태 · 오류", cls: "sk-skel · sk-empty", icon: "refresh", short: "모든 데이터 영역에 세 가지",
        desc: "목록 · 상세 · 추천 · 관리자 표 — 데이터가 들어가는 모든 곳에 스켈레톤 · 빈 상태 · 오류(다시 시도)를 둔다.",
        examples: [{ title: "세 가지", html: () => ST([["로딩", ".sk-skel", `<div style="width:12rem"><i class="sk-skel sk-skel--photo"></i><i class="sk-skel sk-skel--line" style="width:60%"></i><i class="sk-skel sk-skel--line"></i></div>`], ["빈 상태", ".sk-empty", `<div class="sk-empty"><b class="sk-empty__title">조건에 맞는 사케가 없습니다</b><span class="sk-empty__desc">조건을 조금 줄여 보세요</span><button class="sk-btn sk-btn--gold sk-btn--sm">모두 지우기</button></div>`], ["오류", ".sk-empty--error", `<div class="sk-empty sk-empty--error"><span class="sk-empty__icon">${ic("alert", "sk-ic--lg")}</span><span class="sk-empty__desc">네트워크에 연결할 수 없습니다</span><button class="sk-btn sk-btn--sm">${ic("refresh", "sk-ic--sm")}다시 시도</button></div>`]], "24rem") }] },
    ] },

    /* ═══════════ 사케 부품 ═══════════ */
    { title: "사케 부품", items: [
      { id: "card", title: "상품 카드 · 배지 · 가격", cls: "sk-card · sk-badge · sk-price", icon: "bottle", short: "아이보리 사진 칸 · 명조 이름 · 골드 가격",
        thumb: () => `<div style="width:8rem">${P.card(S[0])}</div>`,
        desc: "사진 칸(3:4) + 분류 · 지역, 명조 이름, 일본어명, 양조장, 골드 가격. 가격은 <b>현재 모드 가격 하나만</b> — 비어 있으면 \"가격 문의\". 배지 우선순위: SOLD OUT → 재입고 예정 → 계절 한정/한정.",
        examples: [
          { title: "상태별", html: () => P.cards([S[0], S[1], S[2], S[3]]) },
          { title: "가격 문의", desc: "현재 모드 가격이 비어 있을 때 · 추천 대상에서 제외", html: () => `<div style="width:24rem">${P.card({ ...S[5], noPrice: true })}</div>` },
          { title: "가로형 (추천 결과 2~5위)", html: () => `<div style="flex:1;max-width:56rem">${P.card(S[4], { row: true, desc: true, reasons: ["맛", "예산"] })}</div>` },
          { title: "폰 2열", frame: "phone", html: () => `<div class="sk-wrap" style="padding-top:2rem;padding-bottom:2rem">${P.cards(S.slice(0, 4))}</div>` },
        ],
        spec: [["sk-card", "사진 + 글 · gap 0.2rem", "is-soldout = 흐림 .55 + 가격 취소선"], ["sk-thumb", "3:4 · --sk-photo", "사진 칸 배경 4종 (설정)"], ["sk-badge --soldout · --restock", "2.6rem", "\"재입고 예정 12/5\""], ["sk-price --ask · --lg", "1.6rem 골드", "가격 문의 · 상세 2.6rem"], ["sk-cards", "4열 / 3열 / 2열", "iPad · 세로 · 폰"]],
        rules: [[1, "가격은 하나", "서버가 현재 모드 가격 1개만 내려준다"], [0, "매장가 · 소매가를 함께", "손님 화면 어디에도 두 가격을 같이 두지 않는다"], [1, "SOLD OUT 은 맨 뒤", "설정으로 숨김도 가능"]],
        screens: [["C-001", "홈", "c-home"], ["C-002", "목록", "c-list"], ["C-008", "추천 결과", "c-result"]] },
      { id: "taste", title: "맛 슬라이더", cls: "sk-taste · [data-sk-taste]", icon: "filter", short: "점 5개 · 골드 동그라미 · ±1 검색",
        desc: "선 위 점 5개를 눌러 1~5단계. 같은 점을 다시 누르면 해제. 선택 단계 ±1 범위로 찾는다. 결과가 0개가 되는 단계는 <code>is-locked</code>(예: 향 1단계).",
        examples: [{ title: "눌러 보기", col: true, dark: true, motion: M(".25s", "emphasized", "동그라미 이동"), html: () => P.tastes({ 0: 3, 5: 4 }, { 5: [1] }) }],
        spec: [["sk-taste", "5.6rem | 1fr | 7.2rem", "폰 4.8 | 1fr | 5.6"], ["__dot · is-locked", "1.2rem · 누르는 곳 4.4rem", "잠금 투명 .3"], ["__knob", "1.8rem 골드", "left 0~100%"]],
        screens: [["C-003", "조건 검색", "c-search"]] },
      { id: "radar", title: "맛 레이더 · 막대", cls: "sk-radar · sk-bars", icon: "chart", short: "6축 · 레이더 ↔ 막대",
        examples: [{ title: "상세 맛 성향", html: () => `<div style="flex:1;max-width:30rem">${P.radar(S[0].taste)}</div><div style="flex:1">${P.bars(S[0].taste)}</div>` }],
        spec: [["sk-radar", "최대 30rem", "단맛 · 드라이 · 산미 · 감칠맛 · 바디 · 향"], ["sk-bars", "5.6rem | 1fr | 3.2rem", "0.8rem 막대"]] },
      { id: "search", title: "조건 검색 창", cls: "sk-search · [data-sk-pop]", icon: "search", short: "버튼 아래 작은 창 · 60rem · 72rem",
        desc: "상단 바 \"조건 검색\"을 누르면 페이지 이동 없이 버튼 바로 아래 작은 창 (iPad 폭 60rem · 최대 높이 72rem · 내부 스크롤 · 1열: 이름 → 맛 → 분류). 뒤 화면 살짝 어둡게, 바깥 · × · 버튼 다시 누름으로 닫힘. 폰은 아래에서 올라오는 전체 폭 시트.",
        examples: [
          { title: "창 (펼친 모양)", dark: true, stageStyle: "justify-content:center", html: () => P.search({ static: true }) },
          { title: "상단 바에서 열기 — iPad", frame: "ipad", frameH: 800, html: () => P.head("전체 사케", { search: P.search() }) + P.hero() },
        ],
        screens: [["C-003", "조건 검색", "c-search"]] },
      { id: "quiz", title: "설문", cls: "sk-quiz", icon: "sparkle", short: "n / 4 · 2×2 선택 카드 · 고르면 바로 다음",
        examples: [{ title: "iPad", frame: "ipad", frameH: 800, html: () => P.subhead("처음으로", `<a class="sk-btn sk-btn--ghost sk-btn--sm">처음으로</a>`) + `<div class="sk-wrap" style="padding-top:4rem">${P.quiz()}</div>` }, { title: "폰 (세로 목록)", frame: "phone", frameH: 844, html: () => P.subhead("이전", "") + `<div class="sk-wrap" style="padding-top:2.4rem">${P.quiz(2)}</div>` }],
        screens: [["C-005~007", "설문", "c-quiz"]] },
      { id: "result", title: "추천 결과", cls: "sk-result", icon: "star", short: "요약 → 1위 큰 카드 → 2~5위",
        examples: [{ title: "iPad", frame: "ipad", frameH: 1200, html: () => P.subhead("다시 하기", "") + `<div class="sk-wrap" style="padding:4rem var(--sk-gutter)">${P.result()}</div>` }],
        screens: [["C-008", "추천 결과", "c-result"]] },
      { id: "gallery", title: "사진 갤러리 · 상세", cls: "sk-gallery", icon: "camera", short: "최대 5장 · 썸네일 골드 외곽선",
        examples: [{ title: "상세 — iPad", frame: "ipad", frameH: 980, html: () => P.subhead() + P.detail() }],
        screens: [["C-004", "상품 상세", "c-detail"]] },
      { id: "pin", title: "직원 모드 PIN", cls: "sk-pin · sk-staff", icon: "lock", short: "원형 키패드 · 5회 틀리면 1분 잠금",
        desc: "PIN 4자리. 입력 수만큼 점이 골드로, 틀리면 흔들림. 예시 PIN 은 1234 (실제 판단은 서버).",
        examples: [{ title: "PIN → 모드 고르기", dark: true, stageStyle: "justify-content:center;gap:3.2rem", html: () => P.staff() + P.staffModes() }],
        screens: [["C-010", "직원 모드", "c-staff"]] },
    ] },

    /* ═══════════ 매장 틀 ═══════════ */
    { title: "매장 틀", items: [
      { id: "home", title: "홈 · 상단 바 · 하단 바", cls: "sk-head · sk-hero · sk-finder · sk-foot", icon: "home", short: "iPad 1280 · 폰 390",
        examples: [
          { title: "iPad 가로 1280", frame: "ipad", frameH: 1600, html: () => P.head("전체 사케", { search: P.search() }) + P.hero() + P.finder() + P.section("SEASONAL · LIMITED", "이번 계절 · 한정", "", P.cards(S.slice(0, 4)), { more: "전체 보기" }) + `<div style="height:5.6rem"></div>` + P.foot() },
          { title: "휴대폰 390", frame: "phone", frameH: 1400, html: () => P.head("전체 사케", { search: P.search() }) + P.hero() + P.section("SEASONAL · LIMITED", "이번 계절 · 한정", "", P.cards(S.slice(0, 2)), { more: "전체" }) + `<div style="height:4rem"></div>` + P.foot("표시 가격은 병으로 구매하실 때의 가격입니다.", false) },
        ],
        rules: [[1, "로고는 맨 위로 · 홈", "직원 모드 진입점이 아니다"], [0, "휴대폰에 직원 모드 버튼", "매장 iPad 에서만 보인다"]],
        screens: [["C-001", "홈", "c-home"], ["C-010", "직원 모드", "c-staff"]] },
    ] },

    /* ═══════════ 관리자 ═══════════ */
    { title: "관리자", note: true, desc: "관리자 화면은 <code>.sk-admin-page</code>(또는 .sk-admin) 안에서 글자 · 선 토큰을 밝은 바탕용으로 덮어쓴다. 카드 안에는 그라데이션을 쓰지 않는다.", items: [
      { id: "ad-frame", title: "틀 · 사이드바", cls: "sk-ad · sk-side", icon: "grid", short: "그룹: 운영 · 상품 데이터 · 추천 · 설정",
        examples: [{ title: "대시보드 — PC", frame: "pc", admin: true, frameH: 900, html: () => P.ad("대시보드", "대시보드", "오늘 (11월 26일) · 어제 대비", `<a class="sk-btn sk-btn--sm">${ic("info", "sk-ic--sm")}화면명세서</a>${P.seg(["일간", "주간", "월간"], "일간")}`, `<div class="sk-stats">${P.stat("매출", "83만 원", "어제 대비 ▲ 88.7%", "sk-stat--strong")}${P.stat("판매량", "8병", "어제 대비 ▲ 0%")}${P.stat("재고 부족 (3병 이하)", "6종", "누르면 상품 관리", "is-warn")}${P.stat("SOLD OUT", "2종", "자동 SOLD OUT 포함", "is-warn")}</div><div class="sk-row-grid" style="margin-top:1.6rem"><div class="sk-ad-card sk-span-6"><p class="sk-ad-card__title">시간대별 매출</p>${P.chart()}</div><div class="sk-ad-card sk-span-6"><p class="sk-ad-card__title">많이 팔린 사케 TOP 5<a>판매 현황 ›</a></p>${table(["", "", ""], S.slice(0, 5).map((s, i) => [`<b>${i + 1}</b>`, s.name, `<b>${5 - i}병</b>`])).replace('class="gd-table"', 'class="sk-table" style="box-shadow:none;background:none"')}</div></div>`) }] },
      { id: "ad-stat", title: "숫자 카드 · 차트", cls: "sk-stat · sk-chart · sk-hbar", icon: "chart", short: "매출 진갈색 · 빗금 막대 3색",
        desc: "\"수익\"이 아니라 <b>매출</b>. 막대는 빗금 패턴, 색은 #231B07 · #8A6A2E · #C9B38A 만. 최고 칸 진갈색, 누르면 그 칸 매출.",
        examples: [
          { title: "숫자 4개", admin: true, html: () => `<div class="sk-stats" style="flex:1">${P.stat("매출", "184만 원", "지난주 대비 ▲ 12.4%", "sk-stat--strong")}${P.stat("판매량", "31병", "지난주 대비 ▲ 3병")}${P.stat("재고 부족", "4종", "", "is-warn")}${P.stat("SOLD OUT", "2종", "", "is-warn")}</div>` },
          { title: "매출 추이 · 종류별 비중 (막대를 눌러 보기)", admin: true, html: () => `<div class="sk-ad-card" style="flex:1.4">${P.chart()}</div><div class="sk-ad-card" style="flex:1;display:grid;gap:1.4rem">${[["준마이 다이긴조", 42, "dark"], ["준마이 긴조", 28, "bronze"], ["준마이", 18, ""]].map(([t, n, c]) => `<div><div style="display:flex;justify-content:space-between;font-size:1.4rem"><span>${t}</span><b>${n}%</b></div><div class="sk-hbar ${c ? "sk-hbar--" + c : ""}"><i style="width:${n}%"></i></div></div>`).join("")}</div>` },
        ],
        screens: [["A-002", "대시보드", "a-dashboard"], ["A-005", "판매 현황", "a-sales"]] },
      { id: "ad-table", title: "표 · 바로 수정 · 저장 막대", cls: "sk-table · sk-qty · sk-pill · sk-savebar", icon: "box", short: "고친 행 연한 갈색 · n건 저장",
        desc: "표에서 바로 고치고 한 번에 저장. 고친 행은 연한 갈색, 재고를 줄이면 사유(판매 · 파손 · 시음 · 조정, 기본 판매). \"고객 화면\" 칸은 계산값 — 판매중 AND 재고 ≤ 0 → SOLD OUT.",
        examples: [{ title: "상품 관리 표", admin: true, col: true, html: () => `<table class="sk-table"><tr><th>상품</th><th>소매가</th><th>매장가</th><th>재고</th><th>판매상태</th><th>고객 화면</th></tr><tr><td><b>${S[0].name}</b><span class="sk-table__sub">${S[0].type} · ${S[0].region}</span></td><td><input class="sk-input" value="68,000" style="width:11rem;text-align:right"></td><td><input class="sk-input" value="109,000" style="width:11rem;text-align:right"></td><td>${P.qty(8)}</td><td>${P.pill("판매중")}</td><td>${P.pill("판매중")}</td></tr><tr class="is-dirty"><td><b>${S[3].name}</b><span class="sk-table__sub">${S[3].type} · ${S[3].region}</span></td><td><input class="sk-input" value="27,000" style="width:11rem;text-align:right"></td><td><input class="sk-input" value="43,000" style="width:11rem;text-align:right"></td><td>${P.qty(0, { reason: true })}</td><td>${P.pill("판매중")}</td><td>${P.pill("SOLD OUT")}<span class="sk-table__sub">재고 0 → 자동</span></td></tr></table><div class="sk-savebar" style="position:static"><div class="sk-savebar__in">1건 변경됨<button class="sk-btn sk-btn--ghost sk-btn--sm">되돌리기</button><button class="sk-btn sk-btn--gold-fill sk-btn--sm">1건 저장</button></div></div>` }, { title: "판매상태 5종", admin: true, html: () => ["판매중", "SOLD OUT", "재입고 예정", "시즌 종료", "비노출"].map(P.pill).join("") }],
        screens: [["A-003", "상품 관리", "a-products"]] },
      { id: "ad-qr", title: "QR 라벨", cls: "sk-qrlabel", icon: "qr", short: "갈색 바탕 · QR · 상품명 · 안내 · 가격 없음",
        examples: [{ title: "A4 3×4 라벨 (예시 무늬)", admin: true, html: () => `<div style="display:grid;grid-template-columns:repeat(3,14rem);gap:1rem">${S.slice(0, 3).map((s, i) => P.qrLabel(s, i + 1)).join("")}</div>` }],
        screens: [["A-011", "QR 출력", "a-qr"]] },
    ] },

    /* ═══════════ 콘텐츠 규칙 ═══════════ */
    { title: "콘텐츠 규칙", items: [
      { id: "words", title: "문구", icon: "menu", short: "SOLD OUT · 가격 문의 · 매출",
        render: () => table(["상황", "쓰는 문구", "쓰지 않는 문구"], [["재고 없음", "<b>SOLD OUT</b>", "품절"], ["현재 모드 가격 없음", "가격 문의", "0원 · -"], ["관리자 금액", "매출", "수익"], ["재입고", "재입고 예정 12/5", "입고 대기"], ["시즌 종료 상세", "이번 시즌 판매가 끝났습니다", ""], ["비노출 상세", "현재 안내하지 않는 상품", "삭제된 상품"], ["완화한 추천", "조건을 조금 넓혀 찾았어요", ""], ["모드 바꿈", "매장 식사 가격으로 바꿨습니다", ""]]),
        rules: [[1, "손님 문구는 존댓말 · 짧게", "\"골라 보세요\" · \"찾아 드려요\""], [0, "dine · retail 같은 내부 이름", "주소 · 화면 · 응답 어디에도 드러내지 않는다"]] },
    ] },

    /* ═══════════ 개발 인계 ═══════════ */
    { title: "개발 인계", items: [
      { id: "react", title: "React 앱과 짝", icon: "link", short: "클래스 ↔ src/components",
        desc: "React 앱은 같은 모양을 Tailwind + 컴포넌트로 다시 만들었다. 토큰 값은 <code>src/index.css @theme</code> 와 <code>common.css</code> 가 같아야 한다.",
        render: () => table(["가이드 (main.css)", "앱 (frontend/src)", "비고"], [["sk-card · sk-thumb · sk-badge · sk-price", "components/ui/SakeCard · Bottle · SoldOutBadge", ""], ["sk-taste", "components/ui/TasteSlider", "관리자 0.5 단위"], ["sk-radar · sk-bars", "components/ui/TasteRadar (TasteRadar · TasteBars)", ""], ["sk-search", "components/search/SearchPanel", "패싯 = 서버 /api/products"], ["sk-pin · sk-staff", "components/ui/PinPad · views/customer/StaffView", "잠금 = 서버"], ["sk-chip · sk-tag", "components/ui/Chip (Chip · GoldTag)", ""], ["sk-head · sk-foot", "components/layout/CustomerShell", ""], ["sk-side · sk-ad", "components/layout/AdminShell · Sidebar · Topbar", ""], ["sk-stat · sk-chart", "components/dashboard/Charts (recharts)", ""], ["sk-pill", "components/ui/StatusPill", ""], ["sk-toast", "components/ui/Toast", ""]]) },
      { id: "check", title: "점검표 (iPad 실기기)", icon: "check", short: "누르면 체크 · 이 브라우저에 기억",
        render: () => checklist("qa", ["iPad 가로 1280 — 상단 바 한 줄, 카드 4열", "모든 버튼 · 칩 · 점이 손가락으로 눌림 (4.4rem)", "조건 검색 창: 바깥 누름 · × · 버튼 다시 누름으로 닫힘", "직원 모드: PIN 5회 틀리면 1분 잠금, 모드 바꾸면 모든 가격이 바뀜", "휴대폰(QR)에서 직원 모드 버튼이 안 보임", "진열대 QR → 소매가, 테이블 QR → 매장가", "개발자 도구 응답에 가격이 1개만, dine/retail 글자가 없음", "SOLD OUT 상품: 목록 맨 뒤 흐림 · 상세 취소선 + 비슷한 사케", "목록 · 상세 · 결과 · 관리자 표 — 로딩 · 빈 · 오류 세 가지", "90초 무입력 자동 초기화 (설정을 켰을 때)"]) },
    ] },
  ];
})();
