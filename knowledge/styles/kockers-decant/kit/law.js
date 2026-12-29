(() => {
  if (typeof document === "undefined" || window.Law) return;

  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const STOPS = [50, 60, 75, 87, 100, 112, 125, 150, 175, 200];
  const INK = {
    loud: [750, 721, 668, 617, 552, 507, 471, 397, 374, 352],
    calm: [648, 603, 525, 469, 400, 383, 369, 347, 326, 311],
    thin: [363, 339, 309, 290, 272, 262, 256, 242, 229, 217]
  };
  const along = (row, s) => {
    let i = 1; while (i < STOPS.length - 1 && s > STOPS[i]) i++;
    return row[i - 1] + (row[i] - row[i - 1]) * (s - STOPS[i - 1]) / (STOPS[i] - STOPS[i - 1]);
  };
  const inverse = (row, em) => {
    if (em <= row[0]) return 50; if (em >= row.at(-1)) return 200;
    let i = 1; while (em > row[i]) i++;
    return STOPS[i - 1] + (STOPS[i] - STOPS[i - 1]) * (em - row[i - 1]) / (row[i] - row[i - 1]);
  };
  const weight = (s, ink = "loud") => Math.round(along(INK[ink], clamp(s, 50, 200)));

  const tables = new Map(); let ruler;
  const widths = (texts, ink, stops = STOPS) => {
    const key = `${ink}${stops.length} `, fresh = [...new Set(texts)].filter((t) => !tables.has(key + t));
    if (fresh.length) {
      ruler ??= document.body.appendChild(Object.assign(document.createElement("div"), { className: "d-ruler", ariaHidden: "true" }));
      ruler.replaceChildren(...fresh.flatMap((t) => stops.map((s) => { const e = document.createElement("span"); e.textContent = t; e.style.cssText = `font-stretch:${s}%;font-weight:${INK[ink][STOPS.indexOf(s)]}`; return e; })));
      const all = [...ruler.children].map((e) => e.getBoundingClientRect().width / 100);
      fresh.forEach((t, i) => tables.set(key + t, all.slice(i * stops.length, (i + 1) * stops.length)));
      ruler.replaceChildren();
    }
    return texts.map((t) => tables.get(key + t));
  };
  const pairs = (list) => list.slice(1).map((t, i) => list[i] + t);
  const kerns = (list, ink) => {
    const one = widths(list, ink), two = widths(pairs(list), ink, [100]), at = STOPS.indexOf(100);
    return list.map((_, i) => (i + 1 < list.length ? two[i][0] - one[i][at] - one[i + 1][at] : 0));
  };
  const ready = () => document.fonts.load('400 100px "Science Gothic"', "Яg8").catch(() => {}).then(() => document.fonts.ready);

  const ink = (el, s, kind = "loud") => { el.style.fontStretch = `${s.toFixed(1)}%`; el.style.fontWeight = weight(s, kind); };
  const fit = (el, px, { kind = "loud", min = 50, max = 200, size = parseFloat(getComputedStyle(el).fontSize) } = {}) => {
    const [row] = widths([el.textContent], kind);
    ink(el, clamp(inverse(row, px / size), min, max), kind);
  };

  const loop = (f) => Decant.loop(f);
  const pull = (o, k, to, dt, s, d, eps = .0015) => {
    if (still.matches) { o[k] = to; return false; }
    const v = `v${k}`, n = Math.ceil(dt / .008); o[v] ??= 0;
    for (let i = 0; i < n; i++) { o[v] += ((to - o[k]) * s - o[v] * d) * dt / n; o[k] += o[v] * dt / n; }
    if (Math.abs(to - o[k]) < eps && Math.abs(o[v]) < eps * 8) { o[k] = to; o[v] = 0; return false; }
    return true;
  };

  const queue = new Set();
  const survey = () => {
    if (!queue.size) return;
    const all = [...queue]; queue.clear();
    for (const kind of new Set(all.map((l) => l.kind))) { const mine = all.filter((l) => l.kind === kind).map((l) => l.glyphs.map((g) => g.t)); widths(mine.flat(), kind); widths(mine.flatMap(pairs), kind, [100]); }
    all.forEach((l) => (l.style.fontSize = "0")); const wide = all.map((l) => l.clientWidth); all.forEach((l) => (l.style.fontSize = ""));
    all.forEach((l, i) => (l.room = [wide[i], parseFloat(getComputedStyle(l).fontSize)]));
  };
  const lines = new Set(); let hand = null;
  const lead = () => { for (const l of lines) l.feel(hand); };
  const listen = () => {
    if (listen.on) return; listen.on = true;
    addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; hand = [e.clientX, e.clientY]; lead(); }, { passive: true });
    document.documentElement.addEventListener("pointerleave", () => { hand = null; lead(); });
  };

  class Line extends HTMLElement {
    connectedCallback() {
      if (this.glyphs) { this.ro?.observe(this); this.io?.observe(this); return; } if (later(this)) return;
      this.kind = this.dataset.ink || "loud"; this.x = 0; this.s = 1; this.to = { x: 0, s: 0 };
      const text = (this.querySelector(".d-sr") ?? this).textContent.trim().replace(/\s+/g, " "), row = document.createElement("span"); row.setAttribute("aria-hidden", "true");
      this.glyphs = [...text].map((t) => ({ t: t === " " ? "\u00a0" : t, el: Object.assign(document.createElement("span"), { textContent: t }) }));
      row.append(...this.glyphs.map((g) => g.el)); this.replaceChildren(Object.assign(document.createElement("span"), { className: "d-sr", textContent: text }), row);
      this.step = (dt) => { const a = pull(this, "x", this.to.x, dt, 130, 21, .0008), b = pull(this, "s", this.to.s, dt, 80, 16, .0008); this.pour(); return a || b; };
      queue.add(this);
      ready().then(() => {
        survey(); this.fits = () => { this.plan(); this.pour(); return false; }; this.ro = new ResizeObserver(() => loop(this.fits)); this.ro.observe(this);
        this.setAttribute("data-set", ""); this.fits();
        this.io = new IntersectionObserver(([e]) => { const live = this.dataset.still === undefined && !still.matches; if (e.isIntersecting && !this.met) { this.met = true; loop(this.step); } if (e.isIntersecting && live) { lines.add(this); listen(); } else lines.delete(this); }, { threshold: .3 });
        this.io.observe(this);
      });
    }
    disconnectedCallback() { queueMicrotask(() => { if (!this.isConnected) { this.ro?.disconnect(); this.io?.disconnect(); lines.delete(this); Decant.halt(this.step); } }); }
    feel(at) {
      let s = 0; if (at && !still.matches) { const r = this.getBoundingClientRect(), dy = Math.max(r.top - at[1], at[1] - r.bottom, 0) / r.height, dx = Math.max(r.left - at[0], at[0] - r.right, 0) / r.height; s = clamp(1 - Math.hypot(dx, dy) / .8, 0, 1); if (s) { this.to.x = clamp((at[0] - r.left) / r.width, 0, 1); if (this.s < .02) this.x = this.to.x; } }
      if (s === this.to.s && !s) return; this.to.s = s * s * (3 - 2 * s); loop(this.step);
    }
    plan() {
      if (!this.room) { queue.add(this); survey(); }
      const [W, full] = this.room; this.room = this.even = null; if (!W) return;
      const rows = widths(this.glyphs.map((g) => g.t), this.kind), kern = kerns(this.glyphs.map((g) => g.t), this.kind), tight = kern.reduce((a, b) => a + b, 0), sum = (f) => rows.reduce((s, r, i) => s + f(r, i), 0);
      let size = full; const free = () => W / size - tight - .01, least = sum((r) => r[0]);
      if (least > free()) { size = W / (least + tight + .02); this.style.fontSize = `${size}px`; }
      let a = 50, b = 200; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; sum((r) => along(r, m)) < free() ? (a = m) : (b = m); }
      const base = rows.map((r) => along(r, a)), goal = Math.min(free(), sum((r) => r.at(-1))); let x = 0;
      this.even = { rows, kern, base, goal, mid: base.map((w, i) => { const c = x + w / 2; x += w + kern[i]; return c / (W / size); }) };
    }
    pour() {
      const e = this.even; if (!e) return; const lean = (+this.dataset.lean || 1.15) * this.s, pull = e.mid.map((m) => 1 + lean * Math.exp(-(((m - this.x) / .2) ** 2)));
      const want = (k) => e.rows.map((r, i) => clamp(e.base[i] * pull[i] * k, r[0], r.at(-1)));
      let lo = .1, hi = 4; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; want(m).reduce((s, v) => s + v, 0) < e.goal ? (lo = m) : (hi = m); }
      want(lo).forEach((em, i) => {
        const g = this.glyphs[i], s = Math.round(inverse(e.rows[i], em) * 2) / 2, st = g.el.style; if (g.at !== s) { g.at = s; st.fontStretch = `${s}%`; st.fontWeight = weight(s, this.kind); }
        st.marginRight = `${(em - along(e.rows[i], s) + e.kern[i]).toFixed(4)}em`;
      });
    }
  }

  const feel = {
    on: false, ctx: null, bus: null,
    set(v) {
      this.on = !!v;
      if (this.on && !this.ctx) {
        const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
        this.ctx = new C(); this.bus = this.ctx.createGain(); this.bus.gain.value = .5;
        const c = this.ctx.createDynamicsCompressor(); this.bus.connect(c).connect(this.ctx.destination);
      }
      if (this.on) this.ctx?.resume(); else this.ctx?.suspend();
      document.dispatchEvent(new CustomEvent("feel", { detail: this.on }));
    },
    tone: (area) => clamp(10700 / Math.cbrt(Math.max(60, area)), 110, 1600),
    ping(f, at, len, level, bend) {
      const { ctx, bus } = this, o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
      o.type = "sine"; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * bend, t + len);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + .004); g.gain.exponentialRampToValueAtTime(.0005, t + len);
      o.connect(g).connect(bus); o.start(t); o.stop(t + len + .02);
    },
    play(type, area) {
      if (!this.on || !this.ctx) return;
      const f = this.tone(area);
      if (type === "snap") { this.ping(f, 0, .13, .5, 1.32); this.ping(f * 2.7, 0, .035, .10, 1.1); navigator.vibrate?.(16); }
      else if (type === "join") { this.ping(f * 1.18, 0, .20, .46, .80); this.ping(f * .5, .012, .16, .22, .92); navigator.vibrate?.(9); }
      else if (type === "tick") { this.ping(f * 2, 0, .022, .07, 1.05); navigator.vibrate?.(3); }
      else for (let i = 0; i < 5; i++) this.ping(f * (1 + i * .13), i * .052, .07, .26 - i * .03, 1.18);
    }
  };
  document.addEventListener("decant", (e) => feel.play(e.detail.type, Math.PI * e.detail.radius ** 2));

  const forms = (n, list) => { const a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? list[2] : b === 1 ? list[0] : b > 1 && b < 5 ? list[1] : list[2]; };

  const later = (el) => document.readyState === "loading" && !el.firstChild && (document.addEventListener("DOMContentLoaded", () => el.isConnected && el.connectedCallback(), { once: true }), true);

  const count = (n, unit) => `${String(n).replace(".", ",")} ${Number.isInteger(n) ? forms(n, unit) : unit[1]}`;
  const hour = ["час", "часа", "часов"], verb = (n, unit, one, many, rest) => (unit === hour ? `${n === 1 ? "Час" : count(n, unit)} ${n === 1 ? one : many} ${rest}` : null);
  const words = {
    unit: hour,
    moved: (n, a, b, u) => verb(n, u, "ушёл", "ушли", `из ${a.out} в ${b.in}`) ?? `Из ${a.out} в ${b.in}: ${count(n, u)}`,
    back: (n, a, b, u) => verb(n, u, "вернулся", "вернулись", `из ${a.out} в ${b.in}`) ?? `Обратно из ${a.out} в ${b.in}: ${count(n, u)}`,
    home: (n, a, u) => verb(n, u, "вернулся", "вернулись", `в ${a.in}`) ?? `Обратно в ${a.in}: ${count(n, u)}`,
    taken: (n, a, u) => `${verb(n, u, "взят", "взяты", `из ${a.out}`) ?? `Взято из ${a.out}: ${count(n, u)}`}.`,
    keys: "Стрелками выбери, куда перелить. Enter — перелить, Esc — вернуть.",
    tap: "Нажми на лужу, в которую перелить.",
    empty: (a) => `Из ${a.out} больше не взять`,
    next: (a, n) => `${a.name}: сейчас ${String(a.value).replace(".", ",")}, станет ${String(a.value + n).replace(".", ",")}`,
  };

  class Tray extends HTMLElement {
    get voice() { return { ...words, ...this.words }; }
    connectedCallback() {
      if (this.parts) { this.ro?.observe(this); return; } if (later(this)) return;
      this.gap = +this.dataset.gap || 10; this.step_ = +this.dataset.step || 1; this.beads = []; this.drop = null;
      this.parts = [...this.querySelectorAll("[data-value]")].map((el) => {
        const v = +el.dataset.value, dry = el.dataset.dry !== undefined, name = el.textContent.trim();
        const num = Object.assign(document.createElement("b"), { className: "d-part__num" }), tag = Object.assign(document.createElement("span"), { className: "d-part__name", textContent: name });
        el.classList.add("d-part"); el.replaceChildren(tag, num); el.style.position = "absolute";
        if (!dry && v) el.dataset.body = "";
        return { el, num, tag, name, dry, out: el.dataset.out || name, in: el.dataset.in || name, value: v, had: v, gone: 0 };
      });
      this.total = this.parts.reduce((s, p) => s + p.value, 0);
      this.word = Object.assign(document.createElement("span"), { className: "d-sr" }); this.word.setAttribute("role", "status"); this.append(this.word);
      this.flow = (dt) => { const b = this.lay(dt), a = this.carry(dt), pool = this.closest("kockers-pool"); if (pool) pool.dirty = true; return a || b; };
      ready().then(() => { this.fits = () => { this.plan(); this.lay(0); return this.carry(.001); }; this.ro = new ResizeObserver(() => loop(this.fits)); this.ro.observe(this); this.tell(); this.setAttribute("data-set", ""); });
      this.bind();
    }
    disconnectedCallback() { queueMicrotask(() => { if (this.isConnected) return; this.ro?.disconnect(); if (this.drop) this.let(null); for (const b of this.beads) { if (!b.done) this.land(b); b.el.remove(); } this.beads = []; Decant.halt(this.flow); }); }
    get values() { return Object.fromEntries(this.parts.map((p) => [p.el.dataset.key || p.name, p.value])); }
    tell() {
      const say = (v) => String(Math.round(v * 100) / 100).replace(".", ",");
      for (const p of this.parts) {
        const seen = say(p.had - p.gone); if (p.num.textContent !== seen) p.num.textContent = seen;
        if (!p.dry) p.el.setAttribute("aria-label", `${p.name}, ${say(p.value)} ${Number.isInteger(p.value) ? forms(p.value, this.voice.unit) : this.voice.unit[1]} из ${this.total}`);
      }
    }
    share(p) { return Math.max(p.had, this.total * .022 || 1); }
    solve(cols, W, H) {
      const g = this.gap, sum = (l) => l.reduce((s, p) => s + this.share(p), 0), wide = W - g * (cols.length - 1);
      const heap = cols.map((rows) => ({ rows: rows.map((r) => ({ r, s: sum(r), cut: g * (r.length - 1) })), room: H - g * (rows.length - 1) }));
      let k = W * H / sum(cols.flat(2)), ws = [];
      for (let i = 0; i < 9; i++) {
        ws = heap.map(({ rows, room }) => { let w = k * rows.reduce((a, q) => a + q.s, 0) / room; for (let j = 0; j < 7; j++) w *= rows.reduce((a, q) => a + k * q.s / Math.max(8, w - q.cut), 0) / room; return w; });
        k *= wide / ws.reduce((a, b) => a + b, 0);
      }
      let x = 0, bad = 0, low = 1e9; const slots = new Map();
      heap.forEach(({ rows }, i) => {
        let y = 0; const w = ws[i];
        for (const { r, s, cut } of rows) {
          const h = k * s / (w - cut); let at = x;
          for (const p of r) {
            const pw = (w - cut) * this.share(p) / s, side = Math.min(pw, h), q = Math.max(pw / h / (h < 124 ? 3 : 1.5), h / pw / 1.35);
            slots.set(p, { x: at + pw / 2, y: y + h / 2, w: pw, h }); at += pw + this.gap;
            bad += Math.max(0, q - 1) ** 2 * (p.dry || !p.had ? .15 : 1) + Math.max(0, 64 - side) ** 2 / 60; if (!p.dry) low = Math.min(low, side);
          }
          y += h + this.gap;
        }
        x += w + this.gap;
      });
      return { cols, slots, k, bad, low };
    }
    plan() {
      const W = this.clientWidth, H = this.clientHeight; if (!W || !H) return;
      const live = this.parts.filter((p) => !p.dry), dry = this.parts.filter((p) => p.dry && p.had > 0), head = dry.length ? [dry.map((p) => [p])] : [], now = this.cols && this.cols.flat(2).filter((p) => p.dry).length === dry.length && this.solve(this.cols, W, H); let best = null;
      const drift = (s) => (this.cols ? live.reduce((a, p) => a + Math.hypot(s.slots.get(p).x - p.slot.x, s.slots.get(p).y - p.slot.y), 0) / (W + H) * .7 : 0);
      const grow = (i, cols) => {
        if (i === live.length) { const s = this.solve([...head, ...cols], W, H); s.bad += drift(s); if (!best || s.bad < best.bad) best = s; return; }
        for (const n of [1, 2]) {
          if (i + n > live.length) break; const row = live.slice(i, i + n);
          grow(i + n, [...cols, [row]]); if (cols.length) grow(i + n, [...cols.slice(0, -1), [...cols.at(-1), row]]);
        }
      };
      grow(0, []);
      const keep = now && now.low >= 60 && now.bad <= best.bad * 1.35 + .35, use = keep ? now : best;
      const fresh = this.cols && !keep; this.cols = use.cols; this.k = use.k;
      for (const p of this.parts) {
        const was = p.slot; p.slot = use.slots.get(p) ?? { x: 0, y: H / 2, w: 0, h: H }; p.dim = p.dry && !p.had;
        if (fresh && was && !p.dry && Math.hypot(p.slot.x - was.x, p.slot.y - was.y) > Math.min(was.w, was.h, p.slot.w, p.slot.h) * .5) p.hop = 1;
        const { w, h } = p.slot, flat = h < 124 && w > Math.min(190, h * 1.9);
        if (p.flat !== flat) { const first = p.flat === undefined; p.flat = flat; p.el.toggleAttribute("data-flat", flat); if (!first && !still.matches) for (const e of [p.tag, p.num]) e.animate([{ opacity: 0 }, { opacity: 1 }], 320); }
      }
    }
    lay(dt) {
      let live = false;
      for (const p of this.parts) {
        const { slot } = p; if (!slot) continue;
        const left = p.had - p.gone, empty = !p.dry && left < 1e-6, f = p.dry || empty ? 1 : Math.sqrt(Math.min(1, left / this.share(p))), grow = this.over === p ? 5 : 0;
        if (p.empty !== empty) { p.empty = empty; p.el.toggleAttribute("data-empty", empty); if (empty) delete p.el.dataset.body; else if (!p.dry) p.el.dataset.body = ""; }
        const goal = { x: slot.x, y: slot.y, w: slot.w * f + grow, h: slot.h * f + grow };
        if (!p.box || !dt) p.box = { ...goal }; else for (const k of ["x", "y", "w", "h"]) live = pull(p.box, k, goal[k], dt, 190, 25, .08) || live;
        let dip = 1; if (p.hop > 0) { p.hop = still.matches ? 0 : p.hop - dt / .44; dip = 1 - .4 * Math.sin(Math.PI * clamp(p.hop, 0, 1)); live = true; }
        const w = Math.max(1, p.box.w * dip), h = Math.max(1, p.box.h * dip), low = Math.min(w, h), round = Math.min(low * .42, 64), pad = Math.max(clamp(low * .19, 13, 42), round * .293 + 12), top = Math.max(pad * .74, round * .293 + 8), st = p.el.style;
        st.left = `${p.box.x - w / 2}px`; st.top = `${p.box.y - h / 2}px`; st.width = `${w}px`; st.height = `${h}px`; st.borderRadius = `${round}px`;
        if (p.dry) { st.opacity = p.dim ? clamp(w / 120 - .1, 0, 1) : clamp(w / 60, 0, 1); st.visibility = p.dim && w < 4 ? "hidden" : ""; }
        st.padding = p.flat ? `0 ${h * .34}px` : `${top}px ${pad}px`;
        const size = p.flat ? h * .46 : clamp(Math.min(h * .46, w * .62, h - top * 2 - 18), 18, 190); p.num.style.fontSize = `${size}px`;
        p.tag.style.fontStretch = w < 78 ? "50%" : w < 104 ? "62%" : w < 130 ? "78%" : "";
        fit(p.num, p.flat ? size * .7 : (w - pad * 2) * .82, { min: 50, max: p.empty ? 60 : 165, size });
      }
      return live;
    }
    at(x, y) { const g = this.gap / 2 + 1; return this.parts.find((p) => !p.dry && p.slot && Math.abs(x - p.slot.x) <= p.slot.w / 2 + g && Math.abs(y - p.slot.y) <= p.slot.h / 2 + g); }
    size(n) { return Math.sqrt(this.k * n / Math.PI) * .8; }
    bead(from, amount, x, y) {
      const el = document.createElement("i"), r = this.size(amount);
      el.className = "d-drop"; Object.assign(el.dataset, { body: "", bead: "", bow: "0", window: "0" }); el.innerHTML = `<b>${String(amount).replace(".", ",")}</b>`; el.tieTo = from.el;
      const b = { el, r, amount, from, to: null, x, y, tx: x, ty: y, held: false, left: 1 }; this.beads.push(b); this.append(el); from.gone += amount; this.tell(); return b;
    }
    lift(p, x, y) {
      if (this.drop || !p || p.dry || !this.k) return false;
      if (p.value < this.step_ + (+p.el.dataset.min || 0)) { this.say(this.voice.empty(p)); return false; }
      for (const b of this.beads) if (b.to === p && !b.done) this.land(b);
      this.drop = this.bead(p, this.step_, x, y); this.drop.held = true; this.hand = new AbortController(); const at = { signal: this.hand.signal, capture: true };
      addEventListener("keydown", (e) => { if (e.key !== "Escape") return; e.preventDefault(); e.stopPropagation(); if (this.contains(document.activeElement)) p.el.focus({ preventScroll: true }); this.let(null); }, at);
      addEventListener("pointerdown", (e) => { if (this.way !== "drag" && !this.contains(e.target)) this.let(null); }, at);
      p.el.setAttribute("aria-pressed", "true"); this.setAttribute("data-pouring", ""); this.carry(.001); loop(this.flow); return true;
    }
    carry(dt) {
      let live = false;
      for (const b of [...this.beads]) {
        b.r = this.size(b.amount);
        if (b.to) { b.tx = b.to.box.x + b.ax * b.to.box.w; b.ty = b.to.box.y + b.ay * b.to.box.h; if (b.el.tieTo !== b.to.el && b.el.hasAttribute("data-free")) b.el.tieTo = b.to.el; }
        const [s, d] = b.held ? [900, 58] : [150, 23]; for (const k of ["x", "y"]) live = pull(b, k, b[`t${k}`], dt, s, d, .1) || live;
        if (b.to && !b.done && Math.hypot(b.tx - b.x, b.ty - b.y) < b.r * .4) this.land(b);
        if (b.done) { live = true; b.left = still.matches ? 0 : b.left - dt / .3; if (b.left <= 0) { b.el.remove(); this.beads.splice(this.beads.indexOf(b), 1); continue; } }
        const e = b.left * b.left * (3 - 2 * b.left), r = b.r * (.35 + .65 * e); b.el.dataset.fade = e.toFixed(3);
        b.el.style.cssText = `left:${b.x - r}px;top:${b.y - r}px;width:${2 * r}px;height:${2 * r}px`; b.el.firstChild.style.opacity = clamp(e * 2 - 1, 0, 1); b.el.firstChild.style.fontSize = `${r * .72}px`; b.wide = r;
      }
      for (const p of this.parts) {
        const b = p.box && this.beads.findLast((q) => Math.abs(q.x - p.box.x) < p.box.w / 2 + q.wide && Math.abs(q.y - p.box.y) < p.box.h / 2 + q.wide), st = p.el.style; p.el.toggleAttribute("data-under", !!b); if (!b) continue;
        st.setProperty("--bx", `${b.x - p.box.x + p.box.w / 2}px`); st.setProperty("--by", `${b.y - p.box.y + p.box.h / 2}px`); st.setProperty("--br", `${b.wide + 2}px`);
      }
      return live;
    }
    mark(p) { if (this.over === p) return; this.over?.el.removeAttribute("data-over"); this.over = p; p?.el.setAttribute("data-over", ""); }
    aim(x, y) { const d = this.drop; if (!d) return; d.tx = x; d.ty = y; const t = this.at(x, y); this.mark(t && t !== d.from ? t : null); if (this.over) d.el.dataset.wire = 0; else delete d.el.dataset.wire; loop(this.flow); }
    send(b, t, x, y) {
      const inside = (v, half) => (half > b.r ? clamp(v, b.r - half, half - b.r) : 0); b.to = t; b.held = false; delete b.el.dataset.wire;
      b.ax = inside(x - t.box.x, t.box.w / 2) / t.box.w; b.ay = inside(y - t.box.y, t.box.h / 2) / t.box.h;
      if (t !== b.from) { b.from.value -= b.amount; t.value += b.amount; } this.tell(); loop(this.flow);
    }
    let(target) {
      const d = this.drop; if (!d) return; const t = target || d.from; this.drop = null; this.hand.abort(); this.mark(null);
      d.from.el.removeAttribute("aria-pressed"); this.removeAttribute("data-pouring"); this.send(d, t, target ? d.tx : t.box.x, target ? d.ty : t.box.y);
      if (t !== d.from) this.done(d.from, t, d.amount); else this.say(this.voice.home(d.amount, t, this.voice.unit));
    }
    land(b) {
      b.done = true; b.from.gone -= b.amount; b.from.had -= b.amount; b.to.had += b.amount; b.el.tieTo = b.to.el;
      if (b.el.hasAttribute("data-free")) feel.play("join", this.k * b.to.had); this.plan(); this.tell();
    }
    done(from, to, amount, back) {
      const text = this.voice[back ? "back" : "moved"](amount, from, to, this.voice.unit); this.say(text); this.last = back ? null : { from: from.name, to: to.name, amount };
      this.dispatchEvent(new CustomEvent("pour", { bubbles: true, detail: { text, from: from.name, to: to.name, out: from.out, in: to.in, amount, back: !!back, values: this.values } }));
    }
    find(k) { return this.parts.find((p) => (p.el.dataset.key || p.name) === k || p.name === k); }
    pour(from, to, amount = 1, back = false) {
      const a = this.find(from), b = this.find(to); if (!a || !b || a === b || a.dry || !(amount > 0) || a.value - (this.drop?.from === a ? this.drop.amount : 0) < amount) return false;
      feel.play("pour", (this.k || 2e4) * amount);
      if (this.k && !still.matches) { for (const q of this.beads) if (q.to === a && !q.done) this.land(q); this.send(this.bead(a, amount, a.box.x, a.box.y), b, b.box.x, b.box.y); }
      else { a.value -= amount; b.value += amount; a.had -= amount; b.had += amount; this.plan(); this.tell(); loop(this.flow); }
      this.done(a, b, amount, back); return true;
    }
    say(t) { this.word.textContent = t; }
    brim(p) { return Math.max(this.drop.r * .5, p.slot.y - p.slot.h / 2 + this.drop.r * .35); }
    undo() { const u = this.last; if (!u || this.drop) return false; this.last = null; return this.pour(u.to, u.from, u.amount, true); }
    fill(values) {
      if (this.drop) this.let(null); for (const b of [...this.beads]) { if (!b.done) this.land(b); }
      for (const p of this.parts) { const v = values[p.el.dataset.key || p.name]; if (v !== undefined) p.value = p.had = v; }
      this.total = this.parts.reduce((a, p) => a + p.value, 0); this.last = null; this.plan(); this.tell(); loop(this.flow);
    }
    bind() {
      const spot = (e) => { const r = this.getBoundingClientRect(), s = r.width / this.offsetWidth || 1; return [(e.clientX - r.left) / s, (e.clientY - r.top) / s]; };
      const part = (e) => this.parts.find((p) => p.el === e.target.closest?.(".d-part"));
      let hold = null, start = null, hush = false;
      const drag = (e) => { if (!this.lift(start.p, ...spot(e))) return (start = null); start.spent = true; this.way = "drag"; try { this.setPointerCapture(e.pointerId); } catch {} };
      const end = (e) => {
        if (!start || e.pointerId !== start.id) return; clearTimeout(hold); start = null; if (this.way !== "drag" || !this.drop) return;
        this.let(e.type === "pointerup" ? this.at(...spot(e)) : null); hush = true; setTimeout(() => (hush = false), 0);
      };
      this.addEventListener("pointerdown", (e) => {
        const p = part(e); if (start || this.drop || !p || p.dry || e.button) return;
        start = { p, x: e.clientX, y: e.clientY, id: e.pointerId, mouse: e.pointerType === "mouse" }; if (!start.mouse) hold = setTimeout(() => start && drag(e), 200);
      });
      this.addEventListener("pointermove", (e) => {
        if (this.drop) { if (this.way === "drag" ? e.pointerId === start?.id : this.way === "tap" && e.pointerType === "mouse") this.aim(...spot(e)); return; }
        if (!start || start.spent || e.pointerId !== start.id || Math.hypot(e.clientX - start.x, e.clientY - start.y) < 7) return;
        if (start.mouse) drag(e); else { clearTimeout(hold); start = null; }
      });
      for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) this.addEventListener(t, end);
      this.addEventListener("touchmove", (e) => { if (this.drop && this.way === "drag") e.preventDefault(); }, { passive: false });
      this.addEventListener("click", (e) => {
        if (hush) return; const p = part(e); if (this.drop) return this.let(p && !p.dry ? p : null); if (!p || p.dry) return;
        const keys = e.detail === 0; if (!this.lift(p, ...(keys ? [p.box.x, p.box.y] : spot(e)))) return;
        this.way = keys ? "keys" : "tap"; this.aim(p.slot.x, this.brim(p)); this.say(`${this.voice.taken(this.step_, p, this.voice.unit)} ${this.voice[keys ? "keys" : "tap"]}`);
      });
      this.addEventListener("focusin", (e) => { const p = part(e); if (!this.drop || this.way !== "keys" || !p || p.dry) return; this.aim(p.slot.x, this.brim(p)); if (p !== this.drop.from) this.say(this.voice.next(p, this.step_)); });
      this.addEventListener("focusout", (e) => { if (this.drop && this.way === "keys" && !this.contains(e.relatedTarget)) this.let(null); });
      this.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.code === "KeyZ") { if (this.undo()) e.preventDefault(); return; }
        const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], now = part(e); if (!way || !now) return;
        e.preventDefault(); const { x: cx, y: cy } = now.slot;
        this.parts.filter((p) => p !== now && !p.dry).map((p) => { const { x, y } = p.slot, f = (x - cx) * way[0] + (y - cy) * way[1], o = Math.abs((x - cx) * way[1] + (y - cy) * way[0]); return { p, f, s: f + o * 1.8 }; }).filter((q) => q.f > 4).sort((a, b) => a.s - b.s)[0]?.p.el.focus();
      });
    }
  }

  const swing = (make) => {
    let live = [], turn = 0;
    return (on, end) => {
      const mine = ++turn; if (still.matches) { live.forEach((a) => a.cancel()); live = []; end?.(); return; }
      if (!live.length) { live = make(); if (!on) live.forEach((a) => (a.currentTime = a.effect.getComputedTiming().endTime)); }
      live.forEach((a) => { a.playbackRate = on ? 1 : -1.7; a.play(); });
      Promise.all(live.map((a) => a.finished)).then(() => { if (mine !== turn) return; const old = live; live = []; end?.(); old.forEach((a) => a.cancel()); }, () => {});
    };
  };
  const soft = "cubic-bezier(.32,.72,0,1)";

  const split = (el) => {
    const input = el.querySelector("input[type=range]"), bar = el.querySelector("progress"), field = el.dataset.for && document.getElementById(el.dataset.for), [a, b] = el.querySelectorAll("[data-body]");
    const read = () => (input ? (input.value - input.min) / (input.max - input.min || 1) : bar ? bar.value / bar.max : field ? 1 - clamp(field.value.length / field.maxLength, 0, 1) : +el.dataset.share || 0);
    const now = { s: read() }, show = () => { el.style.setProperty("--share", now.s.toFixed(5)); if (bar && b) b.dataset.wire = now.s > .985 || now.s < .004 ? 0 : 5; const pool = el.closest("kockers-pool"); if (pool) pool.dirty = true; };
    const step = (dt) => { const live = pull(now, "s", read(), dt, 420, 41, .0004); show(); return live; };
    const paint = () => { loop(step); el.dispatchEvent(new CustomEvent("share", { detail: read() })); };
    for (const e of [a, b]) if (e) e.dataset.round = ""; if (bar && b) b.tieTo = a;
    input?.addEventListener("input", paint); field?.addEventListener("input", paint); el.paint = paint; show(); paint();
  };

  const menu = (box) => {
    const btn = box.querySelector("[aria-haspopup]"), list = box.querySelector('[role="menu"]'); if (!btn || !list) return;
    const all = () => [...list.querySelectorAll('[role="menuitem"]')], lit = (el) => { box.querySelectorAll("[data-lit]").forEach((e) => e !== el && e.removeAttribute("data-lit")); el.setAttribute("data-lit", ""); };
    const pool = box.closest("kockers-pool"), card = Object.assign(document.createElement("span"), { className: "d-menu__card", hidden: true }); list.before(card); lit(btn);
    const turn = swing(() => [card, list].map((e) => e.animate([{ clipPath: box.dataset.up === undefined ? "inset(0 0 100% 0 round 34px)" : "inset(100% 0 0 0 round 34px)" }, { clipPath: "inset(0 0 0 0 round 34px)" }], { duration: 380, easing: soft, fill: "both" }))), isOpen = () => btn.getAttribute("aria-expanded") === "true"; let away;
    const pick = (i) => { i.focus({ preventScroll: true }); lit(i); }, fit = () => { if (!list.hidden) card.style.cssText = `width:${list.offsetWidth}px;height:${list.offsetHeight}px;left:${list.offsetLeft}px;top:${list.offsetTop}px`; };
    const open = (i = 0) => {
      const items = all(); if (!items.length) return; btn.setAttribute("aria-expanded", "true"); pool?.setAttribute("data-open", "");
      if (list.hidden) { list.hidden = card.hidden = false; box.removeAttribute("data-up"); const r = list.getBoundingClientRect(); box.toggleAttribute("data-up", r.bottom > innerHeight - 8 && btn.getBoundingClientRect().top - r.height - 18 > 0); fit(); }
      turn(true); pick(items.at(i)); away?.abort(); away = new AbortController(); addEventListener("pointerdown", (e) => { if (!box.contains(e.target)) close(false); }, { signal: away.signal });
    };
    const close = (back = true) => { if (!isOpen()) return; away.abort(); btn.setAttribute("aria-expanded", "false"); lit(btn); if (back) btn.focus({ preventScroll: true }); turn(false, () => { list.hidden = card.hidden = true; pool?.removeAttribute("data-open"); }); };
    new ResizeObserver(fit).observe(list);
    btn.addEventListener("click", () => (isOpen() ? close() : open()));
    btn.addEventListener("keydown", (e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); open(e.key === "ArrowUp" ? -1 : 0); } });
    list.addEventListener("pointermove", (e) => { const i = e.target.closest('[role="menuitem"]'); if (i && isOpen() && i !== document.activeElement) pick(i); });
    list.addEventListener("mousedown", (e) => { if (!isOpen()) e.preventDefault(); });
    list.addEventListener("click", (e) => { const i = e.target.closest('[role="menuitem"]'); if (!i || !isOpen()) return; close(); i.dispatchEvent(new CustomEvent("choose", { bubbles: true, detail: i.textContent.trim() })); });
    list.addEventListener("keydown", (e) => {
      const items = all(), n = items.indexOf(document.activeElement), to = { ArrowDown: n + 1, ArrowUp: n - 1, Home: 0, End: items.length - 1 }[e.key];
      if (to !== undefined) { e.preventDefault(); pick(items[(to + items.length) % items.length]); }
      else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); } else if (e.key === "Tab") close(false);
    });
  };

  const dialog = (el) => {
    let from, closing = null;
    const turn = swing(() => {
      const d = el.getBoundingClientRect(), b = from?.isConnected && from !== document.body ? from.getBoundingClientRect() : d, x = b.left + b.width / 2 - d.left - d.width / 2, y = b.top + b.height / 2 - d.top - d.height / 2;
      const ix = Math.max(0, (d.width - b.width) / 2), iy = Math.max(0, (d.height - b.height) / 2), o = { duration: 460, fill: "both" };
      return [
        el.animate([{ transform: `translate(${x}px,${y}px)`, clipPath: `inset(${iy}px ${ix}px round 26px)` }, { transform: "none", clipPath: "inset(0px 0px round 36px)" }], { ...o, easing: soft }),
        el.animate([{ opacity: 0 }, { opacity: 1 }], { ...o, pseudoElement: "::backdrop" }),
        ...[...el.children].map((c) => c.animate([{ opacity: 0 }, { opacity: 0, offset: .34 }, { opacity: 1, offset: .8 }, { opacity: 1 }], o))
      ];
    });
    const api = {
      open(btn) { if (el.open && !closing) return; closing = null; if (!el.open) { from = btn || document.activeElement; el.showModal(); } turn(true); },
      close(v) { if (!el.open) return Promise.resolve(); return (closing ??= new Promise((done) => turn(false, () => { closing = null; el.close(v); from?.focus({ preventScroll: true }); done(); }))); }
    };
    el.addEventListener("cancel", (e) => { if (e.target !== el) return; e.preventDefault(); api.close(""); });
    el.addEventListener("click", (e) => { const v = e.target.closest("[data-close]"); if (v?.closest("dialog") === el) api.close(v.value || ""); });
    return api;
  };

  let dock, now, herald;
  const toast = ({ text, undo, label = "Вернуть", life = 7000, quiet = false }) => {
    dock ??= document.body.appendChild(Object.assign(document.createElement("div"), { className: "d-dock" }));
    const old = now, el = document.createElement("div"); el.className = "d-toast"; if (!quiet && herald) herald.textContent = text; el.innerHTML = "<span></span>"; el.firstChild.textContent = text;
    let timer, cameFrom; const drop = (frames, o) => { clearTimeout(timer); el.inert = true; if (now === me) now = null; if (still.matches) el.remove(); else el.animate(frames, { fill: "forwards", ...o }).finished.then(() => el.remove()); };
    const me = { close() { drop([{ transform: "none" }, { transform: "translateY(calc(100% + 48px))" }], { duration: 240, easing: "cubic-bezier(.4,0,1,1)" }); }, yield() { drop([{ transform: "none", opacity: 1 }, { transform: "scale(.94)", opacity: 0 }], { duration: 200, easing: "ease-out" }); } };
    if (undo) { const b = Object.assign(document.createElement("button"), { type: "button", className: "d-btn", textContent: label }); b.onclick = () => { if (el.inert) return; const home = cameFrom; me.close(); undo(); home?.focus?.({ preventScroll: true }); }; el.append(b); }
    dock.append(el); if (!still.matches) el.animate([{ transform: "translateY(calc(100% + 48px))" }, { transform: "none" }], { duration: 480, easing: soft }); old?.yield();
    const go = () => { clearTimeout(timer); timer = setTimeout(() => (el.matches(":hover, :focus-within") ? go() : me.close()), life); }; el.addEventListener("focusin", (e) => { if (!el.contains(e.relatedTarget)) cameFrom = e.relatedTarget; }); for (const t of ["pointerleave", "focusout"]) el.addEventListener(t, () => !el.inert && go()); go(); return (now = me);
  };

  const mount = (scope = document) => {
    const once = (sel, f) => scope.querySelectorAll(sel).forEach((e) => { if (!e.dataset.on) { e.dataset.on = "1"; f(e); } });
    once(".d-split", split); once(".d-menu", menu);
    if (!herald && document.body) { herald = document.body.appendChild(Object.assign(document.createElement("span"), { className: "d-sr" })); herald.setAttribute("role", "status"); }
  };
  customElements.define("kockers-line", Line); customElements.define("kockers-tray", Tray);
  window.Law = { mount, feel, fit, ink, weight, dialog, toast, forms, loop, pull };
  mount(); if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => mount(), { once: true });
})();
