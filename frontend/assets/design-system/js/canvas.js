/* ==========================================================================
   canvas.js — 화면명세서 캔버스 (바닐라 JS · 라이브러리 없음)
   - 한 장의 큰 판(board) 위에 : 맨 위 "화면 가이드" 보드 → 고객 화면 → 관리자 화면
   - 화면 하나 = [iPad 1280 · 휴대폰 390 · 관리자 PC 1440 실제 화면] + [명세서 카드]
   - 실제 화면은 실행 중인 앱을 iframe 으로 띄운다 → 그대로 눌러 보고 입력해 볼 수 있다 (같은 사이트라 SAMEORIGIN 허용)
     앱 주소가 없는 화면(비노출 안내 · 직원 모드 · 확장)은 main.css 로 그린 기획 화면(srcdoc)을 띄운다 — sk.js 로 동작
   - 조작 : 빈 곳 끌기 = 이동 · 휠 = 이동 · Ctrl/⌘ + 휠(트랙패드 오므리기) = 확대 · 두 손가락 = 확대/이동
            V = 화면 조작 · H(또는 스페이스 누른 채) = 손(화면 위에서도 이동) · 0 = 100% · 1 = 전체 보기
   - 주소 #/c-detail → 그 화면으로 이동 (디자인가이드 "쓰는 화면" 링크)
   - 데이터 : spec.js 의 window.SPEC (화면 · 규칙) · 화면 조각 parts.js (SKP)
   ========================================================================== */
