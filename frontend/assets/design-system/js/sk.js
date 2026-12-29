/* ==========================================================================
   sk.js — 사케 셀렉트숍 화면 동작 · 움직임 (바닐라 JS · 라이브러리 없음)
   - 화면 부품은 HTML 의 data-sk-* 속성만 붙이면 동작한다. 클릭 · 키보드는 document 한 곳에서 받음(위임)
   - 처음 한 번 설정이 필요한 것(탭 밑줄 · 고정 헤더 · 나타남 · 갤러리 · 맛 슬라이더)은 SK.init(범위) — DOMContentLoaded 에 자동
   - React 앱은 같은 동작을 상태로 다시 구현한다. sk.js 는 화면명세서 · 스타일가이드 · 퍼블리싱 확인용
   - 움직임 줄이기(prefers-reduced-motion · html.sk-reduce) 면 나타남을 끈다
   - 알림 이벤트 : sk:change · sk:tab · sk:open · sk:close · sk:qty · sk:taste · sk:pin · sk:pop (detail 에 값)
   ========================================================================== */
(function () {
  "use strict";
  const SK = (window.SK = window.SK || {});
  const doc = document;
  const $ = (s, r = doc) => r.querySelector(s);
  const $$ = (s, r = doc) => Array.from(r.querySelectorAll(s));
  const reduce = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches || doc.documentElement.classList.contains("sk-reduce");
  const ms = (name, fallback) => {
    const v = getComputedStyle(doc.documentElement).getPropertyValue(name).trim();
    if (!v) return fallback;
    return v.endsWith("ms") ? parseFloat(v) : parseFloat(v) * 1000;
  };
  const emit = (el, type, detail) => el.dispatchEvent(new CustomEvent(type, { bubbles: true, detail }));
  const replay = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
  const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
  doc.documentElement.classList.add("sk-js");

  /* ───────── 토스트 : SK.toast("문구", { type:"ok"|"error"|"info", action:"보기", href, onAction, duration:3000, root }) ───────── */
  SK.toast = function (text, o = {}) {
    const root = o.root || doc.body;
    let box = $(":scope > .sk-toasts", root);
    if (!box) {
      box = doc.createElement("div");
      box.className = "sk-toasts" + (root !== doc.body ? " sk-toasts--inbox" : "");
      box.setAttribute("role", "status");
      box.setAttribute("aria-live", "polite");
      root.appendChild(box);
    }
    const t = doc.createElement("div");
    const type = o.type || "ok";
    const icon = type === "error" ? "close" : type === "info" ? "info" : "check";
    t.className = "sk-toast" + (type !== "ok" ? " sk-toast--" + type : "");
    t.innerHTML = `<span class="sk-toast__icon">${SK.ic ? SK.ic(icon) : ""}</span><span class="sk-toast__text"></span>` +
      (o.action ? `<${o.href ? `a href="${o.href}"` : "button type=\"button\""} class="sk-toast__act">${o.action}</${o.href ? "a" : "button"}>` : "");
    t.querySelector(".sk-toast__text").textContent = text;
    if (o.action) t.querySelector(".sk-toast__act").addEventListener("click", (e) => { if (o.onAction) o.onAction(e); if (!o.href) out(); });
    while (box.children.length >= 2) box.firstElementChild.remove();   // 한 번에 2개까지
    box.appendChild(t);
    const out = () => { t.classList.add("is-out"); setTimeout(() => t.remove(), ms("--sk-dur-base", 250)); };
    let timer = setTimeout(out, o.duration || 3000);
    t.addEventListener("mouseenter", () => clearTimeout(timer));
    t.addEventListener("mouseleave", () => (timer = setTimeout(out, 1500)));
    return t;
  };

  /* ───────── 겹침 층 열기 · 닫기 (팝업 · 시트 · 서랍) — 초점 가두기 · Esc · 초점 되돌림 · 스크롤 막기 ───────── */
  const stack = [];
  SK.open = function (target, opener) {
    const layer = typeof target === "string" ? $(target) : target;
    if (!layer || !layer.hidden && !layer.classList.contains("is-closing")) return layer;
    layer.classList.remove("is-closing");
    layer.hidden = false;
    layer._opener = opener || doc.activeElement;
    stack.push(layer);
    if (!layer.classList.contains("sk-layer--inbox")) doc.documentElement.classList.add("sk-lock");
    const first = $("[data-sk-autofocus]", layer) || $$(FOCUSABLE, layer).find((el) => !el.closest(".sk-layer__dim"));
    setTimeout(() => (first || layer).focus({ preventScroll: true }), 30);
    if (!layer.hasAttribute("tabindex")) layer.setAttribute("tabindex", "-1");
    emit(layer, "sk:open");
    return layer;
  };
  SK.close = function (target) {
    const layer = typeof target === "string" ? $(target) : target || stack[stack.length - 1];
    if (!layer || layer.hidden) return;
    const i = stack.indexOf(layer);
    if (i > -1) stack.splice(i, 1);
    layer.classList.add("is-closing");
    setTimeout(() => {
      if (!layer.classList.contains("is-closing")) return;
      layer.classList.remove("is-closing");
      layer.hidden = true;
      if (!stack.some((l) => !l.classList.contains("sk-layer--inbox"))) doc.documentElement.classList.remove("sk-lock");
    }, reduce() ? 0 : ms("--sk-dur-base", 250));
    if (layer._opener && layer._opener.focus) layer._opener.focus({ preventScroll: true });
    emit(layer, "sk:close");
  };
  function trapTab(e) {
    const layer = stack[stack.length - 1];
    if (!layer || e.key !== "Tab") return;
    const f = $$(FOCUSABLE, layer).filter((el) => el.offsetParent !== null);
    if (!f.length) return e.preventDefault();
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (doc.activeElement === first || doc.activeElement === layer)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  /* ───────── 확인 창 : SK.confirm({ title, desc, ok:"삭제", cancel:"취소", danger:true }).then(yes => …) ───────── */
  SK.confirm = function (o = {}) {
    return new Promise((resolve) => {
      const layer = doc.createElement("div");
      layer.className = "sk-layer sk-layer--center";
      layer.setAttribute("role", "alertdialog");
      layer.setAttribute("aria-modal", "true");
      layer.hidden = true;
      layer.innerHTML = `<div class="sk-layer__dim" data-sk-close></div><div class="sk-modal sk-modal--confirm ${o.danger ? "is-danger" : ""}"><i class="sk-modal__grab"></i><span class="sk-modal__icon">${SK.ic ? SK.ic(o.danger ? "alert" : "info") : ""}</span><h2 class="sk-modal__title"></h2>${o.desc ? `<p class="sk-modal__desc"></p>` : ""}<div class="sk-modal__acts"><button type="button" class="sk-btn" data-v="0">${o.cancel || "취소"}</button><button type="button" class="sk-btn ${o.danger ? "sk-btn--danger" : "sk-btn--dark"}" data-v="1" data-sk-autofocus>${o.ok || "확인"}</button></div></div>`;
      layer.querySelector(".sk-modal__title").textContent = o.title || "계속할까요?";
      if (o.desc) layer.querySelector(".sk-modal__desc").textContent = o.desc;
      (o.root || doc.body).appendChild(layer);
      if (o.root) layer.classList.add("sk-layer--inbox");
      const done = (v) => { resolve(v); SK.close(layer); setTimeout(() => layer.remove(), 400); };
      layer.addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (b) done(b.dataset.v === "1"); });
      layer.addEventListener("sk:close", () => resolve(false), { once: true });
      SK.open(layer);
    });
  };

  /* ───────── 로딩 막 : SK.loading(true, "결제 중이에요") · SK.loading(false) ───────── */
  SK.loading = function (on, text = "잠시만 기다려 주세요", root) {
    const host = root || doc.body;
    let el = $(":scope > .sk-loading", host);
    if (!on) { if (el) el.hidden = true; if (!root) doc.documentElement.classList.remove("sk-lock"); return; }
    if (!el) {
      el = doc.createElement("div");
      el.className = "sk-loading" + (root ? " sk-loading--inbox" : "");
      el.setAttribute("role", "alert");
      el.setAttribute("aria-busy", "true");
      host.appendChild(el);
    }
    el.innerHTML = `<span class="sk-spinner sk-spinner--lg"></span><span></span><small>창을 닫거나 뒤로 가지 마세요</small>`;
    el.children[1].textContent = text;
    el.hidden = false;
    if (!root) doc.documentElement.classList.add("sk-lock");
    return el;
  };

  /* ───────── 버튼 로딩 : SK.busy(btn, true|false) — 두 번 누르기 막기 ───────── */
  SK.busy = function (btn, on) { btn.classList.toggle("is-loading", on); btn.setAttribute("aria-busy", on ? "true" : "false"); if ("disabled" in btn) btn.disabled = on; };

  /* ───────── 고르기 메뉴 (드롭다운) ───────── */
  function ddClose(dd, focusBtn) {
    if (!dd || !dd.classList.contains("is-open")) return;
    dd.classList.remove("is-open");
    const btn = $("[data-sk-dropdown-toggle]", dd);
    if (btn) { btn.setAttribute("aria-expanded", "false"); if (focusBtn) btn.focus(); }
  }
  function ddOpen(dd) {
    $$("[data-sk-dropdown].is-open").forEach((o) => o !== dd && ddClose(o));
    dd.classList.add("is-open");
    const btn = $("[data-sk-dropdown-toggle]", dd);
    if (btn) btn.setAttribute("aria-expanded", "true");
    const cur = $(".sk-select__opt.is-on", dd) || $(".sk-select__opt:not(.is-disabled):not([aria-disabled='true'])", dd);
    ddActive(dd, cur);
  }
  function ddActive(dd, opt) { $$(".sk-select__opt.is-active", dd).forEach((o) => o.classList.remove("is-active")); if (opt) { opt.classList.add("is-active"); opt.scrollIntoView({ block: "nearest" }); } }
  function ddPick(dd, opt) {
    if (!opt || opt.classList.contains("is-disabled") || opt.getAttribute("aria-disabled") === "true") return;
    $$(".sk-select__opt", dd).forEach((o) => { o.classList.toggle("is-on", o === opt); o.setAttribute("aria-selected", o === opt ? "true" : "false"); });
    const label = $("[data-sk-dropdown-label]", dd);
    if (label) { label.textContent = opt.dataset.skLabel || opt.firstChild.textContent.trim(); label.classList.remove("is-placeholder"); }
    const input = $("input[type=hidden], select", dd);
    if (input) input.value = opt.dataset.skValue || "";
    ddClose(dd, true);
    emit(dd, "sk:change", { value: opt.dataset.skValue, label: opt.textContent.trim() });
  }

  /* ───────── 아코디언 ───────── */
  function accToggle(btn) {
    const item = btn.closest(".sk-acc__item");
    const acc = btn.closest("[data-sk-accordion]");
    const open = !item.classList.contains("is-open");
    if (open && acc && acc.dataset.skAccordion === "single") $$(".sk-acc__item.is-open", acc).forEach((o) => { if (o !== item) { o.classList.remove("is-open"); const b = $(".sk-acc__head", o); if (b) b.setAttribute("aria-expanded", "false"); } });
    item.classList.toggle("is-open", open);
    btn.setAttribute("aria-expanded", open ? "true" : "false");
  }

  /* ───────── 탭 ───────── */
  function tabInk(list) {
    const on = $("[data-sk-tab].is-on", list);
    let ink = $(":scope > .sk-tabs__ink", list);
    if (!ink) { ink = doc.createElement("i"); ink.className = "sk-tabs__ink"; ink.setAttribute("aria-hidden", "true"); list.appendChild(ink); list.classList.add("has-ink"); }
    if (!on) return;
    ink.style.width = on.offsetWidth + "px";
    ink.style.transform = `translateX(${on.offsetLeft}px)`;
  }
  function tabPick(tab, focus) {
    const list = tab.closest("[data-sk-tabs]");
    $$("[data-sk-tab]", list).forEach((t) => {
      const on = t === tab;
      t.classList.toggle("is-on", on);
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
      const p = t.dataset.skTab && doc.getElementById(t.dataset.skTab.replace(/^#/, ""));
      if (p) { p.hidden = !on; if (on) replay(p, "is-in"); }
    });
    if (list.classList.contains("sk-tabs") || list.dataset.skInk !== undefined) tabInk(list);
    if (focus) tab.focus();
    emit(list, "sk:tab", { tab: tab.dataset.skTab });
  }

  /* ───────── 수량 ───────── */
  function qtyStep(box, d) {
    const input = $(".sk-qty__num", box);
    const min = +(box.dataset.min || 0), max = +(box.dataset.max || 999);
    const cur = parseInt(input.value !== undefined && input.tagName === "INPUT" ? input.value : input.textContent, 10) || min;
    let next = cur + d;
    if (next > max) { next = max; SK.toast(box.dataset.maxMsg || `최대 ${max}까지 넣을 수 있어요`, { type: "info", root: box.closest(".sk-layer--inbox, [data-sk-toast-root]") || undefined }); replay(box, "is-max"); }
    if (next < min) next = min;
    qtySet(box, next);
  }
  function qtySet(box, n) {
    const input = $(".sk-qty__num", box);
    const min = +(box.dataset.min || 0), max = +(box.dataset.max || 999);
    if (input.tagName === "INPUT") input.value = n; else input.textContent = n;
    const dec = $("[data-sk-qty-dec]", box), inc = $("[data-sk-qty-inc]", box);
    if (dec) { dec.disabled = n <= min; dec.classList.toggle("is-disabled", n <= min); }
    if (inc) { inc.disabled = n >= max; inc.classList.toggle("is-disabled", n >= max); }
    emit(box, "sk:qty", { value: n });
  }

  /* ───────── 토글 묶음 ───────── */
  function toggleItem(item) {
    const group = item.closest("[data-sk-toggle-group]");
    const single = group && group.dataset.skToggleGroup === "single";
    const on = single ? true : item.getAttribute("aria-pressed") !== "true";
    if (single) $$("[aria-pressed]", group).forEach((o) => { o.setAttribute("aria-pressed", "false"); o.classList.remove("is-on"); });
    item.setAttribute("aria-pressed", on ? "true" : "false");
    item.classList.toggle("is-on", on);
    emit(group || item, "sk:change", { value: item.dataset.skValue, on });
  }

  /* ───────── 입력 확인 (폼) ───────── */
  // 기본 오류 문구 — 칸마다 data-msg-required · data-msg-pattern · data-msg-minlength · data-msg-type · data-msg-match 로 바꿈
  const MSG = { required: "{label} 칸을 채워 주세요", pattern: "{label} 형식을 다시 확인해 주세요", minlength: "{n}자 이상 써 주세요", type: "{label} 형식을 다시 확인해 주세요" };
  function check(input, show) {
    const field = input.closest(".sk-field");
    if (!field) return true;
    const help = $(".sk-field__help[data-sk-msg]", field) || (() => { const h = doc.createElement("span"); h.className = "sk-field__help"; h.dataset.skMsg = ""; h.id = (input.id || "f" + Math.random().toString(36).slice(2)) + "-msg"; field.appendChild(h); return h; })();
    const label = (input.dataset.skLabel || ($(".sk-field__label", field) || {}).textContent || "값").replace(/\s*\*$/, "").trim();
    const v = input.validity;
    let msg = "";
    if (v.valueMissing) msg = input.dataset.msgRequired || MSG.required;
    else if (v.patternMismatch) msg = input.dataset.msgPattern || MSG.pattern;
    else if (v.tooShort) msg = input.dataset.msgMinlength || MSG.minlength;
    else if (v.typeMismatch) msg = input.dataset.msgType || MSG.type;
    else if (input.dataset.skMatch) { const o = $(input.dataset.skMatch); if (o && o.value !== input.value) msg = input.dataset.msgMatch || "위와 같게 입력해 주세요"; }
    msg = msg.replace("{label}", label).replace("{n}", input.minLength);
    if (!show) return !msg;
    field.classList.toggle("is-error", !!msg);
    field.classList.toggle("is-ok", !msg && !!input.value && input.dataset.skOk !== undefined);
    input.setAttribute("aria-invalid", msg ? "true" : "false");
    input.setAttribute("aria-describedby", help.id);
    help.classList.toggle("is-error", !!msg);
    help.classList.toggle("is-ok", !msg && input.dataset.skOk !== undefined && !!input.value);
    help.textContent = msg || (input.value && input.dataset.skOk) || "";
    help.hidden = !help.textContent;
    return !msg;
  }

  /* ───────── 상세 갤러리 ───────── */
  function gallery(el) {
    if (el._bs) return;
    const main = $(".sk-gallery__main", el), track = $(".sk-gallery__track", el);
    const slides = $$(".sk-gallery__slide", el), thumbs = $$(".sk-gallery__thumb", el);
    const count = $(".sk-gallery__count", el);
    let i = 0;
    function go(k) {
      i = Math.max(0, Math.min(slides.length - 1, k));
      track.style.transform = `translateX(${-100 * i}%)`;
      slides.forEach((s, j) => s.classList.toggle("is-on", j === i));
      thumbs.forEach((t, j) => { t.classList.toggle("is-on", j === i); t.setAttribute("aria-current", j === i ? "true" : "false"); });
      if (count) count.textContent = `${i + 1} / ${slides.length}`;
      el.classList.remove("is-zoom");
    }
    thumbs.forEach((t, k) => { t.addEventListener("click", () => go(k)); t.addEventListener("mouseenter", () => matchMedia("(hover: hover)").matches && go(k)); });
    const hover = () => matchMedia("(hover: hover) and (min-width: 31.26em)").matches;
    main.addEventListener("mousemove", (e) => {
      if (!hover() || !el.classList.contains("is-zoom")) return;
      const r = main.getBoundingClientRect();
      const img = $(".sk-gallery__slide.is-on img", el);
      img.style.setProperty("--zx", ((e.clientX - r.left) / r.width) * 100 + "%");
      img.style.setProperty("--zy", ((e.clientY - r.top) / r.height) * 100 + "%");
    });
    main.addEventListener("click", () => hover() && el.classList.toggle("is-zoom"));
    main.addEventListener("mouseleave", () => el.classList.remove("is-zoom"));
    let x0 = null;
    main.addEventListener("pointerdown", (e) => { if (!hover()) x0 = e.clientX; });
    main.addEventListener("pointerup", (e) => { if (x0 === null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1)); });
    el._bs = { go };
    go(0);
  }

  /* ───────── 고정 헤더 · 나타남 ───────── */
  function sticky(el) {
    if (el._bs) return;
    el._bs = true;
    const at = +(el.dataset.skSticky || 40);
    const win = el.ownerDocument.defaultView;
    let ticking = false;
    const on = () => { el.classList.toggle("is-stuck", win.scrollY > at); ticking = false; };
    win.addEventListener("scroll", () => { if (!ticking) { ticking = true; win.requestAnimationFrame(on); } }, { passive: true });
    on();
  }
  let io = null;
  function reveal(el) {
    if (reduce() || !("IntersectionObserver" in window)) return el.classList.add("is-in");
    io = io || new IntersectionObserver((list) => list.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); } }), { rootMargin: "0px 0px -10% 0px" });
    io.observe(el);
  }

  /* 밖에서 부르는 도우미 */
  SK.qty = qtySet;                        // SK.qty(수량 상자, 3)
  SK.tab = (tab) => tabPick(tab);         // SK.tab(탭 버튼)
  SK.validate = (form) => $$("input, textarea, select", form).filter((i) => i.willValidate).map((i) => check(i, true)).every(Boolean);

  /* ───────── 처음 설정 : SK.init(범위) ───────── */
  SK.init = function (root = doc) {
    $$("[data-sk-gallery]", root).forEach(gallery);
    $$("[data-sk-taste]", root).forEach((b) => tasteSet(b, b.dataset.value || ""));
    $$("[data-sk-pop]", root).forEach((p) => { if (!p.classList.contains("is-open")) p.hidden = true; });
    $$("[data-sk-sticky]", root).forEach(sticky);
    $$("[data-sk-reveal]", root).forEach(reveal);
    $$("[data-sk-tabs]", root).forEach((list) => {
      list.setAttribute("role", "tablist");
      $$("[data-sk-tab]", list).forEach((t) => { t.setAttribute("role", "tab"); const p = t.dataset.skTab && doc.getElementById(t.dataset.skTab.replace(/^#/, "")); if (p) { p.setAttribute("role", "tabpanel"); p.classList.add("sk-tabpanel"); } });
      const on = $("[data-sk-tab].is-on", list) || $("[data-sk-tab]", list);
      if (on) tabPick(on);
    });
    $$("[data-sk-qty]", root).forEach((b) => { const n = $(".sk-qty__num", b); qtySet(b, parseInt(n.tagName === "INPUT" ? n.value : n.textContent, 10) || +(b.dataset.min || 0)); });
    $$("[data-sk-accordion] .sk-acc__head", root).forEach((h) => h.setAttribute("aria-expanded", h.closest(".sk-acc__item").classList.contains("is-open") ? "true" : "false"));
    $$("[data-sk-dropdown] [data-sk-dropdown-toggle]", root).forEach((b) => { b.setAttribute("aria-haspopup", "listbox"); b.setAttribute("aria-expanded", "false"); });
    $$("[data-sk-field-count]", root).forEach((t) => t.dispatchEvent(new Event("input", { bubbles: true })));
  };


  /* ───────── 사케 : 맛 슬라이더 — 점 5개를 눌러 1~5단계, 같은 점 다시 누르면 해제, is-locked 단계는 못 누름
     <div class="sk-taste" data-sk-taste data-axis="sweet"><span class="sk-taste__name">단맛</span>
       <div class="sk-taste__track"><i class="sk-taste__knob" hidden></i><button class="sk-taste__dot" data-v="1"></button>…5개</div>
       <b class="sk-taste__val">—</b></div> ───────── */
  function tasteSet(box, v) {
    box.dataset.value = v || "";
    $$(".sk-taste__dot", box).forEach((d) => { const on = +d.dataset.v === +v; d.classList.toggle("is-on", on); d.setAttribute("aria-pressed", on ? "true" : "false"); });
    const knob = $(".sk-taste__knob", box);
    if (knob) { knob.hidden = !v; if (v) knob.style.left = ((v - 1) / 4) * 100 + "%"; }
    const val = $(".sk-taste__val", box);
    if (val) val.textContent = v ? v + "단계" : "—";
    emit(box, "sk:taste", { axis: box.dataset.axis, value: v ? +v : null });
  }
  /* ───────── 사케 : 펼침 창 (조건 검색) — <button data-sk-pop-toggle="#id"> · <div id data-sk-pop> · 바깥 누름 · Esc 로 닫힘 ───────── */
  function popSet(pop, on) {
    pop.classList.toggle("is-open", on);
    pop.hidden = !on;
    $$(`[data-sk-pop-toggle="#${pop.id}"]`).forEach((b) => { b.setAttribute("aria-expanded", on ? "true" : "false"); b.classList.toggle("is-on", on); });
    emit(pop, "sk:pop", { open: on });
  }
  /* ───────── 사케 : PIN 키패드 — <div class="sk-pin" data-sk-pin="1234"> 점 4개 + [data-key="0~9|del"] · 4자리 차면 확인 · 틀리면 흔들림 ───────── */
  function pinPress(pad, key) {
    const dots = $$(".sk-pin__dot", pad);
    let v = pad.dataset.input || "";
    if (key === "del") v = v.slice(0, -1); else if (v.length < 4) v += key;
    pad.dataset.input = v;
    dots.forEach((d, i) => d.classList.toggle("is-on", i < v.length));
    if (v.length === 4) {
      const ok = !pad.dataset.skPin || v === pad.dataset.skPin;
      setTimeout(() => { pad.dataset.input = ""; dots.forEach((d) => d.classList.remove("is-on")); if (!ok) replay(pad, "is-shake"); emit(pad, "sk:pin", { ok }); }, 180);
    }
  }
  SK.taste = tasteSet; SK.pop = popSet;

  /* ───────── 이벤트 (위임) ───────── */
  doc.addEventListener("click", (e) => {
    const t = e.target;
    let el;
    if ((el = t.closest("[data-sk-open]"))) { e.preventDefault(); return SK.open(el.dataset.skOpen, el); }
    if ((el = t.closest("[data-sk-close]"))) { e.preventDefault(); return SK.close(el.closest(".sk-layer")); }
    if ((el = t.closest("[data-sk-dropdown-toggle]"))) { const dd = el.closest("[data-sk-dropdown]"); return dd.classList.contains("is-open") ? ddClose(dd) : ddOpen(dd); }
    if ((el = t.closest("[data-sk-dropdown] .sk-select__opt"))) return ddPick(el.closest("[data-sk-dropdown]"), el);
    if (!t.closest("[data-sk-dropdown]")) $$("[data-sk-dropdown].is-open").forEach((d) => ddClose(d));
    if ((el = t.closest("[data-sk-accordion] .sk-acc__head"))) return accToggle(el);
    if ((el = t.closest("[data-sk-tab]"))) { e.preventDefault(); return tabPick(el); }
    if ((el = t.closest("[data-sk-qty-dec], [data-sk-qty-inc]"))) return qtyStep(el.closest("[data-sk-qty]"), el.hasAttribute("data-sk-qty-inc") ? 1 : -1);
    if ((el = t.closest("[data-sk-taste] .sk-taste__dot"))) { if (el.classList.contains("is-locked")) return; const box = el.closest("[data-sk-taste]"); return tasteSet(box, box.dataset.value === el.dataset.v ? "" : el.dataset.v); }
    if ((el = t.closest("[data-sk-pop-toggle]"))) { e.preventDefault(); const pop = $(el.dataset.skPopToggle); return pop && popSet(pop, !pop.classList.contains("is-open")); }
    $$("[data-sk-pop].is-open").forEach((p) => { if (!p.contains(t)) popSet(p, false); });
    if ((el = t.closest("[data-sk-pin] [data-key]"))) return pinPress(el.closest("[data-sk-pin]"), el.dataset.key);
    if ((el = t.closest("[data-sk-toggle-group] [aria-pressed]"))) return toggleItem(el);
    if ((el = t.closest("[data-sk-sort] .sk-sort__item"))) { $$(".sk-sort__item", el.parentElement).forEach((s) => { s.classList.toggle("is-on", s === el); s.setAttribute("aria-current", s === el ? "true" : "false"); }); return emit(el, "sk:change", { value: el.dataset.skValue || el.textContent.trim() }); }
    if ((el = t.closest("[data-sk-confirm]"))) {
      e.preventDefault();
      return SK.confirm({ title: el.dataset.skConfirm, desc: el.dataset.skConfirmDesc, ok: el.dataset.skConfirmOk, danger: el.hasAttribute("data-sk-danger") })
        .then((yes) => { if (yes) { emit(el, "sk:confirm"); if (el.href) location.href = el.href; } });
    }
    if ((el = t.closest(".sk-tip"))) el.classList.toggle("is-open");
  });

  doc.addEventListener("keydown", (e) => {
    trapTab(e);
    if (e.key === "Escape") {
      const dd = $("[data-sk-dropdown].is-open"); if (dd) return ddClose(dd, true);
      const pop = $("[data-sk-pop].is-open"); if (pop) return popSet(pop, false);
      if (stack.length) return SK.close();
      $$(".sk-tip.is-open").forEach((x) => x.classList.remove("is-open"));
    }
    // 드롭다운 방향키
    const dd = e.target.closest && e.target.closest("[data-sk-dropdown]");
    if (dd && ["ArrowDown", "ArrowUp", "Enter", " ", "Home", "End"].includes(e.key)) {
      const opts = $$(".sk-select__opt:not(.is-disabled):not([aria-disabled='true'])", dd);
      if (!dd.classList.contains("is-open")) { if (e.key !== "Enter" && e.key !== " ") { e.preventDefault(); ddOpen(dd); } return; }
      const cur = $(".sk-select__opt.is-active", dd);
      let k = opts.indexOf(cur);
      if (e.key === "ArrowDown") k = Math.min(opts.length - 1, k + 1);
      if (e.key === "ArrowUp") k = Math.max(0, k - 1);
      if (e.key === "Home") k = 0;
      if (e.key === "End") k = opts.length - 1;
      e.preventDefault();
      if (e.key === "Enter" || e.key === " ") return ddPick(dd, cur);
      ddActive(dd, opts[k]);
    }
    // 탭 방향키
    const tab = e.target.closest && e.target.closest("[data-sk-tab]");
    if (tab && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
      const all = $$("[data-sk-tab]", tab.closest("[data-sk-tabs]"));
      let k = all.indexOf(tab);
      k = e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : (k + (e.key === "ArrowRight" ? 1 : -1) + all.length) % all.length;
      e.preventDefault();
      tabPick(all[k], true);
    }
  });

  doc.addEventListener("input", (e) => {
    const t = e.target;
    if (t.closest("[data-sk-validate]") && t.closest(".sk-field.is-error, .sk-field.is-ok")) check(t, true);   // 오류가 난 뒤엔 칠 때마다 다시 확인
    if (t.matches("[data-sk-field-count]")) {
      const field = t.closest(".sk-field"), c = field && $(".sk-field__count", field);
      if (c) { const max = +t.dataset.skFieldCount; c.textContent = `${t.value.length.toLocaleString()} / ${max.toLocaleString()}`; c.classList.toggle("is-over", t.value.length > max); }
    }
  });
  doc.addEventListener("change", (e) => {
    const t = e.target;
    if (t.matches("[data-sk-qty] input.sk-qty__num")) { const b = t.closest("[data-sk-qty]"); qtySet(b, Math.min(+(b.dataset.max || 999), Math.max(+(b.dataset.min || 0), parseInt(t.value, 10) || 0))); }
  });
  doc.addEventListener("focusout", (e) => {
    const t = e.target;
    if (t.closest && t.closest("[data-sk-validate]") && t.matches("input, textarea, select") && t.value !== "") check(t, true);   // 칸을 떠날 때 확인 (빈 칸은 제출할 때)
  });
  doc.addEventListener("submit", (e) => {
    const form = e.target.closest("[data-sk-validate]");
    if (!form) return;
    const bad = $$("input, textarea, select", form).filter((i) => i.willValidate && !check(i, true));
    if (bad.length) {
      e.preventDefault();
      bad[0].focus();
      const f = bad[0].closest(".sk-field");
      if (f) replay(f, "is-shake");
      SK.toast(`입력하지 않았거나 다시 확인할 칸이 ${bad.length}개 있어요`, { type: "error", root: form.closest("[data-sk-toast-root]") || undefined });
    }
  });
  window.addEventListener("resize", () => $$("[data-sk-tabs].has-ink").forEach(tabInk));

  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", () => SK.init()); else SK.init();
})();
