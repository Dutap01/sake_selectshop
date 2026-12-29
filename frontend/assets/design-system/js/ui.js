/* ==========================================================================
   ui.js — 스타일가이드 그리기 (내용은 guide.js 의 window.GUIDE · 아이콘은 icons.js)
   - 주소 #/항목id 로 이동 (#/ = 개요). 왼쪽 목차 · 위 막대 · 이전/다음 · 찾기
   - 예시 : 미리보기(실제 main.css 클래스) + 코드 보기 · 복사 + 명세 표 + 규칙 + 쓰는 화면(명세서 링크)
   - 기기 예시(frame: pc · tablet · phone)는 그 폭의 iframe 에 그려서 상자에 맞게 줄인다
     → main.css 의 @media(태블릿 56.25em · 폰 37.5em)가 진짜로 적용된다
   - 실제 화면 예시(live: "/경로")는 실행 중인 앱 주소를 같은 iframe 틀에 띄운다 (화면명세서 — 앱 서버가 켜져 있어야 보임)
   - 디자인가이드(guide.js) · 화면명세서(spec.js) 가 모두 이 파일로 그린다 (window.GUIDE 만 다름)
   ========================================================================== */
(function () {
  const G = window.GUIDE;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const ic = (n, c) => window.SK.ic(n, c);
  const SZ = { ipad: 1280, tablet: 820, phone: 390, pc: 1440 };
  const items = G.groups.flatMap((g) => g.items.map((it) => ({ ...it, group: g.title })));
  const byId = Object.fromEntries(items.map((it) => [it.id, it]));

  /* ---------- 코드 : HTML 줄바꿈 · 들여쓰기 · 색 ---------- */
  function pretty(html) {
    const out = [];
    let depth = 0;
    const VOID = /^<(img|input|br|hr|use|path|circle)\b/i;
    html.replace(/>\s+</g, "><").split(/(?=<)|(?<=>)/).forEach((tok) => {
      tok = tok.trim();
      if (!tok) return;
      if (/^<\//.test(tok)) depth = Math.max(0, depth - 1);
      out.push("  ".repeat(depth) + tok);
      if (/^<[^/!]/.test(tok) && !VOID.test(tok) && !/\/>$/.test(tok)) depth++;
    });
    const merged = [];
    for (let i = 0; i < out.length; i++) {
      const a = out[i], b = out[i + 1], c = out[i + 2];
      if (b && c && /^\s*<[^/]/.test(a) && !/^\s*</.test(b) && /^\s*<\//.test(c) && (a + b + c).length < 140) { merged.push(a + b.trim() + c.trim()); i += 2; }
      else merged.push(a);
    }
    // svg 아이콘은 한 줄로 · 줄인 표기
    return merged.join("\n").replace(/<svg class="sk-ic([^"]*)" aria-hidden="true">\s*<use href="#i-([a-z-]+)"\/>\s*<\/svg>/g, '<svg class="sk-ic$1"><use href="#i-$2"/></svg>');
  }
  function color(code) {
    return esc(code)
      .replace(/(&lt;\/?)([\w-]+)/g, '$1<span class="t">$2</span>')
      .replace(/([\w-:]+)=(&quot;|")(.*?)(\2)/g, '<span class="a">$1</span>=<span class="s">"$3"</span>');
  }

  /* ---------- 기기 틀 (iframe) ---------- */
  const CSS = ["css/common.css", "css/main.css"].map((h) => `<link rel="stylesheet" href="${new URL(h, location.href).href}">`).join("");
  // 기기 예시 안에서도 앱과 같은 JS (아이콘 + sk.js 동작) — sk.js 는 끝에서 불러 DOMContentLoaded 에 SK.init
  const JS = `<script src="${new URL("js/icons.js", location.href).href}"><\/script>`;
  const JS_END = `<script src="${new URL("js/sk.js", location.href).href}"><\/script>`;
  function frameHTML(ex, i) {
    const w = SZ[ex.frame] || SZ.pc;
    if (ex.live) {
      // 실제 앱 화면 — 같은 사이트 주소라 iframe 으로 열 수 있다 (서버 X-Frame-Options: SAMEORIGIN)
      return `<div class="gd-frame gd-frame--${ex.frame}" data-w="${w}" data-h="${ex.frameH || 800}" style="max-width:${ex.frame === "pc" || ex.frame === "ipad" ? "100%" : w / 10 + "rem"}"><iframe title="${ex.title || "실제 화면"}" data-frame="${i}" loading="lazy" style="display:block;border:0;width:${w}px;transform-origin:0 0;background:#231B07" src="${esc(ex.live)}"></iframe></div>`;
    }
    const reduceCls = document.documentElement.classList.contains("sk-reduce") ? ' class="sk-reduce"' : "";
    const doc = `<!doctype html><html lang="ko"${reduceCls}><head><meta charset="utf-8"><meta name="viewport" content="width=${w}">${CSS}<style>body{margin:0;min-height:${ex.minH || 0};position:relative}</style></head><body${ex.admin ? ' class="sk-admin-page"' : ""}>${JS}${typeof ex.html === "function" ? ex.html() : ex.html}${JS_END}</body></html>`;
    // frameH(px) 가 있으면 높이 고정 — iframe 안에서 스크롤 (고정 헤더 줄어듦 · 서랍 · 시트 예시)
    return `<div class="gd-frame gd-frame--${ex.frame}" data-w="${w}" data-h="${ex.frameH || ""}" style="max-width:${ex.frame === "pc" || ex.frame === "ipad" ? "100%" : w / 10 + "rem"}"><iframe title="${ex.title || "예시"}" data-frame="${i}" style="display:block;border:0;width:${w}px;transform-origin:0 0" srcdoc="${esc(doc).replace(/"/g, "&quot;")}"></iframe></div>`;
  }
  function fitFrames(root) {
    root.querySelectorAll(".gd-frame").forEach((box) => {
      const f = box.querySelector("iframe"), w = +box.dataset.w;
      const size = () => {
        const s = Math.min(1, box.clientWidth / w);
        const d = f.contentDocument;
        let h = +box.dataset.h;
        if (!h) { try { h = d && d.body ? Math.max(d.documentElement.scrollHeight, d.body.scrollHeight) : 600; } catch (err) { h = 600; } }
        f.style.height = h + "px";
        f.style.transform = `scale(${s})`;
        box.style.height = h * s + "px";
      };
      f.addEventListener("load", () => { size(); setTimeout(size, 300); });
      size();
    });
  }

  /* ---------- 예시 하나 ---------- */
  function example(ex, i) {
    const raw = ex.live ? `<!-- 실제 앱 화면 : ${ex.live} -->` : typeof ex.html === "function" ? ex.html() : ex.html;
    const stage = ex.frame
      ? `<div class="gd-example__stage is-frame">${frameHTML(ex, i)}</div>`
      : `<div class="gd-example__stage ${ex.col ? "is-col" : ""} ${ex.dark ? "is-dark" : ""} ${ex.admin ? "is-admin" : ""}" data-sk-toast-root${ex.stageStyle ? ` style="${ex.stageStyle}"` : ""}>${raw}</div>`;
    // 움직임 명세 줄 : motion: [["시간", "0.25s"], ["곡선", "standard"], …]
    const motion = ex.motion ? `<div class="gd-motion">${ex.motion.map(([k, v]) => `<span><em>${k}</em>${v}</span>`).join("")}</div>` : "";
    return `<div class="gd-example" data-ex="${i}">
      <div class="gd-example__head"><b>${ex.title || "예시"}</b>${ex.desc ? `<span>${ex.desc}</span>` : ""}${ex.frame ? `<span>${{ ipad: "iPad 1280", tablet: "iPad 세로 820", phone: "폰 390", pc: "관리자 PC 1440" }[ex.frame]} 폭${ex.live ? " · 실제 앱" : "으로 그림"}</span>` : ""}
        <div class="gd-example__tools">${ex.live ? `<a class="gd-btn" href="${esc(ex.live)}" target="_blank" rel="noreferrer">${ic("link", "sk-ic--xs")}새 창</a>` : ""}${ex.replay ? `<button class="gd-btn gd-btn--replay" data-act="replay">${ic("refresh", "sk-ic--xs")}다시 보기</button>` : ""}<button class="gd-btn" data-act="code">${ic("menu", "sk-ic--xs")}코드</button><button class="gd-btn" data-act="copy">${ic("check", "sk-ic--xs")}<span>복사</span></button></div></div>
      ${motion}${stage}<pre class="gd-code">${color(pretty(raw))}</pre><textarea hidden>${esc(pretty(raw))}</textarea></div>`;
  }
  /* 다시 보기 — 예시를 새로 그려 처음 움직임(나타남 · 팝업 · 토스트)을 다시 보여 줌 */
  function replayExample(box) {
    const it = byId[(location.hash.match(/^#\/([\w-]*)/) || [])[1]];
    const ex = it && it.examples[+box.dataset.ex];
    if (!ex) return;
    const f = box.querySelector("iframe");
    if (f) { if (ex.live) f.src = f.src; else f.srcdoc = f.srcdoc; return; }
    const stage = box.querySelector(".gd-example__stage");
    stage.innerHTML = typeof ex.html === "function" ? ex.html() : ex.html;
    if (window.SK && window.SK.init) window.SK.init(stage);
    if (ex.onReplay) ex.onReplay(stage);
  }

  /* ---------- 페이지 ---------- */
  function page(it) {
    const idx = items.indexOf(it);
    const prev = items[idx - 1], next = items[idx + 1];
    const spec = it.spec ? `<h2 class="gd-h2">명세</h2><table class="gd-table"><tr>${(it.specHead || ["클래스 · 변형", "값 · 크기", "설명"]).map((h) => `<th>${h}</th>`).join("")}</tr>${it.spec.map((r) => `<tr>${r.map((c, j) => `<td>${j === 0 ? `<code>${c}</code>` : c}</td>`).join("")}</tr>`).join("")}</table>` : "";
    const rules = it.rules ? `<h2 class="gd-h2">이렇게 · 이렇게 하지 않기</h2><div class="gd-rules">${it.rules.map(([ok, t, d]) => `<div class="gd-rule gd-rule--${ok ? "ok" : "no"}"><b>${ic(ok ? "check" : "close", "sk-ic--sm")}${t}</b>${d || ""}</div>`).join("")}</div>` : "";
    const screens = it.screens ? `<h2 class="gd-h2">쓰는 화면</h2><div class="gd-screens">${it.screens.map(([n, t, sec]) => `<a href="화면명세서.html#/${sec}" target="_blank"><b>${n}</b>${t}</a>`).join("")}</div>` : "";
    const g = G.groups.find((x) => x.title === it.group);
    return `<div class="gd-crumb">${it.group}${it.cls ? ` · <code>${it.cls}</code>` : ""}</div><h1 class="gd-h1">${it.title}</h1>${g && g.desc && g.note ? `<div class="gd-note gd-note--warn" style="margin-bottom:1.6rem">${g.desc}</div>` : ""}<p class="gd-lead">${it.desc || it.short || ""}</p>
      ${it.render ? it.render() : ""}
      ${(it.examples || []).map((ex, i) => (ex.h2 ? `<h2 class="gd-h2">${ex.h2}</h2>` : "") + example(ex, i)).join("")}
      ${spec}${rules}${screens}
      <div class="gd-pager">${prev ? `<a href="#/${prev.id}">이전<b>${prev.title}</b></a>` : ""}${next ? `<a href="#/${next.id}">다음<b>${next.title}</b></a>` : ""}</div>`;
  }
  function thumb(it) {
    if (it.thumb) return typeof it.thumb === "function" ? it.thumb() : it.thumb;
    return `<span style="color:var(--gd-fg-3)">${ic(it.icon || "grid", "sk-ic--lg")}</span>`;
  }
  function overview() {
    return `<h1 class="gd-h1">${G.name}</h1><p class="gd-lead">${G.intro}</p>
      ${G.groups.map((g) => `<h2 class="gd-h2">${g.title}</h2>${g.desc ? `<p class="gd-p">${g.desc}</p>` : ""}<div class="gd-grid">${g.items.map((it) => `<a class="gd-card" href="#/${it.id}"><div class="gd-card__thumb">${thumb(it)}</div><div class="gd-card__body"><b>${it.title}</b><span>${it.short || ""}</span></div></a>`).join("")}</div>`).join("")}`;
  }

  /* ---------- 틀 ---------- */
  function side(cur) {
    return `<label class="gd-side__search">${ic("search", "sk-ic--sm")}<input type="search" placeholder="${G.searchHint || "찾기 (예: 버튼, sk-card)"}" data-search></label>
      <a href="#/" class="${!cur ? "is-on" : ""}">개요</a>
      ${G.groups.map((g) => `<div class="gd-side__group">${g.title}</div>${g.items.map((it) => `<a href="#/${it.id}" data-key="${(it.title + " " + (it.cls || "") + " " + it.id).toLowerCase()}" class="${cur === it.id ? "is-on" : ""}">${it.title}</a>`).join("")}`).join("")}`;
  }
  function render() {
    const id = (location.hash.match(/^#\/([\w-]*)/) || [])[1] || "";
    const it = byId[id];
    $(".gd-side").innerHTML = side(it && it.id);
    $(".gd-main").innerHTML = it ? page(it) : overview();
    document.querySelectorAll(".gd-top__nav a").forEach((a) => a.classList.toggle("is-on", it ? a.dataset.group === it.group : a.dataset.group === ""));
    document.title = (it ? it.title + " · " : "") + G.name;
    fitFrames($(".gd-main"));
    if (window.SK && window.SK.init) window.SK.init($(".gd-main"));
    document.querySelectorAll(".gd-checklist li[data-ck]").forEach((li) => { try { li.classList.toggle("is-on", localStorage.getItem("gd-ck:" + li.dataset.ck) === "1"); } catch (err) { /* 저장 안 됨 */ } });
    if (it && it.after) it.after($(".gd-main"));
    window.scrollTo(0, 0);
    const on = $(".gd-side .is-on");
    if (on) on.scrollIntoView({ block: "nearest" });
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest(".gd-example [data-act]");
    if (!b) return;
    const ex = b.closest(".gd-example");
    if (b.dataset.act === "code") { ex.classList.toggle("is-code"); b.classList.toggle("is-on"); }
    if (b.dataset.act === "replay") replayExample(ex);
    if (b.dataset.act === "copy" && navigator.clipboard) {
      navigator.clipboard.writeText(ex.querySelector("textarea").value).then(() => { const s = b.querySelector("span"); s.textContent = "복사됨"; setTimeout(() => (s.textContent = "복사"), 1200); });
    }
  });
  document.addEventListener("input", (e) => {
    if (!e.target.matches("[data-search]")) return;
    const q = e.target.value.trim().toLowerCase();
    document.querySelectorAll(".gd-side a[data-key]").forEach((a) => (a.style.display = !q || a.dataset.key.includes(q) ? "" : "none"));
  });
  // 점검표 — 눌러서 체크 (이 브라우저에만 기억)
  document.addEventListener("click", (e) => {
    const li = e.target.closest(".gd-checklist li");
    if (!li) return;
    const on = li.classList.toggle("is-on");
    try { localStorage.setItem("gd-ck:" + li.dataset.ck, on ? "1" : ""); } catch (err) { /* 저장 안 됨 */ }
  });
  // 곡선 그림 — 눌러서 점 움직이기
  document.addEventListener("click", (e) => { const c = e.target.closest(".gd-curve"); if (c) c.classList.toggle("is-play"); });
  // 움직임 줄이기 흉내 — OS 설정 없이 QA 하려고. 가이드 · 기기 예시(iframe) 모두에 sk-reduce
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-gd-reduce]");
    if (!b) return;
    const on = document.documentElement.classList.toggle("sk-reduce");
    b.classList.toggle("is-on", on);
    b.lastChild.textContent = on ? "움직임 줄임 켜짐" : "움직임 줄이기";
    document.querySelectorAll(".gd-main iframe").forEach((f) => { try { f.contentDocument.documentElement.classList.toggle("sk-reduce", on); } catch (err) { /* 다른 출처 */ } });
  });
  window.addEventListener("hashchange", render);
  window.addEventListener("resize", () => fitFrames($(".gd-main")));
  $(".gd-top__nav").innerHTML = `<a href="#/" data-group="">개요</a>` + G.groups.map((g) => `<a href="#/${g.items[0].id}" data-group="${g.title}">${g.title}</a>`).join("");
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(render); else render();
  window.GUIDE_UI = { render, pretty };
})();