(function () {
  const SPEC = window.SPEC;
  const P = window.SKP;
  const ic = (n, c = "") => window.SK.ic(n, c);
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  /* ---------- 기기 크기 ---------- */
  const DEV = { pad: { w: 1280, h: 800, label: "iPad 1280" }, phone: { w: 390, h: 844, label: "휴대폰 390" }, pc: { w: 1440, h: 900, label: "관리자 PC 1440" } };
  const BAR = 52;          // 프레임 제목 막대 높이
  const SPEC_W = 520;      // 명세서 카드 폭
  const GAP = 48;          // 프레임 사이
  const UNIT_GAP = 160;    // 화면 묶음 사이
  const SECTION_GAP = 260; // 구역 사이

  /* ---------- 화면별 실제 주소 · 기획 화면 ---------- */
  const result = "/result?flow=taste&a=" + encodeURIComponent("exp:some,style:fruity,aroma:bright,budget:p2");
  const detail = () => SPEC.live.detail || "/";
  const mockPage = (body, dark = true) => ({ html: body, dark });
  const ROUTES = {
    "c-home": { pad: "/", phone: "/" },
    "c-list": { pad: "/?tab=region#all", phone: "/?tab=region#all" },
    "c-search": { pad: "/?taste=6:4#all", phone: "/?taste=6:4#all" },
    "c-detail": { pad: detail, phone: detail },
    "c-quiz": { pad: "/find/taste", phone: "/find" },
    "c-result": { pad: result, phone: result },
    "c-hidden": { pad: mockPage(() => P.subhead() + `<div class="sk-empty" style="min-height:60rem"><span class="sk-empty__icon">${ic("info", "sk-ic--lg")}</span><b class="sk-empty__title">현재 안내하지 않는 상품입니다</b><span class="sk-empty__desc">다른 사케를 둘러보세요.</span><a class="sk-btn sk-btn--gold">처음으로</a></div>`) },
    "c-staff": { pad: mockPage(() => `<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;gap:3.2rem;background:rgb(0 0 0 / .35)">${P.staff()}${P.staffModes()}</div>`) },
    "a-login": { pc: "/admin/login" },
    "a-dashboard": { pc: "/admin" },
    "a-sales": { pc: "/admin/sales" },
    "a-products": { pc: "/admin/products" },
    "a-edit": { pc: "/admin/products/new" },
    "a-tags": { pc: "/admin/tags" },
    "a-masters": { pc: "/admin/masters?tab=brewery" },
    "a-qr": { pc: "/admin/qr" },
    "a-settings": { pc: "/admin/settings" },
    "a-history": { pc: "/admin/history" },
    "a-ext": {},
  };

  /* 기획 화면 문서 (srcdoc) — 디자인 시스템 css · js 로 동작 */
  const BASE = new URL(".", location.href).href;
  function mockDoc(m, w) {
    return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=${w}"><link rel="stylesheet" href="${BASE}css/common.css"><link rel="stylesheet" href="${BASE}css/main.css"><style>body{margin:0;min-height:100vh}</style></head><body${m.dark ? "" : ' class="sk-admin-page"'}><script src="${BASE}js/icons.js"><\/script>${typeof m.html === "function" ? m.html() : m.html}<script src="${BASE}js/sk.js"><\/script><script src="${BASE}js/parts.js"><\/script></body></html>`;
  }

  /* ---------- 상태 ---------- */
  const view = { x: 40, y: 40, s: 0.3 };
  let mode = "use";          // use = 화면 조작 · hand = 손
  let spaceHand = false;
  const frames = [];         // { el, kind, route, loaded, x, y, w, h }
  const units = {};          // id → { x, y, w, h }
  let boardW = 0, boardH = 0;

  const vp = $(".cv-viewport");
  const board = $(".cv-board");

  /* ---------- 명세서 카드 ---------- */
  const circled = (i) => `<i class="cv-num">${i}</i>`;
  function specCard(s, kind) {
    let n = 0;
    const list = (title, items) => items && items.length ? `<h4>${title}</h4><ol class="cv-spec__list">${items.map((x) => `<li>${circled(++n)}<span>${x}</span></li>`).join("")}</ol>` : "";
    const api = s.api && s.api.length ? `<h4>연결 API</h4><table class="cv-spec__api">${s.api.map(([a, b]) => `<tr><td><code>${a}</code></td><td>${b}</td></tr>`).join("")}</table>` : "";
    const parts = s.parts && s.parts.length ? `<h4>디자인 부품 → 앱 컴포넌트</h4><table class="cv-spec__api">${s.parts.map(([a, b]) => `<tr><td><code>${a}</code></td><td>${b}</td></tr>`).join("")}</table>` : "";
    const guide = s.guide && s.guide.length ? `<div class="cv-spec__links">${s.guide.map(([g, t, id]) => `<a href="디자인가이드.html#/${id}" target="_blank">${ic("link", "sk-ic--xs")}${g} · ${t}</a>`).join("")}</div>` : "";
    return `<article class="cv-spec" data-spec="${s.id}">
      <header><span class="cv-spec__id">${s.no}</span>${s.phase ? `<span class="cv-spec__phase">${s.phase}</span>` : ""}</header>
      <h3>${s.name}</h3>
      <p class="cv-spec__path"><code>${esc(s.path)}</code></p>
      <p class="cv-spec__kind">${kind}</p>
      ${list("기능", s.features)}${list("규칙", s.rules)}${api}${parts}${guide}
    </article>`;
  }

  /* ---------- 프레임 ---------- */
  function frameEl(s, kind, route) {
    const d = DEV[kind];
    const el = document.createElement("section");
    el.className = "cv-frame";
    el.dataset.unit = s.id;
    el.style.width = d.w + "px";
    const isMock = route && typeof route === "object";
    el.innerHTML = `<div class="cv-frame__bar"><b>${s.no}</b><span>${s.name}</span><em>${d.label}${isMock ? " · 기획 화면" : route ? " · 실제 화면" : ""}</em><i class="cv-sp"></i>
        ${route ? `<button type="button" data-act="reload" title="새로고침">${ic("refresh", "sk-ic--sm")}</button>` : ""}
        ${route && !isMock ? `<button type="button" data-act="open" title="새 창으로">${ic("link", "sk-ic--sm")}</button>` : ""}
        <button type="button" data-act="focus" title="이 화면 맞춤">${ic("search", "sk-ic--sm")}</button></div>
      <div class="cv-frame__screen" style="width:${d.w}px;height:${d.h}px">${route ? `<div class="cv-frame__wait">${ic("refresh")}<span>보이는 곳에 오면 불러옵니다</span></div>` : `<div class="cv-frame__wait">${ic("info")}<span>확장 범위 — 1차에서 만들지 않는 화면</span></div>`}<i class="cv-shield"></i></div>`;
    const f = { el, kind, route, loaded: false, unit: s.id };
    frames.push(f);
    return f;
  }
  const routeUrl = (r) => (typeof r === "function" ? r() : r);
  function loadFrame(f, force) {
    if (!f.route || (f.loaded && !force)) return;
    const box = $(".cv-frame__screen", f.el);
    let ifr = $("iframe", box);
    if (!ifr) {
      ifr = document.createElement("iframe");
      ifr.title = f.unit + " " + DEV[f.kind].label;
      ifr.setAttribute("width", DEV[f.kind].w);
      ifr.setAttribute("height", DEV[f.kind].h);
      box.insertBefore(ifr, $(".cv-shield", box));
    }
    const wait = $(".cv-frame__wait", box);
    if (wait) wait.remove();
    if (typeof f.route === "object" && !(typeof f.route === "function")) ifr.srcdoc = mockDoc(f.route, DEV[f.kind].w);
    else ifr.src = routeUrl(f.route);
    f.loaded = true;
  }

  /* ---------- 판 만들기 ---------- */
  function guideBoard() {
    const card = (it, wide) => `<div class="cv-gcard ${wide ? "is-wide" : ""}"><h3>${it.title}</h3>${it.desc ? `<p class="gd-p">${it.desc}</p>` : ""}${it.render ? it.render() : ""}</div>`;
    const screens = [...SPEC.CUSTOMER, ...SPEC.ADMIN];
    return `<div class="cv-guide">
      <header class="cv-guide__head"><p class="sk-t-label">SCREEN SPECIFICATION · V1</p><h1>사케 셀렉트 화면명세서</h1>
        <p>맨 위는 <b>화면 가이드</b>(공통 규칙), 아래는 화면마다 <b>실제 화면</b>(지금 실행 중인 앱 — 그대로 눌러 볼 수 있음)과 <b>명세서</b>입니다. 상품명 · 양조장 · 가격은 모두 가상의 예시입니다.</p>
        <div class="cv-guide__index">${screens.map((s) => `<a href="#/${s.id}"><b>${s.no}</b>${s.name}</a>`).join("")}</div></header>
      <div class="cv-guide__grid" id="cv-guide-grid">${SPEC.guide.map((it, i) => card(it, i === 0)).join("")}${SPEC.appendix.map((it) => card(it)).join("")}</div>
    </div>`;
  }

  function build() {
    board.innerHTML = "";
    frames.length = 0;
    // 1) 화면 가이드
    const g = document.createElement("div");
    g.className = "cv-node";
    g.innerHTML = guideBoard();
    board.appendChild(g);

    // 2) 고객 · 관리자 화면 묶음
    const sections = [
      { title: "고객 화면", sub: "매장 iPad 가로 1280 · 진열대 / 테이블 QR 휴대폰 390", list: SPEC.CUSTOMER, kinds: ["pad", "phone"], perRow: 2 },
      { title: "관리자 화면", sub: "관리자 PC 1440 · 로그인 후 보입니다 (A-001 프레임에서 로그인 → 위 막대 \"관리자 화면 새로고침\")", list: SPEC.ADMIN, kinds: ["pc"], perRow: 2 },
    ];
    const placed = [];
    sections.forEach((sec) => {
      const label = document.createElement("div");
      label.className = "cv-node cv-section";
      label.innerHTML = `<h2>${sec.title}</h2><p>${sec.sub}</p>`;
      board.appendChild(label);
      const items = sec.list.map((s) => {
        const r = ROUTES[s.id] || {};
        const fr = sec.kinds.filter((k) => k in r || sec.kinds.length === 1).map((k) => frameEl(s, k, r[k]));
        const spec = document.createElement("div");
        spec.className = "cv-node";
        spec.innerHTML = specCard(s, sec.kinds.map((k) => DEV[k].label).join(" · "));
        fr.forEach((f) => { f.el.classList.add("cv-node"); board.appendChild(f.el); });
        board.appendChild(spec);
        return { s, fr, spec };
      });
      placed.push({ sec, label, items });
    });

    built = { g, placed };
    layout();
    fillSelect();
  }

  /* 자리 잡기 — 명세서 카드 · 가이드 높이를 잰 뒤 (가이드 내용이 바뀌면 다시 부른다) */
  let built = null;
  function layout() {
    const { g, placed } = built;
    const unitW = (it) => it.fr.reduce((a, f) => a + DEV[f.kind].w + GAP, 0) + SPEC_W;
    const fullW = Math.max(...placed.map((p) => Math.max(...chunk(p.items, p.sec.perRow).map((row) => row.reduce((a, it) => a + unitW(it), 0) + UNIT_GAP * (row.length - 1)))));
    boardW = fullW;
    g.style.width = fullW + "px";
    g.style.left = "0px"; g.style.top = "0px";
    let y = g.offsetHeight + SECTION_GAP;
    placed.forEach((p) => {
      p.label.style.left = "0px"; p.label.style.top = y + "px"; p.label.style.width = fullW + "px";
      y += p.label.offsetHeight + 60;
      chunk(p.items, p.sec.perRow).forEach((row) => {
        let x = 0, rowH = 0;
        row.forEach((it) => {
          const ux = x;
          it.fr.forEach((f) => {
            f.el.style.left = x + "px"; f.el.style.top = y + "px";
            Object.assign(f, { x, y, w: DEV[f.kind].w, h: DEV[f.kind].h + BAR });
            rowH = Math.max(rowH, f.h);
            x += DEV[f.kind].w + GAP;
          });
          it.spec.style.left = x + "px"; it.spec.style.top = y + "px"; it.spec.style.width = SPEC_W + "px";
          rowH = Math.max(rowH, it.spec.offsetHeight);
          x += SPEC_W;
          units[it.s.id] = { x: ux, y, w: x - ux, h: Math.max(...it.fr.map((f) => f.h), it.spec.offsetHeight) };
          x += UNIT_GAP;
        });
        y += rowH + UNIT_GAP;
      });
      y += SECTION_GAP - UNIT_GAP;
    });
    units.guide = { x: 0, y: 0, w: fullW, h: g.offsetHeight };
    boardH = y;
    board.style.width = boardW + "px";
    board.style.height = boardH + "px";
  }
  const chunk = (a, n) => a.reduce((r, x, i) => (i % n ? r[r.length - 1].push(x) : r.push([x]), r), []);

  /* ---------- 보기 (이동 · 확대) ---------- */
  const MIN = 0.04, MAX = 2;
  function apply() {
    board.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.s})`;
    $(".cv-zoom__val").textContent = Math.round(view.s * 100) + "%";
    vp.style.backgroundSize = `${24 * view.s}px ${24 * view.s}px`;
    vp.style.backgroundPosition = `${view.x}px ${view.y}px`;
    scheduleLoad();
  }
  function zoomAt(cx, cy, s) {
    s = Math.min(MAX, Math.max(MIN, s));
    view.x = cx - ((cx - view.x) * s) / view.s;
    view.y = cy - ((cy - view.y) * s) / view.s;
    view.s = s;
    apply();
  }
  function fit(r, pad = 40, animate = true) {
    const w = vp.clientWidth, h = vp.clientHeight;
    const s = Math.min(MAX, Math.max(MIN, Math.min((w - pad * 2) / r.w, (h - pad * 2) / r.h)));
    const to = { s, x: (w - r.w * s) / 2 - r.x * s, y: Math.max(pad, (h - r.h * s) / 2) - r.y * s };
    if (!animate || matchMedia("(prefers-reduced-motion: reduce)").matches) { Object.assign(view, to); return apply(); }
    const from = { ...view }, t0 = performance.now(), dur = 380;
    const ease = (t) => 1 - Math.pow(1 - t, 3);
    const step = (t) => {
      const k = ease(Math.min(1, (t - t0) / dur));
      view.s = from.s + (to.s - from.s) * k; view.x = from.x + (to.x - from.x) * k; view.y = from.y + (to.y - from.y) * k;
      apply();
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  const fitAll = () => fit({ x: 0, y: 0, w: boardW, h: boardH });
  let focused = null;
  function focusUnit(id, animate = true) {
    if (!units[id]) id = "guide";
    focused = id;   // 규칙 항목(#/rule-search …)은 맨 위 화면 가이드에 있다
    const u = units[id];
    if (!u) return;
    fit(u, 32, animate);
    $$(".cv-frame.is-focus, .cv-spec.is-focus").forEach((e) => e.classList.remove("is-focus"));
    $$(`.cv-frame[data-unit="${id}"]`).forEach((e) => e.classList.add("is-focus"));
    const sp = $(`.cv-spec[data-spec="${id}"]`); if (sp) sp.classList.add("is-focus");
    const sel = $(".cv-jump"); if (sel) sel.value = id;
  }

  /* 보이는 프레임만 불러오기 */
  let loadTimer = 0;
  function scheduleLoad() {
    clearTimeout(loadTimer);
    loadTimer = setTimeout(() => {
      const W = vp.clientWidth, H = vp.clientHeight, m = 200;
      frames.forEach((f) => {
        if (f.loaded || !f.route || f.x === undefined) return;
        const l = view.x + f.x * view.s, t = view.y + f.y * view.s;
        if (l < W + m && t < H + m && l + f.w * view.s > -m && t + f.h * view.s > -m) loadFrame(f);
      });
    }, 160);
  }

  /* ---------- 조작 ---------- */
  function setMode(m) {
    mode = m;
    document.body.classList.toggle("is-hand", m === "hand" || spaceHand);
    $$(".cv-mode button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === m)));
  }
  const handActive = () => mode === "hand" || spaceHand;

  // 끌어서 이동 (빈 곳 · 카드 · 손 모드에서는 화면 위도) + 두 손가락 확대
  const pts = new Map();
  let drag = null, pinch = null;
  vp.addEventListener("pointerdown", (e) => {
    const onScreen = e.target.closest(".cv-frame__screen");
    const onCtl = e.target.closest("button, a, input, select, textarea, label");
    if ((onScreen && !handActive()) || (onCtl && !handActive())) return;
    if (e.pointerType === "mouse" && e.button !== 0 && e.button !== 1) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    vp.setPointerCapture(e.pointerId);
    focused = null;
    if (pts.size === 1) drag = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false };
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: view.s, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, vx: view.x, vy: view.y };
      drag = null;
    }
    document.body.classList.add("is-dragging");
  });
  vp.addEventListener("pointermove", (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const r = vp.getBoundingClientRect();
    if (pinch && pts.size === 2) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      const s = Math.min(MAX, Math.max(MIN, (pinch.s * d) / pinch.d));
      view.x = cx - r.left - ((pinch.cx - r.left - pinch.vx) * s) / pinch.s;
      view.y = cy - r.top - ((pinch.cy - r.top - pinch.vy) * s) / pinch.s;
      view.s = s;
      return apply();
    }
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
      view.x = drag.vx + dx; view.y = drag.vy + dy;
      apply();
    }
  });
  const end = (e) => {
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (!pts.size) { drag = null; document.body.classList.remove("is-dragging"); }
  };
  vp.addEventListener("pointerup", end);
  vp.addEventListener("pointercancel", end);

  // 휠 : 이동, Ctrl/⌘ + 휠 = 확대 (화면 조작 모드에서 화면 위의 휠은 그 화면 스크롤)
  vp.addEventListener("wheel", (e) => {
    e.preventDefault();
    const r = vp.getBoundingClientRect();
    if (e.ctrlKey || e.metaKey) zoomAt(e.clientX - r.left, e.clientY - r.top, view.s * Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0025)));
    else { view.x -= e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX; view.y -= e.shiftKey && !e.deltaX ? 0 : e.deltaY; apply(); }
  }, { passive: false });

  // 프레임 단추 · 목차 링크
  board.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (b) {
      const fEl = b.closest(".cv-frame");
      const f = frames.find((x) => x.el === fEl);
      if (b.dataset.act === "reload" && f) loadFrame(f, true);
      if (b.dataset.act === "open" && f) window.open(routeUrl(f.route), "_blank", "noopener");
      if (b.dataset.act === "focus" && f) focusUnit(f.unit);
      return;
    }
  });
  window.addEventListener("hashchange", () => { const id = (location.hash.match(/^#\/([\w-]+)/) || [])[1]; if (id) focusUnit(id); });

  // 위 막대
  $(".cv-mode").addEventListener("click", (e) => { const b = e.target.closest("[data-mode]"); if (b) setMode(b.dataset.mode); });
  $(".cv-zoom").addEventListener("click", (e) => {
    const b = e.target.closest("[data-zoom]");
    if (!b) return;
    const cx = vp.clientWidth / 2, cy = vp.clientHeight / 2;
    if (b.dataset.zoom === "in") zoomAt(cx, cy, view.s * 1.25);
    if (b.dataset.zoom === "out") zoomAt(cx, cy, view.s / 1.25);
    if (b.dataset.zoom === "100") zoomAt(cx, cy, 1);
    if (b.dataset.zoom === "fit") fitAll();
  });
  $(".cv-reload-admin").addEventListener("click", () => frames.filter((f) => f.kind === "pc" && f.loaded).forEach((f) => loadFrame(f, true)));
  function fillSelect() {
    const sel = $(".cv-jump");
    sel.innerHTML = `<option value="guide">화면 가이드 (맨 위)</option>` +
      `<optgroup label="고객 화면">${SPEC.CUSTOMER.map((s) => `<option value="${s.id}">${s.no} ${s.name}</option>`).join("")}</optgroup>` +
      `<optgroup label="관리자 화면">${SPEC.ADMIN.map((s) => `<option value="${s.id}">${s.no} ${s.name}</option>`).join("")}</optgroup>`;
  }
  $(".cv-jump").addEventListener("change", (e) => { history.replaceState(null, "", "#/" + e.target.value); focusUnit(e.target.value); });

  // 단축키 (화면 안에 초점이 있으면 그 화면이 키를 받는다)
  document.addEventListener("keydown", (e) => {
    if (e.target.closest && e.target.closest("input, select, textarea")) return;
    if (e.code === "Space" && !spaceHand) { spaceHand = true; setMode(mode); e.preventDefault(); return; }
    const cx = vp.clientWidth / 2, cy = vp.clientHeight / 2;
    if (e.key === "v" || e.key === "V") setMode("use");
    else if (e.key === "h" || e.key === "H") setMode("hand");
    else if (e.key === "+" || e.key === "=") zoomAt(cx, cy, view.s * 1.25);
    else if (e.key === "-") zoomAt(cx, cy, view.s / 1.25);
    else if (e.key === "0") zoomAt(cx, cy, 1);
    else if (e.key === "1") fitAll();
  });
  document.addEventListener("keyup", (e) => { if (e.code === "Space") { spaceHand = false; setMode(mode); } });
  window.addEventListener("resize", scheduleLoad);
  // 프레임 안 앱이 scrollIntoView 를 부르면 바깥 판까지 스크롤된다 (#all 로 내려가기 등) → 판 스크롤은 항상 0
  vp.addEventListener("scroll", () => { if (vp.scrollTop || vp.scrollLeft) { vp.scrollTop = 0; vp.scrollLeft = 0; } });
  window.addEventListener("scroll", () => { if (window.scrollY || window.scrollX) window.scrollTo(0, 0); });

  // 서버 상태 (spec.js 가 고객 API 를 읽은 뒤) — 가이드 보드 다시 그리기 · 상세 주소 확정
  function refreshStatus(live) {
    const st = $(".cv-status");
    st.className = "cv-status " + (live.up ? "is-up" : live.up === false ? "is-down" : "");
    st.innerHTML = `<i></i>${live.up ? `서버 연결됨 · 현재 모드 ${live.mode}` : live.up === false ? "서버에 연결할 수 없음 — 실제 화면이 비어 보여요" : "서버 확인 중…"}`;
    const grid = $("#cv-guide-grid");
    if (grid) {
      const card = (it, wide) => `<div class="cv-gcard ${wide ? "is-wide" : ""}"><h3>${it.title}</h3>${it.desc ? `<p class="gd-p">${it.desc}</p>` : ""}${it.render ? it.render() : ""}</div>`;
      grid.innerHTML = SPEC.guide.map((it, i) => card(it, i === 0)).join("") + SPEC.appendix.map((it) => card(it)).join("");
    }
  }
  window.SPEC_ONLOAD = (live) => {
    if (!built) return;   // 아직 판을 만들기 전 — start() 가 최신 값으로 그린다
    refreshStatus(live);
    layout();           // 가이드 높이가 바뀌었을 수 있다 → 다시 배치 (불러온 화면은 그대로)
    if (focused && focused !== "guide") focusUnit(focused, false); else apply();
    frames.forEach((f) => { if (f.unit === "c-detail" && f.loaded) loadFrame(f, true); });
  };

  /* ---------- 시작 ---------- */
  function start() {
    build();
    refreshStatus(SPEC.live);
    setMode("use");
    const id = (location.hash.match(/^#\/([\w-]+)/) || [])[1];
    if (id) focusUnit(id, false);
    else fit({ x: 0, y: 0, w: boardW, h: Math.min(boardH, units.guide.h + 1400) }, 40, false);
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(start); else start();
})();
