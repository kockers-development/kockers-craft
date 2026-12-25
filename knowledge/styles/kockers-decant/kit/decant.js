(() => {
  if (typeof customElements === "undefined" || !customElements || customElements.get("kockers-pool")) return;

  const MAX = 16;
  const VERT = `#version 300 es
in vec2 a; uniform vec4 uQuad; uniform vec2 uRes; out vec2 p;
void main(){ p = mix(uQuad.xy, uQuad.zw, a); vec2 c = p / uRes * 2. - 1.; gl_Position = vec4(c.x, -c.y, 0., 1.); }`;
  const FRAG = `#version 300 es
precision highp float;
in vec2 p; out vec4 o;
uniform int uN, uPass; uniform vec4 uB[${MAX}], uP[${MAX}], uF[${MAX}];
uniform float uHour, uPx, uNight, uSpan, uFade, uLift; uniform vec2 uMid, uLook;

vec3 sdg(vec2 q, vec2 b, float r) {
  vec2 w = abs(q) - (b - r); vec2 s = vec2(q.x < 0. ? -1. : 1., q.y < 0. ? -1. : 1.);
  float g = max(w.x, w.y); vec2 u = max(w, 0.); float l = max(length(u), 1e-5);
  return vec3((g > 0. ? l : g) - r, s * (g > 0. ? u / l : (w.x > w.y ? vec2(1, 0) : vec2(0, 1))));
}
struct F { float d; vec2 g; float lam; float ten; vec2 at; vec2 win; vec2 slit; float big; };
F one(int i, vec2 q) {
  vec4 b = uB[i], c = uP[i], k = uF[i];
  if (k.x > .5) {
    vec2 ax = b.zw - b.xy; float len = max(length(ax), .01), t = clamp(dot(q - b.xy, ax) / (len * len), 0., 1.);
    vec2 e = q - b.xy - ax * t; float l = max(length(e), 1e-4), s = t * len;
    float r = c.x + max(k.y - c.x, 0.) * exp(-s / max(k.y * .62, .5)) + max(k.z - c.x, 0.) * exp((s - len) / max(k.z * .62, .5));
    return F((l - r) * .92, e / l, min(c.y, max(r, 1.5)), c.z * smoothstep(.12, .92, c.x / r), vec2(0), vec2(9), vec2(9), 0.);
  }
  vec2 l = q - b.xy, r = clamp(l / b.zw, -1.2, 1.2); float low = min(b.z, b.w), bow = min(low * .075, 9.) * k.y;
  vec2 half2 = b.zw - bow * r.yx * r.yx; vec3 s = sdg(l, half2, min(c.x, min(half2.x, half2.y)));
  s.yz = normalize(s.yz + r * bow * .035);
  vec2 at = l / mix(vec2(max(b.z, b.w)), b.zw, .55), win = (l - b.zw * vec2(mix(-.30, .42, uHour), .50 - .10 * sin(uHour * 3.1416))) / low, slit = (l + vec2(b.z, -b.w * .22)) / low;
  return F(s.x, s.yz, c.y, c.z, at, win, slit, k.z > 1.5 ? smoothstep(78., 92., low) : k.z);
}
F field(vec2 q) {
  F f = one(0, q);
  for (int i = 1; i < uN; i++) {
    F s = one(i, q); float K = uP[i].w, h = max(K - abs(f.d - s.d), 0.) / K, t = f.d < s.d ? h * .5 : 1. - h * .5;
    bool near = f.d < s.d; float keep = 1. - smoothstep(0., .5, h);
    f = F(min(f.d, s.d) - h * h * K * .25, mix(f.g, s.g, t), mix(f.lam, s.lam, t), mix(f.ten, s.ten, t), mix(f.at, s.at, t), near ? f.win : s.win, near ? f.slit : s.slit, (near ? f.big : s.big) * keep);
  }
  return f;
}
vec3 film(float nm, float c) {
  vec3 ph = 4. * 3.14159 * 1.45 * nm * sqrt(max(1. - (1. - c * c) / 2.1, 0.)) / vec3(640., 535., 455.);
  return .5 - .5 * cos(ph);
}
float pane(vec2 q, vec2 b, float s) { vec2 e = abs(q) - b; return 1. - smoothstep(-s, s, max(e.x, e.y)); }
vec3 room(vec2 u, vec2 q, vec2 k, float big) {
  float v = u.x * .35 + u.y * .9;
  vec3 day = mix(vec3(.175, .195, .25), vec3(.292, .326, .40), smoothstep(-.8, 1.0, v));
  vec3 night = mix(vec3(.93, .935, .95), vec3(.66, .68, .73), smoothstep(-.8, 1.1, v));
  vec3 c = mix(day, night, uNight);
  if (big < .01) return c;
  q.x += q.y * mix(.9, -.5, uHour); q.y += q.x * q.x * .14 - q.x * mix(-.12, .16, uHour);
  float win = pane(q, vec2(.44, .17), .007) * (1. - pane(vec2(q.x - .06, q.y), vec2(.012, 1.), .005));
  c = mix(c, mix(vec3(.955, .962, .98), vec3(1.), uNight), win * big * mix(.96, .85, uNight));
  k.x -= .15 + k.y * k.y * .16; return mix(c, vec3(1), pane(k, vec2(.022, .40), .008) * big * .9);
}
void main() {
  F f = field(p); float cover = clamp(.5 - f.d / uPx, 0., 1.);
  if (uPass == 1) {
    if (cover >= 1. && uFade >= 1.) discard;
    float s = field(p - vec2(7., 13.) * uLift).d;
    float a = .30 * pow(smoothstep(26. * uLift, -18., s), 2.) + .20 * pow(smoothstep(6., 0., f.d), 2.) * smoothstep(-.9, .5, f.g.y + f.g.x * .5);
    o = vec4(mix(vec3(.09, .10, .16), vec3(0.), uNight), 1.) * a * mix(1., 2., uNight) * uFade; return;
  }
  if (cover <= 0.) discard;
  float t = clamp(-f.d / f.lam, 0., 1.), e = pow(1. - t, 1.25);
  vec2 n = f.g / max(length(f.g), .35), g = n * e; float z = sqrt(max(0., 1. - dot(g, g)));
  vec2 at = (p - uMid) / uSpan;
  float low = dot(n, normalize(vec2(-.28, .96))), rim = e + low * .20;
  vec3 c = room(f.at + g * .55 + uLook * .05, f.win + g * .5 + uLook * .06, f.slit, f.big);
  vec3 table = mix(mix(vec3(.70, .72, .78), vec3(.975, .98, .99), smoothstep(-.7, .6, low)), mix(vec3(.30, .32, .38), vec3(.10, .105, .13), smoothstep(-.7, .6, low)), uNight);
  c = mix(c, table, smoothstep(.64, .70, rim));
  c = mix(c, table * mix(.55, .4, uNight), smoothstep(.90, 1.02, e) * smoothstep(-.2, .8, low) * .75);
  vec2 s = n - normalize(vec2(-.62, -.78)); float spark = exp(-dot(s, s) * 9.) * smoothstep(.34, .42, e) * (1. - smoothstep(.62, .70, e));
  c = mix(c, vec3(1), spark);
  float ten = clamp(f.ten, 0., 1.2);
  if (ten > .01) {
    vec3 k = film(104. + 118. * ten + 16. * sin(at.x * 5. + at.y * 7.) + 34. * e, z);
    k /= max(dot(k, vec3(.30, .59, .11)), .30); k = mix(vec3(1), clamp(k, .42, 1.6), .62);
    c = mix(c, k * mix(.80, .88, uNight), smoothstep(.04, .95, ten) * .86);
  }
  o = vec4(c, 1.) * cover * uFade;
}`;

  let gl = null, prog, loc = {}, sheet, raf = 0, last = 0;
  const pools = new Set(), jobs = new Set(), calm = matchMedia("(prefers-reduced-motion: reduce)"), plain = matchMedia("(forced-colors: active)");
  const look = { x: 0, y: 0, tx: 0, ty: 0 };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (t) => t * t * (3 - 2 * t);

  const build = () => {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    for (const n of ["uQuad", "uRes", "uN", "uB", "uP", "uF", "uHour", "uPx", "uNight", "uSpan", "uPass", "uFade", "uLift", "uMid", "uLook"]) loc[n] = gl.getUniformLocation(prog, n);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.SCISSOR_TEST);
  };
  const boot = () => {
    if (gl !== null) return gl;
    sheet = document.createElement("canvas"); sheet.width = sheet.height = 4;
    gl = sheet.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false }) || false;
    if (!gl) return gl;
    build();
    sheet.addEventListener("webglcontextlost", (e) => { e.preventDefault(); pools.forEach((p) => p.dim()); });
    sheet.addEventListener("webglcontextrestored", () => { build(); pools.forEach((p) => p.wet()); });
    return gl;
  };

  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  const tick = (now) => {
    const dt = clamp((now - last) / 1000, .001, .032); last = now; raf = 0;
    const k = Math.min(1, dt * 6); look.x += (look.tx - look.x) * k; look.y += (look.ty - look.y) * k;
    const drift = Math.abs(look.tx - look.x) + Math.abs(look.ty - look.y) > .004;
    for (const f of [...jobs]) if (!f(dt)) jobs.delete(f);
    let live = jobs.size > 0;
    for (const p of [...pools]) if (p.seen && (p.dirty || p.moving || (drift && p.live))) live = p.frame(dt) || p.dirty || live || (drift && p.live);
    if (live && !raf) raf = requestAnimationFrame(tick);
  };

  const spring = (o, k, to, dt, s, d) => {
    const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n;
    for (let i = 0; i < n; i++) { o.v[k] += ((to - o[k]) * s - o.v[k] * d) * h; o[k] += o.v[k] * h; }
    if (Math.abs(to - o[k]) < .06 && Math.abs(o.v[k]) < 1) { o[k] = to; o.v[k] = 0; return false; }
    return true;
  };
  const onto = (b, x, y) => {
    const r = Math.min(b.r, b.w, b.h), dx = x - b.x, dy = y - b.y, ix = b.w - r, iy = b.h - r, qx = clamp(dx, -ix, ix), qy = clamp(dy, -iy, iy), ex = dx - qx, ey = dy - qy, l = Math.hypot(ex, ey);
    if (l > .01) return { x: b.x + qx + ex / l * r, y: b.y + qy + ey / l * r, gap: l - r };
    const sx = b.w - Math.abs(dx), sy = b.h - Math.abs(dy);
    return sx < sy ? { x: b.x + Math.sign(dx || 1) * b.w, y: y, gap: -sx } : { x, y: b.y + Math.sign(dy || 1) * b.h, gap: -sy };
  };

  class Body {
    constructor(el, pool, fresh) { this.el = el; this.pool = pool; this.box = null; this.press = 0; this.here = fresh ? 0 : 1; this.slots = new Set(); this.inks = new Set(); this.lobes = []; this.ties = []; this.tied = true; this.wire = 0; this.broke = null; }
    rect(host) {
      const flat = this.pool.dataset.flat !== undefined, o = flat ? { left: 0, top: 0 } : this.pool.box, s = flat ? 1 : this.pool.scale; let r;
      if (flat) { let x = 0, y = 0; for (let e = host; e && e !== this.pool; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } r = { left: x, top: y, width: host.offsetWidth, height: host.offsetHeight }; }
      else r = host.getBoundingClientRect();
      if (r.width < .5 || r.height < .5) return null;
      const st = getComputedStyle(host), br = st.borderTopLeftRadius, low = Math.min(r.width, r.height) / s;
      if (st.visibility === "hidden") return null;
      if (host.dataset.round !== undefined && r.width < r.height) { r = { left: r.left, top: r.top + (r.height - r.width) / 2, width: r.width, height: r.width }; }
      const rad = Math.min(br.endsWith("%") ? parseFloat(br) / 100 * low : parseFloat(br) || 0, low / 2);
      return { x: (r.left - o.left + r.width / 2) / s, y: (r.top - o.top + r.height / 2) / s, w: r.width / 2 / s, h: r.height / 2 / s, r: rad };
    }
    step(dt) {
      const el = this.el, still = calm.matches; let live = false;
      if (el.dataset.body === "flow") return this.flow(dt, still);
      const goal = this.leaving ? null : this.rect(el), want = goal ? 1 : 0;
      if (goal && this.box && want && this.here < .02) this.box = null;
      if (this.here !== want) { this.here = still ? want : want ? Math.min(1, this.here + dt * 5.5) : Math.max(0, this.here - dt * 6.5); live = this.here !== want; }
      if (!goal) { if (this.box && this.here > 0) { this.shape = this.sized(this.box); return true; } this.shape = null; return false; }
      if (el.dataset.body === "spring" && this.box && !still) {
        const b = this.box; for (const k of ["x", "y", "w", "h"]) live = spring(b, k, goal[k], dt, 260, 25) || live;
        b.w = Math.max(1, b.w); b.h = Math.max(1, b.h); b.r = Math.min(goal.r, b.w, b.h);
        const run = Math.min(.2, Math.max(0, Math.abs(b.v.x) - 260) / 2600); this.shape = this.sized({ ...b, w: b.w * (1 + run), h: b.h * (1 - run * .7), r: goal.r });
        return live;
      }
      this.box = { ...goal, v: { x: 0, y: 0, w: 0, h: 0 } };
      const to = el.matches(":active") && !el.hasAttribute("data-firm") ? 1 : 0;
      this.press += (to - this.press) * Math.min(1, dt * (to ? 32 : 13)); if (Math.abs(to - this.press) < .01) this.press = to;
      const dip = Math.min(5, goal.h * .05) * this.press;
      this.shape = this.sized({ x: goal.x, y: goal.y, w: goal.w + dip * goal.h / goal.w * 1.6, h: goal.h - dip, r: goal.r });
      return live || this.press !== to;
    }
    sized(b) { const s = this.here >= 1 ? 1 : ease(this.here); return s < .02 ? null : { ...b, w: b.w * s, h: b.h * s, r: Math.min(b.r, b.w * s, b.h * s) }; }
    flow(dt, still) {
      const el = this.el, host = el.parentElement?.querySelector(el.dataset.follow), main = host && this.rect(host); let live = false; this.ties = [];
      if (!main) { this.slots.clear(); this.edge = this.host = this.shape = null; this.lobes = []; this.going = false; this.tint(); return false; }
      const edges = (b) => ({ l: b.x - b.w, r: b.x + b.w, t: b.y - b.h, b: b.y + b.h, v: { l: 0, r: 0, t: 0, b: 0 } }), body = (e) => ({ x: (e.l + e.r) / 2, y: (e.t + e.b) / 2, w: Math.max(1, (e.r - e.l) / 2), h: Math.max(1, (e.b - e.t) / 2), r: main.r });
      if (this.host && this.host !== host && this.edge && !still) {
        const cur = body(this.edge); this.pool.say("pour", el, Math.sqrt(main.w * main.h * 4 / Math.PI)); this.inks.add(this.host).add(host); this.going = true; this.lat = Math.abs(cur.x - main.x) >= Math.abs(cur.y - main.y);
        if (this.slots.size || Math.max(Math.abs(cur.x - main.x) - cur.w - main.w, Math.abs(cur.y - main.y) - cur.h - main.h) > 14) { this.slots.add({ s: this.mine ?? 1, v: 0, r: cur }); this.edge = edges(main); }
      }
      this.host = host; const goal = edges(main);
      if (!this.going || still) { this.edge = goal; this.slots.clear(); this.going = false; }
      else for (const k of ["l", "r", "t", "b"]) { const lead = k === "l" || k === "t" ? goal[k] < this.edge[k] : goal[k] > this.edge[k]; live = spring(this.edge, k, goal[k], dt, ...(lead ? [640, 48] : [210, 28])) || live; }
      let rest = 0;
      for (const q of this.slots) {
        const n = Math.max(1, Math.ceil(dt / .006)), h = dt / n; for (let i = 0; i < n; i++) { q.v += (-q.s * 460 - q.v * 43) * h; q.s += q.v * h; }
        if (q.s < .012) { this.slots.delete(q); continue; }
        rest += q.s; live = true;
      }
      if (rest > 1) { for (const q of this.slots) q.s /= rest; rest = 1; }
      const mine = (this.mine = 1 - rest), others = [...this.slots];
      const aim = (a, b) => { const dx = b.x - a.x, dy = b.y - a.y, gx = Math.abs(dx) - a.w - b.w, gy = Math.abs(dy) - a.h - b.h; return gx >= gy ? [dx || 1, 0] : [0, dy || 1]; };
      const lobe = (r, s, to) => {
        const [ux, uy] = aim(r, to), lat = ux !== 0, a = Math.pow(s, .82), c = Math.pow(s, .24) * ease(clamp(s / .4, 0, 1)), W = lat ? r.w * a : 0, H = lat ? 0 : r.h * a, w = lat ? W : Math.min(r.w, H) + Math.max(0, r.w - H) * c, h = lat ? Math.min(r.h, W) + Math.max(0, r.h - W) * c : H;
        return { x: lat ? r.x + Math.sign(ux) * (r.w - w) : clamp(to.x, r.x - r.w + w, r.x + r.w - w), y: lat ? clamp(to.y, r.y - r.h + h, r.y + r.h - h) : r.y + Math.sign(uy) * (r.h - h), w, h, r: Math.min(r.r, w, h), lat };
      };
      const lobes = [], big = others.toSorted((a, b) => b.s - a.s)[0]; let head;
      if (big) head = lobe(main, Math.max(.001, mine), big.r);
      else {
        head = body(this.edge); const wide = head.w - main.w, tall = head.h - main.h; head.lat = this.lat ?? true;
        if (wide > 1 && head.lat) head.h = Math.max(head.h - 7, head.h * Math.pow(main.w / head.w, .4)); else if (tall > 1) head.w = Math.max(head.w - 7, head.w * Math.pow(main.h / head.h, .4));
        head.r = Math.min(main.r, head.w, head.h);
      }
      if (head.w > .8 && head.h > .8) lobes.push(head);
      for (const { s, r } of others) {
        const b = lobe(r, s, main), { lat } = b; if (b.w < .8 || b.h < .8) continue; lobes.push(b);
        if (head.w <= .8 || head.h <= .8) continue;
        const gap = lat ? Math.abs(head.x - b.x) - head.w - b.w : Math.abs(head.y - b.y) - head.h - b.h; if (gap < 3) continue;
        const d = lat ? Math.sign(head.x - b.x) : Math.sign(head.y - b.y), rb = Math.min(b.w, b.h), rh = Math.min(head.w, head.h);
        const [lo, hi] = lat ? [Math.max(b.y - b.h, head.y - head.h), Math.min(b.y + b.h, head.y + head.h)] : [Math.max(b.x - b.w, head.x - head.w), Math.min(b.x + b.w, head.x + head.w)], cross = (lo + hi) / 2;
        const A = lat ? [b.x + d * (b.w - rb * .4), cross] : [cross, b.y + d * (b.h - rb * .4)], B = lat ? [head.x - d * (head.w - rh * .4), cross] : [cross, head.y - d * (head.h - rh * .4)];
        this.ties.push({ neck: true, a: A, b: B, rw: Math.min(rb, rh, 1.4 + 6 * Math.sqrt(s * mine)), ra: rb * .7, rb: rh * .7, ten: clamp(gap / 26, 0, 1) * .95 });
      }
      this.lobes = lobes; this.shape = head; if (!live) this.going = false; this.tint();
      return live;
    }
    tint() {
      for (const e of this.inks) {
        const r = this.going && e.isConnected && this.rect(e), b = r && this.lobes.map((l) => ({ l, a: Math.min(l.x + l.w, r.x + r.w) - Math.max(l.x - l.w, r.x - r.w), c: Math.min(l.y + l.h, r.y + r.h) - Math.max(l.y - l.h, r.y - r.h) })).filter((q) => q.a > 1 && q.c > 1).sort((p, q) => q.a * q.c - p.a * p.c)[0]?.l;
        if (!r) { e.removeAttribute("data-tide"); for (const v of ["--tide-a", "--tide-b"]) e.style.removeProperty(v); if (!this.going) this.inks.delete(e); continue; }
        const a = b ? (b.lat ? b.x - b.w - r.x + r.w : b.y - b.h - r.y + r.h) : -2, z = b ? a + (b.lat ? b.w : b.h) * 2 : -1;
        e.setAttribute("data-tide", b?.lat === false ? "y" : "x"); e.style.setProperty("--tide-a", `${a.toFixed(1)}px`); e.style.setProperty("--tide-b", `${z.toFixed(1)}px`);
      }
    }
    neck(dt, now) {
      const b = this.shape, to = this.el.tieTo, h = to && this.pool.bodies.get(to)?.shape; this.join = null; this.spikes = null;
      if (!b || !h) { if (this.broke) this.broke = null; this.held = false; return false; }
      const wire = this.el.dataset.wire, r = Math.min(b.w, b.h), at = onto(h, b.x, b.y), back = onto(b, at.x, at.y), gap = at.gap - (at.gap > 0 ? Math.hypot(b.x - back.x, b.y - back.y) : r), reach = +this.el.dataset.reach || clamp(r * .8, 12, 56);
      this.gap = gap; let live = false;
      const was = this.tied; if (this.last && this.last !== to) this.tied = false; this.last = to;
      if (wire !== undefined) this.tied = +wire > 0; else if (this.tied && gap > reach) this.tied = false; else if (!this.tied && gap < reach * .22) this.tied = true;
      const rh = Math.min(h.w, h.h), dx = b.x - at.x, dy = b.y - at.y, l = Math.hypot(dx, dy) || 1, s = at.gap > 0 ? 1 : -1, ux = dx / l * s, uy = dy / l * s;
      const A = [at.x - ux * Math.min(r * .35, rh * .5), at.y - uy * Math.min(r * .35, rh * .5)], B = [back.x + ux * r * .35, back.y + uy * r * .35];
      if (was && !this.tied) { this.broke = { t: 0, rw: clamp(this.wire || 1.2, 1.2, Math.max(2, r * .12)) }; this.pool.say("snap", this.el, r); this.el.setAttribute("data-free", ""); }
      if (!was && this.tied) { this.broke = null; this.pool.say("join", this.el, r); this.el.removeAttribute("data-free"); }
      const notch = wire === undefined && this.tied ? Math.floor(clamp(gap / reach, 0, 1) * 5) : 0; if (notch > (this.notch ?? 0)) this.pool.say("tick", this.el, r); this.notch = notch;
      if (this.tied && at.gap > 0) {
        const x = clamp(gap / reach, 0, 1), rw = wire !== undefined ? +wire : 1.1 + r * (.44 * (1 - x) ** 3 + .16 * Math.sqrt(1 - x)), thin = 1 - ease(clamp((rw - 5) / 17, 0, 1)); this.wire = rw;
        const base = Math.min(r * .78, rh * .8);
        this.join = { neck: true, a: A, b: B, rw, ra: Math.max(rw, base), rb: Math.max(rw, r * .66), ten: wire !== undefined ? .5 : thin };
      }
      if (this.broke) {
        this.broke.t += calm.matches ? 9 : dt / .19; const k = this.broke.t; if (k >= 1) this.broke = null; else {
          live = true; const e = 1 - (1 - k) ** 2, mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2, w = Math.max(.8, this.broke.rw * (1 - k * .3));
          const tip = (p, base) => ({ neck: true, a: p, b: [mx + (p[0] - mx) * e, my + (p[1] - my) * e], rw: w, ra: Math.max(w, base * (1 - e * .7)), rb: w, ten: .6 * (1 - e) ** 2 });
          this.spikes = [tip(A, Math.min(r * .5, rh * .6)), tip(B, r * .5)];
        }
      }
      return live;
    }
  }

  class Pool extends HTMLElement {
    constructor() { super(); this.bodies = new Map(); this.dirty = true; this.moving = false; this.seen = false; this.scale = 1; }
    connectedCallback() { if (!plain.matches) this.fill(); }
    disconnectedCallback() { queueMicrotask(() => { if (!this.isConnected) this.drain(); }); }
    fill() {
      if (this.off) return;
      try { if (!boot()) return; } catch (e) { console.error("kockers-pool:", e); gl = false; return; }
      this.off = new AbortController(); const at = { signal: this.off.signal, passive: true };
      this.canvas ??= Object.assign(document.createElement("canvas"), { className: "d-pool__sheet" });
      this.canvas.setAttribute("aria-hidden", "true"); this.prepend(this.canvas); this.ctx = this.canvas.getContext("2d");
      this.ro = new ResizeObserver(() => this.wet()); this.ro.observe(this);
      this.mo = new MutationObserver((list) => {
        if (!list.some((m) => m.target !== this.canvas && !(m.target === this && m.attributeName === "data-wet") && !m.attributeName?.startsWith("data-tide"))) return;
        if (!this.canvas.isConnected) this.prepend(this.canvas);
        this.scan(); this.wet();
      });
      this.mo.observe(this, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-lit", "data-window", "aria-selected", "aria-checked", "aria-pressed", "aria-expanded", "data-open", "data-body", "data-state", "data-wire", "data-fade", "class", "style", "hidden"] });
      this.io = new IntersectionObserver((e) => { this.seen = e.at(-1).isIntersecting; if (this.seen) this.wet(); }, { rootMargin: "120px" }); this.io.observe(this);
      for (const t of ["pointerdown", "keydown", "input", "change"]) this.addEventListener(t, () => this.wet(), at);
      for (const t of ["pointerup", "pointercancel", "keyup"]) addEventListener(t, () => { if (this.seen) this.wet(); }, at);
      for (const t of ["transitionrun", "animationstart"]) this.addEventListener(t, () => { this.carried = true; this.wet(); }, at);
      this.addEventListener("scroll", () => this.wet(), { ...at, capture: true });
      document.fonts?.ready.then(() => this.wet());
      pools.add(this); this.scan(true); this.wet();
    }
    drain() {
      if (!this.off) return;
      this.off.abort(); this.off = null; this.ro.disconnect(); this.mo.disconnect(); this.io.disconnect();
      for (const b of this.bodies.values()) { b.going = false; b.tint(); }
      pools.delete(this); this.bodies.clear(); this.canvas.remove(); this.dim();
    }
    dim() { this.removeAttribute("data-wet"); if (this.canvas) this.canvas.width = this.canvas.height = 0; }
    get live() { return this.dataset.live !== undefined; }
    scan(first) {
      const now = new Set([...this.querySelectorAll("[data-body]")].filter((e) => e.closest("kockers-pool") === this));
      for (const [e, b] of this.bodies) if (!now.has(e)) { this.ro.unobserve(e); if (e.isConnected && b.shape && e.dataset.body !== "flow") b.leaving = true; else { b.going = false; b.tint(); this.bodies.delete(e); } }
      for (const e of now) { const b = this.bodies.get(e); if (b) b.leaving = false; else { this.bodies.set(e, new Body(e, this, !first && e.dataset.enter !== "now")); this.ro.observe(e); } }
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
      const lam = num("--capillary", 11), bond = num("--bond", 20); let live = false;
      for (const [e, b] of this.bodies) { live = b.step(dt) || live; if (b.leaving && !b.shape) this.bodies.delete(e); }
      for (const b of this.bodies.values()) if (b.el.tieTo) live = b.neck(dt) || live;
      if (this.carried) { this.carried = this.getAnimations({ subtree: true }).some((a) => a.playState === "running" && a.effect?.getTiming().iterations !== Infinity); live = live || this.carried; }

      const groups = new Map(), late = [];
      const solid = (d, b) => { const e = d.el, small = Math.min(b.w, b.h), cap = +e.dataset.capillary || lam, w = e.dataset.window; return { b, lam: Math.min(cap, small, Math.max(b.r, 3)), K: +e.dataset.k || bond, bow: e.dataset.bow === undefined ? 1 : +e.dataset.bow, win: w === undefined ? 2 : +w }; };
      const put = (key, item, o) => { const g = groups.get(key) ?? { list: [], shade: 1, fade: 1, lift: 1, z: 0 }; g.list.push(item); Object.assign(g, o); groups.set(key, g); return g; };
      for (const d of this.bodies.values()) {
        const e = d.el, key = e.dataset.bond || d, o = e.dataset.shade !== undefined ? { shade: +e.dataset.shade } : null; if (!d.shape) continue;
        if (e.dataset.body === "flow") { for (const l of d.lobes) put(key, solid(d, l), o); for (const t of d.ties) put(key, { ...t, lam }, o); continue; }
        if (e.tieTo) { late.push(d); continue; }
        put(key, solid(d, d.shape), o);
      }
      for (const d of late) {
        const host = this.bodies.get(d.el.tieTo), home = host && groups.get(host.el.dataset.bond || host), fade = d.el.dataset.fade === undefined ? 1 : +d.el.dataset.fade, r = Math.min(d.shape.w, d.shape.h), me = solid(d, d.shape);
        if (home && d.tied) {
          home.z = 1; home.list.push({ ...me, K: Math.max(4, r * .3) }); if (d.join) home.list.push({ ...d.join, lam, K: Math.max(3, Math.min(r * .34, d.join.rw * 1.4 + 3)) });
          const over = clamp((-d.gap - r * .95) / (r * .7), 0, 1) * fade; if (over > .01 && d.el.dataset.bead !== undefined) groups.set(d, { list: [{ ...me }], shade: 1, fade: ease(over), lift: 1.5, z: 2 });
        } else {
          const g = { list: [me], shade: 1, fade, lift: d.el.dataset.bead !== undefined ? 1.5 : 1, z: 2 }; groups.set(d, g);
          if (d.spikes) { if (home) home.list.push({ ...d.spikes[0], lam, K: 5 }); g.list.push({ ...d.spikes[1], lam, K: 5 }); }
        }
      }

      const pad = 44; let X0 = 1e9, Y0 = 1e9, X1 = -1e9, Y1 = -1e9;
      for (const g of groups.values()) {
        g.x0 = g.y0 = 1e9; g.x1 = g.y1 = -1e9; let k = 0;
        for (const q of g.list) {
          if (q.neck) { const m = Math.max(q.ra, q.rb, q.rw); g.x0 = Math.min(g.x0, q.a[0] - m, q.b[0] - m); g.x1 = Math.max(g.x1, q.a[0] + m, q.b[0] + m); g.y0 = Math.min(g.y0, q.a[1] - m, q.b[1] - m); g.y1 = Math.max(g.y1, q.a[1] + m, q.b[1] + m); }
          else { const b = q.b; g.x0 = Math.min(g.x0, b.x - b.w); g.x1 = Math.max(g.x1, b.x + b.w); g.y0 = Math.min(g.y0, b.y - b.h); g.y1 = Math.max(g.y1, b.y + b.h); }
          k = Math.max(k, q.K ?? 0);
        }
        g.pad = (g.shade ? pad * (g.lift > 1 ? 1.4 : 1) : 4) + (g.list.length > 1 ? k * .25 : 0);
        X0 = Math.min(X0, g.x0 - g.pad); Y0 = Math.min(Y0, g.y0 - g.pad); X1 = Math.max(X1, g.x1 + g.pad); Y1 = Math.max(Y1, g.y1 + g.pad);
      }
      if (!this.hasAttribute("data-wet")) this.setAttribute("data-wet", "");
      const c = this.canvas; if (X1 < X0) { c.width = c.height = 0; this.span = null; this.moving = live; return live; }
      const edge = (document.documentElement.clientWidth - this.box.left) / this.scale, far = Math.max(...[...groups.values()].map((g) => g.x1)); if (far <= edge) X1 = Math.min(X1, edge);
      const q = 24, want = [Math.floor(X0 / q) * q, Math.floor(Y0 / q) * q, X1 >= edge ? Math.floor(X1) : Math.ceil(X1 / q) * q, Math.ceil(Y1 / q) * q];
      if (live && this.span) { want[0] = Math.min(want[0], this.span[0]); want[1] = Math.min(want[1], this.span[1]); want[2] = Math.max(want[2], Math.min(this.span[2], far <= edge ? Math.floor(edge) : 1e9)); want[3] = Math.max(want[3], this.span[3]); }
      this.span = want; X0 = want[0]; Y0 = want[1]; const w = Math.max(1, want[2] - X0), h = Math.max(1, want[3] - Y0);
      let dpr = Math.min(devicePixelRatio || 1, 2) * clamp(this.scale, 1, 1.5); dpr = Math.min(dpr, Math.sqrt(6e6 / (w * h)), 4096 / w, 4096 / h);
      const cw = Math.max(1, Math.round(w * dpr)), ch = Math.max(1, Math.round(h * dpr));
      if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
      const css = `left:${X0}px;top:${Y0}px;width:${w}px;height:${h}px`; if (this.css !== css) c.style.cssText = this.css = css;
      if (sheet.width < cw || sheet.height < ch) { sheet.width = Math.max(sheet.width, cw); sheet.height = Math.max(sheet.height, ch); }
      gl.viewport(0, sheet.height - ch, cw, ch); gl.scissor(0, sheet.height - ch, cw, ch); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(loc.uRes, w, h); gl.uniform1f(loc.uPx, 1 / dpr); gl.uniform1f(loc.uNight, num("--night", 0)); gl.uniform1f(loc.uHour, clamp(num("--hour", 14) / 24, 0, 1));
      gl.uniform1f(loc.uSpan, Math.max(420, num("--span", 0) || Math.max(W, H) * .75)); gl.uniform2f(loc.uMid, W / 2 - X0, H / 2 - Y0); gl.uniform2f(loc.uLook, this.live ? look.x : 0, this.live ? look.y : 0);
      const B = new Float32Array(MAX * 4), P = new Float32Array(MAX * 4), K = new Float32Array(MAX * 4);
      const load = (g) => {
        let n = 0;
        for (const q of g.list) {
          if (n === MAX) { console.warn(`kockers-pool: в одной связке больше ${MAX} тел`); break; }
          if (q.neck) { B.set([q.a[0] - X0, q.a[1] - Y0, q.b[0] - X0, q.b[1] - Y0], n * 4); P.set([q.rw, q.lam, q.ten, q.K ?? 6], n * 4); K.set([1, q.ra, q.rb, 0], n * 4); }
          else { if (Math.min(q.b.w, q.b.h) < .6) continue; B.set([q.b.x - X0, q.b.y - Y0, q.b.w, q.b.h], n * 4); P.set([q.b.r, q.lam, 0, q.K], n * 4); K.set([0, q.bow, q.win, 0], n * 4); }
          n++;
        }
        if (!n) return false;
        gl.uniform4f(loc.uQuad, g.x0 - X0 - g.pad, g.y0 - Y0 - g.pad, g.x1 - X0 + g.pad, g.y1 - Y0 + g.pad);
        gl.uniform1i(loc.uN, n); gl.uniform4fv(loc.uB, B); gl.uniform4fv(loc.uP, P); gl.uniform4fv(loc.uF, K); gl.uniform1f(loc.uFade, g.fade); gl.uniform1f(loc.uLift, g.lift); return true;
      };
      const draw = (g, pass) => { if ((pass === 1 && !g.shade) || !load(g)) return; gl.uniform1i(loc.uPass, pass); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
      const all = [...groups.values()].sort((a, b) => a.z - b.z), rest = all.filter((g) => !g.z);
      for (const g of rest) draw(g, 1); for (const g of rest) draw(g, 2); for (const g of all) if (g.z) { draw(g, 1); draw(g, 2); }
      this.ctx.clearRect(0, 0, cw, ch); this.ctx.drawImage(sheet, 0, 0, cw, ch, 0, 0, cw, ch);
      if (!live && this.moving === false && this.settle !== css) { this.settle = css; }
      this.moving = live;
      return live;
    }
  }
  customElements.define("kockers-pool", Pool);

  addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse" || calm.matches || ![...pools].some((p) => p.live && p.seen)) return; look.tx = e.clientX / innerWidth * 2 - 1; look.ty = e.clientY / innerHeight * 2 - 1; wake(); }, { passive: true });
  plain.addEventListener("change", () => document.querySelectorAll("kockers-pool").forEach((p) => (plain.matches ? p.drain() : p.fill())));
  calm.addEventListener("change", () => pools.forEach((p) => p.wet()));
  const all = () => pools.forEach((p) => p.wet());
  new MutationObserver(all).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  new MutationObserver((list) => pools.forEach((p) => { if (list.some((m) => m.target.contains(p))) p.wet(); })).observe(document.documentElement, { attributes: true, subtree: true, attributeFilter: ["data-theme"] });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", all); addEventListener("resize", all);
  window.Decant = { pools, active: () => raf !== 0, wake: () => pools.forEach((p) => p.wet()), loop: (f) => { jobs.add(f); wake(); }, halt: (f) => jobs.delete(f) };
})();
