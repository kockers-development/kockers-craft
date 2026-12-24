(function () {
  "use strict";
  if (!window.customElements || customElements.get("kockers-dust")) return;

  const TAU = Math.PI * 2;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const still = () => calm.matches;
  const forced = matchMedia("(forced-colors: active)");
  const SYSTEM = { accent: "Highlight", danger: "CanvasText", line: "GrayText" };
  const noise = (i) => {
    const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return v - Math.floor(v);
  };

  const all = new Set();
  const live = new Set();
  let raf = 0;
  let last = 0;
  function frame(now) {
    raf = 0;
    const dt = Math.max(0, Math.min((now - last) / 1000, 0.04));
    last = now;
    for (const d of live) if (!d.step(dt, now / 1000)) live.delete(d);
    if (live.size) raf = requestAnimationFrame(frame);
  }
  function start(d) {
    if (!live.size) last = performance.now();
    live.add(d);
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function cluster(x, y, radius, n, r, tone) {
    return Array.from({ length: n }, (_, i) => {
      const d = Math.sqrt((i + 0.5) / n) * radius;
      return { x: x + Math.cos(i * 2.39996) * d, y: y + Math.sin(i * 2.39996) * d, r, tone };
    });
  }
  function ring(x, y, radius, n, r, tone) {
    return Array.from({ length: n }, (_, i) => ({ x: x + Math.cos((i / n) * TAU) * radius, y: y + Math.sin((i / n) * TAU) * radius, r, tone }));
  }
  function line(ax, ay, bx, by, n, r, tone) {
    return Array.from({ length: n }, (_, i) => ({ x: ax + ((bx - ax) * i) / (n - 1), y: ay + ((by - ay) * i) / (n - 1), r, tone }));
  }
  const tick = (x, y, s, r, tone) => [...line(x - s, y + s * 0.05, x - s * 0.4, y + s * 0.65, 4, r, tone), ...line(x - s * 0.1, y + s * 0.35, x + s, y - s * 0.75, 6, r, tone)];
  const cross = (x, y, s, r, tone) => [...line(x - s, y - s, x + s, y + s, 5, r, tone), ...line(x + s, y - s, x - s, y + s, 5, r, tone)];

  const FIGURES = {
    arrow(w, h, tone) {
      const step = Math.min(h / 20, 5.4);
      const out = [];
      const top = h / 2 - step * 8;
      for (let row = 0; row < 9; row++) for (let col = -1; col <= 1; col++) out.push({ x: w / 2 + col * step, y: top + row * step, r: step * 0.4, tone });
      for (let row = 0; row < 8; row++) {
        const half = 7 - row;
        for (let col = -half; col <= half; col++) out.push({ x: w / 2 + col * step, y: top + (9 + row) * step, r: step * 0.4, tone });
      }
      return out;
    },
    search(w, h, tone) {
      const s = Math.min(w, h) / 100;
      const x = w / 2 - 8 * s;
      const y = h / 2 - 8 * s;
      const out = [...ring(x, y, 29 * s, 38, 1.9 * s, tone), ...ring(x, y, 23.5 * s, 30, 1.5 * s, tone)];
      for (let row = -1; row <= 1; row++) out.push(...line(x + 25 * s - row * 2.4 * s, y + 25 * s + row * 2.4 * s, x + 46 * s - row * 2.4 * s, y + 46 * s + row * 2.4 * s, 7, 1.9 * s, tone));
      return out;
    },
    inbox(w, h, tone) {
      const s = Math.min(w, h) / 100;
      const x = w / 2;
      const y = h / 2;
      const path = [[-36, 4], [-24, -26], [24, -26], [36, 4], [36, 28], [-36, 28], [-36, 4], [-14, 4], [-8, 13], [8, 13], [14, 4], [36, 4]];
      const out = [];
      for (let i = 1; i < path.length; i++) {
        const [ax, ay] = path[i - 1];
        const [bx, by] = path[i];
        const n = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / 4.6));
        out.push(...line(x + ax * s, y + ay * s, x + bx * s, y + by * s, n + 1, 1.8 * s, tone).slice(i === 1 ? 0 : 1));
      }
      return out;
    },
    check: (w, h, tone) => {
      const s = Math.min(w, h) / 100;
      const out = [];
      for (let row = -1; row <= 1; row++) {
        out.push(...line(w / 2 - 34 * s, h / 2 + (2 + row * 5) * s, w / 2 - 10 * s, h / 2 + (26 + row * 5) * s, 8, 1.9 * s, tone));
        out.push(...line(w / 2 - 6.5 * s, h / 2 + (22.5 + row * 5) * s, w / 2 + 34 * s, h / 2 + (-18 + row * 5) * s, 13, 1.9 * s, tone));
      }
      return out;
    },
  };

  const inset = (x, y, w, h) => h / 2 - Math.hypot(Math.max(0, Math.abs(x) - (w - h) / 2), y);
  function board(w, h) {
    const gap = 5;
    const lift = gap * 0.87;
    const cols = Math.floor((w - 8) / gap);
    const rows = Math.floor((h - 8) / lift);
    const left = (w - (cols - 0.5) * gap) / 2;
    const top = (h - (rows - 1) * lift) / 2;
    const out = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = left + col * gap + (row % 2 ? gap / 2 : 0);
        const y = top + row * lift;
        if (inset(x - w / 2, y - h / 2, w, h) >= 4) out.push({ key: `${row}:${col}`, x, y, r: 0.8, tone: "line" });
      }
    }
    return out;
  }
  function swell(x, y, spot, join) {
    const w = spot.r - spot.l;
    const px = x - spot.l - w / 2;
    const py = y - spot.y;
    const inside = Math.max(0, Math.min(1, (inset(px, py, w, spot.h) + 1) / 5));
    const away = Math.hypot(Math.max(0, Math.abs(px) - (w / 2 - spot.pad)), Math.max(0, Math.abs(py) - 7));
    return { r: 0.8 + inside * (1.6 + (join ? 0.6 * Math.max(0, 1 - away / 7) : 0)), tone: inside > 0.05 ? "dust-field" : "line" };
  }

  const glyphs = new Map();
  let pad;
  function glyph(ch, dots, family) {
    const id = `${ch}|${dots}|${family}`;
    if (glyphs.has(id)) return glyphs.get(id);
    const cell = 4;
    pad = pad || document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const font = `700 ${dots * cell}px ${family}`;
    pad.font = font;
    const m = pad.measureText(ch);
    const cols = Math.max(1, Math.ceil(m.width / cell));
    const up = Math.ceil(dots * 1.1);
    const rows = up + Math.ceil(dots * 0.35);
    pad.canvas.width = cols * cell;
    pad.canvas.height = rows * cell;
    pad.font = font;
    pad.fillText(ch, (cols * cell - m.width) / 2, up * cell);
    const px = pad.getImageData(0, 0, cols * cell, rows * cell).data;
    const cells = [];
    for (let gy = 0; gy < rows; gy++) {
      for (let gx = 0; gx < cols; gx++) {
        let sum = 0;
        for (let v = 0; v < cell; v++) for (let u = 0; u < cell; u++) sum += px[((gy * cell + v) * cols * cell + gx * cell + u) * 4 + 3];
        if (sum > 255 * cell * cell * 0.48) cells.push([gx, gy - up]);
      }
    }
    const out = { cols, cells };
    glyphs.set(id, out);
    return out;
  }

  function digitPoints(text, dots, step, family, places) {
    const chars = [...text];
    const wide = Math.max(..."0123456789".split("").map((c) => glyph(c, dots, family).cols));
    const cells = chars.map((c) => {
      const g = glyph(c, dots, family);
      return { g, cols: /\d/.test(c) ? wide : g.cols };
    });
    const used = cells.reduce((s, c) => s + c.cols, 0);
    const cols = Math.max(used, wide * places);
    const rows = Math.ceil(dots * 0.76);
    const points = [];
    let right = cols;
    for (let i = cells.length - 1; i >= 0; i--) {
      const { g, cols: own } = cells[i];
      const place = cells.length - 1 - i;
      const left = right - own + Math.floor((own - g.cols) / 2);
      for (const [gx, gy] of g.cells) points.push({ key: `${place}:${gx}:${gy}`, group: place, x: (left + gx + 0.5) * step, y: (rows + gy + 0.5) * step, r: step * 0.42, tone: "fg" });
      right -= own;
    }
    return { points, width: cols * step, height: (rows + 1) * step };
  }

  function match(alive, points) {
    const byKey = new Map(alive.map((p) => [p.key, p]));
    const used = new Set();
    const pairs = points.map((t, i) => {
      const p = byKey.get(t.key ?? i);
      if (!p || used.has(p) || p.group !== t.group) return null;
      used.add(p);
      return p;
    });
    const free = new Map();
    for (const p of alive) {
      if (used.has(p)) continue;
      if (!free.has(p.group)) free.set(p.group, []);
      free.get(p.group).push(p);
    }
    points.forEach((t, i) => {
      if (!pairs[i]) pairs[i] = free.get(t.group)?.shift() ?? null;
    });
    return { pairs, left: [...free.values()].flat() };
  }

  const isOn = (node) => node.getAttribute("aria-pressed") === "true" || node.getAttribute("aria-selected") === "true" || node.classList.contains("on");
  const ratio = (value, min, max) => (max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0);
  function track(w, h, at, inset, busy) {
    const n = Math.max(8, Math.round((w - inset * 2) / 10) + 1);
    const gap = (w - inset * 2) / (n - 1);
    return Array.from({ length: n }, (_, i) => {
      const full = at > 0 && i <= at * (n - 1) + 1e-6;
      const lift = busy ? Math.max(0, 1 - Math.abs(i - at * (n - 1)) / 3) : 0;
      return { key: `d${i}`, x: inset + i * gap, y: h / 2, r: full ? 3 + lift : 1.4, tone: full ? "accent" : "dim" };
    });
  }
  const flip = (d, points) => (getComputedStyle(d).direction === "rtl" ? points.map((p) => ({ ...p, x: d.w - p.x })) : points);
  function orbit(d, t, radius, r) {
    const n = d.items.length;
    d.items.forEach((p, i) => {
      const a = (i / n) * TAU * 0.82 + t * 5;
      p.tx = d.w / 2 + Math.cos(a) * radius;
      p.ty = d.h / 2 + Math.sin(a) * radius;
      p.tr = r * (0.45 + (i / n) * 0.8);
    });
  }

  function grain(r, g, b, light) {
    const lum = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
    return 0.2 + 0.32 * (light ? 1 - lum : lum);
  }
  function pixels(source, iw, ih, cols, rows) {
    if (!iw || !ih) return null;
    const small = document.createElement("canvas");
    small.width = cols;
    small.height = rows;
    const sk = small.getContext("2d", { willReadFrequently: true });
    const cw = Math.min(iw, ih * (cols / rows));
    const ch = cw * (rows / cols);
    try {
      sk.drawImage(source, (iw - cw) / 2, (ih - ch) / 2, cw, ch, 0, 0, cols, rows);
      return sk.getImageData(0, 0, cols, rows).data;
    } catch {
      return null;
    }
  }

  const KINDS = {
    switch: {
      host: ".t-tg", attrs: ["aria-checked"], stiffness: 260, damping: 24,
      points: (d) => (d.host.getAttribute("aria-checked") === "true"
        ? cluster(d.w - d.h / 2, d.h / 2, d.h * 0.3, 19, d.h * 0.05, "accent-ink")
        : cluster(d.h / 2, d.h / 2, d.h * 0.27, 19, d.h * 0.046, "dim")),
    },
    check: {
      host: ".t-choice", stiffness: 300, damping: 24, form: true,
      points(d) {
        const input = d.host.querySelector("input");
        if (!input) return [];
        const x = d.w / 2;
        const y = d.h / 2;
        if (!input.checked) return cluster(x, y, 1, 10, 0, "accent-ink");
        return input.type === "radio" ? cluster(x, y, d.w * 0.28, 10, d.w * 0.06, "accent-ink") : tick(x, y, d.w * 0.26, d.w * 0.075, "accent-ink");
      },
    },
    segment: {
      host: ".t-seg", attrs: ["aria-pressed", "aria-selected", "class"], subtree: true, children: true, stiffness: 125, damping: 22,
      setup(d) {
        d.known = new WeakSet();
        d.parts = new ResizeObserver(() => d.queue());
        d.watchers.push(d.parts);
      },
      width(d) {
        d.canvas.style.width = "0px";
        const w = d.host.scrollWidth;
        d.canvas.style.width = `${w}px`;
        return w;
      },
      points(d) {
        for (const n of d.host.children) {
          if (n === d || d.known.has(n)) continue;
          d.known.add(n);
          d.parts.observe(n);
        }
        const on = [...d.host.children].find((n) => n !== d && isOn(n));
        const left = on ? on.offsetLeft - (getComputedStyle(d).direction === "rtl" ? Math.min(0, d.clientWidth - d.w) : 0) : 0;
        d.goal = on ? { l: left, r: left + on.offsetWidth, y: on.offsetTop + on.offsetHeight / 2, h: on.offsetHeight, pad: parseFloat(getComputedStyle(on).paddingLeft) } : null;
        if (!d.goal) d.spot = null;
        else if (!d.spot || d.wide !== d.w || still()) d.spot = { ...d.goal, vl: 0, vr: 0 };
        else Object.assign(d.spot, { y: d.goal.y, h: d.goal.h, pad: d.goal.pad });
        d.wide = d.w;
        d.join = getComputedStyle(d).colorScheme === "light";
        return board(d.w, d.h).map((p) => (d.spot ? { ...p, ...swell(p.x, p.y, d.spot, d.join) } : p));
      },
      tick(d, dt) {
        const { spot, goal } = d;
        if (!spot) return false;
        const ahead = goal.l + goal.r > spot.l + spot.r;
        const parts = Math.max(1, Math.ceil(dt / 0.009));
        const h = dt / parts;
        for (let i = 0; i < parts; i++) {
          for (const [side, speed, k] of [["l", "vl", ahead ? 95 : 230], ["r", "vr", ahead ? 230 : 95]]) {
            spot[speed] += ((goal[side] - spot[side]) * k - spot[speed] * 1.9 * Math.sqrt(k)) * h;
            spot[side] += spot[speed] * h;
          }
        }
        const moving = Math.abs(goal.l - spot.l) + Math.abs(goal.r - spot.r) > 0.2 || Math.abs(spot.vl) + Math.abs(spot.vr) > 2;
        if (!moving) Object.assign(spot, { l: goal.l, r: goal.r, vl: 0, vr: 0 });
        for (const p of d.items) {
          const { r, tone } = swell(p.tx, p.ty, spot, d.join);
          p.r = r;
          p.tr = r;
          p.tone = tone;
        }
        return moving;
      },
    },
    progress: {
      host: '[role="progressbar"]', attrs: ["aria-valuenow", "aria-valuemax"], stiffness: 220, damping: 24,
      points(d) {
        const at = d.host.hasAttribute("aria-valuenow") ? ratio(+d.host.getAttribute("aria-valuenow"), +(d.host.getAttribute("aria-valuemin") ?? 0), +(d.host.getAttribute("aria-valuemax") ?? 100)) : 0;
        return flip(d, track(d.w, d.h, at, 5, at > 0 && at < 1));
      },
      loop: (d) => (d.host.hasAttribute("aria-valuenow") ? null : (t) => {
        d.items.forEach((p, i) => {
          const wave = Math.max(0, Math.sin(t * 4 - i * 0.35));
          p.tr = 1.4 + wave * 2.2;
          p.tone = wave > 0.2 ? "accent" : "dim";
        });
      }),
    },
    slider: {
      host: ".t-slider", stiffness: 420, damping: 34, form: true,
      points(d) {
        const input = d.host.querySelector("input");
        if (!input) return [];
        const at = ratio(+input.value, +(input.min || 0), +(input.max || 100));
        const x = 12 + at * (d.w - 24);
        const tone = input.disabled ? "dim" : "fg";
        return flip(d, [...track(d.w, d.h, at, 12), ...cluster(x, d.h / 2, 9, 24, 1.6, tone).map((p, i) => ({ ...p, key: `t${i}` }))]);
      },
    },
    state: {
      host: ".t-btn", attrs: ["data-state"], stiffness: 260, damping: 24,
      setup: (d, on) => on(d.host, "transitionend", () => {
        d.palette = null;
        start(d);
      }),
      points(d) {
        const x = d.w / 2;
        const y = d.h / 2;
        const state = d.host.dataset.state;
        if (state === "busy") return ring(x, y, 7, 10, 1.6, "ink");
        if (state === "done") return tick(x, y, 6.5, 1.7, "ink");
        if (state === "fail") return cross(x, y, 5, 1.6, "ink");
        return cluster(x, y, 7.5, 10, 1.25, "ink");
      },
      loop: (d) => (d.host.dataset.state === "busy" ? (t) => orbit(d, t, 7, 1.6) : null),
    },
    loader: {
      stiffness: 260, damping: 24,
      points: (d) => ring(d.w / 2, d.h / 2, d.w * 0.36, 9, d.w * 0.055, d.getAttribute("tone") || "accent"),
      loop: (d) => (t) => orbit(d, t, d.w * 0.36, d.w * 0.055),
    },
    status: {
      stiffness: 200, damping: 22,
      points(d) {
        const tone = d.getAttribute("tone") || "ok";
        const [n, r] = { ok: [14, 1.35], accent: [9, 1.5], danger: [5, 1.5] }[tone] ?? [4, 1.1];
        return cluster(d.w / 2, d.h / 2, d.w * 0.38, n, r, tone);
      },
    },
    digits: {
      stiffness: 190, damping: 22,
      prepare(d) {
        const size = Number(d.getAttribute("size")) || 48;
        const step = size / 13;
        d.cache = digitPoints(d.getAttribute("value") ?? "", 13, step, d.font(), Number(d.getAttribute("places")) || 1);
        d.style.width = `${d.cache.width}px`;
        d.style.height = `${d.cache.height}px`;
      },
      points: (d) => d.cache.points,
    },
    word: {
      stiffness: 46, damping: 9.5, pointer: true, gather: 700,
      points(d) {
        const chars = [...(d.getAttribute("value") ?? "")];
        const dots = 22;
        const list = chars.map((c) => glyph(c, dots, d.font()));
        const cols = list.reduce((s, g) => s + g.cols, 0);
        const ys = list.flatMap((g) => g.cells.map((c) => c[1]));
        if (!ys.length) return [];
        const top = Math.min(...ys);
        const rows = Math.max(...ys) - top + 1;
        const step = Math.min(d.w / cols, d.h / rows);
        const out = [];
        let left = 0;
        for (const g of list) {
          for (const [gx, gy] of g.cells) out.push({ x: (left + gx + 0.5) * step, y: (d.h - rows * step) / 2 + (gy - top + 0.5) * step });
          left += g.cols;
        }
        const order = out.map((p, i) => [noise(i), p]).sort((a, b) => a[0] - b[0]);
        return order.map(([, p], i) => {
          const r = step * (0.3 + (i % 5) * 0.035);
          const tone = i % 9 ? "fg" : "accent";
          if (d.formed) return { ...p, r, tone };
          const u = Math.sqrt(noise(i + 7));
          const a = u * 5 + (i % 2) * Math.PI + (noise(i + 3) - 0.5) * 0.9;
          return { x: d.w / 2 + Math.cos(a) * u * d.w * 0.44, y: d.h / 2 + Math.sin(a) * u * d.h * 0.48, r: r * 0.8, tone };
        });
      },
    },
    figure: {
      stiffness: 90, damping: 15, gather: 120,
      setup(d, on) {
        d.zone = d.closest(".t-dropzone");
        if (!d.zone) return;
        for (const type of ["pointerenter", "pointerleave", "focusin", "focusout"]) on(d.zone, type, () => d.sync());
        d.watch(d.zone, ["class"]);
      },
      points(d) {
        const shape = (FIGURES[d.getAttribute("figure")] ?? FIGURES.inbox)(d.w, d.h, "accent");
        const formed = d.zone ? d.zone.matches(".over, :hover, :focus-within") || matchMedia("(hover: none)").matches : d.formed;
        if (formed) return shape;
        return shape.map((_, i) => ({ x: 6 + noise(i) * (d.w - 12), y: 6 + noise(i + 500) * (d.h - 12), r: 1 + (i % 3) * 0.5, tone: i % 5 ? "dim" : "accent" }));
      },
    },
    raster: {
      host: ".t-shot", attrs: ["aria-pressed"], stiffness: 0, damping: 0,
      setup(d) {
        for (const type of ["load", "error"]) {
          d.host.addEventListener(type, () => {
            d.sample = null;
            d.sync();
          }, { capture: true, signal: d.off.signal });
        }
      },
      points(d) {
        const img = d.host.querySelector("img");
        d.gap = d.w / 25;
        const rows = Math.max(1, Math.round(d.h / d.gap));
        if (d.rows !== rows) d.sample = null;
        d.rows = rows;
        d.sample ??= img?.complete ? pixels(img, img.naturalWidth, img.naturalHeight, 25, rows) : null;
        d.toggleAttribute("data-ready", Boolean(d.sample));
        d.goal = d.host.getAttribute("aria-pressed") === "true" ? 1 : 0;
        if (still()) d.mix = d.goal;
        d.mix ??= d.goal;
        return [];
      },
      tick(d, dt) {
        const rest = d.goal - d.mix;
        d.mix = Math.abs(rest) < 0.01 ? d.goal : d.mix + rest * (1 - Math.exp(-dt * 14));
        return d.mix !== d.goal;
      },
      paint(d, ctx) {
        if (!d.sample || !d.mix) return;
        d.light = getComputedStyle(d).colorScheme === "light";
        ctx.fillStyle = d.color("raised");
        ctx.fillRect(0, 0, d.w, d.h);
        for (let i = 0; i < d.rows * 25; i++) {
          const [r, g, b] = d.sample.subarray(i * 4, i * 4 + 3);
          ctx.fillStyle = `rgb(${r},${g},${b})`;
          ctx.beginPath();
          ctx.arc(((i % 25) + 0.5) * d.gap, (Math.floor(i / 25) + 0.5) * (d.h / d.rows), d.gap * (0.74 * (1 - d.mix) + grain(r, g, b, d.light) * d.mix), 0, TAU);
          ctx.fill();
        }
      },
    },
    units: {
      host: ".t-units", attrs: ["data-value", "data-tone"], subtree: true, children: true, stiffness: 120, damping: 17,
      prepare(d) {
        d.rows = [...d.host.querySelectorAll("[data-value]")].map((row, i) => ({ row, key: row.dataset.key ?? i, n: Math.max(0, Math.round(+row.dataset.value || 0)), box: row.querySelector(".dots") }));
        const per = Math.max(10, Math.floor((d.rows[0]?.box.clientWidth ?? 0) / 100) * 10);
        for (const r of d.rows) r.box.style.height = `${Math.max(1, Math.ceil(r.n / per)) * 10}px`;
        d.per = per;
        const list = d.host.querySelector("ul");
        const next = list?.offsetHeight ?? 0;
        const width = d.host.clientWidth;
        const from = d.grow ? d.host.offsetHeight : d.tall;
        if (Math.abs(d.wide - width) < 24 && from && next !== d.tall && !still()) {
          d.grow?.cancel();
          const grow = d.host.animate([{ height: `${from}px`, overflow: "clip" }, { height: `${next}px`, overflow: "clip" }], { duration: 360, easing: "cubic-bezier(0.2, 0, 0, 1)" });
          d.grow = grow;
          d.room = Math.max(from, next);
          grow.onfinish = () => {
            d.grow = null;
            d.room = 0;
            d.fit();
          };
        }
        d.tall = next;
        d.wide = width;
      },
      height: (d) => d.room || d.tall,
      points(d) {
        const root = d.getBoundingClientRect();
        const zoom = root.width / d.clientWidth || 1;
        const rtl = getComputedStyle(d).direction === "rtl";
        return d.rows.flatMap(({ row, key, n, box }) => {
          const at = box.getBoundingClientRect();
          return Array.from({ length: n }, (_, i) => ({ key: `${key}:${i}`, x: rtl ? (at.right - root.left) / zoom - (i % d.per) * 10 - 4 : (at.left - root.left) / zoom + (i % d.per) * 10 + 4, y: (at.top - root.top) / zoom + Math.floor(i / d.per) * 10 + 5, r: 3.5, tone: `dust-${row.dataset.tone || 1}` }));
        });
      },
    },
  };

  const owners = new WeakMap();
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const d = owners.get(e.target);
      d.shown = e.isIntersecting;
      if (e.isIntersecting) d.appear();
    }
  });
  const sized = new ResizeObserver((entries) => {
    for (const e of entries) e.target.fit();
  });

  class KockersDust extends HTMLElement {
    static observedAttributes = ["kind", "value", "size", "places", "figure", "tone"];

    constructor() {
      super();
      this.items = [];
      this.shown = true;
      const root = this.attachShadow({ mode: "open" });
      root.innerHTML = "<style>:host{display:block}canvas{display:block;width:100%;height:100%}</style><canvas></canvas>";
      this.canvas = root.lastChild;
      this.ctx = this.canvas.getContext("2d");
    }

    connectedCallback() {
      this.setAttribute("aria-hidden", "true");
      this.off = new AbortController();
      this.watchers = [];
      const kind = KINDS[this.getAttribute("kind")];
      this.spec = kind;
      this.host = kind?.host ? this.closest(kind.host) : this;
      if (!kind || !this.host) return;
      const on = (node, type, run) => node.addEventListener(type, run, { signal: this.off.signal, passive: true });
      if (kind.attrs) this.watch(this.host, kind.attrs, kind);
      if (kind.form) {
        for (const type of ["input", "change"]) on(document, type, () => this.sync());
        on(document, "reset", () => setTimeout(() => this.sync()));
        this.watch(this.host, ["min", "max", "disabled", "checked", "value"], { subtree: true, children: true });
      }
      if (kind.pointer) {
        const zone = this.parentElement;
        on(zone, "pointermove", (e) => {
          const r = this.getBoundingClientRect();
          this.mouse = { x: e.clientX - r.left, y: e.clientY - r.top };
          if (!still()) start(this);
        });
        on(zone, "pointerleave", () => {
          this.mouse = null;
          start(this);
        });
      }
      kind.setup?.(this, on);
      this.formed = !kind.gather || still();
      all.add(this);
      this.sync(true);
      if (kind === KINDS.digits || kind === KINDS.word) {
        document.fonts?.load(`700 16px ${this.font()}`, "Аa1").then((faces) => {
          if (!faces.length || !this.isConnected) return;
          glyphs.clear();
          this.sync(true);
        }, () => {});
      }
      this.area = kind.width ? this.host : this;
      owners.set(this.area, this);
      seen.observe(this.area);
      sized.observe(this);
    }

    disconnectedCallback() {
      this.off?.abort();
      for (const w of this.watchers ?? []) w.disconnect();
      clearTimeout(this.timer);
      this.timer = 0;
      if (this.area) seen.unobserve(this.area);
      this.mouse = null;
      sized.unobserve(this);
      all.delete(this);
      live.delete(this);
      this.ready = false;
      this.items = [];
    }

    attributeChangedCallback(name, before, after) {
      if (!this.isConnected || before === after || !this.spec) return;
      if (name === "kind") {
        this.disconnectedCallback();
        this.connectedCallback();
      } else this.queue();
    }

    watch(node, attributeFilter, opts = {}) {
      const w = new MutationObserver((list) => {
        if (list.some((m) => m.target !== this && ![...m.addedNodes, ...m.removedNodes].includes(this))) this.queue();
      });
      w.observe(node, { attributes: true, attributeFilter, subtree: Boolean(opts.subtree), childList: Boolean(opts.children) });
      this.watchers.push(w);
    }

    queue() {
      if (this.queued) return;
      this.queued = true;
      queueMicrotask(() => {
        this.queued = false;
        if (this.isConnected) this.sync();
      });
    }

    font() {
      return getComputedStyle(this).fontFamily;
    }

    measure() {
      const w = this.spec.width?.(this) || this.clientWidth;
      const h = this.spec.height?.(this) || this.clientHeight;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      if (w === this.w && h === this.h && dpr === this.dpr) return false;
      Object.assign(this, { w, h, dpr });
      if (this.spec.height) this.canvas.style.height = `${h}px`;
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
      return true;
    }

    fit() {
      if (!this.spec || !this.host) return;
      this.spec.prepare?.(this);
      const { w, ready } = this;
      if (!this.measure() && ready) return;
      this.ready = true;
      this.sync(!ready || (w !== this.w && !live.has(this)));
      this.draw();
    }

    appear() {
      if (this.spec?.gather && !this.formed && !this.timer) {
        this.timer = setTimeout(() => {
          this.formed = true;
          this.sync();
        }, this.spec.gather);
      }
      start(this);
    }

    sync(instant = false) {
      if (!this.spec || !this.host) return;
      this.palette = null;
      this.spec.prepare?.(this);
      const resized = this.measure();
      if (!this.w || !this.h) return;
      this.loop = still() ? null : (this.spec.loop?.(this) ?? null);
      this.apply(this.spec.points(this), instant || still() || !this.items.length);
      if (instant || resized) this.draw();
      start(this);
    }

    apply(points, instant) {
      const alive = this.items.filter((p) => !p.gone);
      const { pairs, left } = match(alive, points);
      const crowd = new Map();
      for (const p of alive) crowd.set(p.group, [...(crowd.get(p.group) ?? []), p]);
      const next = points.map((t, i) => {
        let p = pairs[i];
        if (!p) {
          const near = crowd.get(t.group);
          const from = near ? near[Math.floor(noise(i) * near.length)] : t;
          p = { x: from.x, y: from.y, vx: 0, vy: 0, r: 0, a: 0, k: 0.65 + noise(i + 11) * 0.8 };
        }
        p.key = t.key ?? i;
        p.group = t.group;
        p.tone = t.tone;
        p.tx = t.x;
        p.ty = t.y;
        p.tr = t.r;
        p.ta = 1;
        if (instant) Object.assign(p, { x: t.x, y: t.y, r: t.r, a: 1, vx: 0, vy: 0 });
        return p;
      });
      if (instant) {
        this.items = next;
        return;
      }
      left.forEach((p, i) => {
        p.gone = true;
        p.ta = 0;
        p.tr = 0;
        p.tx = p.x + (noise(i) - 0.5) * 24;
        p.ty = p.y - noise(i + 5) * 24;
      });
      this.items = [...next, ...left, ...this.items.filter((p) => p.gone && !left.includes(p))];
    }

    step(dt, now) {
      if (!this.w || !this.shown || !this.isConnected) return false;
      this.loop?.(now);
      const { stiffness, damping } = this.spec;
      const parts = Math.max(1, Math.ceil(dt / 0.009));
      const h = dt / parts;
      const m = still() ? null : this.mouse;
      let moving = Boolean(this.loop) || Boolean(this.spec.tick?.(this, dt));
      for (const p of this.items) {
        const k = stiffness * p.k;
        const c = damping * Math.sqrt(p.k);
        for (let s = 0; s < parts; s++) {
          let ax = (p.tx - p.x) * k - p.vx * c;
          let ay = (p.ty - p.y) * k - p.vy * c;
          if (m) {
            const dx = p.x - m.x;
            const dy = p.y - m.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < 7000) {
              const f = ((1 - d2 / 7000) * 810) / Math.sqrt(d2 + 40);
              ax += dx * f;
              ay += dy * f;
            }
          }
          p.vx += ax * h;
          p.vy += ay * h;
          p.x += p.vx * h;
          p.y += p.vy * h;
        }
        const ease = 1 - Math.exp(-dt * 14);
        p.r += (p.tr - p.r) * ease;
        p.a += (p.ta - p.a) * ease;
        if (Math.abs(p.vx) + Math.abs(p.vy) > 1.5 || (!m && Math.abs(p.tx - p.x) + Math.abs(p.ty - p.y) > 0.2) || Math.abs(p.tr - p.r) > 0.03 || Math.abs(p.ta - p.a) > 0.02) moving = true;
      }
      this.items = this.items.filter((p) => !p.gone || p.a > 0.02);
      if (!moving) for (const p of this.items) Object.assign(p, m ? {} : { x: p.tx, y: p.ty }, { r: p.tr, a: p.ta, vx: 0, vy: 0 });
      this.draw();
      return moving;
    }

    color(tone) {
      if (forced.matches) return SYSTEM[tone] ?? "CanvasText";
      this.palette = this.palette ?? { css: getComputedStyle(this) };
      return (this.palette[tone] ??= tone === "ink" ? this.palette.css.color : this.palette.css.getPropertyValue(`--${tone}`).trim());
    }

    draw() {
      const { ctx } = this;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, this.w, this.h);
      if (this.spec.paint) return this.spec.paint(this, ctx);
      let tone;
      for (const p of this.items) {
        if (p.r < 0.1 || p.a < 0.02) continue;
        if (p.tone !== tone) {
          tone = p.tone;
          ctx.fillStyle = this.color(tone);
        }
        ctx.globalAlpha = Math.min(1, p.a);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  function refresh() {
    for (const d of all) d.sync();
  }
  new MutationObserver(refresh).observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] });
  new MutationObserver(refresh).observe(document.documentElement, { attributes: true, subtree: true, attributeFilter: ["data-theme"] });
  matchMedia("(prefers-color-scheme: light)").addEventListener("change", refresh);
  forced.addEventListener("change", refresh);
  calm.addEventListener("change", () => all.forEach((d) => d.sync(true)));

  function shatter(target, back) {
    const img = target.matches("img, canvas") ? target : target.querySelector("img, canvas");
    const box = img?.getBoundingClientRect();
    const iw = img?.naturalWidth || img?.width;
    const ih = img?.naturalHeight || img?.height;
    if (still() || !box?.width || !box.height || !iw || !ih) return Promise.resolve();
    const raster = back ? null : target.querySelector('kockers-dust[kind="raster"]');
    const dotted = raster?.sample && raster.mix > 0.5;
    const cols = dotted ? 25 : 44;
    const cell = box.width / cols;
    const rows = Math.max(1, Math.round(box.height / cell));
    const px = dotted && raster.rows === rows ? raster.sample : pixels(img, iw, ih, cols, rows);
    if (!px) return Promise.resolve();
    const round = Math.max(parseFloat(getComputedStyle(img).borderTopLeftRadius) || 0, parseFloat(getComputedStyle(img.parentElement).borderTopLeftRadius) || 0);
    const bleed = 90;
    const bits = [];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const bx = (x + 0.5) * cell;
        const by = (y + 0.5) * cell;
        const ox = Math.max(0, round - bx, bx - (box.width - round));
        const oy = Math.max(0, round - by, by - (box.height - round));
        if (Math.hypot(ox, oy) > round && round > 0) continue;
        const i = y * cols + x;
        if (px[i * 4 + 3] < 8) continue;
        const size = dotted ? cell * 2 * grain(px[i * 4], px[i * 4 + 1], px[i * 4 + 2], raster.light) : 0;
        bits.push({ size, o: px[i * 4 + 3] / 255, x: bleed + bx, y: bleed + by, c: `rgb(${px[i * 4]},${px[i * 4 + 1]},${px[i * 4 + 2]})`, late: (x / cols) * 0.45 + noise(i) * 0.15, dx: 30 + noise(i + 1) * 70, dy: noise(i + 2) * 70 - 70, s: noise(i + 3) * 6 });
      }
    }
    const root = target.closest("dialog") ?? document.body;
    const canvas = document.createElement("canvas");
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = box.width + bleed * 2;
    const h = box.height + bleed * 2;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.setAttribute("aria-hidden", "true");
    Object.assign(canvas.style, { position: "fixed", left: `${box.left - bleed}px`, top: `${box.top - bleed}px`, width: `${w}px`, height: `${h}px`, pointerEvents: "none", zIndex: "var(--z-menu)" });
    root.append(canvas);
    const c = canvas.getContext("2d");
    const from = [scrollX, scrollY];
    const paint = (t) => {
      const u = back ? 1 - t : t;
      canvas.style.translate = `${from[0] - scrollX}px ${from[1] - scrollY}px`;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, w, h);
      for (const b of bits) {
        const k = Math.max(0, Math.min(1, (u - b.late) / 0.4));
        if (k >= 1) continue;
        c.globalAlpha = (1 - k * k) * b.o;
        c.fillStyle = b.c;
        const size = b.size ? b.size * (1 - k * 0.3) : cell * (1.06 - k * 0.55);
        if (k === 0 && !b.size) c.fillRect(b.x - size / 2, b.y - size / 2, size, size);
        else {
          c.beginPath();
          c.arc(b.x + b.dx * k * k, b.y + b.dy * k * k + Math.sin(k * 5 + b.s) * 5 * k, size / 2, 0, TAU);
          c.fill();
        }
      }
    };
    paint(0);
    return new Promise((done) => {
      const begin = performance.now();
      const tickFrame = (now) => {
        const t = Math.max(0, Math.min(1, (now - begin) / 760));
        paint(t);
        if (t < 1 && canvas.isConnected) requestAnimationFrame(tickFrame);
        else {
          canvas.remove();
          done();
        }
      };
      requestAnimationFrame(tickFrame);
    });
  }

  const veils = new WeakMap();
  function gather(target) {
    const flight = shatter(target, true);
    const held = veils.get(target) ?? { count: 0, before: target.style.opacity };
    held.count += 1;
    veils.set(target, held);
    target.style.opacity = "0";
    return flight.finally(() => {
      held.count -= 1;
      if (held.count) return;
      veils.delete(target);
      target.style.opacity = held.before;
    });
  }

  async function run(button, work, hold = 1800) {
    if (button.dataset.state === "busy") return undefined;
    clearTimeout(button.dustTimer);
    button.dataset.state = "busy";
    button.setAttribute("aria-disabled", "true");
    try {
      const result = await work();
      button.dataset.state = "done";
      button.dustTimer = setTimeout(() => (button.dataset.state = "idle"), hold);
      return result;
    } catch (error) {
      button.dataset.state = "fail";
      throw error;
    } finally {
      button.removeAttribute("aria-disabled");
    }
  }

  customElements.define("kockers-dust", KockersDust);
  window.Kockers = window.Kockers ?? {};
  window.Kockers.dust = { scatter: (target) => shatter(target, false), gather, run, refresh, active: () => live.size, figures: FIGURES, board, swell, match };
})();
