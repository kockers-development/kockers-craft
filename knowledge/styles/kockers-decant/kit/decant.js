(() => {
  if (typeof customElements === "undefined" || !customElements || customElements.get("kockers-pool")) return;

  const MAX = 16;
  const VERT = `#version 300 es
in vec2 a; uniform vec4 uQuad; uniform vec2 uRes; out vec2 p;
void main(){ p = mix(uQuad.xy, uQuad.zw, a); vec2 c = p / uRes * 2. - 1.; gl_Position = vec4(c.x, -c.y, 0., 1.); }`;
  const FRAG = `#version 300 es
precision highp float;
in vec2 p; out vec4 o;
uniform int uN; uniform vec4 uB[${MAX}]; uniform vec4 uP[${MAX}];
uniform float uKs[${MAX}]; uniform float uHour, uPx, uNight, uSpan, uShade, uFade; uniform vec2 uMid, uLook;

vec3 sdg(vec2 q, vec2 b, float r) {
  vec2 w = abs(q) - (b - r); vec2 s = vec2(q.x < 0. ? -1. : 1., q.y < 0. ? -1. : 1.);
  float g = max(w.x, w.y); vec2 u = max(w, 0.); float l = max(length(u), 1e-5);
  return vec3((g > 0. ? l : g) - r, s * (g > 0. ? u / l : (w.x > w.y ? vec2(1, 0) : vec2(0, 1))));
}
struct F { float d; vec2 g; float lam; float ten; float neck; vec2 at; vec2 win; vec2 slit; float big; };
F field(vec2 q) {
  F f = F(1e5, vec2(0, 1), 1., 0., 0., vec2(0), vec2(9), vec2(9), 0.);
  for (int i = 0; i < uN; i++) {
    vec4 b = uB[i], c = uP[i]; vec2 l = q - b.xy, r = clamp(l / b.zw, -1.2, 1.2);
    float low = min(b.z, b.w), flag = floor(c.w / 4. + .01), bow = min(low * .075, 9.) * (c.w - flag * 4.);
    vec2 half2 = b.zw - bow * r.yx * r.yx;
    vec3 s = sdg(l, half2, min(c.x, min(half2.x, half2.y)));
    s.yz = normalize(s.yz + r * bow * .035);
    vec2 at = l / mix(vec2(max(b.z, b.w)), b.zw, .55), win = (l - b.zw * vec2(mix(-.30, .42, uHour), .50 - .10 * sin(uHour * 3.1416))) / low, slit = (l + vec2(b.z, -b.w * .22)) / low; float big = flag > 1.5 ? 0. : flag > .5 ? 1. : smoothstep(78., 92., low);
    if (f.d > 9e4) { f = F(s.x, s.yz, c.y, c.z, 0., at, win, slit, big); continue; }
    float uK = uKs[i], h = max(uK - abs(f.d - s.x), 0.) / uK, m = h * h * uK * .25, n = h * .5, t = f.d < s.x ? n : 1. - n;
    float gap = clamp(.5 - .5 * dot(f.g, s.yz), 0., 1.) * smoothstep(-uK * .9, uK * .2, min(f.d, s.x));
    f = F(min(f.d, s.x) - m, mix(f.g, s.yz, t), mix(f.lam, c.y, t), mix(f.ten, c.z, t), max(f.neck * (1. - t), h * h * gap), mix(f.at, at, t), mix(f.win, win, t), mix(f.slit, slit, t), mix(f.big, big, t));
  }
  return f;
}
vec3 film(float nm, float c) {
  vec3 ph = 4. * 3.14159 * 1.45 * nm * sqrt(max(1. - (1. - c * c) / 2.1, 0.)) / vec3(640., 535., 455.);
  return .5 - .5 * cos(ph);
}
float lamp(vec2 q, vec2 c, vec2 b, float s) { vec2 e = (q - c) / b; return exp(-pow(dot(e * e, vec2(1)), s)); }
float pane(vec2 q, vec2 b, float s) { vec2 e = abs(q) - b; return 1. - smoothstep(-s, s, max(e.x, e.y)); }
vec3 room(vec2 u, vec2 q, vec2 k, float edge, float big) {
  float v = u.x * .35 + u.y * .9;
  vec3 day = mix(vec3(.175, .195, .25), vec3(.292, .326, .40), smoothstep(-.8, 1.0, v));
  vec3 night = mix(vec3(.93, .935, .95), vec3(.66, .68, .73), smoothstep(-.8, 1.1, v));
  vec3 c = mix(day, night, uNight);
  q.x += q.y * mix(.9, -.5, uHour); q.y += q.x * q.x * .14 - q.x * mix(-.12, .16, uHour);
  float win = pane(q, vec2(.44, .17), .007) * (1. - pane(vec2(q.x - .06, q.y), vec2(.012, 1.), .005));
  c = mix(c, mix(vec3(.955, .962, .98), vec3(1.), uNight), win * big * mix(.96, .85, uNight));
  k.x -= .15 + k.y * k.y * .16; c = mix(c, vec3(1), pane(k, vec2(.022, .40), .008) * big * .9);
  return c;
}
void main() {
  F f = field(p);
  float cover = clamp(.5 - f.d / uPx, 0., 1.);
  vec4 col = vec4(0);
  if (cover < 1. && uShade > 0.) {
    float s = field(p - vec2(7., 13.)).d;
    float a = .30 * pow(smoothstep(26., -18., s), 2.) + .20 * pow(smoothstep(6., 0., f.d), 2.) * smoothstep(-.9, .5, f.g.y + f.g.x * .5);
    col = vec4(mix(vec3(.09, .10, .16), vec3(0.), uNight), 1.) * a * uShade * mix(1., 2., uNight);
  }
  if (cover > 0.) {
    float t = clamp(-f.d / f.lam, 0., 1.), e = pow(1. - t, 1.25);
    vec2 g = f.g * e; float z = sqrt(max(0., 1. - dot(g, g)));
    vec2 at = (p - uMid) / uSpan;
    float low = dot(f.g, normalize(vec2(-.28, .96))), rim = e + low * .20;
    vec3 c = room(f.at + g * .55 + uLook * .05, f.win + g * .5 + uLook * .06, f.slit, e, f.big);
    vec3 table = mix(mix(vec3(.70, .72, .78), vec3(.975, .98, .99), smoothstep(-.7, .6, low)), mix(vec3(.30, .32, .38), vec3(.10, .105, .13), smoothstep(-.7, .6, low)), uNight);
    c = mix(c, table, smoothstep(.64, .70, rim));
    c = mix(c, table * mix(.55, .4, uNight), smoothstep(.90, 1.02, e) * smoothstep(-.2, .8, low) * .75);
    vec2 s = f.g - normalize(vec2(-.62, -.78)); float spark = exp(-dot(s, s) * 9.) * smoothstep(.34, .42, e) * (1. - smoothstep(.62, .70, e));
    c = mix(c, vec3(1), spark);
    float ten = clamp(f.neck * 1.5 + f.ten * .55 * smoothstep(.15, .75, e), 0., 1.2);
    if (ten > .01) {
      vec3 k = film(104. + 118. * ten + 16. * sin(at.x * 5. + at.y * 7.) + 34. * e, z);
      k /= max(dot(k, vec3(.30, .59, .11)), .30); k = mix(vec3(1), clamp(k, .42, 1.6), .62);
      c = mix(c, k * mix(.80, .88, uNight), smoothstep(.04, .95, ten) * .86);
    }
    col = mix(col, vec4(c, 1.), cover);
  }
  o = col * uFade;
}`;

  let gl = null, prog, loc = {}, sheet, raf = 0, last = 0;
  const pools = new Set(), calm = matchMedia("(prefers-reduced-motion: reduce)"), plain = matchMedia("(forced-colors: active)");
  const look = { x: 0, y: 0, tx: 0, ty: 0 };

  const build = () => {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    for (const n of ["uQuad", "uRes", "uN", "uB", "uP", "uKs", "uHour", "uPx", "uNight", "uSpan", "uShade", "uFade", "uMid", "uLook"]) loc[n] = gl.getUniformLocation(prog, n);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.SCISSOR_TEST);
  };
  const boot = () => {
    if (gl !== null) return gl;
    sheet = document.createElement("canvas"); sheet.width = sheet.height = 4;
    gl = sheet.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false }) || false;
    if (!gl) return gl;
    build();
    sheet.addEventListener("webglcontextlost", (e) => { e.preventDefault(); pools.forEach((p) => p.removeAttribute("data-wet")); });
    sheet.addEventListener("webglcontextrestored", () => { build(); pools.forEach((p) => { p.setAttribute("data-wet", ""); p.wet(); }); });
    return gl;
  };

  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  const tick = (now) => {
    const dt = Math.min(.032, Math.max(.001, (now - last) / 1000)); last = now; raf = 0;
    const k = Math.min(1, dt * 6); look.x += (look.tx - look.x) * k; look.y += (look.ty - look.y) * k;
    const drift = Math.abs(look.tx - look.x) + Math.abs(look.ty - look.y) > .004;
    let live = false;
    for (const p of pools) if (p.seen && (p.dirty || p.moving || (drift && p.live))) live = p.frame(dt) || live || (drift && p.live);
    if (live && !raf) raf = requestAnimationFrame(tick);
  };

  const spring = (o, k, to, dt, s, d) => {
    const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n;
    for (let i = 0; i < n; i++) { o.v[k] += ((to - o[k]) * s - o.v[k] * d) * h; o[k] += o.v[k] * h; }
    if (Math.abs(to - o[k]) < .06 && Math.abs(o.v[k]) < 1) { o[k] = to; o.v[k] = 0; return false; }
    return true;
  };
  const lobe = (q) => ({ x: q.x, y: q.y, w: q.w, h: q.h, r: q.r, v: { x: 0, y: 0, w: 0, h: 0 } });
  const size = (l) => 4 * l.w * l.h - .8584 * Math.min(l.r, l.w, l.h) ** 2;
  const union = (a, b) => {
    const x = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x - a.w, b.x - b.w), y = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y - a.h, b.y - b.h);
    return size(a) + size(b) - (x > 0 && y > 0 ? x * y * .97 : 0);
  };

  class Drop {
    constructor(el, pool) { this.el = el; this.pool = pool; this.lobes = null; this.press = 0; this.ten = 0; this.fade = 1; this.whole = true; }
    rect(host) {
      const flat = this.pool.dataset.flat !== undefined, o = flat ? { left: 0, top: 0 } : this.pool.box, s = flat ? 1 : this.pool.scale; let r;
      if (flat) { let x = 0, y = 0; for (let e = host; e && e !== this.pool; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } r = { left: x, top: y, width: host.offsetWidth, height: host.offsetHeight }; }
      else r = host.getBoundingClientRect();
      if (!r.width || !r.height) return null;
      const st = getComputedStyle(host), br = st.borderTopLeftRadius, low = Math.min(r.width, r.height) / s;
      const rad = Math.min(br.endsWith("%") ? parseFloat(br) / 100 * low : parseFloat(br) || 0, low / 2);
      return { x: (r.left - o.left + r.width / 2) / s, y: (r.top - o.top + r.height / 2) / s, w: r.width / 2 / s, h: r.height / 2 / s, r: rad };
    }
    source() {
      const el = this.el.dataset.from && document.getElementById(this.el.dataset.from), q = el && this.rect(el);
      return q && { x: q.x, y: q.y, w: q.w * .55, h: q.h * .55, r: q.h * .55 };
    }
    step(dt) {
      const el = this.el, kind = el.dataset.body, still = calm.matches;
      const host = el.dataset.follow ? el.parentElement?.querySelector(el.dataset.follow) : el;
      const here = !this.gone && host?.isConnected ? this.rect(host) : null;
      const open = here && el.dataset.open !== "false" ? here : null;
      const home = el.dataset.from ? this.source() : null, goal = open || (this.lobes && home) || null;
      if (!goal) { this.on = false; this.lobes = null; return false; }
      this.on = true;
      if (!this.lobes) { this.lobes = kind === "flow" ? [lobe(goal), lobe(goal)] : [lobe(home || goal)]; this.just = !!home; }
      const L = this.lobes, a = L[0];
      if (still) { for (const l of L) Object.assign(l, goal); this.ten = 0; if (!open) { this.on = false; this.lobes = null; } return false; }
      if (kind === "flow") {
        const b = L[1], area = size(goal);
        let m = spring(a, "x", goal.x, dt, 330, 28); m = spring(a, "y", goal.y, dt, 330, 28) || m;
        m = spring(b, "x", a.x, dt, 150, 22) || m; m = spring(b, "y", a.y, dt, 150, 22) || m;
        const way = Math.hypot(a.x - b.x, a.y - b.y), part = Math.min(1, way / Math.max(30, goal.w * 1.5));
        const wa = goal.w * (1 - .42 * part), wb = goal.w * (1 - .72 * part), hb = goal.h * (1 - .42 * part);
        a.w = wa; a.h = goal.h * (1 - .10 * part); b.w = wb; b.h = hb;
        const k = Math.sqrt(area / Math.max(area * .4, union({ ...a, r: goal.r }, { ...b, r: goal.r })));
        for (const l of L) { l.w *= k; l.h *= Math.min(k, 1.12); l.r = Math.min(goal.r * 1.12, l.w, l.h); }
        const gap = way - a.w - b.w, bond = this.pool.bond, whole = gap < bond * .5;
        if (whole !== this.whole && m) { this.whole = whole; this.pool.say(whole ? "join" : "snap", el, Math.sqrt(area / Math.PI)); }
        this.ten = Math.min(1, Math.max(0, part - .15) * 1.1);
        return m;
      }
      if (kind === "spring" || home) {
        const out = !open, soft = home ? [170, 21] : [190, 24], [s, d] = out ? [420, 40] : soft;
        let m = spring(a, "x", goal.x, dt, s, d); m = spring(a, "y", goal.y, dt, s * 1.1, d) || m;
        m = spring(a, "w", goal.w, dt, s * .9, d) || m; m = spring(a, "h", goal.h, dt, s, d) || m;
        a.w = Math.max(1, a.w); a.h = Math.max(1, a.h);
        a.r = Math.min(home ? goal.r + Math.hypot(goal.x - a.x, goal.y - a.y) * .25 : goal.r, a.w, a.h);
        this.ten = home ? Math.min(1, Math.hypot(goal.x - a.x, goal.y - a.y) / 70) : 0;
        if (!m && out) { this.on = false; this.lobes = null; }
        if (this.just && !out) { this.just = false; this.pool.say("pour", el, Math.sqrt(size(goal) / Math.PI)); }
        return m;
      }
      Object.assign(a, goal);
      const to = el.matches(":active") ? 1 : 0;
      this.press += (to - this.press) * Math.min(1, dt * (to ? 32 : 13));
      if (Math.abs(to - this.press) < .01) this.press = to;
      const dip = Math.min(2.2, a.h * .06) * this.press;
      a.w += dip * a.h / a.w * 1.6; a.h -= dip; a.r = Math.min(a.r, a.h);
      return this.press !== to;
    }
  }

  class Pool extends HTMLElement {
    constructor() { super(); this.drops = new Map(); this.dirty = true; this.moving = false; this.seen = false; this.scale = 1; }
    connectedCallback() { if (!plain.matches) this.fill(); }
    disconnectedCallback() { queueMicrotask(() => { if (!this.isConnected) this.drain(); }); }
    fill() {
      if (this.off) return;
      try { if (!boot()) return; } catch (e) { console.error("kockers-pool:", e); gl = false; return; }
      this.off = new AbortController(); const at = { signal: this.off.signal, passive: true };
      this.canvas ??= Object.assign(document.createElement("canvas"), { className: "d-pool__sheet" });
      this.canvas.setAttribute("aria-hidden", "true"); this.prepend(this.canvas); this.ctx = this.canvas.getContext("2d");
      this.setAttribute("data-wet", "");
      this.ro = new ResizeObserver(() => this.wet()); this.ro.observe(this);
      this.mo = new MutationObserver((list) => {
        if (!list.some((m) => m.target !== this.canvas && m.attributeName !== "data-wet")) return;
        if (!this.canvas.isConnected) this.prepend(this.canvas);
        this.scan(); this.wet();
      });
      this.mo.observe(this, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-lit", "data-window", "aria-selected", "aria-checked", "aria-pressed", "aria-expanded", "data-open", "data-body", "data-state", "data-tension", "class", "style", "hidden"] });
      this.io = new IntersectionObserver((e) => { this.seen = e.at(-1).isIntersecting; if (this.seen) this.wet(); }, { rootMargin: "80px" }); this.io.observe(this);
      for (const t of ["pointerdown", "pointerup", "pointercancel", "keydown", "keyup", "input", "change"]) this.addEventListener(t, () => this.wet(), at);
      for (const t of ["transitionrun", "animationstart"]) this.addEventListener(t, () => { this.carried = true; this.wet(); }, at);
      this.addEventListener("scroll", () => this.wet(), { ...at, capture: true });
      document.fonts?.ready.then(() => this.wet());
      pools.add(this); this.scan(); this.wet();
    }
    drain() {
      if (!this.off) return;
      this.off.abort(); this.off = null; this.ro.disconnect(); this.mo.disconnect(); this.io.disconnect();
      pools.delete(this); this.drops.clear(); this.canvas.remove(); this.removeAttribute("data-wet");
    }
    get live() { return this.dataset.live !== undefined; }
    scan() {
      const now = new Set([...this.querySelectorAll("[data-body]")].filter((e) => e.closest("kockers-pool") === this));
      for (const [e, d] of this.drops) if (!now.has(e)) { this.ro.unobserve(e); if (e.dataset.from && d.lobes) d.gone = true; else this.drops.delete(e); }
      for (const e of now) if (!this.drops.has(e)) { this.drops.set(e, new Drop(e, this)); this.ro.observe(e); }
      if (now.size > 60) console.warn("kockers-pool: больше 60 тел, раздели на несколько пулов");
    }
    wet() { this.dirty = true; wake(); }
    say(type, el, radius) { this.dispatchEvent(new CustomEvent("decant", { bubbles: true, detail: { type, el, radius } })); }
    frame(dt) {
      this.dirty = false; this.moving = false;
      const W = this.offsetWidth, H = this.offsetHeight;
      if (!this.off || !W || !H || gl.isContextLost()) return false;
      this.box = this.getBoundingClientRect(); const s = this.box.width / W; this.scale = Math.abs(s - 1) < .01 ? 1 : s;
      const cs = getComputedStyle(this), num = (n, f) => { const v = parseFloat(cs.getPropertyValue(n)); return Number.isFinite(v) ? v : f; };
      const lam = num("--capillary", 11), bond = this.bond = num("--bond", 20); let pad = 30; for (const e of this.drops.keys()) if (e.dataset.k) pad = Math.max(pad, 12 + e.dataset.k * .25);
      let live = false, X0 = 1e9, Y0 = 1e9, X1 = -1e9, Y1 = -1e9;
      const groups = new Map();
      for (const [e, d] of this.drops) {
        live = d.step(dt) || live;
        if (!d.on) { if (d.gone) this.drops.delete(e); continue; }
        for (const l of d.lobes) { X0 = Math.min(X0, l.x - l.w); Y0 = Math.min(Y0, l.y - l.h); X1 = Math.max(X1, l.x + l.w); Y1 = Math.max(Y1, l.y + l.h); }
        const key = e.dataset.bond || d; groups.has(key) ? groups.get(key).push(d) : groups.set(key, [d]);
      }
      if (this.carried) { this.carried = this.getAnimations({ subtree: true }).some((a) => a.playState === "running" && a.effect?.getTiming().iterations !== Infinity); live = live || this.carried; }
      if (X1 < X0) { this.canvas.width = this.canvas.height = 0; this.moving = live; return live; }
      X0 = Math.floor(X0 - pad); Y0 = Math.floor(Y0 - pad); const edge = (document.documentElement.clientWidth - this.box.left) / this.scale, side = X1 <= edge ? Math.min(pad, edge - X1) : pad, w = Math.max(1, Math.floor(X1 + side) - X0), h = Math.ceil(Y1 + pad) - Y0;
      let dpr = Math.min(devicePixelRatio || 1, 2) * Math.min(1.5, Math.max(1, this.scale)); dpr = Math.min(dpr, Math.sqrt(6e6 / (w * h)), 4096 / w, 4096 / h);
      const cw = Math.max(1, Math.round(w * dpr)), ch = Math.max(1, Math.round(h * dpr)), c = this.canvas;
      if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
      const css = `left:${X0}px;top:${Y0}px;width:${w}px;height:${h}px`; if (this.css !== css) c.style.cssText = this.css = css;
      if (sheet.width < cw || sheet.height < ch) { sheet.width = Math.max(sheet.width, cw); sheet.height = Math.max(sheet.height, ch); }
      gl.viewport(0, sheet.height - ch, cw, ch); gl.scissor(0, sheet.height - ch, cw, ch); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(loc.uRes, w, h); gl.uniform1f(loc.uPx, 1 / dpr); gl.uniform1f(loc.uNight, num("--night", 0));
      gl.uniform1f(loc.uSpan, Math.max(420, num("--span", 0) || Math.max(W, H) * .75)); gl.uniform2f(loc.uMid, W / 2 - X0, H / 2 - Y0); gl.uniform2f(loc.uLook, this.live ? look.x : 0, this.live ? look.y : 0);
      const B = new Float32Array(MAX * 4), P = new Float32Array(MAX * 4), K = new Float32Array(MAX); gl.uniform1f(loc.uHour, Math.min(1, Math.max(0, num("--hour", 14) / 24)));
      for (const list of groups.values()) {
        let n = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (const d of list) for (const l of d.lobes) {
          const small = Math.min(l.w, l.h); if (small < .8) continue;
          if (n === MAX) { console.warn(`kockers-pool: в одной связке больше ${MAX} тел`); break; }
          const cap = +d.el.dataset.capillary || lam, r = Math.min(l.r, small);
          B.set([l.x - X0, l.y - Y0, l.w, l.h], n * 4); P.set([r, Math.min(cap, small, Math.max(r, 3)), Math.max(d.ten, +d.el.dataset.tension || 0), (d.el.dataset.bow === undefined ? 1 : +d.el.dataset.bow) + (d.el.dataset.window === undefined ? 0 : +d.el.dataset.window ? 4 : 8)], n * 4); K[n] = +d.el.dataset.k || bond; n++;
          x0 = Math.min(x0, l.x - l.w); y0 = Math.min(y0, l.y - l.h); x1 = Math.max(x1, l.x + l.w); y1 = Math.max(y1, l.y + l.h);
        }
        if (!n) continue;
        gl.uniform4f(loc.uQuad, x0 - X0 - pad, y0 - Y0 - pad, x1 - X0 + pad, y1 - Y0 + pad);
        gl.uniform1i(loc.uN, n); gl.uniform4fv(loc.uB, B); gl.uniform4fv(loc.uP, P);
        const el = list[0].el; gl.uniform1fv(loc.uKs, K); gl.uniform1f(loc.uShade, el.dataset.shade === undefined ? 1 : +el.dataset.shade); gl.uniform1f(loc.uFade, 1);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      this.ctx.clearRect(0, 0, cw, ch); this.ctx.drawImage(sheet, 0, 0, cw, ch, 0, 0, cw, ch);
      this.moving = live;
      return live;
    }
  }
  customElements.define("kockers-pool", Pool);

  addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse" || calm.matches || ![...pools].some((p) => p.live && p.seen)) return; look.tx = e.clientX / innerWidth * 2 - 1; look.ty = e.clientY / innerHeight * 2 - 1; wake(); }, { passive: true });
  plain.addEventListener("change", () => document.querySelectorAll("kockers-pool").forEach((p) => (plain.matches ? p.drain() : p.fill())));
  calm.addEventListener("change", () => pools.forEach((p) => p.wet()));
  new MutationObserver(() => pools.forEach((p) => p.wet())).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });
  window.Decant = { pools, active: () => raf !== 0, wake: () => pools.forEach((p) => p.wet()) };
})();
