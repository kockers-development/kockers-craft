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
  const widths = (texts, ink) => {
    const fresh = [...new Set(texts)].filter((t) => !tables.has(ink + t));
    if (fresh.length) {
      ruler ??= document.body.appendChild(Object.assign(document.createElement("div"), { className: "d-ruler", ariaHidden: "true" }));
      ruler.replaceChildren(...fresh.flatMap((t) => STOPS.map((s, i) => { const e = document.createElement("span"); e.textContent = t; e.style.cssText = `font-stretch:${s}%;font-weight:${INK[ink][i]}`; return e; })));
      const all = [...ruler.children].map((e) => e.getBoundingClientRect().width / 100);
      fresh.forEach((t, i) => tables.set(ink + t, all.slice(i * STOPS.length, (i + 1) * STOPS.length)));
      ruler.replaceChildren();
    }
    return texts.map((t) => tables.get(ink + t));
  };
  const ready = () => document.fonts.load('400 100px "Science Gothic"', "Яg8").then(() => document.fonts.ready);

  const ink = (el, s, kind = "loud") => { el.style.fontStretch = `${s.toFixed(1)}%`; el.style.fontWeight = weight(s, kind); };
  const fit = (el, px, { kind = "loud", min = 50, max = 200 } = {}) => {
    const size = parseFloat(getComputedStyle(el).fontSize), [row] = widths([el.textContent], kind);
    ink(el, clamp(inverse(row, px / size), min, max), kind);
  };

  const beats = new Set(); let beat = 0, last = 0;
  const run = (now) => {
    const dt = clamp((now - last) / 1000, .001, .032); last = now; beat = 0;
    for (const f of [...beats]) if (!f(dt)) beats.delete(f);
    if (beats.size) beat = requestAnimationFrame(run);
  };
  const loop = (f) => { beats.add(f); if (!beat) { last = performance.now(); beat = requestAnimationFrame(run); } };
  const pull = (o, k, to, dt, s, d) => {
    if (still.matches) { o[k] = to; return false; }
    const v = `v${k}`, n = Math.ceil(dt / .008); o[v] ??= 0;
    for (let i = 0; i < n; i++) { o[v] += ((to - o[k]) * s - o[v] * d) * dt / n; o[k] += o[v] * dt / n; }
    if (Math.abs(to - o[k]) < .0015 && Math.abs(o[v]) < .01) { o[k] = to; o[v] = 0; return false; }
    return true;
  };

  class Line extends HTMLElement {
    connectedCallback() {
      if (this.words || later(this)) return;
      this.kind = this.dataset.ink || "loud";
      const list = this.textContent.trim().split(/\s+/);
      this.words = list.map((t, i) => ({ t, u: i ? 0 : 1, to: 0, el: Object.assign(document.createElement("span"), { textContent: t }) }));
      this.replaceChildren(...this.words.flatMap((w, i) => (i ? [" ", w.el] : [w.el])));
      this.step = (dt) => { let live = false; for (const w of this.words) live = pull(w, "u", w.to, dt, 95, 13) || live; this.pour(); return live; };
      ready().then(() => {
        this.ro = new ResizeObserver(() => this.pour()); this.ro.observe(this);
        this.setAttribute("data-set", ""); this.pour();
        this.io = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; this.io.disconnect(); this.io = null; loop(this.step); }, { threshold: .4 });
        this.io.observe(this);
      });
      if (this.dataset.still !== undefined) return;
      this.addEventListener("pointermove", (e) => {
        if (this.io) return;
        for (const w of this.words) { const r = w.el.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / (r.width * .5 + 60); w.to = Math.exp(-x * x * 1.4); }
        loop(this.step);
      });
      this.addEventListener("pointerleave", () => { for (const w of this.words) w.to = 0; loop(this.step); });
    }
    disconnectedCallback() { queueMicrotask(() => { if (!this.isConnected) { this.ro?.disconnect(); this.io?.disconnect(); beats.delete(this.step); } }); }
    pour() {
      const W = this.clientWidth; if (!W) return;
      this.style.fontSize = "";
      const rows = widths([...this.words.map((w) => w.t), "\u00a0"], this.kind), gap = rows.pop()[2];
      let size = parseFloat(getComputedStyle(this).fontSize); const free = () => W / size - gap * (this.words.length - 1) - .02;
      const least = rows.reduce((s, r) => s + r[0], 0);
      if (least > free()) { size = W / (least + gap * (this.words.length - 1) + .04); this.style.fontSize = `${size}px`; }
      const room = free(), sum = (f) => rows.reduce((s, r, i) => s + f(r, i), 0);
      let a = 50, b = 200; for (let i = 0; i < 16; i++) { const m = (a + b) / 2; sum((r) => along(r, m)) < room ? (a = m) : (b = m); }
      const base = rows.map((r) => along(r, a)), full = sum((r) => r.at(-1)), goal = Math.min(room, full);
      const lean = this.words.length > 1 ? +this.dataset.lean || .9 : 0;
      const want = (k) => rows.map((r, i) => clamp(base[i] * Math.max(.2, 1 + lean * this.words[i].u) * k, r[0], r.at(-1)));
      let lo = .1, hi = 6; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; want(m).reduce((s, v) => s + v, 0) < goal ? (lo = m) : (hi = m); }
      want(lo).forEach((em, i) => ink(this.words[i].el, inverse(rows[i], em), this.kind));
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
    tone: (area) => clamp(10700 / Math.cbrt(Math.max(60, area)), 200, 1600),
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
  const hours = (n) => (n === 1 ? "Час" : `${n} ${forms(n, ["час", "часа", "часов"])}`);

  const later = (el) => document.readyState === "loading" && !el.firstChild && (document.addEventListener("DOMContentLoaded", () => el.isConnected && el.connectedCallback(), { once: true }), true);

  const words = {
    unit: ["час", "часа", "часов"],
    moved: (n, a, b) => `${hours(n)} ${n === 1 ? "ушёл" : "ушли"} из ${a.out} в ${b.in}`,
    back: (n, a, b) => `${hours(n)} ${n === 1 ? "вернулся" : "вернулись"} из ${a.out} в ${b.in}`,
    home: (n, a) => `${hours(n)} ${n === 1 ? "вернулся" : "вернулись"} в ${a.in}`,
    taken: (n, a) => `${hours(n)} ${n === 1 ? "взят" : "взяты"} из ${a.out}.`,
    keys: "Стрелками выбери, куда перелить. Enter — перелить, Esc — вернуть.",
    tap: "Нажми на лужу, в которую перелить.",
    empty: (a) => `Из ${a.out} больше не взять`,
    next: (a, n) => `${a.name}: сейчас ${a.value}, станет ${a.value + n}`,
  };

  class Tray extends HTMLElement {
    get voice() { return { ...words, ...this.words }; }
    connectedCallback() {
      if (this.parts || later(this)) return;
      this.gap = +this.dataset.gap || 10; this.step_ = +this.dataset.step || 1;
      this.parts = [...this.querySelectorAll("[data-value]")].map((el) => {
        const v = +el.dataset.value, dry = el.dataset.dry !== undefined, name = el.textContent.trim();
        const num = Object.assign(document.createElement("b"), { className: "d-part__num" }), tag = Object.assign(document.createElement("span"), { className: "d-part__name", textContent: name });
        el.classList.add("d-part"); el.replaceChildren(tag, num); el.style.position = "absolute";
        if (!dry) { el.dataset.body = ""; el.dataset.bond = "tray"; }
        return { el, num, tag, name, dry, out: el.dataset.out || name, in: el.dataset.in || name, value: v, s: v };
      });
      this.total = this.parts.reduce((s, p) => s + p.value, 0);
      this.word = Object.assign(document.createElement("span"), { className: "d-sr" }); this.word.setAttribute("role", "status"); this.append(this.word);
      this.flow = (dt) => { let live = false; for (const p of this.parts) live = pull(p, "s", p.value, dt, 120, 17) || live; live = this.carry(dt) || live; this.lay(); return live; };
      ready().then(() => { this.ro = new ResizeObserver(() => { this.plan(); this.lay(); }); this.ro.observe(this); this.tell(); this.setAttribute("data-set", ""); });
      this.bind();
    }
    disconnectedCallback() { queueMicrotask(() => { if (!this.isConnected) { this.ro?.disconnect(); beats.delete(this.flow); } }); }
    get values() { return Object.fromEntries(this.parts.map((p) => [p.el.dataset.key || p.name, p.value])); }
    tell() {
      for (const p of this.parts) {
        const n = Math.round(p.value * 100) / 100, t = String(n).replace(".", ",");
        if (p.num.textContent !== t) p.num.textContent = t;
        if (!p.dry) p.el.setAttribute("aria-label", `${p.name}, ${t} ${Number.isInteger(n) ? forms(n, this.voice.unit) : this.voice.unit[1]} из ${this.total}`);
      }
    }
    plan() {
      const W = this.clientWidth, H = this.clientHeight, n = this.parts.length; if (!W || !H) return;
      const shape = W / H; if (this.cols && Math.abs(shape / this.shape - 1) < .22) return; this.shape = shape;
      let best = 1e9;
      const live = this.parts.filter((p) => !p.dry), first = this.parts.filter((p) => p.dry);
      for (let mask = 0; mask < 1 << Math.max(0, live.length - 1); mask++) {
        const cols = first.length ? [first] : []; let col = [];
        live.forEach((p, i) => { col.push(p); if (mask >> i & 1 || i === live.length - 1) { cols.push(col); col = []; } });
        const k = this.scale(cols, W, H); if (k <= 0) continue; let bad = 0;
        for (const c of cols) { const s = c.reduce((a, p) => a + p.value, 0), w = k * s / (H - this.gap * (c.length - 1)); for (const p of c) { const h = p.value * k / w, r = Math.max(w / h / (h < 124 ? 3 : 1.4), h / w / 1.45); bad += Math.max(0, r - 1) ** 2 * (p.dry ? .15 : 1) + (Math.min(w, h) < 60 ? 6 : 0); } }
        if (bad < best) { best = bad; this.cols = cols; }
      }
    }
    scale(cols, W, H) { const s = cols.reduce((a, c) => a + c.reduce((x, p) => x + Math.max(.001, p.s), 0) / (H - this.gap * (c.length - 1)), 0); return (W - this.gap * (cols.length - 1)) / s; }
    lay() {
      const W = this.clientWidth, H = this.clientHeight; if (!W || !H || !this.cols) return;
      const cols = this.cols, k = this.k = this.scale(cols, W, H); let x = 0;
      for (const c of cols) {
        const w = k * c.reduce((a, p) => a + Math.max(.001, p.s), 0) / (H - this.gap * (c.length - 1)); let y = 0;
        for (const p of c) {
          const h = Math.max(.001, p.s) * k / w, low = Math.min(w, h), round = Math.min(low * .42, 64), pad = Math.max(clamp(low * .19, 13, 42), round * .293 + 12), top = Math.max(pad * .74, round * .293 + 8);
          p.box = { x, y, w, h };
          const st = p.el.style; st.left = `${x}px`; st.top = `${y}px`; st.width = `${w}px`; st.height = `${h}px`;
          st.borderRadius = `${round}px`; st.padding = `${top}px ${pad}px`;
          st.visibility = h < 6 || w < 6 ? "hidden" : "";
          const flat = h < 124 && w > Math.min(190, h * 1.9); if (p.flat !== flat) { p.flat = flat; p.el.toggleAttribute("data-flat", flat); }
          if (flat) st.padding = `0 ${h * .34}px`;
          const size = flat ? h * .46 : clamp(Math.min(h * .46, w * .62, h - top * 2 - 18), 22, 190); p.num.style.fontSize = `${size}px`;
          p.tag.style.fontStretch = w < 78 ? "50%" : w < 104 ? "62%" : w < 130 ? "78%" : "";
          fit(p.num, flat ? size * .7 : (w - pad * 2) * .82, { min: 50, max: 165 });
          const spare = !flat && h - top * 2 - 22 - size > low * .42 ? "1" : "0"; if (!p.dry && p.el.dataset.window !== spare) p.el.dataset.window = spare;
          y += h + this.gap;
        }
        x += w + this.gap;
      }
    }
    at(x, y) { return this.parts.find((p) => !p.dry && x >= p.box.x && x <= p.box.x + p.box.w && y >= p.box.y && y <= p.box.y + p.box.h); }
    lift(p, x, y) {
      if (this.drop || !p || p.dry || p.value < this.step_ + (+p.el.dataset.min || 0)) { if (p && !p.dry && !this.drop) this.say(this.voice.empty(p)); return false; }
      const r = Math.sqrt(this.k * this.step_ / Math.PI) * .94, el = document.createElement("i");
      el.className = "d-drop"; el.dataset.body = ""; el.dataset.bond = "tray"; el.dataset.k = Math.round(Math.min(72, r * .9)); el.dataset.bow = "0"; el.dataset.window = "0"; el.innerHTML = `<b>${this.step_}</b>`;
      p.value -= this.step_; this.tell();
      this.drop = { el, r, from: p, over: p, x, y, tx: x, ty: y, held: true, free: false, seen: 0 }; this.append(el);
      p.el.setAttribute("aria-pressed", "true"); this.setAttribute("data-pouring", ""); this.carry(.001); loop(this.flow); return true;
    }
    carry(dt) {
      const d = this.drop; if (!d) return false;
      const s = still.matches ? null : d.held ? [420, 34] : [230, 25];
      if (s) for (const k of ["x", "y"]) { const v = `v${k}`; d[v] ??= 0; const n = Math.ceil(dt / .008); for (let i = 0; i < n; i++) { d[v] += ((d[`t${k}`] - d[k]) * s[0] - d[v] * s[1]) * dt / n; d[k] += d[v] * dt / n; } }
      else { d.x = d.tx; d.y = d.ty; }
      const b = d.from.box, gx = Math.max(b.x - d.x, 0, d.x - b.x - b.w), gy = Math.max(b.y - d.y, 0, d.y - b.y - b.h), away = Math.hypot(gx, gy) - d.r, limit = Math.min(72, d.r * .9) * .5;
      const ten = clamp((away + d.r * .5) / (limit + d.r * .5), 0, 1);
      if (!d.free && away > limit) { d.free = true; feel.play("snap", Math.PI * d.r * d.r); }
      if (d.free && away < limit * .4) { d.free = false; feel.play("join", Math.PI * d.r * d.r); }
      const notch = Math.floor(ten * 5); if (!d.free && notch > d.seen) feel.play("tick", Math.PI * d.r * d.r); d.seen = notch;
      d.el.dataset.tension = (d.free ? 0 : ten * .9).toFixed(2);
      d.el.style.cssText = `left:${d.x - d.r}px;top:${d.y - d.r}px;width:${2 * d.r}px;height:${2 * d.r}px`;
      if (!d.held && Math.hypot(d.tx - d.x, d.ty - d.y) < 3) { this.land(); return true; }
      return d.held ? Math.hypot(d.tx - d.x, d.ty - d.y) > .3 || Math.abs(d.vx || 0) + Math.abs(d.vy || 0) > 4 : true;
    }
    aim(x, y) { const d = this.drop; if (!d) return; d.tx = x; d.ty = y; const t = this.at(x, y); if (t !== d.over) { d.over?.el.removeAttribute("data-over"); d.over = t; if (t && t !== d.from) t.el.setAttribute("data-over", ""); } loop(this.flow); }
    let(target) {
      const d = this.drop; if (!d) return; const t = target || d.from; d.to = t; d.held = false;
      d.tx = t.box.x + t.box.w / 2; d.ty = t.box.y + t.box.h / 2; for (const p of this.parts) p.el.removeAttribute("data-over"); loop(this.flow);
    }
    land() {
      const d = this.drop; this.drop = null; d.el.remove(); d.to.value += this.step_; d.from.el.removeAttribute("aria-pressed"); this.removeAttribute("data-pouring"); this.tell();
      feel.play("join", this.k * d.to.value);
      if (d.to !== d.from) this.done(d.from, d.to, this.step_); else this.say(this.voice.home(this.step_, d.from));
    }
    done(from, to, amount, back) {
      const text = this.voice[back ? "back" : "moved"](amount, from, to); this.say(text);
      this.dispatchEvent(new CustomEvent("pour", { bubbles: true, detail: { text, from: from.name, to: to.name, out: from.out, in: to.in, amount, back: !!back, values: this.values } }));
    }
    find(k) { return this.parts.find((p) => (p.el.dataset.key || p.name) === k || p.name === k); }
    pour(from, to, amount = 1, back = false) {
      const a = this.find(from), b = this.find(to); if (!a || !b || a === b || a.value < amount) return false;
      a.value -= amount; b.value += amount; this.tell(); feel.play("pour", this.k * amount); loop(this.flow); this.done(a, b, amount, back); return true;
    }
    say(t) { this.word.textContent = t; }
    bind() {
      const spot = (e) => { const r = this.getBoundingClientRect(), s = r.width / this.offsetWidth || 1; return [(e.clientX - r.left) / s, (e.clientY - r.top) / s]; };
      const part = (e) => this.parts.find((p) => p.el === e.target.closest?.(".d-part"));
      let hold = null, start = null;
      this.addEventListener("pointerdown", (e) => {
        const p = part(e); if (!p || e.button || p.dry) return;
        if (this.drop) { this.aim(...spot(e)); this.let(p); start = null; e.preventDefault(); return; }
        start = { p, x: e.clientX, y: e.clientY, id: e.pointerId, type: e.pointerType };
        if (e.pointerType !== "mouse") hold = setTimeout(() => { hold = null; if (start && this.lift(start.p, ...spot(e))) { start.drag = true; try { this.setPointerCapture(e.pointerId); } catch {} } }, 200);
      });
      this.addEventListener("pointermove", (e) => {
        if (this.drop && (start?.drag || this.tapped)) { this.aim(...spot(e)); return; }
        if (!start) return; const far = Math.hypot(e.clientX - start.x, e.clientY - start.y);
        if (far < 7) return;
        if (start.type === "mouse") { if (this.lift(start.p, ...spot(e))) { start.drag = true; this.setPointerCapture(e.pointerId); } else start = null; }
        else { clearTimeout(hold); start = null; }
      });
      const end = (e) => {
        clearTimeout(hold); const s = start; start = null; if (!s) return;
        if (s.drag) { this.let(e.type === "pointercancel" ? null : this.at(...spot(e))); this.hush = true; setTimeout(() => (this.hush = false), 0); }
      };
      this.addEventListener("pointerup", end); this.addEventListener("pointercancel", end);
      this.addEventListener("touchmove", (e) => { if (start?.drag) e.preventDefault(); }, { passive: false });
      this.addEventListener("click", (e) => {
        const p = part(e); if (!p || p.dry || this.hush) return;
        if (this.drop) { if (e.detail === 0 && this.drop.held) { this.let(this.aimed || p); this.aimed = null; this.tapped = false; } else this.tapped = false; return; }
        if (e.detail === 0) { if (this.lift(p, p.box.x + p.box.w / 2, p.box.y + p.box.h / 2)) { this.aimed = p; this.drop.ty = Math.max(this.drop.r * .4, p.box.y - this.drop.r * .2); this.say(`${this.voice.taken(this.step_, p)} ${this.voice.keys}`); loop(this.flow); } }
        else if (this.lift(p, ...spot(e))) { this.tapped = true; this.aim(p.box.x + p.box.w / 2, Math.max(0, p.box.y - this.drop.r * .3)); this.say(`${this.voice.taken(this.step_, p)} ${this.voice.tap}`); }
      });
      this.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && this.drop) { e.preventDefault(); e.stopPropagation(); this.drop.from.el.focus(); this.aimed = null; this.tapped = false; this.let(null); return; }
        const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], now = part(e); if (!way || !now) return;
        e.preventDefault(); const c = (p) => [p.box.x + p.box.w / 2, p.box.y + p.box.h / 2], [cx, cy] = c(now);
        const next = this.parts.filter((p) => p !== now && !p.dry).map((p) => { const [x, y] = c(p), f = (x - cx) * way[0] + (y - cy) * way[1], o = Math.abs((x - cx) * way[1] + (y - cy) * way[0]); return { p, f, s: f + o * 1.8 }; }).filter((q) => q.f > 4).sort((a, b) => a.s - b.s)[0]?.p;
        if (!next) return; next.el.focus();
        if (this.drop) { this.aimed = next; const [x] = c(next); this.aim(x, next.box.y + Math.min(next.box.h * .3, this.drop.r)); this.say(this.voice.next(next, this.step_)); }
      });
      addEventListener("pointerdown", (e) => { if (this.drop && this.tapped && !this.contains(e.target)) { this.tapped = false; this.let(null); } });
    }
  }

  const split = (el) => {
    const input = el.querySelector("input[type=range]"), bar = el.querySelector("progress"), field = el.dataset.for && document.getElementById(el.dataset.for);
    const read = () => (input ? (input.value - input.min) / (input.max - input.min) : bar ? bar.value / bar.max : field ? 1 - clamp(field.value.length / field.maxLength, 0, 1) : +el.dataset.share || 0);
    const paint = () => { const p = read(); el.style.setProperty("--share", p); el.toggleAttribute("data-empty", p <= .001); el.toggleAttribute("data-full", p >= .999); el.dispatchEvent(new CustomEvent("share", { detail: p })); };
    input?.addEventListener("input", paint); field?.addEventListener("input", paint); el.paint = paint; paint();
  };

  const menu = (box) => {
    const btn = box.querySelector("[aria-haspopup]"), list = box.querySelector('[role="menu"]'), items = [...list.querySelectorAll('[role="menuitem"]')];
    const lit = (el) => { box.querySelectorAll("[data-lit]").forEach((e) => e.removeAttribute("data-lit")); el.setAttribute("data-lit", ""); };
    const pool = box.closest("kockers-pool"), card = Object.assign(document.createElement("span"), { className: "d-menu__card", hidden: true }); list.before(card); lit(btn);
    const open = (i = 0) => { btn.setAttribute("aria-expanded", "true"); list.hidden = false; pool?.setAttribute("data-open", ""); card.hidden = false; card.style.cssText = `width:${list.offsetWidth}px;height:${list.offsetHeight}px;left:${list.offsetLeft}px;top:${list.offsetTop}px`; if (!still.matches) for (const e of [card, list]) e.animate([{ clipPath: "inset(0 0 100% 0 round 34px)" }, { clipPath: "inset(0 0 0 0 round 34px)" }], { duration: 380, easing: "cubic-bezier(.32,.72,0,1)" }); items.at(i).focus(); lit(items.at(i)); };
    const close = (back = true) => { if (list.hidden) return; btn.setAttribute("aria-expanded", "false"); lit(btn); if (back) btn.focus(); const end = () => { list.hidden = card.hidden = true; pool?.removeAttribute("data-open"); }; if (still.matches) return end(); Promise.all([card, list].map((e) => e.animate([{ clipPath: "inset(0 0 0 0 round 34px)" }, { clipPath: "inset(0 0 100% 0 round 34px)" }], { duration: 240, easing: "cubic-bezier(.4,0,1,1)", fill: "forwards" }).finished)).then((all) => { end(); all.forEach((a) => a.cancel()); }); };
    btn.addEventListener("click", () => (list.hidden ? open() : close()));
    btn.addEventListener("keydown", (e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); open(e.key === "ArrowUp" ? -1 : 0); } });
    list.addEventListener("pointermove", (e) => { const i = e.target.closest('[role="menuitem"]'); if (i && i !== document.activeElement) { i.focus({ preventScroll: true }); lit(i); } });
    list.addEventListener("click", (e) => { const i = e.target.closest('[role="menuitem"]'); if (!i) return; close(); box.dispatchEvent(new CustomEvent("choose", { bubbles: true, detail: i.textContent.trim() })); });
    list.addEventListener("keydown", (e) => {
      const n = items.indexOf(document.activeElement), to = { ArrowDown: n + 1, ArrowUp: n - 1, Home: 0, End: items.length - 1 }[e.key];
      if (to !== undefined) { e.preventDefault(); const i = items[(to + items.length) % items.length]; i.focus(); lit(i); }
      else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); } else if (e.key === "Tab") close(false);
    });
    addEventListener("pointerdown", (e) => { if (!box.contains(e.target)) close(false); });
  };

  const dialog = (el) => {
    let from;
    const play = (back) => {
      if (still.matches) return Promise.resolve(); const d = el.getBoundingClientRect(), b = from?.getBoundingClientRect() ?? d, x = b.left + b.width / 2 - d.left - d.width / 2, y = b.top + b.height / 2 - d.top - d.height / 2;
      const ix = Math.max(0, (d.width - b.width) / 2), iy = Math.max(0, (d.height - b.height) / 2), f = [{ transform: `translate(${x}px,${y}px)`, clipPath: `inset(${iy}px ${ix}px round 28px)` }, { transform: "none", clipPath: "inset(0 round 36px)" }];
      return el.animate(back ? f.reverse() : f, { duration: back ? 260 : 460, easing: back ? "cubic-bezier(.4,0,.8,.4)" : "cubic-bezier(.32,.72,0,1)", fill: back ? "forwards" : "none" }).finished;
    };
    const api = { open(btn) { from = btn || document.activeElement; el.showModal(); play(false); }, close(v) { if (!el.open) return Promise.resolve(); return play(true).then((a) => { el.close(v); a?.cancel(); from?.focus({ preventScroll: true }); }); } };
    el.addEventListener("cancel", (e) => { e.preventDefault(); api.close(""); });
    el.addEventListener("click", (e) => { const v = e.target.closest("[data-close]"); if (v) api.close(v.value || ""); });
    return api;
  };

  let dock, now, herald;
  const toast = ({ text, undo, life = 7000, quiet = false }) => {
    dock ??= document.body.appendChild(Object.assign(document.createElement("div"), { className: "d-dock" }));
    now?.close(); const el = document.createElement("div"); el.className = "d-toast"; if (!quiet && herald) herald.textContent = text; el.innerHTML = "<span></span>"; el.firstChild.textContent = text;
    const shift = [{ transform: "translateY(calc(100% + 48px))" }, { transform: "none" }];
    let timer; const me = { close() { clearTimeout(timer); if (now === me) now = null; if (still.matches) el.remove(); else el.animate(shift.slice().reverse(), { duration: 240, easing: "cubic-bezier(.4,0,1,1)", fill: "forwards" }).finished.then(() => el.remove()); } };
    if (undo) { const b = Object.assign(document.createElement("button"), { type: "button", className: "d-btn", textContent: "Вернуть" }); b.onclick = () => { undo(); me.close(); }; el.append(b); }
    dock.append(el); if (!still.matches) el.animate(shift, { duration: 480, easing: "cubic-bezier(.32,.72,0,1)" });
    const go = () => (timer = setTimeout(me.close, life)); el.onpointerenter = el.onfocusin = () => clearTimeout(timer); el.onpointerleave = el.onfocusout = go; go(); return (now = me);
  };

  const mount = (scope = document) => {
    const once = (sel, f) => scope.querySelectorAll(sel).forEach((e) => { if (!e.dataset.on) { e.dataset.on = "1"; f(e); } });
    once(".d-split", split); once(".d-menu", menu);
    if (!herald && document.body) { herald = document.body.appendChild(Object.assign(document.createElement("span"), { className: "d-sr" })); herald.setAttribute("role", "status"); }
  };
  customElements.define("kockers-line", Line); customElements.define("kockers-tray", Tray);
  window.Law = { mount, feel, fit, ink, weight, dialog, toast, hours, forms, loop, pull };
  mount(); if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => mount(), { once: true });
})();
