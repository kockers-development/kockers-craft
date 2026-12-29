(() => {
  if (typeof document === "undefined" || window.Kockers) return;

  const root = document.documentElement;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const on = (types, run, opts) => types.split(" ").forEach((t) => document.addEventListener(t, run, opts));
  const say = (el, type, detail) => el.dispatchEvent(new CustomEvent(type, { bubbles: true, detail }));

  const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const gamma = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
  const light = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const unpack = (hex) => [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16) / 255));
  const lch = (hex) => {
    const [r, g, b] = unpack(hex);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const x = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, y = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return { chroma: Math.hypot(x, y), hue: Math.atan2(y, x) };
  };
  const mix = (l, c, h) => {
    const x = c * Math.cos(h), y = c * Math.sin(h);
    const p = (l + 0.3963377774 * x + 0.2158037573 * y) ** 3, q = (l - 0.1055613458 * x - 0.0638541728 * y) ** 3, s = (l - 0.0894841775 * x - 1.291485548 * y) ** 3;
    return [4.0767416621 * p - 3.3077115913 * q + 0.2309699292 * s, -1.2684380046 * p + 2.6097574011 * q - 0.3413193965 * s, -0.0041960863 * p - 0.7034186147 * q + 1.707614701 * s];
  };
  const tone = (hue, chroma, t) => {
    const goal = t > 8 ? ((t + 16) / 116) ** 3 : t / 903.3;
    for (let c = chroma; ; c = c < 0.002 ? 0 : c * 0.96) {
      let lo = 0, hi = 1;
      for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; light(mix(m, c, hue)) < goal ? (lo = m) : (hi = m); }
      const rgb = mix(hi, c, hue);
      if (!c || rgb.every((v) => v > -0.0005 && v < 1.0005)) return `#${rgb.map((v) => Math.round(gamma(clamp(v, 0, 1)) * 255).toString(16).padStart(2, "0")).join("")}`;
    }
  };

  const ROLES = {
    primary: ["key", 40, 80], "on-primary": ["key", 100, 20], "primary-container": ["key", 90, 30], "on-primary-container": ["key", 10, 90],
    secondary: ["calm", 40, 80], "on-secondary": ["calm", 100, 20], "secondary-container": ["calm", 90, 30], "on-secondary-container": ["calm", 10, 90],
    tertiary: ["third", 40, 80], "on-tertiary": ["third", 100, 20], "tertiary-container": ["third", 90, 30], "on-tertiary-container": ["third", 10, 90],
    error: ["alarm", 40, 80], "on-error": ["alarm", 100, 20], "error-container": ["alarm", 90, 30], "on-error-container": ["alarm", 10, 90], ok: ["fine", 40, 80],
    surface: ["ground", 98, 6], "surface-container-lowest": ["ground", 100, 4], "surface-container-low": ["ground", 96, 10], "surface-container": ["ground", 94, 12], "surface-container-high": ["ground", 92, 17], "surface-container-highest": ["ground", 90, 22],
    "on-surface": ["ground", 10, 90], "on-surface-variant": ["edge", 30, 80], outline: ["edge", 50, 60], "outline-variant": ["edge", 80, 30],
    "inverse-surface": ["ground", 20, 90], "inverse-on-surface": ["ground", 95, 20], "inverse-primary": ["key", 80, 40]
  };
  const scheme = (seed) => {
    const { chroma, hue } = lch(seed), vivid = chroma > 0.03, c = (v) => (vivid ? v : Math.min(v, chroma));
    const paints = { key: [hue, vivid ? Math.max(chroma, 0.14) : chroma], calm: [hue, c(0.032)], third: [hue + 1.15, c(0.12)], ground: [hue, c(0.012)], edge: [hue, c(0.022)], alarm: [0.47, 0.2], fine: [2.62, 0.14] };
    return Object.fromEntries(["light", "dark"].map((theme, i) => [theme, Object.fromEntries(Object.entries(ROLES).map(([role, [paint, ...tones]]) => [role, tone(...paints[paint], tones[i])]))]));
  };
  const fade = (run) => (document.startViewTransition && !still.matches && document.visibilityState === "visible" ? document.startViewTransition(run).finished.catch(() => {}) : Promise.resolve(run()));
  const color = (seed) => {
    const apply = () => {
      document.getElementById("m3-seed")?.remove(); if (!seed) return;
      const block = (theme) => Object.entries(both[theme]).map(([role, v]) => `--m3-${role}:${v}`).join(";"), both = scheme(seed);
      document.head.append(Object.assign(document.createElement("style"), { id: "m3-seed", textContent: `:root,[data-theme="light"]{${block("light")}}@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){${block("dark")}}}[data-theme="dark"]{${block("dark")}}` }));
    };
    return fade(apply);
  };
  const theme = (name) => fade(() => { if (name === "auto") delete root.dataset.theme; else root.dataset.theme = name; });

  const PRESS = ".m3-btn, .m3-fab, .m3-chip, .m3-nav > *, .m3-tabs > *, .m3-menu > *, a.m3-item, button.m3-item, label.m3-item, .m3-card:is(a, button), [data-morph]";
  const off = (el) => el.matches(":disabled, [aria-disabled=true]") || el.querySelector(":scope > input:disabled");
  let held = null;
  const hold = (el, x, y) => { el.style.setProperty("--x", `${x}px`); el.style.setProperty("--y", `${y}px`); el.dataset.press = ""; held = { el, at: performance.now() }; };
  const free = () => { if (!held) return; const { el, at } = held; held = null; setTimeout(() => { if (held?.el !== el) delete el.dataset.press; }, Math.max(0, 170 - (performance.now() - at))); };
  on("pointerdown", (e) => { free(); const el = e.button ? null : e.target.closest(PRESS); if (!el || off(el)) return; const r = el.getBoundingClientRect(); hold(el, e.clientX - r.left, e.clientY - r.top); });
  on("pointerup pointercancel dragstart", free);
  on("keydown", (e) => { if (e.repeat || (e.key !== " " && e.key !== "Enter")) return; const el = e.target.closest?.(PRESS); if (el && !off(el)) hold(el, el.offsetWidth / 2, el.offsetHeight / 2); });
  on("keyup", free); addEventListener("blur", free);

  on("click", (e) => {
    const b = e.target.closest("button, a"); if (!b || off(b)) return;
    const pick = b.closest("[data-pick]");
    if (pick && b.parentElement === pick) {
      const many = pick.dataset.pick === "many", next = many ? b.getAttribute("aria-pressed") !== "true" : true;
      if (!many) for (const o of pick.children) if (o !== b && o.matches("button")) o.setAttribute("aria-pressed", "false");
      b.setAttribute("aria-pressed", next); say(pick, "pick", { value: b.value, on: next });
    } else if (b.hasAttribute("data-toggle")) { const next = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", next); say(b, "pick", { value: b.value, on: next }); }
    if (b.dataset.open) document.getElementById(b.dataset.open)?.showModal();
    if (b.hasAttribute("data-close")) b.closest("dialog")?.close(b.value);
  });
  const beside = (e) => { if (!e.target.matches?.("dialog.m3-dialog, dialog.m3-sheet") || e.target.hasAttribute("data-strict")) return false; const r = e.target.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };
  let aside = false; on("pointerdown", (e) => { aside = beside(e); }); on("click", (e) => { if (aside && beside(e)) e.target.close(); });

  const place = (el, by, above) => {
    const r = by.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight, gap = 4, edge = 8, W = root.clientWidth, H = innerHeight;
    const end = el.dataset.side === "end" || r.left + w > W - edge, fits = above ? r.top - gap - h < edge : r.bottom + gap + h <= H - edge, down = above ? fits : fits || r.top < H - r.bottom;
    const left = el.dataset.side === "middle" ? r.left + r.width / 2 - w / 2 : end ? r.right - w : r.left;
    el.style.left = `${clamp(left, edge, Math.max(edge, W - edge - w))}px`; el.style.top = `${clamp(down ? r.bottom + gap : r.top - gap - h, edge, Math.max(edge, H - edge - h))}px`; el.style.transformOrigin = `${end ? "right" : "left"} ${down ? "top" : "bottom"}`;
  };
  const opener = (menu) => document.querySelector(`[popovertarget="${menu.id}"]`);
  const items = (menu) => [...menu.querySelectorAll("[role^=menuitem], [role=option]")].filter((i) => !off(i));
  on("beforetoggle", (e) => {
    const menu = e.target, by = menu.matches?.(".m3-menu") && opener(menu); if (!by) return;
    if (e.newState !== "open") { by.setAttribute("aria-expanded", "false"); return; }
    by.setAttribute("aria-expanded", "true"); menu.style.minWidth = menu.hasAttribute("data-fit") ? `${by.offsetWidth}px` : "";
    requestAnimationFrame(() => { if (!menu.matches(":popover-open")) return; place(menu, by); (menu.querySelector("[aria-checked=true], [aria-selected=true]") ?? items(menu)[0])?.focus({ preventScroll: true }); });
  }, true);
  addEventListener("resize", () => document.querySelectorAll(".m3-menu:popover-open").forEach((m) => m.hidePopover()));
  on("scroll", (e) => document.querySelectorAll(".m3-menu:popover-open").forEach((m) => { if (!m.contains(e.target) && e.target.contains?.(opener(m))) m.hidePopover(); }), { capture: true, passive: true });
  on("click", (e) => {
    const item = e.target.closest(".m3-menu [role^=menuitem], .m3-menu [role=option]"); if (!item || off(item)) return;
    const menu = item.closest(".m3-menu"), by = opener(menu), attr = item.matches("[role=option]") ? "aria-selected" : "aria-checked";
    if (item.hasAttribute(attr)) { menu.querySelectorAll(`[${attr}]`).forEach((o) => o.setAttribute(attr, o === item)); const out = by?.querySelector("[data-value]"); if (out) out.textContent = item.dataset.label ?? item.textContent.trim(); let field = by?.nextElementSibling; while (field && !field.matches("input[type=hidden], .m3-select")) field = field.nextElementSibling; if (field?.matches("input")) field.value = item.value; }
    menu.hidePopover(); say(menu, "pick", { value: item.value, item });
  });
  on("keydown", (e) => {
    const menu = e.target.closest?.(".m3-menu"), tabs = e.target.closest?.(".m3-tabs"), step = { ArrowDown: 1, ArrowUp: -1, ArrowRight: 1, ArrowLeft: -1, Home: "a", End: "z" }[e.key];
    if (!(menu || tabs) || !(step || (menu && (e.key === "Tab" || e.key.length === 1)))) return;
    if (menu && e.key === "Tab") { menu.hidePopover(); return; }
    const list = menu ? items(menu) : [...tabs.children].filter((t) => !off(t)), i = list.indexOf(document.activeElement);
    const next = step === "a" ? list[0] : step === "z" ? list.at(-1) : step ? list.at((i + step) % list.length) : e.key !== " " && [...list.slice(i + 1), ...list.slice(0, i + 1)].find((o) => o.textContent.trim().toLowerCase().startsWith(e.key.toLowerCase()));
    if (!next) return; e.preventDefault(); next.focus(); if (tabs) select(next);
  });

  const line = (tabs) => { const t = tabs.querySelector("[aria-selected=true]"), b = t?.querySelector("span") ?? t; if (!b?.offsetWidth) return; const r = b.getBoundingClientRect(), o = tabs.getBoundingClientRect(); tabs.style.setProperty("--at", `${r.left - o.left + tabs.scrollLeft}px`); tabs.style.setProperty("--wide", r.width); };
  const select = (tab) => {
    const tabs = tab.closest(".m3-tabs"); if (tab.getAttribute("aria-selected") === "true") return;
    for (const t of tabs.children) { const mine = t === tab, panel = document.getElementById(t.getAttribute("aria-controls")); t.setAttribute("aria-selected", mine); t.tabIndex = mine ? 0 : -1; if (panel) panel.hidden = !mine; }
    line(tabs); tab.scrollIntoView({ block: "nearest", inline: "nearest" }); say(tabs, "pick", { value: tab.value, tab });
  };
  on("click", (e) => { const tab = e.target.closest(".m3-tabs > [role=tab]"); if (tab && !off(tab)) select(tab); });

  const span = (input) => { const min = +input.min || 0, max = input.max === "" ? 100 : +input.max; return { min, max, at: (input.value - min) / (max - min || 1) }; };
  const slide = (input) => input.parentElement.style.setProperty("--v", span(input).at);
  const raw = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  const put = (input, at) => { const { min, max } = span(input), was = input.value; raw.call(input, min + clamp(at, 0, 1) * (max - min)); if (input.value !== was) input.dispatchEvent(new Event("input", { bubbles: true })); };
  let grip = null;
  on("pointerdown", (e) => {
    const box = e.button ? null : e.target.closest(".m3-slider"), input = box?.querySelector("input"); if (!input || input.matches(":disabled")) return;
    e.preventDefault(); input.focus({ preventScroll: true }); box.setPointerCapture(e.pointerId); box.dataset.press = box.dataset.hand = "";
    grip = { box, input, id: e.pointerId, x: e.clientX, y: e.clientY, from: +getComputedStyle(box).getPropertyValue("--v"), was: input.value, moved: false };
  });
  on("pointermove", (e) => {
    if (!grip || e.pointerId !== grip.id) return; const dx = e.clientX - grip.x, need = e.pointerType === "mouse" ? 3 : Math.max(3, Math.abs(e.clientY - grip.y)); if (!grip.moved && Math.abs(dx) < need) return;
    if (!grip.moved && e.pointerType !== "mouse") grip.x = e.clientX;
    grip.moved = true; grip.box.dataset.drag = ""; const at = clamp(grip.from + (e.clientX - grip.x) / (grip.box.clientWidth - 16), 0, 1); put(grip.input, at); grip.box.style.setProperty("--v", at);
  });
  on("pointerup pointercancel", (e) => {
    if (!grip || e.pointerId !== grip.id) return; const { box, input, was, moved } = grip; grip = null; delete box.dataset.press; delete box.dataset.drag;
    if (!moved && e.type === "pointerup") { const r = box.getBoundingClientRect(); put(input, (e.clientX - r.left - 8) / (r.width - 16)); }
    slide(input); if (input.value !== was) input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  on("touchmove", (e) => { if (grip?.moved && e.cancelable) e.preventDefault(); }, { passive: false });
  on("keydown focusout", (e) => { if (!grip) e.target.closest?.(".m3-slider")?.removeAttribute("data-hand"); });
  on("input", (e) => { if (e.target.matches?.(".m3-slider input") && !grip?.moved) slide(e.target); });
  on("reset", (e) => setTimeout(() => e.target.querySelectorAll(".m3-slider input").forEach(slide)));

  let pull = null;
  on("pointerdown", (e) => { const grab = e.target.closest(".m3-sheet__grab"); if (!grab) return; const el = grab.closest(".m3-sheet"); grab.setPointerCapture(e.pointerId); pull = { el, y: e.clientY, dy: 0, at: performance.now() }; el.dataset.drag = ""; });
  on("pointermove", (e) => { if (!pull) return; pull.dy = Math.max(0, e.clientY - pull.y); pull.el.style.setProperty("--pull", `${pull.dy}px`); });
  on("pointerup pointercancel", () => { if (!pull) return; const { el, dy, at } = pull; pull = null; delete el.dataset.drag; el.style.removeProperty("--pull"); if (dy > el.offsetHeight / 3 || (dy > 24 && dy / (performance.now() - at) > 0.6)) el.close(); });

  let bar = null, queue = Promise.resolve(), newest = 0;
  const snack = (text, { action, run, ms = action ? 7000 : 4000 } = {}) => {
    const mine = ++newest; bar?.done();
    queue = queue.then(() => mine === newest && new Promise((next) => {
      const el = Object.assign(document.createElement("div"), { className: "m3-snack", popover: "manual" }), live = document.createElement("span"); live.setAttribute("role", "status"); el.append(live);
      let timer; const done = () => { clearTimeout(timer); bar = null; el.hidePopover(); setTimeout(() => { el.remove(); next(); }, still.matches ? 0 : 160); };
      if (action) { const b = Object.assign(document.createElement("button"), { type: "button", className: "m3-btn text", textContent: action }); b.addEventListener("click", () => { run?.(); done(); }); el.append(b); }
      (document.querySelector("dialog:modal") ?? document.body).append(el); el.showPopover(); live.textContent = text; bar = { done };
      const arm = () => { clearTimeout(timer); timer = setTimeout(done, ms); }; arm();
      el.addEventListener("pointerenter", () => clearTimeout(timer)); el.addEventListener("pointerleave", arm); el.addEventListener("focusin", () => clearTimeout(timer)); el.addEventListener("focusout", arm);
    }));
  };

  let tip = null, tipAt = null, tipIn = 0;
  const untip = () => { clearTimeout(tipIn); tipAt = null; if (tip?.matches(":popover-open")) tip.hidePopover(); };
  const showTip = (el) => {
    if (!el.isConnected || el.getAttribute("aria-expanded") === "true") return;
    tip ??= Object.assign(document.createElement("div"), { className: "m3-tip", popover: "manual" }); tip.dataset.side = "middle"; tip.setAttribute("aria-hidden", "true"); tip.textContent = el.dataset.tip;
    (el.closest("dialog:modal") ?? document.body).append(tip); tip.showPopover(); place(tip, el, true);
  };
  on("pointerover", (e) => { const el = e.pointerType === "mouse" && e.target.closest?.("[data-tip]"); if (el === tipAt) return; untip(); if (el) { tipAt = el; tipIn = setTimeout(showTip, 450, el); } });
  on("focusin", (e) => { const el = e.target.closest?.("[data-tip]"); if (el?.matches(":focus-visible")) { untip(); tipAt = el; showTip(el); } });
  on("focusout pointerdown", untip); on("keydown", (e) => { if (e.key === "Escape") untip(); }); on("scroll", untip, { capture: true, passive: true });

  const busy = new Set(); let frame = 0, last = 0;
  const tick = (now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; frame = 0; for (const p of busy) if (!p.draw(dt)) busy.delete(p); if (busy.size) frame = requestAnimationFrame(tick); };
  const wake = (p) => { busy.add(p); if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } };
  class Progress extends HTMLElement {
    static observedAttributes = ["value", "paused", "label", "ring"];
    connectedCallback() {
      if (!this.svg) {
        this.innerHTML = '<svg aria-hidden="true"><path class="track"/><path class="wave"/><circle class="stop"/></svg>'; this.svg = this.firstChild; [this.track, this.wave, this.dot] = this.svg.children;
        this.v = this.goal; this.amp = this.calm; this.phase = 0; this.time = 0;
        this.size = new ResizeObserver(() => { const s = getComputedStyle(this), n = (k, d) => parseFloat(s.getPropertyValue(k)) || d; this.W = this.clientWidth; this.H = this.clientHeight; this.thick = n("--thick", 4); this.high = n("--amp", this.ring ? 1.6 : 3); this.long = n("--wave", this.ring ? 15 : 40); wake(this); });
        this.eye = new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; if (this.seen) wake(this); });
      }
      this.setAttribute("role", "progressbar"); this.size.observe(this); this.eye.observe(this); this.tell();
    }
    disconnectedCallback() { this.size.disconnect(); this.eye.disconnect(); busy.delete(this); }
    attributeChangedCallback() { if (this.svg) { this.tell(); wake(this); } }
    get ring() { return this.hasAttribute("ring"); }
    get endless() { return !this.hasAttribute("value"); }
    get goal() { return clamp(+this.getAttribute("value") || 0, 0, 1); }
    get calm() { return this.hasAttribute("paused") || (!this.endless && (this.goal < 0.03 || this.goal > 0.97)) ? 0 : 1; }
    tell() { if (this.endless) this.removeAttribute("aria-valuenow"); else this.setAttribute("aria-valuenow", Math.round(this.goal * 100)); if (this.hasAttribute("label")) this.setAttribute("aria-label", this.getAttribute("label")); }
    draw(dt) {
      if (!this.W || !this.seen) return false;
      const near = (a, b, k) => (still.matches || Math.abs(b - a) < 0.0008 ? b : a + (b - a) * (1 - Math.exp(-dt * k)));
      this.v = near(this.v, this.goal, 12); this.amp = near(this.amp, this.calm, 7); const flow = this.amp > 0 && !still.matches;
      if (flow) { this.phase += dt * this.long * (this.ring ? 0.8 : 1); this.time += dt; }
      let a = 0, b = this.v; if (this.endless) { const t = (this.time / 1.7) % 1, ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }; a = still.matches ? 0.3 : ease(t * 1.5 - 0.5); b = still.matches ? 0.7 : ease(t * 1.5); }
      this.ring ? this.round(a, b) : this.flat(a, b);
      return flow || this.v !== this.goal || this.amp !== this.calm;
    }
    flat(a, b) {
      const { W, H, thick: t } = this, y = H / 2, x0 = t / 2, way = W - t, from = x0 + a * way, to = x0 + b * way, gap = t + 4, high = this.high * this.amp, k = (Math.PI * 2) / this.long; let d = "";
      for (let x = from; ; x = Math.min(to, x + 2)) { d += `${d ? "L" : "M"}${x.toFixed(1)} ${(y + high * Math.sin((x - this.phase) * k)).toFixed(2)}`; if (x >= to) break; }
      this.wave.setAttribute("d", b - a > 0.001 ? d : ""); const right = b > 0.001 ? to + gap : x0;
      this.track.setAttribute("d", `${from - gap > x0 ? `M${x0} ${y}H${from - gap}` : ""}${right < x0 + way ? `M${right} ${y}H${x0 + way}` : ""}`);
      this.dot.setAttribute("cx", x0 + way); this.dot.setAttribute("cy", y); this.dot.setAttribute("r", this.endless || right > x0 + way ? 0 : Math.min(t, 4) / 2);
    }
    round(a, b) {
      const t = this.thick, c = this.W / 2, R = c - t / 2 - this.high, n = Math.max(5, Math.round((Math.PI * 2 * R) / this.long)), high = this.high * this.amp, turn = this.endless ? this.time * 2.4 : 0, gap = (t + 4) / R;
      if (R < 1) { this.wave.setAttribute("d", ""); this.track.setAttribute("d", ""); return; }
      const arc = (p, q, wavy) => { let d = ""; for (let s = p; ; s = Math.min(q, s + 0.035 * Math.min(1, 40 / R))) { const r = R + (wavy ? high * Math.sin(n * s - this.phase * 0.5) : 0), w = s - Math.PI / 2 + turn; d += `${d ? "L" : "M"}${(c + r * Math.cos(w)).toFixed(2)} ${(c + r * Math.sin(w)).toFixed(2)}`; if (s >= q) break; } return d; };
      const p = a * Math.PI * 2, q = b * Math.PI * 2; this.wave.setAttribute("d", q - p > 0.01 ? arc(p, q, true) : ""); this.dot.setAttribute("r", 0);
      this.track.setAttribute("d", q - p <= 0.01 ? arc(0, Math.PI * 2) : p + Math.PI * 2 - gap > q + gap ? arc(q + gap, p + Math.PI * 2 - gap) : "");
    }
  }
  customElements.define("kockers-progress", Progress);

  const rows = new ResizeObserver((list) => list.forEach((e) => line(e.target)));
  const sync = (scope = document) => { scope.querySelectorAll(".m3-slider input").forEach(slide); scope.querySelectorAll(".m3-tabs").forEach((tabs) => { line(tabs); rows.observe(tabs); }); };
  const start = () => { sync(); document.fonts?.ready.then(() => sync()); };
  document.readyState === "loading" ? on("DOMContentLoaded", start) : start();

  window.Kockers = { theme, color, scheme, snack, sync, slide, select };
})();
