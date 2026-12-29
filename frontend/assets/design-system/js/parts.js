/* ==========================================================================
   parts.js — 화면 조각 HTML (window.SKP) · 디자인가이드(guide.js) · 화면명세서(spec.js) 공용
   - 모든 조각은 main.css 클래스만 쓴다 → 가이드 · 명세서 · 앱이 같은 모양
   - 상품명 · 양조장 · 가격은 모두 가상의 예시 (개발 시드와 같은 이름)
   - 동작은 sk.js 의 data-sk-* 속성 (맛 슬라이더 · 펼침 창 · PIN · 탭 · 토글 묶음 …)
   ========================================================================== */
(function () {
  const ic = (n, c = "") => window.SK.ic(n, c);
  const AXES = ["단맛", "드라이", "산미", "감칠맛", "바디", "향"];
  const AXIS_KEYS = ["sweet", "dry", "acid", "umami", "body", "aroma"];

  /* 가상의 예시 상품 (병 색은 LOOK 3색 중 하나) */
  const SAKES = [
    { name: "하쿠운 준마이 다이긴조", ja: "白雲 純米大吟醸", brew: "하쿠운도 주조", region: "니가타", type: "준마이 다이긴조", price: "68,000원", vol: "720ml", color: "#2E2410", taste: [3, 3, 3, 2, 2, 5], line: "멜론 향이 피어나는 맑은 대표 다이긴조" },
    { name: "미나세 나마자케 하루", ja: "水無瀬 生酒 春", brew: "미나세가와 양조", region: "야마가타", type: "준마이 긴조", price: "42,000원", vol: "720ml", color: "#4A3A17", taste: [3, 3, 3.5, 2.5, 2.5, 4.5], badge: "계절 한정", line: "봄에만 나오는 산뜻한 생주" },
    { name: "쓰키카게 야마하이 준마이", ja: "月影 山廃純米", brew: "쓰키카게 주조", region: "아키타", type: "준마이", price: "33,000원", vol: "720ml", color: "#5A4C2E", taste: [2, 3, 3.5, 4.5, 4.5, 2], badge: "재입고 예정 12/5", badgeCls: "sk-badge--restock", line: "데우면 살아나는 깊은 감칠맛" },
    { name: "가스미 니고리", ja: "霞 にごり", brew: "가스미다니 양조", region: "교토", type: "니고리", price: "27,000원", vol: "720ml", color: "#8A6A2E", taste: [4.5, 1.5, 2.5, 3, 4, 2.5], badge: "SOLD OUT", badgeCls: "sk-badge--soldout", out: true, line: "쌀의 단맛이 부드러운 탁주" },
    { name: "하쿠운 혼조조 카라구치", ja: "白雲 本醸造 辛口", brew: "하쿠운도 주조", region: "니가타", type: "혼조조", price: "24,000원", vol: "720ml", color: "#2E2410", taste: [1.5, 5, 2.5, 2, 2, 1.5], line: "초밥과 어울리는 깔끔한 드라이" },
    { name: "아카네즈 준마이 다이긴조", ja: "茜津 純米大吟醸", brew: "아카네즈 양조", region: "야마구치", type: "준마이 다이긴조", price: "158,000원", vol: "720ml", color: "#4A3A17", taste: [3, 2.5, 2.5, 2.5, 2.5, 5], badge: "한정", line: "23%까지 깎아 낸 투명한 향" },
  ];

  const P = {
    AXES, SAKES, ic,
    bottle: (c = "#2E2410") => `<svg class="sk-thumb__bottle" viewBox="0 0 60 160" aria-hidden="true"><path d="M24 4h12v26l8 14v108a4 4 0 01-4 4H20a4 4 0 01-4-4V44l8-14z" fill="${c}"/><rect x="19" y="78" width="22" height="30" rx="1" fill="#F3EEE6" opacity=".9"/><path d="M30 84v18M26 89h8M26 95h8" stroke="${c}" stroke-width="1.6"/></svg>`,
    badge: (text, cls = "") => text ? `<span class="sk-badge ${cls}">${text}</span>` : "",
    price: (now, o = {}) => now ? `<span class="sk-price ${o.out ? "is-soldout" : ""} ${o.lg ? "sk-price--lg" : ""}">${now}${o.vol ? `<span class="sk-price__vol">${o.vol}</span>` : ""}</span>` : `<span class="sk-price sk-price--ask">가격 문의</span>`,
    card: (s, o = {}) => `<a class="sk-card ${s.out ? "is-soldout" : ""} ${o.row ? "sk-card--row" : ""}"><div class="sk-thumb">${P.bottle(s.color)}${P.badge(s.badge, s.badgeCls)}</div><span class="sk-t-label">${s.type} · ${s.region}</span><b class="sk-card__name">${s.name}</b><span class="sk-card__ja">${s.ja}</span><span class="sk-card__brew">${s.brew}</span>${o.desc ? `<p class="sk-card__desc">${s.line}</p>` : ""}${P.price(s.noPrice ? null : s.price, { out: s.out, vol: s.vol })}${o.reasons ? `<div class="sk-result__reasons">${o.reasons.map((r) => `<span class="sk-tag">${r} ✓</span>`).join("")}</div>` : ""}</a>`,
    cards: (list, o) => `<div class="sk-cards">${list.map((s) => P.card(s, o)).join("")}</div>`,
    taste: (axis, name, v, locked = []) => `<div class="sk-taste" data-sk-taste data-axis="${axis}" data-value="${v || ""}"><span class="sk-taste__name">${name}</span><div class="sk-taste__track"><i class="sk-taste__knob" hidden></i>${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="sk-taste__dot ${locked.includes(n) ? "is-locked" : ""}" data-v="${n}" aria-label="${name} ${n}단계${locked.includes(n) ? " (결과 없음)" : ""}"></button>`).join("")}</div><b class="sk-taste__val">—</b></div>`,
    tastes: (vals = {}, locked = {}) => AXES.map((n, i) => P.taste(AXIS_KEYS[i], n, vals[i], locked[i])).join(""),
    radar: (t, size = 260) => {
      const c = size / 2, r = size / 2 - 34;
      const pt = (i, v) => { const a = -Math.PI / 2 + (i * Math.PI * 2) / 6, d = (v / 5) * r; return [c + Math.cos(a) * d, c + Math.sin(a) * d]; };
      const ring = (v) => AXES.map((_, i) => pt(i, v).join(",")).join(" ");
      return `<div class="sk-radar"><svg viewBox="0 0 ${size} ${size}" role="img" aria-label="${AXES.map((a, i) => a + " " + t[i]).join(", ")}">${[1, 2, 3, 4, 5].map((v) => `<polygon class="sk-radar__grid" points="${ring(v)}"/>`).join("")}${AXES.map((_, i) => { const [x, y] = pt(i, 5); return `<line class="sk-radar__grid" x1="${c}" y1="${c}" x2="${x}" y2="${y}"/>`; }).join("")}<polygon class="sk-radar__shape" points="${t.map((v, i) => pt(i, v).join(",")).join(" ")}"/>${t.map((v, i) => { const [x, y] = pt(i, v); return `<circle class="sk-radar__dot" cx="${x}" cy="${y}" r="3.2"/>`; }).join("")}${AXES.map((a, i) => { const [x, y] = pt(i, 6.15); return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle">${a}</text>`; }).join("")}</svg></div>`;
    },
    bars: (t) => `<div class="sk-bars">${AXES.map((a, i) => `<div class="sk-bars__row"><span>${a}</span><span class="sk-bars__track"><i style="width:${(t[i] / 5) * 100}%"></i></span><span class="sk-bars__val">${t[i]}</span></div>`).join("")}</div>`,
    chips: (list, o = {}) => `<div class="sk-chips ${o.scroll ? "sk-chips--scroll" : ""}" data-sk-toggle-group${o.single ? '="single"' : ""}>${list.map(([label, n, on]) => `<button type="button" class="sk-chip ${on ? "is-on" : ""}" aria-pressed="${on ? "true" : "false"}" data-sk-value="${label}">${label}${n !== undefined && n !== null ? `<span class="sk-chip__n">${n}</span>` : ""}</button>`).join("")}</div>`,

    /* ---------- 매장 틀 ---------- */
    head: (on = "", o = {}) => `<header class="sk-head" data-sk-sticky><div class="sk-wrap sk-head__in"><a class="sk-head__logo"><small>SAKE SELECT</small><b>사케 셀렉트</b></a><nav class="sk-head__nav"><a class="sk-head__reco">추천받기</a><i class="sk-head__sep"></i><div class="sk-tabs" data-sk-tabs data-sk-ink>${["전체 사케", "지역", "양조장", "종류", "계절·한정"].map((t) => `<a class="sk-tabs__tab ${t === on ? "is-on" : ""}" data-sk-tab>${t}</a>`).join("")}</div></nav><div class="sk-head__search" style="position:relative"><button type="button" class="sk-btn sk-btn--gold sk-btn--sm ${o.searchOpen ? "is-on" : ""}" data-sk-pop-toggle="#pop-search">${ic("filter", "sk-ic--sm")}조건 검색</button>${o.search || ""}</div></div></header>`,
    subhead: (back = "뒤로", act = `<a class="sk-btn sk-btn--gold sk-btn--sm">사케 추천받기</a>`) => `<header class="sk-head"><div class="sk-wrap sk-subhead"><a class="sk-subhead__back">${ic("left", "sk-ic--sm")}${back}</a><a class="sk-head__logo" style="text-align:center"><small>SAKE SELECT</small><b>사케 셀렉트</b></a><div class="sk-subhead__act">${act}</div></div></header>`,
    foot: (mode = "표시 가격은 매장에서 식사와 함께 즐기실 때의 가격입니다.", staff = true) => `<footer class="sk-foot"><div class="sk-wrap sk-foot__in"><div><p class="sk-foot__name">사케 셀렉트</p><p class="sk-foot__mode">${mode}</p></div><div class="sk-foot__acts"><a class="sk-btn sk-btn--ghost sk-btn--sm">${ic("info", "sk-ic--sm")}화면명세서</a>${staff ? `<button type="button" class="sk-btn sk-btn--gold sk-btn--sm" data-sk-open="#staff">${ic("lock", "sk-ic--sm")}직원 모드</button>` : ""}</div></div></footer>`,
    hero: () => `<section class="sk-wrap sk-hero"><div><p class="sk-t-label">SAKE SELECTION</p><h1 class="sk-hero__title">오늘의 한 잔을<br>함께 찾아 드립니다</h1><p class="sk-hero__sub">취향과 음식, 선물에 맞춰 사케를 골라 보세요.</p><a class="sk-btn sk-btn--gold sk-btn--lg sk-btn--block sk-hero__cta">사케 추천받기 ${ic("right", "sk-ic--sm")}</a></div><div class="sk-hero__art">${P.bottle("#3A2D10").replace('class="sk-thumb__bottle"', 'class="sk-hero__bottle"')}</div></section>`,
    finder: () => `<section class="sk-finder"><a class="sk-finder__item"><span class="sk-t-label">01 · TASTE</span><b>내 취향에 맞는 사케 찾기</b><span>경험과 좋아하는 맛, 향으로 찾아 드려요</span><em>시작하기 ${ic("right", "sk-ic--sm")}</em></a><a class="sk-finder__item"><span class="sk-t-label">02 · FOOD</span><b>음식과 어울리는 사케 찾기</b><span>오늘 드실 요리에 맞춰 골라 드려요</span><em>시작하기 ${ic("right", "sk-ic--sm")}</em></a><a class="sk-finder__item"><span class="sk-t-label">03 · GIFT</span><b>선물용 사케 찾기</b><span>받는 분과 예산에 맞춰 골라 드려요</span><em>시작하기 ${ic("right", "sk-ic--sm")}</em></a></section>`,
    section: (label, title, count, body, o = {}) => `<section class="sk-wrap sk-section"><div class="sk-section__head"><div><p class="sk-t-label">${label}</p><h2 class="sk-section__title">${title}${count ? `<small>${count}</small>` : ""}</h2></div>${o.more ? `<a class="sk-section__more">${o.more} ${ic("right", "sk-ic--sm")}</a>` : o.right || ""}</div>${o.chips || ""}${body}</section>`,

    /* 조건 검색 창 — static: 흐름 안에 펼쳐 둠 (가이드), 아니면 상단 바 버튼으로 여닫는 펼침 창 */
    search: (o = {}) => `<div class="sk-search ${o.static ? "is-static" : ""}" id="pop-search" ${o.static ? "" : "data-sk-pop"}><div class="sk-search__head"><b class="sk-h3">조건 검색</b><button type="button" class="sk-btn sk-btn--ghost sk-btn--sm" aria-label="닫기" data-sk-pop-toggle="#pop-search">${ic("close", "sk-ic--sm")}</button></div><div class="sk-search__body"><div class="sk-search__sec"><p class="sk-search__title">이름으로 찾기</p><input class="sk-input sk-input--pill" placeholder="한글명 · 일본어명 · 양조장"></div><div class="sk-search__sec"><p class="sk-search__title">맛 <button type="button" class="sk-btn sk-btn--ghost sk-btn--sm">맛 초기화</button></p>${P.tastes({ 5: 4 }, { 5: [1] })}</div><div class="sk-search__sec"><p class="sk-search__title">가격대 (현재 모드 가격)</p>${P.chips([["3만 원 미만", 7], ["3~5만 원", 12, true], ["5~10만 원", 8], ["10만 원 이상", 3]])}</div><div class="sk-search__sec"><p class="sk-search__title">지역</p>${P.chips([["니가타", 6], ["야마가타", 4], ["아키타", 3], ["교토", 3], ["효고", 2]])}</div><div class="sk-search__sec"><p class="sk-search__title">종류</p>${P.chips([["준마이 다이긴조", 8], ["준마이 긴조", 7], ["준마이", 5], ["니고리", 2]])}</div><div class="sk-search__sec"><p class="sk-search__title">계절 · 한정</p>${P.chips([["계절 한정", 3], ["한정", 2]])}</div></div><div class="sk-search__foot"><button type="button" class="sk-btn">전체 초기화</button><button type="button" class="sk-btn sk-btn--gold-fill">12개 사케 보기</button></div></div>`,

    quiz: (step = 1, q = "어떤 맛에 끌리세요?", opts = [["가볍고 깔끔", "드라이하고 산뜻한 맛"], ["화사한 과일향", "사과 · 멜론 같은 향긋함"], ["부드럽고 달콤", "은은한 단맛과 둥근 질감"], ["진하고 감칠맛", "쌀의 감칠맛과 묵직한 바디"]]) => `<div class="sk-quiz"><div class="sk-quiz__head"><span>내 취향에 맞는 사케 찾기</span><span class="sk-t-num">${step} / 4</span></div><div class="sk-progress"><i class="sk-progress__bar" style="width:${step * 25}%"></i></div><h1 class="sk-quiz__q">${q}</h1><div class="sk-quiz__opts">${opts.map(([b, s]) => `<button type="button" class="sk-quiz__opt"><b>${b}</b><span>${s}</span></button>`).join("")}</div><div class="sk-quiz__nav"><button type="button" class="sk-btn">${ic("left", "sk-ic--sm")}이전</button><button type="button" class="sk-btn sk-btn--ghost">잘 모르겠어요</button></div></div>`,

    result: () => `<div class="sk-result"><p class="sk-t-label">추천 결과</p><h1 class="sk-result__summary">화사한 과일향 · 화사하게 · 3~5만 원</h1><span class="sk-result__relaxed">${ic("info", "sk-ic--xs")} 조건을 조금 넓혀 찾았어요</span><div class="sk-result__first"><div class="sk-thumb">${P.bottle(SAKES[1].color)}${P.badge(SAKES[1].badge)}</div><div><p class="sk-result__rank">BEST MATCH · 1위</p><b class="sk-card__name sk-t-serif" style="display:block;margin-top:1rem">${SAKES[1].name}</b><span class="sk-card__ja">${SAKES[1].ja} · ${SAKES[1].brew}</span><p class="sk-card__desc" style="margin-top:1.2rem">${SAKES[1].line}</p><div style="margin-top:1.2rem">${P.price(SAKES[1].price, { vol: SAKES[1].vol, lg: true })}</div><div class="sk-result__reasons"><span class="sk-tag">맛 ✓</span><span class="sk-tag">예산 ✓</span></div></div></div><div class="sk-result__rest">${[SAKES[0], SAKES[5], SAKES[4]].map((s) => P.card(s, { row: true, desc: true, reasons: ["맛"] })).join("")}</div><p class="sk-result__note">추천은 맛 점수와 태그로 계산한 참고 결과예요. 자세한 맛은 직원에게 물어 보세요.</p><div class="sk-chips" style="margin-top:2rem"><a class="sk-btn">다시 하기</a><a class="sk-btn sk-btn--ghost">전체 사케 보기</a></div></div>`,

    gallery: (s = SAKES[0]) => `<div class="sk-gallery" data-sk-gallery><div class="sk-gallery__main"><div class="sk-gallery__track">${[s.color, "#4A3A17", "#5A4C2E"].map((c) => `<div class="sk-gallery__slide">${P.bottle(c)}</div>`).join("")}</div><span class="sk-gallery__count">1 / 3</span></div><div class="sk-gallery__thumbs">${[s.color, "#4A3A17", "#5A4C2E"].map((c, i) => `<button type="button" class="sk-gallery__thumb" aria-label="사진 ${i + 1}">${P.bottle(c).replace("sk-thumb__bottle", "")}</button>`).join("")}</div></div>`,

    detail: (s = SAKES[0], o = {}) => `<div class="sk-wrap" style="padding-top:2.4rem;padding-bottom:4.8rem"><p class="sk-crumb"><a>홈</a> › <a>${s.type}</a> › <span>${s.name}</span></p><div class="sk-row-grid" style="margin-top:2rem"><div class="sk-span-6">${P.gallery(s)}</div><div class="sk-span-6" style="display:grid;gap:1.6rem;align-content:start"><span class="sk-t-label">${s.type} · ${s.region}</span><h1 class="sk-h1">${s.name}</h1><p class="sk-t-2">${s.ja} · ${s.brew}</p><p class="sk-t-lg">${s.line}</p>${o.notice || ""}${P.price(s.price, { vol: s.vol, lg: true, out: s.out })}<div class="sk-ad-card" style="background:rgb(0 0 0 / .14);box-shadow:inset 0 0 0 .1rem var(--sk-line)"><div style="display:flex;justify-content:space-between;align-items:center"><b class="sk-t-label">맛 성향</b><div class="sk-seg sk-seg--dark" data-sk-toggle-group="single"><button type="button" class="is-on" aria-pressed="true">레이더</button><button type="button" aria-pressed="false">막대</button></div></div>${P.radar(s.taste)}</div><div class="sk-chips">${["흰살생선 회", "니기리", "카르파초"].map((f) => `<span class="sk-tag">${f}</span>`).join("")}<span class="sk-tag sk-tag--solid">차갑게</span></div></div></div></div>`,

    pin: (msg = "") => `<div class="sk-pin" data-sk-pin="1234"><div class="sk-pin__dots">${"<i class=\"sk-pin__dot\"></i>".repeat(4)}</div><div class="sk-pin__keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => `<button type="button" class="sk-pin__key" data-key="${k}">${k}</button>`).join("")}<span></span><button type="button" class="sk-pin__key" data-key="0">0</button><button type="button" class="sk-pin__key sk-pin__key--del" data-key="del" aria-label="지우기">${ic("left")}</button></div><p class="sk-pin__msg">${msg}</p></div>`,
    staff: () => `<div class="sk-staff"><p class="sk-t-label">STAFF ONLY</p><h2 class="sk-staff__title">직원 PIN 을 눌러 주세요</h2>${P.pin("예시 PIN 1234")}</div>`,
    staffModes: () => `<div class="sk-staff"><p class="sk-t-label">STAFF ONLY</p><h2 class="sk-staff__title">이 기기의 가격 모드</h2><div class="sk-staff__modes" data-sk-toggle-group="single"><button type="button" class="sk-staff__mode is-on" aria-pressed="true"><b>매장 식사</b><span>매장에서 식사와 함께 드실 때의 가격</span></button><button type="button" class="sk-staff__mode" aria-pressed="false"><b>병 구매 · 테이크아웃</b><span>병으로 구매해 가져가실 때의 가격</span></button></div><button type="button" class="sk-btn sk-btn--gold-fill sk-btn--block" style="margin-top:2.4rem" onclick="SK.toast('병 구매 · 테이크아웃 가격으로 바꿨습니다')">적용</button></div>`,

    /* ---------- 관리자 ---------- */
    side: (on = "대시보드") => {
      const g = [["운영", [["grid", "대시보드"], ["chart", "판매 현황"], ["box", "상품 관리"], ["qr", "QR 출력"]]], ["상품 데이터", [["tag", "맛점수 · 태그"], ["menu", "마스터 데이터"]]], ["추천", [["sparkle", "추천 설정 (확장)", 1], ["chart", "추천 분석 (확장)", 1]]], ["설정", [["settings", "환경설정"], ["history", "변경 이력"]]]];
      return `<aside class="sk-side"><div class="sk-side__brand"><small>SAKE SELECT</small><b>관리자</b></div>${g.map(([t, l]) => `<p class="sk-side__group">${t}</p>${l.map(([i, n, d]) => `<a class="sk-side__link ${n === on ? "is-on" : ""} ${d ? "is-disabled" : ""}">${ic(i, "sk-ic--sm")}${n}</a>`).join("")}`).join("")}<div class="sk-side__foot"><a class="sk-btn sk-btn--gold sk-btn--sm sk-btn--block">고객 화면 열기</a></div></aside>`;
    },
    ad: (on, title, desc, acts, body) => `<div class="sk-ad">${P.side(on)}<main class="sk-ad__main"><div class="sk-ad__top"><span>admin@example.com</span><a>${ic("logout", "sk-ic--sm")}</a></div><div class="sk-ad__head"><div><h1>${title}</h1>${desc ? `<p>${desc}</p>` : ""}</div><div class="sk-ad__acts">${acts || ""}</div></div>${body}</main></div>`,
    seg: (list, on) => `<div class="sk-seg" data-sk-toggle-group="single">${list.map((x) => `<button type="button" class="${x === on ? "is-on" : ""}" aria-pressed="${x === on}">${x}</button>`).join("")}</div>`,
    stat: (label, num, sub, cls = "") => `<div class="sk-stat ${cls}"><span class="sk-stat__label">${label}</span><b class="sk-stat__num">${num}</b><span class="sk-stat__sub">${sub || ""}</span></div>`,
    chart: (data = [["12시", 12], ["13시", 38], ["14시", 9], ["17시", 21], ["18시", 26], ["19시", 54], ["20시", 47], ["21시", 21]]) => {
      const max = Math.max(...data.map((d) => d[1]));
      return `<div class="sk-chart" data-chart><p class="sk-chart__note">막대를 누르면 그 칸의 매출이 보입니다.</p><div class="sk-chart__bars">${data.map(([l, v]) => `<button type="button" class="sk-chart__bar ${v === max ? "is-top" : ""}" style="height:${(v / max) * 100}%" data-label="${l}" data-v="${(v * 10000).toLocaleString()}원" aria-label="${l}"></button>`).join("")}</div><div class="sk-chart__labels">${data.map(([l]) => `<span>${l.replace("시", "")}</span>`).join("")}</div></div>`;
    },
    pill: (s) => `<span class="sk-pill sk-pill--${{ "판매중": "on", "SOLD OUT": "soldout", "재입고 예정": "restock", "시즌 종료": "end", "비노출": "hidden" }[s]}">${s}</span>`,
    qty: (n, o = {}) => `<div class="sk-qty ${n === 0 ? "is-zero" : ""}" data-sk-qty data-min="0" data-max="999"><button type="button" class="sk-qty__btn" data-sk-qty-dec aria-label="1 줄이기">${ic("minus", "sk-ic--sm")}</button><input class="sk-qty__num" value="${n}" inputmode="numeric" aria-label="재고"><button type="button" class="sk-qty__btn" data-sk-qty-inc aria-label="1 늘리기">${ic("plus", "sk-ic--sm")}</button></div>${o.reason ? `<select class="sk-input" style="margin-top:.6rem;width:auto"><option>판매 (매장가)</option><option>판매 (소매가)</option><option>파손</option><option>시음</option><option>조정</option></select>` : ""}`,
    qrSvg: (seed = 7) => {
      // 예시용 QR 무늬 (실제 QR 은 앱이 qrcode 라이브러리로 만든다)
      let x = seed, cells = "";
      const rnd = () => ((x = (x * 9301 + 49297) % 233280) / 233280);
      const finder = (cx, cy) => `<rect x="${cx}" y="${cy}" width="7" height="7" fill="#231B07"/><rect x="${cx + 1}" y="${cy + 1}" width="5" height="5" fill="#F3EEE6"/><rect x="${cx + 2}" y="${cy + 2}" width="3" height="3" fill="#231B07"/>`;
      for (let i = 0; i < 25; i++) for (let j = 0; j < 25; j++) { const inF = (i < 8 && j < 8) || (i < 8 && j > 16) || (i > 16 && j < 8); if (!inF && rnd() > 0.52) cells += `<rect x="${i}" y="${j}" width="1" height="1" fill="#231B07"/>`; }
      return `<svg viewBox="0 0 25 25" shape-rendering="crispEdges">${cells}${finder(0, 0)}${finder(18, 0)}${finder(0, 18)}</svg>`;
    },
    qrLabel: (s, i = 1, mode = "RETAIL") => `<div class="sk-qrlabel"><small>SAKE SELECT</small><div class="sk-qrlabel__code">${P.qrSvg(i * 13)}</div><b>${s.name}</b><span>${s.ja}</span><em>${mode === "RETAIL" ? "휴대폰 카메라로 찍으면 맛 · 이야기를 볼 수 있어요" : "찍으면 이 사케의 맛 · 이야기를 볼 수 있어요"}</em></div>`,
  };

  // 차트 막대 — 누르면 그 칸 매출 (가이드 · 명세서 예시용. 앱은 recharts)
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-chart] .sk-chart__bar");
    if (!b) return;
    const box = b.closest("[data-chart]");
    const on = !b.classList.contains("is-on");
    box.querySelectorAll(".sk-chart__bar").forEach((x) => x.classList.toggle("is-on", x === b && on));
    box.querySelector(".sk-chart__note").innerHTML = on ? `<b>${b.dataset.label}</b> 매출 <b>${b.dataset.v}</b>` : "막대를 누르면 그 칸의 매출이 보입니다.";
  });
  // 레이더 ↔ 막대 (상세)
  document.addEventListener("sk:change", (e) => {
    const seg = e.target.closest && e.target.closest(".sk-seg--dark");
    if (!seg) return;
    const card = seg.closest(".sk-ad-card");
    const holder = card && card.querySelector(".sk-radar, .sk-bars");
    if (!holder) return;
    const t = SAKES[0].taste;
    holder.outerHTML = e.detail.value === "막대" || seg.querySelector("[aria-pressed=true]").textContent === "막대" ? P.bars(t) : P.radar(t);
  });
  // PIN 결과 문구
  document.addEventListener("sk:pin", (e) => {
    const msg = e.target.querySelector(".sk-pin__msg");
    if (msg) msg.textContent = e.detail.ok ? "확인했어요. 가격 모드를 고르세요." : "PIN 이 맞지 않습니다. (5회 틀리면 1분 잠금)";
  });

  window.SKP = P;
})();
