(() => {
  if (typeof customElements === "undefined" || !customElements || customElements.get("kockers-pool")) return;

  const MAX = 16;
  const VERT = `#version 300 es
in vec2 a; uniform vec4 uQuad; uniform vec2 uRes; out vec2 p;
void main(){ p = mix(uQuad.xy, uQuad.zw, a); vec2 c = p / uRes * 2. - 1.; gl_Position = vec4(c.x, -c.y, 0., 1.); }`;
  const FRAG = `#version 300 es
precision highp float;
in vec2 p; out vec4 o;
uniform int uN, uPass; uniform vec4 uB[${MAX}], uP[${MAX}], uF[${MAX}], uG[${MAX}];
uniform float uPx, uNight, uFade, uLift, uScale; uniform vec2 uOff, uPane; uniform vec3 uSun;

vec3 sdg(vec2 q, vec2 b, float r) {
  vec2 w = abs(q) - (b - r); vec2 s = vec2(q.x < 0. ? -1. : 1., q.y < 0. ? -1. : 1.);
  float g = max(w.x, w.y); vec2 u = max(w, 0.); float l = max(length(u), 1e-5);
  return vec3((g > 0. ? l : g) - r, s * (g > 0. ? u / l : (w.x > w.y ? vec2(1, 0) : vec2(0, 1))));
}
struct F { float d; vec2 g; float lam; float ten; vec2 at; float big; };
F one(int i, vec2 q) {
  vec4 b = uB[i], c = uP[i], k = uF[i], w = uG[i];
  if (k.x > .5) {
    vec2 e1 = q - b.xy, e2 = q - b.zw; float l1 = max(length(e1), 1e-4), l2 = max(length(e2), 1e-4), d1 = c.x - l1, d2 = k.y - l2; bool near = d1 > d2;
    vec2 e = near ? e1 : e2; float l = near ? l1 : l2, a = near ? w.x : w.y, side = dot(e, vec2(cos(a), sin(a))) / l - (near ? w.z : w.w);
    if (side < 0.) return F(1e4, vec2(0, 1), 1., 0., vec2(0), 0.);
    vec2 ax = normalize(b.xy - b.zw); float run = dot(q - (b.xy + b.zw) * .5, vec2(ax.y, -ax.x)); if (run < k.z || run > k.w) return F(1e4, vec2(0, 1), 1., 0., vec2(0), 0.);
    float lim = abs(c.w), K = clamp(lim * .12, .4, 5.), m = max(K - abs(d1 - d2), 0.) / K, thin = max(-(d1 + d2) * .5, .7);
    return F(max(d1, d2) + m * m * K * .25, -e / l, thin, c.z * (1. - smoothstep(lim * .4, lim, thin)) * smoothstep(0., .22, side), vec2(c.w < 0. ? 0. : smoothstep(0., .4, side), 0), 0.);
  }
  vec2 l = q - b.xy, r = clamp(l / b.zw, -1.2, 1.2);
  if (w.w > .5) {
    float n = max(length(l), 1e-3), a = atan(l.y, l.x) - w.z, R = b.z * (1. + w.x * cos(2. * a) + w.y * cos(3. * a)), T = -b.z * (2. * w.x * sin(2. * a) + 3. * w.y * sin(3. * a)) / max(n, b.z * .5);
    vec2 h = l / n, g = h - vec2(-h.y, h.x) * T; float s = length(g);
    return F((n - R) / s, g / s, min(c.y, b.z), 0., r, k.z > 1.5 ? smoothstep(24., 40., b.z) : k.z);
  }
  float low = min(b.z, b.w), bow = min(low * .075, 9.) * k.y;
  vec2 half2 = b.zw - bow * r.yx * r.yx; vec3 s = sdg(l, half2, min(c.x, min(half2.x, half2.y)));
  s.yz = normalize(s.yz + r * bow * .035);
  return F(s.x, s.yz, c.y, 0., r, k.z > 1.5 ? smoothstep(24., 40., low) : k.z);
}
F field(vec2 q) {
  F f = one(0, q);
  for (int i = 1; i < uN; i++) {
    F s = one(i, q); 
    if (uF[i].x > .5) { if (s.d < f.d) f = F(s.d, s.g, mix(f.lam, min(f.lam, s.lam), s.at.x), s.ten, f.at, f.big); continue; }
    float w = smoothstep(-1., 1., (f.d - s.d) / clamp(min(uB[i].z, uB[i].w) * 1.1, 14., 110.)); f = F(min(f.d, s.d), s.d < f.d ? s.g : f.g, mix(f.lam, s.lam, w), 0., mix(f.at, s.at, w), mix(f.big, s.big, w));
  }
  return f;
}
vec3 film(float nm, float c) {
  vec3 ph = 4. * 3.14159 * 1.45 * nm * sqrt(max(1. - (1. - c * c) / 2.1, 0.)) / vec3(640., 535., 455.);
  return .5 - .5 * cos(ph);
}
void main() {
  F f = field(p); float cover = clamp(.5 - f.d / uPx, 0., 1.); vec2 v = uOff + p * uScale, away = v - uSun.xy;
  if (uPass == 1) {
    if (cover >= 1. && uFade >= 1.) discard;
    vec2 fall = away / uSun.z; fall *= 11. / max(.75, length(fall));
    float s = field(p - fall * uLift).d;
    float a = .30 * pow(smoothstep(26. * uLift, -18., s), 2.) + .20 * pow(smoothstep(6., 0., f.d), 2.) * smoothstep(-.9, .5, dot(f.g, normalize(away)));
    o = vec4(mix(vec3(.09, .10, .16), vec3(0.), uNight), 1.) * a * mix(1., 2., uNight) * uFade; return;
  }
  float t = clamp(-f.d / f.lam, 0., 1.), e = pow(1. - t, 1.25);
  vec2 n = f.g / max(length(f.g), .35), N = n * e + f.at * .52 * (1. - e); N /= max(1., length(N) / .999); float z = sqrt(1. - dot(N, N));
  float up = 2. * z * z - 1.; vec2 hit = (2. * z * N / max(up, .06) * uSun.z + away) / uPane; vec2 soft = clamp(fwidth(hit), .012, 1.4);
  if (cover <= 0.) discard;
  vec2 sun = -normalize(away); float low = -dot(n, sun), rim = e + low * .20, lean = clamp(-dot(f.at * .9 + n * e * .5, sun), -1.1, 1.1);
  vec3 c = mix(mix(vec3(.175, .195, .25), vec3(.292, .326, .40), smoothstep(-.8, 1.0, lean)), mix(vec3(.93, .935, .95), vec3(.66, .68, .73), smoothstep(-.8, 1.1, lean)), uNight);
  vec3 table = mix(mix(vec3(.70, .72, .78), vec3(.975, .98, .99), smoothstep(-.7, .6, low)), mix(vec3(.30, .32, .38), vec3(.10, .105, .13), smoothstep(-.7, .6, low)), uNight);
  c = mix(c, table, smoothstep(.64, .70, rim));
  c = mix(c, table * mix(.55, .4, uNight), smoothstep(.90, 1.02, e) * smoothstep(-.2, .8, low) * .75);
  float room = mix(smoothstep(.03, .16, e), 1., f.big);
  vec2 k = 1. - smoothstep(1. - soft, 1. + soft, abs(hit)); float bar = 1. - (1. - smoothstep(.022, .022 + soft.x, abs(hit.x - .12))) * f.big;
  float lit = k.x * k.y * bar * step(.06, up), glow = exp(-dot(hit * vec2(.55, .38), hit * vec2(.55, .38))) * step(.06, up);
  c = mix(c, vec3(1), glow * room * mix(.16, .55, uNight) + lit * room * mix(.94, .98, uNight) * (1. - glow * mix(.16, .55, uNight)));
  float ten = clamp(f.ten, 0., 1.);
  if (ten > .01) {
    vec3 q = film(104. + 118. * ten + 16. * sin(v.x * .03 + v.y * .04) + 34. * e, z);
    q /= max(dot(q, vec3(.30, .59, .11)), .30); q = mix(vec3(1), clamp(q, .42, 1.6), .62);
    c = mix(c, q * max(dot(c, vec3(.3, .59, .11)), .62 * (1. - uNight)), smoothstep(.04, .95, ten) * .9 * (1. - lit * .8));
  }
  o = vec4(c, 1.) * cover * uFade;
}`;

  let gl = null, prog, loc = {}, sheet, raf = 0, last = 0, dry = true, told; const ready = new Promise((r) => (told = r));
  const pools = new Set(), jobs = new Set(), calm = matchMedia("(prefers-reduced-motion: reduce)"), plain = matchMedia("(forced-colors: active)");
  const look = { x: 0, y: 0, tx: 0, ty: 0 };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (t) => t * t * (3 - 2 * t);

  const build = () => {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); return s; }, async = gl.getExtension("KHR_parallel_shader_compile");
    dry = true; prog = gl.createProgram();
    const made = prog, parts = [sh(gl.VERTEX_SHADER, VERT), sh(gl.FRAGMENT_SHADER, FRAG)]; gl.linkProgram(prog);
    const wait = () => {
      if (made !== prog || gl.isContextLost()) return;
      if (async && !gl.getProgramParameter(prog, async.COMPLETION_STATUS_KHR)) { setTimeout(wait, 16); return; }
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error("kockers-pool:", gl.getProgramInfoLog(prog), ...parts.map((s) => gl.getShaderInfoLog(s))); gl = false; pools.forEach((p) => p.drain()); told(); return; }
      wire(); dry = false; pools.forEach((p) => p.wet()); requestAnimationFrame(() => requestAnimationFrame(told));
    };
    setTimeout(wait);
  };
  const wire = () => {
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    for (const n of ["uQuad", "uRes", "uN", "uB", "uP", "uF", "uG", "uPx", "uNight", "uPass", "uFade", "uLift", "uScale", "uOff", "uPane", "uSun"]) loc[n] = gl.getUniformLocation(prog, n);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.SCISSOR_TEST);
  };
  const boot = () => {
    if (gl !== null) return gl;
    sheet = document.createElement("canvas"); sheet.width = sheet.height = 4;
    gl = sheet.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false }) || false;
    if (!gl) return gl;
    build();
    sheet.addEventListener("webglcontextlost", (e) => { e.preventDefault(); pools.forEach((p) => p.dim()); });
    sheet.addEventListener("webglcontextrestored", build);
    return gl;
  };

  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  const tick = (now) => {
    const dt = clamp((now - last) / 1000, .001, .032); last = now; raf = 0;
    const k = Math.min(1, dt * 6); look.x += (look.tx - look.x) * k; look.y += (look.ty - look.y) * k;
    const drift = Math.abs(look.tx - look.x) + Math.abs(look.ty - look.y) > .004;
    for (const f of [...jobs]) if (!f(dt)) jobs.delete(f);
    let live = jobs.size > 0;
    for (const p of dry ? [] : [...pools]) if (p.seen) { if (p.dirty || p.moving) live = p.frame(dt) || p.dirty || live; else if (p.lit || (drift && p.live)) p.paint(); live = live || (drift && p.live); }
    if (live && !raf) raf = requestAnimationFrame(tick);
  };

  const spring = (o, k, to, dt, s, d) => {
    const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n;
    for (let i = 0; i < n; i++) { o.v[k] += ((to - o[k]) * s - o.v[k] * d) * h; o[k] += o.v[k] * h; }
    if (Math.abs(to - o[k]) < .06 && Math.abs(o.v[k]) < 1) { o[k] = to; o.v[k] = 0; return false; }
    return true;
  };
  const sd = (b, x, y) => {
    const lx = x - b.x, ly = y - b.y, rx = clamp(lx / b.w, -1.2, 1.2), ry = clamp(ly / b.h, -1.2, 1.2), bow = Math.min(Math.min(b.w, b.h) * .075, 9) * (b.bow ?? 1);
    const w = b.w - bow * ry * ry, h = b.h - bow * rx * rx, r = Math.min(b.r, w, h), qx = Math.abs(lx) - w + r, qy = Math.abs(ly) - h + r;
    return (Math.max(qx, qy) > 0 ? Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) : Math.max(qx, qy)) - r;
  };
  const slope = (b, x, y) => { const e = .25, gx = sd(b, x + e, y) - sd(b, x - e, y), gy = sd(b, x, y + e) - sd(b, x, y - e), l = Math.hypot(gx, gy) || 1; return [gx / l, gy / l]; };
  const halve = (a, b, n, f) => { for (let i = 0; i < n; i++) { const m = (a + b) / 2; if (f(m)) a = m; else b = m; } return (a + b) / 2; };
  const cone = (c, da, db, inward) => { let x = da[0] + db[0], y = da[1] + db[1]; const l = Math.hypot(x, y); if (l < .04) [x, y] = inward; else { const s = (x * inward[0] + y * inward[1] < 0 ? -1 : 1) / l; x *= s; y *= s; } return [Math.atan2(y, x), Math.min(x * da[0] + y * da[1], x * db[0] + y * db[1]) - .002]; };

  const thick = (b, u) => Math.min(b.w / Math.max(.01, Math.abs(u[0])), b.h / Math.max(.01, Math.abs(u[1])));
  const span = (a, b, at, u, lo, hi) => { const m = ((a[0] + b[0]) / 2 - at[0]) * u[0] + ((a[1] + b[1]) / 2 - at[1]) * u[1]; return [lo - m, hi - m]; };
  const meniscus = (A, B, at, u, gap, { rho, half }) => {
    const r = Math.min(B.w, B.h), R = Math.min(A.w, A.h), sides = [];
    for (const s of [1, -1]) {
      const vx = -u[1] * s, vy = u[0] * s, spot = (x, y) => [at[0] + u[0] * x + vx * y, at[1] + u[1] * x + vy * y];
      const mid = (y) => { const x = halve(-1.3 * Math.min(r, R * 1.4), gap + r * 2, 16, (m) => { const [a, b] = spot(m, y); return sd(A, a, b) < sd(B, a, b); }), p = spot(x, y); return { p, d: sd(A, p[0], p[1]) }; };
      const y = halve(0, Math.max(r, R) * 3 + gap, 15, (m) => { const { d } = mid(m); return rho !== undefined ? d < rho : m - d < half; }), { p, d } = mid(y);
      if (!(d > .05)) return null;
      const da = slope(A, ...p).map((n) => -n), db = slope(B, ...p).map((n) => -n); sides.push({ c: p, rho: d, y, cone: cone(p, da, db, [-vx, -vy]) });
    }
    const [a, b] = sides; return { neck: true, c: [...a.c, ...b.c], rho: [a.rho, b.rho], ang: [a.cone[0], b.cone[0], a.cone[1], b.cone[1]], half: (a.y - a.rho + b.y - b.rho) / 2, run: span(a.c, b.c, at, u, -thick(A, u), gap + thick(B, u)) };
  };
  const nose = (A, at, u, len, rho) => {
    const R = Math.max(rho, len), tip = [at[0] + u[0] * len, at[1] + u[1] * len], sides = [];
    for (const s of [1, -1]) {
      const vx = -u[1] * s, vy = u[0] * s, spot = (y) => { const x = halve(-R, R * 1.5, 14, (m) => sd(A, at[0] + u[0] * m + vx * y, at[1] + u[1] * m + vy * y) < R); return [at[0] + u[0] * x + vx * y, at[1] + u[1] * x + vy * y]; };
      const y = halve(0, R * 2, 14, (m) => { const p = spot(m); return Math.hypot(p[0] - tip[0], p[1] - tip[1]) < R; }), p = spot(y), l = Math.hypot(tip[0] - p[0], tip[1] - p[1]) || 1;
      sides.push({ c: p, cone: cone(p, slope(A, ...p).map((n) => -n), [(tip[0] - p[0]) / l, (tip[1] - p[1]) / l], [-vx, -vy]) });
    }
    const [a, b] = sides; return { neck: true, c: [...a.c, ...b.c], rho: [R, R], ang: [a.cone[0], b.cone[0], a.cone[1], b.cone[1]], tip, run: span(a.c, b.c, at, u, -thick(A, u), len + 2) };
  };
  const wetting = (reach, r) => { const b = reach + 2 * r; return b - Math.sqrt(Math.max(0, b * b - reach * reach - 2 * reach * r)); };

  const swell = (b) => { const low = Math.min(b.w, b.h); return clamp(Math.max(Math.abs(b.w - b.h) / low * 4, (1 - b.r / low) * 5), 0, 1); };

  class Body {
    constructor(el, pool, fresh) { this.el = el; this.pool = pool; this.box = null; this.press = 0; this.here = fresh && el.dataset.body !== "flow" ? 0 : 1; this.slots = new Set(); this.inks = new Set(); this.lobes = []; this.ties = []; this.tied = true; this.bow = 1; this.held = null; this.pinch = null; this.snap = null; this.sway = { q: 0, u: [1, 0], v: { q: 0 } }; this.wob = { t: 9, k: 0, a: 0 }; }
    rect(host) {
      const o = this.pool.box, s = this.pool.scale; let r = host.getBoundingClientRect();
      if (r.width < .5 || r.height < .5) return null;
      const st = getComputedStyle(host), br = st.borderTopLeftRadius, low = Math.min(r.width, r.height) / s;
      if (st.visibility === "hidden") return null;
      if (host.dataset.round !== undefined && r.width < r.height) { r = { left: r.left, top: r.top + (r.height - r.width) / 2, width: r.width, height: r.width }; }
      const rad = Math.min(br.endsWith("%") ? parseFloat(br) / 100 * low : parseFloat(br) || 0, low / 2);
      return { x: (r.left - o.left + r.width / 2) / s, y: (r.top - o.top + r.height / 2) / s, w: r.width / 2 / s, h: r.height / 2 / s, r: rad };
    }
    step(dt) {
      const el = this.el, still = calm.matches; let live = false; this.bow = el.dataset.bow === undefined ? 1 : +el.dataset.bow;
      if (el.dataset.body === "flow") return this.flow(dt, still);
      const goal = this.leaving ? null : this.rect(el), want = goal ? 1 : 0;
      if (goal && this.box && want && this.here < .02) this.box = null;
      if (this.here !== want) { this.here = still ? want : want ? Math.min(1, this.here + dt * 5.5) : Math.max(0, this.here - dt * 6.5); live = this.here !== want; if (!live && want && !still && goal) { this.ring(.11, [0, 1], Math.min(goal.w, goal.h)); live = true; } }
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
    sized(b) {
      const s = this.here >= 1 ? 1 : ease(this.here); if (s < .02) return null; const { q, u } = this.sway, lat = Math.abs(u[0]) > Math.abs(u[1]);
      const w = b.w * s + (lat ? q : -q * b.w / b.h * .5), h = b.h * s + (lat ? -q * b.h / b.w * .5 : q); return { ...b, w, h, r: Math.min(b.r, w, h), bow: this.bow * swell({ w, h, r: Math.min(b.r, w, h) }) };
    }
    kick(v, u) { if (calm.matches) return; this.sway.u = u; this.sway.v.q += v; }
    rock(dt) {
      let live = false; const s = this.sway; if (s.q || s.v.q) { const n = Math.ceil(dt / .008); for (let i = 0; i < n; i++) { s.v.q += (-s.q * 1500 - s.v.q * 17) * dt / n; s.q += s.v.q * dt / n; } if (Math.abs(s.q) < .05 && Math.abs(s.v.q) < 3) s.q = s.v.q = 0; live = true; }
      const w = this.wob; if (w.k) { w.t += dt; live = true; if (w.t > w.p * 3.4) w.k = 0; } return live;
    }
    ring(k, u, r) { if (!calm.matches) this.wob = { t: 0, k, a: Math.atan2(u[1], u[0]), p: clamp(.09 + r * .0019, .11, .34) }; }
    get wave() { const { t, k, p, a } = this.wob; if (!k) return null; const d = Math.exp(-t / p * 1.15) * (1 - clamp(t / p / 3.4, 0, 1)), x = t / p * Math.PI * 2; return k < 0 ? [-k * d * Math.cos(x), k * d * Math.exp(-t / p * 1.6) * Math.cos(x * 1.94), a] : [-k * d * Math.sin(x), k * .45 * d * Math.sin(x * 1.94), a]; }
    flow(dt, still) {
      const el = this.el, host = el.parentElement?.querySelector(el.dataset.follow), main = host && this.rect(host), inset = +el.dataset.inset || 0; let live = false; this.ties = [];
      if (!main) { this.slots.clear(); this.edge = this.host = this.shape = null; this.lobes = []; this.going = false; this.tint(); return false; }
      if (inset) { main.w -= inset; main.h -= inset; main.r = Math.max(2, main.r - inset); }
      const edges = (b) => ({ l: b.x - b.w, r: b.x + b.w, t: b.y - b.h, b: b.y + b.h, v: { l: 0, r: 0, t: 0, b: 0 } }), body = (e) => ({ x: (e.l + e.r) / 2, y: (e.t + e.b) / 2, w: Math.max(1, (e.r - e.l) / 2), h: Math.max(1, (e.b - e.t) / 2), r: main.r });
      if (this.host && this.host !== host && this.edge && !still) {
        const cur = body(this.edge), dx = Math.abs(cur.x - main.x) - cur.w - main.w, dy = Math.abs(cur.y - main.y) - cur.h - main.h, far = Math.max(dx, dy), low = Math.min(cur.w, cur.h, main.w, main.h);
        this.pool.say("pour", el, Math.sqrt(main.w * main.h * 4 / Math.PI)); for (const e of [this.host, host]) if (e.textContent.trim()) this.inks.add(e); for (const e of host.parentElement === this.host.parentElement ? host.parentElement.children : []) if (e !== el) this.inks.add(e); this.going = true; this.lat = Math.abs(cur.x - main.x) >= Math.abs(cur.y - main.y); this.run = far > low * 1.3;
        if (this.slots.size || (far > 14 && !this.run)) { this.slots.add({ s: this.mine ?? 1, v: 0, r: cur }); this.edge = edges(main); }
      }
      this.host = host; const goal = edges(main);
      if (!this.going || still) { this.edge = goal; this.slots.clear(); this.going = false; }
      else for (const k of ["l", "r", "t", "b"]) { const lead = k === "l" || k === "t" ? goal[k] < this.edge[k] : goal[k] > this.edge[k]; live = spring(this.edge, k, goal[k], dt, ...(this.run ? (lead ? [460, 36] : [270, 27]) : lead ? [640, 48] : [230, 25])) || live; }
      let rest = 0;
      for (const q of this.slots) {
        const n = Math.max(1, Math.ceil(dt / .006)), h = dt / n; for (let i = 0; i < n; i++) { q.v += (-q.s * 340 - q.v * 36) * h; q.s += q.v * h; }
        if (q.s < .03) { this.slots.delete(q); if (!this.slots.size) this.kick(46, this.lat ? [1, 0] : [0, 1]); continue; }
        rest += q.s; live = true;
      }
      if (rest > 1) { for (const q of this.slots) q.s /= rest; rest = 1; }
      const mine = (this.mine = 1 - rest), others = [...this.slots];
      const lobe = (r, s, to) => {
        const dx = to.x - r.x, dy = to.y - r.y, gx = Math.abs(dx) - r.w - to.w, gy = Math.abs(dy) - r.h - to.h, lat = gx >= gy, gap = Math.max(0, lat ? gx : gy), wide = r.w >= r.h, w = Math.max(r.w * Math.pow(s, wide ? .64 : .36), .5), h = Math.max(r.h * Math.pow(s, wide ? .36 : .64), .5);
        const near = (gap + 2.1 * (lat ? w : h)) * (1 - ease(clamp(s / .4, 0, 1))), sx = Math.sign(dx || 1), sy = Math.sign(dy || 1), mid = (a, b, c, d) => (Math.max(a - b, c - d) + Math.min(a + b, c + d)) / 2;
        return { x: lat ? r.x + sx * (r.w - w + near) : clamp(mid(r.x, r.w, to.x, to.w), r.x - r.w + w, r.x + r.w - w), y: lat ? clamp(mid(r.y, r.h, to.y, to.h), r.y - r.h + h, r.y + r.h - h) : r.y + sy * (r.h - h + near), w, h, r: Math.min(r.r, w, h), lat, bow: this.bow * swell({ w, h, r: Math.min(r.r, w, h) }) };
      };
      const lobes = [], big = others.toSorted((a, b) => b.s - a.s)[0]; let head;
      if (big) head = lobe(main, Math.max(.001, mine), big.r);
      else {
        head = body(this.edge); const wide = head.w - main.w, tall = head.h - main.h; head.lat = this.lat ?? true;
        if (wide > 1 && head.lat) head.h = Math.max(head.h * .62, head.h * Math.pow(main.w / head.w, .4)); else if (tall > 1) head.w = Math.max(head.w * .62, head.w * Math.pow(main.h / head.h, .4));
        head.r = Math.min(main.r, head.w, head.h); const at = head.lat; head = { ...this.sized(head), lat: at };
      }
      if (head.w > .8 && head.h > .8) lobes.push(head);
      for (const { s, r } of others) {
        const b = lobe(r, s, main), { lat } = b; if (b.w < .8 || b.h < .8) continue; lobes.push(b);
        if (head.w <= .8 || head.h <= .8) continue;
        const u = lat ? [Math.sign(head.x - b.x) || 1, 0] : [0, Math.sign(head.y - b.y) || 1], gap = lat ? Math.abs(head.x - b.x) - head.w - b.w : Math.abs(head.y - b.y) - head.h - b.h, across = lat ? "h" : "w", thin = Math.min(b[across], head[across]), c = lat ? (Math.max(b.y - b.h, head.y - head.h) + Math.min(b.y + b.h, head.y + head.h)) / 2 : (Math.max(b.x - b.w, head.x - head.w) + Math.min(b.x + b.w, head.x + head.w)) / 2;
        const at = lat ? [b.x + u[0] * b.w, c] : [c, b.y + u[1] * b.h], least = Math.min(5, thin * .3), wide = meniscus(b, head, at, u, gap, { half: thin * (.42 + .38 * Math.sqrt(4 * s * mine)) }), m = wide && wide.rho[0] > least ? wide : gap < least * 2 ? meniscus(b, head, at, u, gap, { rho: least }) : wide; if (m) this.ties.push({ ...m, ten: 0, lim: 1 });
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
    neck(dt) {
      const el = this.el, b = this.shape, to = el.tieTo, home = to && this.pool.bodies.get(to), h = home?.shape; this.join = null; this.spikes = null;
      if (!b || !h) { this.snap = this.pinch = null; return false; }
      const wire = el.dataset.wire, stream = +wire > 0, r = Math.min(b.w, b.h), rh = Math.min(h.w, h.h), low = Math.min(r, rh), n = slope(h, b.x, b.y), d = sd(h, b.x, b.y), at = [b.x - n[0] * d, b.y - n[1] * d];
      const gap = d > 0 ? sd(b, at[0], at[1]) : d - r, reach = +el.dataset.reach || clamp(low * .42, 5, 34), rho = wetting(reach * 1.25, r), key = (now) => { if (now === this.tied) return; this.tied = now; el.toggleAttribute("data-free", !now); };
      this.gap = gap; let live = false;
      if (this.last && this.last !== to) { this.tied = false; this.pinch = this.snap = null; } else if (!this.last) key(gap <= 0 || stream || (wire !== "0" && gap < reach)); this.last = to;
      if (!this.tied && !this.snap && wire !== "0" && (stream || gap < Math.max(1.5, reach * .1))) { key(true); this.age = 0; this.half = 0; this.pool.say("join", el, r); this.ring(.10, n, r); home.kick(Math.min(4, r * .09) * 34, n); }
      if (this.tied) {
        this.age = (this.age ?? 9) + dt; const open = calm.matches ? 1 : Math.min(1, Math.sqrt(this.age / .17)); let m = null;
        if (this.pinch) {
          const p = this.pinch; p.t += calm.matches ? 9 : dt / clamp(.05 + r * .0007, .055, .11) * (1 + 2.5 * Math.max(0, gap / reach - 1.35)); live = true;
          if (p.t < 1) m = meniscus(h, b, at, n, gap, { half: Math.min(p.half, this.half ?? 1e9) * (1 - p.t) ** (2 / 3) }) ;
          this.seam = m ?? this.seam;
          if (p.t >= 1 || !m) { this.pinch = null; key(false); this.pool.say("snap", el, r); if (!calm.matches) { const from = clamp(gap * .5, 3, r * 1.1); this.snap = { t: 0, len: Math.min(from, gap), rho: Math.max(rho * 1.3, r * .22) }; this.ring(-clamp(this.snap.len / r * .5, .05, .16), n, r); home.kick(Math.min(4, r * .08) * 38, n); } }
        } else if (stream) { const half = Math.min(+wire, low * .62) * open; m = meniscus(h, b, at, n, gap, { half }); live = open < 1; }
        else if (gap > -r * 1.96 && wire !== "0") {
          m = gap < rho * 2 ? meniscus(h, b, at, n, gap, { rho }) : null;
          if (m && open < 1) { const most = low * .9 * open; if (m.half > most) m = meniscus(h, b, at, n, gap, { half: most }) ?? m; live = true; }
          if (gap > 0 && (!m || gap >= reach || (open === 1 && m.half < low * .16))) { this.pinch = { t: 0, half: Math.max(m?.half ?? 0, low * .2) }; live = true; m ??= meniscus(h, b, at, n, gap, { half: this.pinch.half }); }
        } else if (wire === "0") { if (gap > 0) { this.pinch = { t: 0, half: low * .2 }; live = true; } else key(false); }
        if (m && this.tied) { this.half = m.half; m.ten = stream || open < 1 ? 0 : clamp(1.1 - m.half / (low * .55), 0, 1); m.lim = m.half * 1.5 + low * .2; this.join = m; }
        const notch = !stream && this.tied ? Math.floor(clamp(gap / reach, 0, 1) * 5) : 0; if (notch > (this.notch ?? 0)) this.pool.say("tick", el, r); this.notch = notch;
      }
      if (this.snap) {
        const s = this.snap; s.t += dt / clamp(.05 + r * .0008, .06, .13); live = true;
        if (s.t >= 1) this.snap = null; else {
          const len = s.len * (1 - s.t ** (2 / 3));
          if (len > .6) this.spikes = { ...nose(h, at, n, len, s.rho), ten: 0, lim: low * .3 };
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
      if (!boot()) { told(); return; }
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
      const lam = num("--capillary", 11), bond = num("--bond", 20); let live = false; this.night = num("--night", 0); this.hour = clamp(num("--hour", 14) / 24, 0, 1);
      for (const [e, b] of this.bodies) { live = b.rock(dt) || live; live = b.step(dt) || live; if (b.leaving && !b.shape) this.bodies.delete(e); }
      for (const b of this.bodies.values()) if (b.el.tieTo) live = b.neck(dt) || live;
      if (this.carried) { this.carried = this.getAnimations({ subtree: true }).some((a) => a.playState === "running" && a.effect?.getTiming().iterations !== Infinity); live = live || this.carried; }

      const groups = new Map(), late = [];
      const solid = (d, b) => { const e = d.el, small = Math.min(b.w, b.h), cap = +e.dataset.capillary || lam, w = e.dataset.window, dot = b.r > small * .93 && Math.abs(b.w - b.h) < small * .12; return { b, lam: Math.min(cap, small, Math.max(b.r, 3)), bow: b.bow ?? d.bow, win: w === undefined ? (e.textContent.trim() ? 0 : 2) : +w, wave: dot && d.wave }; };
      const put = (key, item, o) => { const g = groups.get(key) ?? { list: [], shade: 1, fade: 1, lift: 1, z: 0 }; g.list.push(item); Object.assign(g, o); groups.set(key, g); return g; };
      for (const d of this.bodies.values()) {
        const e = d.el, key = e.dataset.bond || d, o = e.dataset.shade !== undefined ? { shade: +e.dataset.shade } : null; if (!d.shape) continue;
        if (e.dataset.body === "flow") { for (const l of d.lobes) put(key, solid(d, l), o); for (const t of d.ties) put(key, t, o); continue; }
        if (e.tieTo) { late.push(d); continue; }
        const kin = e.dataset.bond && groups.get(key)?.list.findLast((q) => q.b); put(key, solid(d, d.shape), o); if (!kin) continue;
        const a = { ...kin.b, bow: kin.bow }, b = d.shape, n = slope(a, b.x, b.y), far = sd(a, b.x, b.y), at = [b.x - n[0] * far, b.y - n[1] * far], gap = sd(b, ...at), m = far > 0 && gap < bond && meniscus(a, b, at, n, gap, { rho: wetting(bond, Math.min(b.w, b.h)) }); if (m) put(key, { ...m, ten: 0, lim: 1e3 });
      }
      for (const d of late) {
        const host = this.bodies.get(d.el.tieTo), home = host && groups.get(host.el.dataset.bond || host), fade = d.el.dataset.fade === undefined ? 1 : +d.el.dataset.fade, r = Math.min(d.shape.w, d.shape.h), me = solid(d, d.shape);
        if (home && d.tied) {
          home.z = 1; home.list.push(me); if (d.join) home.list.push(d.join);
          const over = clamp((-d.gap - r * .95) / (r * .7), 0, 1) * fade; if (over > .01 && d.el.dataset.bead !== undefined) groups.set(d, { list: [{ ...me }], shade: 1, fade: ease(over), lift: 1.5, z: 2 });
        } else {
          const g = { list: [me], shade: 1, fade, lift: d.el.dataset.bead !== undefined ? 1.5 : 1, z: 2 }; groups.set(d, g);
          if (d.spikes && home) home.list.push(d.spikes);
        }
      }

      const pad = 44; let X0 = 1e9, Y0 = 1e9, X1 = -1e9, Y1 = -1e9;
      for (const g of groups.values()) {
        g.x0 = g.y0 = 1e9; g.x1 = g.y1 = -1e9; const reach = (x, y, m, n) => { g.x0 = Math.min(g.x0, x - m); g.x1 = Math.max(g.x1, x + m); g.y0 = Math.min(g.y0, y - n); g.y1 = Math.max(g.y1, y + n); };
        for (const q of g.list) { if (!q.neck) { const m = q.wave ? 1.24 : 1; reach(q.b.x, q.b.y, q.b.w * m, q.b.h * m); } else if (q.tip) reach(...q.tip, 2, 2); }
        g.pad = (g.shade ? pad * (g.lift > 1 ? 1.4 : 1) : 4);
        X0 = Math.min(X0, g.x0 - g.pad); Y0 = Math.min(Y0, g.y0 - g.pad); X1 = Math.max(X1, g.x1 + g.pad); Y1 = Math.max(Y1, g.y1 + g.pad);
      }
      if (!this.hasAttribute("data-wet")) this.setAttribute("data-wet", "");
      const c = this.canvas; this.groups = groups; if (X1 < X0) { c.width = c.height = 0; this.span = null; this.moving = live; return live; }
      const edge = (document.documentElement.clientWidth - this.box.left) / this.scale, far = Math.max(...[...groups.values()].map((g) => g.x1)); if (far <= edge) X1 = Math.min(X1, edge);
      const q = 24, want = [Math.floor(X0 / q) * q, Math.floor(Y0 / q) * q, X1 >= edge ? Math.floor(X1) : Math.ceil(X1 / q) * q, Math.ceil(Y1 / q) * q];
      if (live && this.span) { want[0] = Math.min(want[0], this.span[0]); want[1] = Math.min(want[1], this.span[1]); want[2] = Math.max(want[2], Math.min(this.span[2], far <= edge ? Math.floor(edge) : 1e9)); want[3] = Math.max(want[3], this.span[3]); }
      this.span = want; const w = Math.max(1, want[2] - want[0]), h = Math.max(1, want[3] - want[1]);
      const css = `left:${want[0]}px;top:${want[1]}px;width:${w}px;height:${h}px`; if (this.css !== css) c.style.cssText = this.css = css;
      this.paint(true);
      return (this.moving = live);
    }
    paint(fresh) {
      this.lit = false; if (!this.span || !this.groups || gl.isContextLost()) return;
      const [X0, Y0] = this.span, w = Math.max(1, this.span[2] - X0), h = Math.max(1, this.span[3] - Y0), k = this.scale; if (!fresh) this.box = this.getBoundingClientRect();
      const vw = innerWidth, vh = innerHeight, ox = this.box.left + X0 * k, oy = this.box.top + Y0 * k;
      if (!fresh && this.spot && Math.hypot(ox - this.spot[0], oy - this.spot[1]) < 1 && !this.live) return; this.spot = [ox, oy];
      let dpr = Math.min(devicePixelRatio || 1, 2) * clamp(this.scale, 1, 1.5); dpr = Math.min(dpr, Math.sqrt(6e6 / (w * h)), 4096 / w, 4096 / h);
      const c = this.canvas, cw = Math.max(1, Math.round(w * dpr)), ch = Math.max(1, Math.round(h * dpr));
      if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
      if (sheet.width < cw || sheet.height < ch) { sheet.width = Math.max(sheet.width, cw); sheet.height = Math.max(sheet.height, ch); }
      gl.viewport(0, sheet.height - ch, cw, ch); gl.scissor(0, sheet.height - ch, cw, ch); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      const lx = this.live ? look.x : 0, ly = this.live ? look.y : 0;
      gl.uniform2f(loc.uRes, w, h); gl.uniform1f(loc.uPx, 1 / dpr); gl.uniform1f(loc.uNight, this.night); gl.uniform1f(loc.uScale, k); gl.uniform2f(loc.uOff, ox, oy);
      gl.uniform3f(loc.uSun, vw * (.3 + .4 * this.hour) + lx * 70, -vh * .3 + ly * 50, vh); gl.uniform2f(loc.uPane, clamp(vw * .2, 130, 330), vh * .2);
      const B = new Float32Array(MAX * 4), P = new Float32Array(MAX * 4), K = new Float32Array(MAX * 4), G = new Float32Array(MAX * 4);
      const load = (g) => {
        let n = 0;
        for (const q of g.list) {
          if (n === MAX) { console.warn(`kockers-pool: в одной связке больше ${MAX} тел`); break; }
          if (q.neck) { B.set([q.c[0] - X0, q.c[1] - Y0, q.c[2] - X0, q.c[3] - Y0], n * 4); P.set([q.rho[0], 0, q.ten, q.tip ? -q.lim : Math.max(q.lim, 1)], n * 4); K.set([1, q.rho[1], ...q.run], n * 4); G.set(q.ang, n * 4); }
          else { if (Math.min(q.b.w, q.b.h) < .6) continue; B.set([q.b.x - X0, q.b.y - Y0, q.b.w, q.b.h], n * 4); P.set([q.b.r, q.lam, 0, 0], n * 4); K.set([0, q.bow, q.win, 0], n * 4); G.set(q.wave ? [...q.wave, 1] : [0, 0, 0, 0], n * 4); }
          n++;
        }
        if (!n) return false;
        gl.uniform4f(loc.uQuad, g.x0 - X0 - g.pad, g.y0 - Y0 - g.pad, g.x1 - X0 + g.pad, g.y1 - Y0 + g.pad);
        gl.uniform1i(loc.uN, n); gl.uniform4fv(loc.uB, B); gl.uniform4fv(loc.uP, P); gl.uniform4fv(loc.uF, K); gl.uniform4fv(loc.uG, G); gl.uniform1f(loc.uFade, g.fade); gl.uniform1f(loc.uLift, g.lift); return true;
      };
      const draw = (g, pass) => { if ((pass === 1 && !g.shade) || !load(g)) return; gl.uniform1i(loc.uPass, pass); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
      const all = [...this.groups.values()].sort((a, b) => a.z - b.z), rest = all.filter((g) => !g.z);
      for (const g of rest) draw(g, 1); for (const g of rest) draw(g, 2); for (const g of all) if (g.z) { draw(g, 1); draw(g, 2); }
      this.ctx.clearRect(0, 0, cw, ch); this.ctx.drawImage(sheet, 0, 0, cw, ch, 0, 0, cw, ch);
    }
  }
  customElements.define("kockers-pool", Pool);

  addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse" || calm.matches || ![...pools].some((p) => p.live && p.seen)) return; look.tx = e.clientX / innerWidth * 2 - 1; look.ty = e.clientY / innerHeight * 2 - 1; wake(); }, { passive: true });
  addEventListener("scroll", () => { let any = false; for (const p of pools) if (p.seen) any = p.lit = true; if (any) wake(); }, { passive: true, capture: true });
  plain.addEventListener("change", () => document.querySelectorAll("kockers-pool").forEach((p) => (plain.matches ? p.drain() : p.fill())));
  calm.addEventListener("change", () => pools.forEach((p) => p.wet()));
  const all = () => pools.forEach((p) => p.wet());
  new MutationObserver(all).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  new MutationObserver((list) => pools.forEach((p) => { if (list.some((m) => m.target.contains(p))) p.wet(); })).observe(document.documentElement, { attributes: true, subtree: true, attributeFilter: ["data-theme"] });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", all); addEventListener("resize", all);
  if (plain.matches || !document.querySelector("kockers-pool")) told();
  window.Decant = { pools, ready, active: () => raf !== 0, wake: () => pools.forEach((p) => p.wet()), loop: (f) => { jobs.add(f); wake(); }, halt: (f) => jobs.delete(f) };
})();
