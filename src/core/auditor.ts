import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { StyleDefinition } from "./types.js";

export type AuditTheme = "dark" | "light";

export interface AuditViewport {
  width: number;
  height: number;
}

export type AuditStyle = Pick<StyleDefinition, "id" | "tokensJson">;

export interface AuditOptions {
  url: string;
  style?: AuditStyle;
  outDir?: string;
  browserPath?: string;
  viewports?: AuditViewport[];
  themes?: AuditTheme[];
  timeoutMs?: number;
  seed?: string;
  clicks?: string[];
}

export interface AuditIssue {
  ruleId: string;
  severity: "error" | "warning";
  selector: string;
  fact: string;
  fix: string;
  contexts: string[];
}

export interface AuditResult {
  url: string;
  browser: string;
  issues: AuditIssue[];
  summary: { errors: number; warnings: number };
  screenshots: string[];
  style?: { id: string; skipped: string[] };
}

export const AUDIT_CONTROLS = { button: "кнопок", field: "полей", chip: "чипов" } as const;
type AuditControl = keyof typeof AUDIT_CONTROLS;

export type AuditMeasures = Record<AuditControl, { sizes: number[]; radii: number[] }> & { styleId?: string; font?: string };

const SOFT_MINIMAL: AuditMeasures = {
  font: "Kockers",
  button: { sizes: [32, 40, 48], radii: [999] },
  field: { sizes: [44], radii: [999] },
  chip: { sizes: [22, 28], radii: [] },
};

export function auditMeasures(style?: AuditStyle): AuditMeasures {
  if (!style || style.id === "kockers-soft-minimal") return SOFT_MINIMAL;
  const { size, radius, type } = style.tokensJson as {
    size?: { tokens?: { value: string; audit?: string[] }[] };
    radius?: { tokens?: { value: string; audit?: string[] }[] };
    type?: { families?: { sans?: string } };
  };
  const pick = (control: AuditControl) => {
    const values = (family: typeof size) => (family?.tokens ?? []).filter((t) => t.audit?.includes(control)).map((t) => parseFloat(t.value)).sort((a, b) => a - b);
    return { sizes: values(size), radii: values(radius) };
  };
  const font = type?.families?.sans?.split(",")[0].replace(/["']/g, "").trim();
  return { styleId: style.id, ...(font ? { font } : {}), button: pick("button"), field: pick("field"), chip: pick("chip") };
}

function skippedChecks(m: AuditMeasures): string[] {
  const names = Object.entries(AUDIT_CONTROLS) as [AuditControl, string][];
  return [
    ...(m.font ? [] : ["шрифт"]),
    ...names.filter(([k]) => !m[k].sizes.length).map(([, name]) => `высота ${name}`),
    ...names.filter(([k]) => k !== "chip" && !m[k].radii.length).map(([, name]) => `скругление ${name}`),
    "начертание чипов",
    "размер иконок",
    "рамки полей",
    "рамки и тени карточек",
    "контраст над снимками, холстом и градиентом",
  ];
}

export const AUDIT_VIEWPORTS: AuditViewport[] = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];

const clickStep = (selector: string) => `(async () => {
  const el = document.querySelector(${JSON.stringify(selector)});
  if (!el) return { missing: true, over: 0 };
  el.scrollIntoView({ block: "center" });
  el.click();
  let over = 0;
  const end = performance.now() + 700;
  while (performance.now() < end) {
    const d = document.documentElement;
    over = Math.max(over, d.scrollWidth - d.clientWidth);
    await new Promise((r) => { requestAnimationFrame(r); setTimeout(r, 40); });
  }
  await new Promise((r) => setTimeout(r, 200));
  return { missing: false, over };
})()`;

const PAGE_AUDIT = String.raw`(async (M) => {
  const styled = Boolean(M.styleId);
  const fix = (soft, other) => styled ? other : soft;
  const out = [];
  const add = (ruleId, severity, el, fact, fix) => out.push({ ruleId, severity, selector: typeof el === "string" ? el : sel(el), fact, fix });
  const sel = (el) => {
    const parts = [];
    for (let n = el, depth = 0; n && n.nodeType === 1 && depth < 4; n = n.parentElement, depth++) {
      if (n.id) { parts.unshift("#" + CSS.escape(n.id)); break; }
      let p = n.tagName.toLowerCase();
      const cls = [...n.classList].filter((c) => !c.startsWith("is-")).slice(0, 2);
      if (cls.length) p += "." + cls.map((c) => CSS.escape(c)).join(".");
      const sibs = n.parentElement ? [...n.parentElement.children].filter((s) => s.tagName === n.tagName) : [];
      if (sibs.length > 1) p += ":nth-of-type(" + (sibs.indexOf(n) + 1) + ")";
      parts.unshift(p);
      if (n.tagName === "BODY") break;
    }
    return parts.join(" > ");
  };
  const cs = (el) => getComputedStyle(el);
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = cs(el);
    return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0.01 && !el.closest("[aria-hidden=true],[hidden],[inert]");
  };
  const all = (q) => [...document.querySelectorAll(q)].filter(visible);
  const px = (v) => parseFloat(v) || 0;
  const near = (v, set, tol) => set.some((t) => Math.abs(v - t) <= tol);
  const ignored = (el) => el.closest("[data-audit-ignore]");
  const ink = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
  const rgba = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) {
      ink.clearRect(0, 0, 1, 1);
      ink.fillStyle = "transparent";
      ink.fillStyle = c;
      ink.fillRect(0, 0, 1, 1);
      const d = ink.getImageData(0, 0, 1, 1).data;
      return [d[0], d[1], d[2], d[3] / 255];
    }
    const p = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number);
    return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
  };
  const lum = ([r, g, b]) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const image = (s) => /^0(px|%)?( |$)/.test(s.backgroundSize) ? "none" : s.backgroundImage;
  const solid = (s) => {
    const flat = /^(auto|100%( 100%)?)$/.test(s.backgroundSize) && s.backgroundImage.match(/^linear-gradient\((\w+\([^()]*\)), \1\)$/);
    return rgba(flat ? flat[1] : s.backgroundColor);
  };
  const bgOf = (el) => {
    for (let n = el; n; n = n.parentElement) {
      const c = solid(cs(n));
      if (c[3] > 0.5) return c;
      if (image(cs(n)) !== "none") return null;
    }
    return rgba(cs(document.documentElement).backgroundColor)[3] > 0.5 ? rgba(cs(document.documentElement).backgroundColor) : [255, 255, 255, 1];
  };
  const ownText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const lineRects = (el, own) => {
    const rects = [];
    const range = document.createRange();
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const host = w.currentNode.parentElement;
      if (!w.currentNode.textContent.trim() || !visible(host) || (own && host !== el)) continue;
      range.selectNodeContents(w.currentNode);
      const line = px(cs(host).lineHeight);
      for (const r of range.getClientRects()) {
        const trim = line ? Math.max(0, (r.height - line) / 2) : 0;
        rects.push({ x: r.left + Math.min(r.width / 2, 6), top: r.top + trim, bottom: r.bottom - trim });
      }
    }
    return rects;
  };
  const bare = (s) => rgba(s.backgroundColor)[3] < 0.05 && s.backgroundImage === "none" && s.boxShadow === "none" && !(px(s.borderTopWidth) > 0 && s.borderTopStyle !== "none" && rgba(s.borderTopColor)[3] > 0.05);
  const opacityOf = (n, el) => {
    let value = 1;
    for (; n && !(el && n.contains(el)); n = n.parentElement) value *= Number(cs(n).opacity);
    return value;
  };
  const stacks = (n) => {
    const s = cs(n);
    return n === document.documentElement || s.isolation === "isolate" || /fixed|sticky/.test(s.position) || (s.zIndex !== "auto" && (s.position !== "static" || /flex|grid/.test(cs(n.parentElement).display)))
      || [s.transform, s.translate, s.rotate, s.scale, s.filter, s.backdropFilter, s.clipPath, s.perspective].some((v) => v && v !== "none") || Number(s.opacity) < 1 || s.mixBlendMode !== "normal" || /paint|layout|strict|content/.test(s.contain) || /transform|opacity|filter/.test(s.willChange);
  };
  const buried = (n) => {
    for (let k = n; k && !stacks(k); k = k.parentElement) if (rgba(cs(k).backgroundColor)[3] > 0.5 || cs(k).backgroundImage !== "none") return true;
    return false;
  };
  const painted = (n, el, x, y) => {
    for (const side of ["::after", "::before"]) {
      const s = getComputedStyle(n, side);
      if (s.content === "none" || s.content === "normal" || s.position !== "absolute" || s.display === "none" || s.visibility !== "visible" || Number(s.opacity) < 0.5 || s.clipPath !== "none" || s.scale.split(" ").includes("0")) continue;
      const c = rgba(s.backgroundColor);
      if (c[3] <= 0.5) continue;
      const below = Number(s.zIndex) < 0;
      if (below && buried(n)) continue;
      let raised = below;
      for (let k = el; !raised && k && k !== n; k = k.parentElement) raised = cs(k).position !== "static";
      if (!raised) continue;
      let box = n;
      while (box.parentElement && cs(box).position === "static" && cs(box).transform === "none") box = box.parentElement;
      const b = box.getBoundingClientRect();
      const [ox, oy] = s.transformOrigin.split(" ").map(px);
      const left = b.left + px(cs(box).borderLeftWidth) + px(s.left) + px(s.marginLeft);
      const top = b.top + px(cs(box).borderTopWidth) + px(s.top) + px(s.marginTop);
      const at = new DOMMatrix(s.transform === "none" ? "" : s.transform).inverse().transformPoint({ x: x - left - ox, y: y - top - oy });
      const grow = s.boxSizing === "border-box" ? 0 : 1;
      const w = px(s.width) + grow * (px(s.paddingLeft) + px(s.paddingRight) + px(s.borderLeftWidth) + px(s.borderRightWidth));
      const h = px(s.height) + grow * (px(s.paddingTop) + px(s.paddingBottom) + px(s.borderTopWidth) + px(s.borderBottomWidth));
      if (at.x >= -ox && at.x <= w - ox && at.y >= -oy && at.y <= h - oy) return c;
    }
    return null;
  };
  let movedAt = -Infinity;
  const layerUnder = (el) => {
    if (opacityOf(el) < 0.1) return null;
    let line;
    const stackAt = () => {
      [line] = lineRects(el, true);
      const stack = line ? document.elementsFromPoint(line.x, (line.top + line.bottom) / 2) : [];
      return stack.includes(el) ? stack.slice(stack.indexOf(el)) : [];
    };
    let stack = stackAt();
    if (!stack.length && M.roam) {
      el.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
      movedAt = performance.now();
      stack = stackAt();
    }
    for (const n of stack) {
      const seen = opacityOf(n, el);
      if (seen < 0.1) continue;
      if (n.matches("img, video, canvas, iframe, svg, svg *") || n.shadowRoot?.querySelector("img, video, canvas")) return null;
      const layer = n.contains(el) && painted(n, el, line.x, (line.top + line.bottom) / 2);
      if (layer) return layer;
      const c = solid(cs(n));
      if (c[3] * seen > 0.5) return c;
      if (image(cs(n)) !== "none") return null;
    }
    return stack.length ? bgOf(document.body) : null;
  };

  const doc = document.documentElement;
  if (doc.scrollWidth > innerWidth + 1) {
    const over = [...document.body.querySelectorAll("*")].filter((el) => visible(el) && el.getBoundingClientRect().right > innerWidth + 1 && !el.parentElement.closest(".t-scroll, .t-scrollbox"));
    const roots = over.filter((el) => !over.includes(el.parentElement)).slice(0, 3);
    add("dom-overflow-x", "error", roots[0] || "html", "документ шире окна: " + doc.scrollWidth + " > " + innerWidth + " px", "Найди элемент с фиксированной шириной, добавь min-width: 0 / flex-wrap или обрезку текста");
    for (const el of roots.slice(1)) add("dom-overflow-x", "error", el, "выходит за правый край на " + Math.round(el.getBoundingClientRect().right - innerWidth) + " px", "Ограничь ширину блока контейнером");
  }
  for (const el of all("body *")) {
    if (ignored(el) || !ownText(el) || el.closest(".t-scroll, .t-scrollbox, input, textarea, select, option")) continue;
    const s = cs(el);
    if (!/hidden|clip/.test(s.overflowX)) continue;
    if (el.scrollWidth > el.clientWidth + 1 && s.textOverflow !== "ellipsis") add("dom-overflow-x", "error", el, "текст обрезан без многоточия (" + el.scrollWidth + " > " + el.clientWidth + " px)", "Дай блоку white-space: nowrap; text-overflow: ellipsis или разреши перенос");
  }
  for (const el of all("body *")) {
    if (ignored(el) || !ownText(el) || el.closest(".t-scroll, .t-scrollbox, input, textarea, select, option")) continue;
    const s = cs(el);
    if (s.display === "inline" || s.overflowY !== "visible" || el.clientHeight === 0 || !/^(none)?$/.test(s.getPropertyValue("text-box-trim"))) continue;
    if (el.scrollHeight <= el.clientHeight + 2) continue;
    if (!styled || lineRects(el).some((r) => r.bottom > el.getBoundingClientRect().bottom + 2)) add("dom-overflow-y", "error", el, "текст вылезает за блок по высоте (" + el.scrollHeight + " > " + el.clientHeight + " px)", "Запрети перенос (white-space: nowrap + многоточие) или убери фиксированную высоту");
  }

  for (const el of all("select")) if (!styled || cs(el).appearance !== "base-select") add("dom-native-controls", "error", el, "нативный <select>", fix("Замени на .t-select / <Select> из набора", "Возьми список с выбором из набора стиля или оформи select через appearance: base-select"));
  for (const el of all("input[type=date], input[type=time], input[type=datetime-local], input[type=month], input[type=week]")) add("dom-native-controls", "error", el, "нативный пикер " + el.type, "Используй свой пикер или текстовое поле с маской");
  for (const el of all("button[title], [role=button][title]")) add("dom-native-controls", "error", el, "title на кнопке вызывает системный тултип", fix("Замени на aria-label и data-tip / <Tooltip>", "Замени на aria-label и подсказку из набора стиля"));

  let webkitBar = false;
  const walk = (rules) => { for (const r of rules) { if (r.selectorText && r.selectorText.includes("::-webkit-scrollbar")) webkitBar = true; if (r.cssRules) walk(r.cssRules); } };
  for (const sh of document.styleSheets) { try { walk(sh.cssRules); } catch (e) {} }
  if (!webkitBar) add("dom-scrollbar", "error", "html", "нет правила ::-webkit-scrollbar — виден системный скроллбар", "Подключи kockers.css или оформи ::-webkit-scrollbar");
  for (const el of [doc, ...document.body.querySelectorAll("*")]) {
    const s = cs(el);
    if (!/auto|scroll/.test(s.overflowY + s.overflowX) && el !== doc) continue;
    if (s.scrollbarWidth === "thin" || (s.scrollbarColor && s.scrollbarColor !== "auto")) {
      if (!ignored(el)) add("dom-scrollbar", "error", el === doc ? "html" : el, "scrollbar-width/scrollbar-color отключают ::-webkit-scrollbar", "Убери scrollbar-width и scrollbar-color");
    }
  }

  await document.fonts.ready;
  const faces = M.font ? [...document.fonts].filter((f) => f.family.toLowerCase().includes(M.font.toLowerCase())) : [];
  if (M.font && !faces.length) add("dom-fonts", "error", "html", "шрифт " + M.font + " не подключён", "Подключи fonts из набора (craft init)");
  else if (M.font && !faces.some((f) => f.status === "loaded")) add("dom-fonts", "error", "html", "шрифт " + M.font + " объявлен, но не загрузился", "Проверь пути к woff2 в @font-face");

  const corner = (s, r) => styled && s.borderTopLeftRadius.endsWith("%") ? px(s.borderTopLeftRadius) / 100 * Math.min(r.height, r.width) : px(s.borderTopLeftRadius);
  const fits = (v, radii, half) => radii.some((t) => v >= Math.min(t, half) - 1 && Math.min(v, half) <= Math.min(t, half) + 1);
  const shape = (radii) => radii.map((t) => t >= 999 ? "капсулы" : t + " px").join(" / ");
  const notBtn = ".t-field, .t-dropzone, .t-tg, .t-chip, .t-chip button, .t-seg button, th button, summary, [role=switch], [role=tab], [role=option], [role=menuitem], [role=checkbox], [role=radio]";
  for (const el of all("button, [role=button], a.t-btn")) {
    if (ignored(el) || el.matches(notBtn) || el.closest(".t-seg, .t-menu") || (styled && el.matches("[role=menu] *, [popover]:has(> button ~ button) > button"))) continue;
    const r = el.getBoundingClientRect();
    const s = cs(el);
    if (styled && ((el.style.height && s.position === "absolute") || (r.height >= 64 && [...el.querySelectorAll("img, video, canvas, svg")].some((n) => n.tagName !== "svg" || n.getBoundingClientRect().height >= 64)))) continue;
    if (r.height >= 64 && (el.querySelector("h1, h2, h3, h4, h5, h6, p") || ((s.flexDirection.startsWith("column") || (styled && /grid/.test(s.display) && s.whiteSpace !== "nowrap")) && el.children.length >= 2))) continue;
    const { sizes, radii } = M.button;
    if (sizes.length && r.height > Math.max(...sizes) + 2) add("dom-style-buttons", "error", el, "высота " + Math.round(r.height) + " px — текст переносится или кнопка раздута", "Кнопка " + sizes.join("/") + " с white-space: nowrap; длинную подпись сократи");
    else if (sizes.length && !near(r.height, sizes, 2)) add("dom-style-buttons", "error", el, "высота " + Math.round(r.height) + " px вне " + sizes.join("/"), fix("Используй .t-btn и модификаторы s32 / s48", "Возьми кнопку из набора стиля"));
    if (radii.length && !(styled && bare(s)) && !fits(corner(s, r), radii, Math.min(r.height, r.width) / 2)) add("dom-style-buttons", "error", el, "радиус " + s.borderTopLeftRadius + fix(" — не капсула", " вместо " + shape(radii)), fix("border-radius: 999px (капсула) или круг", "Возьми токен радиуса кнопки из tokens.css"));
    if (s.whiteSpace !== "nowrap" && ownText(el) && (!styled || new Set(lineRects(el).map((x) => Math.round(x.top))).size > 1)) add("dom-style-buttons", "warning", el, "white-space: " + s.whiteSpace, "Добавь white-space: nowrap");
  }

  for (const input of all("input:not([type]), input[type=text], input[type=search], input[type=email], input[type=password], input[type=number], input[type=tel], input[type=url]")) {
    if (ignored(input)) continue;
    const el = input.closest(".t-field") || input;
    const r = el.getBoundingClientRect();
    const s = cs(el);
    const { sizes, radii } = M.field;
    if (sizes.length && !near(r.height, sizes, 2)) add("dom-style-inputs", "error", el, "высота поля " + Math.round(r.height) + " px" + fix("", " вне " + sizes.join("/")), fix("Поле ввода — .t-field высотой 44", "Возьми поле из набора стиля"));
    if (radii.length && !(styled && bare(s)) && !fits(corner(s, r), radii, fix(21, Math.min(r.height, r.width) / 2))) add("dom-style-inputs", "error", el, "радиус " + s.borderTopLeftRadius + " вместо " + shape(radii), fix("border-radius: 999px", "Возьми токен радиуса поля из tokens.css"));
    if (!styled && px(s.borderTopWidth) > 0 && s.borderTopStyle !== "none" && rgba(s.borderTopColor)[3] > 0) add("dom-style-inputs", "error", el, "рамка " + s.borderTopWidth + " " + s.borderTopColor, "Убери рамку, фон var(--raised)");
  }

  for (const el of all(".t-chip, [class*=chip], [class*=badge]")) {
    if (ignored(el) || el.closest(".t-chip, [class*=chip], [class*=badge]") !== el || el.querySelector(".t-chip, [class*=chip]")) continue;
    const r = el.getBoundingClientRect();
    const s = cs(el);
    const { sizes } = M.chip;
    const tall = s.transform === "none" ? r.height : el.offsetHeight;
    if (sizes.length && !near(tall, sizes, 2)) add("dom-style-chips", "error", el, "высота чипа " + Math.round(tall) + " px" + fix("", " вне " + sizes.join("/")), fix("Чип 28 (или 22 в плотных местах): .t-chip", "Возьми чип из набора стиля"));
    if (!styled && Number(s.fontWeight) < 500) add("dom-style-chips", "error", el, "font-weight " + s.fontWeight, "Чипы — 500 или 700");
  }

  const cards = all(".t-card, [class*=card]").filter((el) => !ignored(el) && !el.parentElement.closest(".t-card, [class*=card]") && px(cs(el).borderTopLeftRadius) >= 12);
  if (!styled) for (const el of cards) {
    const s = cs(el);
    const colored = ["Top", "Right", "Bottom", "Left"].some((side) => px(s["border" + side + "Width"]) > 0 && s["border" + side + "Style"] !== "none" && rgba(s["border" + side + "Color"])[3] > 0.15);
    if (colored) add("dom-style-cards", "error", el, "рамка на карточке: " + s.borderTopWidth + " " + s.borderTopStyle + " " + s.borderTopColor, "Убери рамку, отдели карточку тоном поверхности");
    if (s.boxShadow !== "none" && !/fixed|absolute|sticky/.test(s.position)) add("dom-style-cards", "warning", el, "тень у карточки в потоке", "Карточки в потоке без теней, только тон surface");
  }
  const rows = new Map();
  for (const el of cards) {
    const parent = el.parentElement;
    if (!/grid/.test(cs(parent).display)) continue;
    const key = sel(parent) + "@" + Math.round(el.getBoundingClientRect().top);
    if (!rows.has(key)) rows.set(key, []);
    rows.get(key).push(el);
  }
  for (const group of rows.values()) {
    const hs = group.map((el) => el.getBoundingClientRect().height);
    if (group.length > 1 && Math.max(...hs) - Math.min(...hs) > 2) add("dom-style-cards", "error", group[hs.indexOf(Math.min(...hs))], "карточки одного ряда разной высоты: " + hs.map(Math.round).join(" / ") + " px", "align-items: stretch у сетки, футер карточки — margin-top: auto");
  }

  for (const el of all("img, picture, video, .ph, .t-pocket, [class*=pocket], [class*=thumb]")) {
    const rIn = px(cs(el).borderTopLeftRadius);
    if (!rIn || rIn >= 999 || ignored(el)) continue;
    let host = null;
    for (let n = el.parentElement, d = 0; n && d < 3; n = n.parentElement, d++) { if (px(cs(n).borderTopLeftRadius) >= 12) { host = n; break; } }
    if (!host) continue;
    const rOut = px(cs(host).borderTopLeftRadius);
    if (rOut >= 999) continue;
    const a = host.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    const padL = b.left - a.left;
    const padT = b.top - a.top;
    if (padL < 0 || padL > 32 || Math.abs(padL - padT) > 2) continue;
    if (Math.abs(rOut - padL - rIn) > 4) add("dom-concentric-radius", "warning", el, "радиус " + rIn + " при внешнем " + rOut + " и отступе " + Math.round(padL) + " (нужно ≈" + Math.max(0, Math.round(rOut - padL)) + ")", "Внутренний радиус = внешний − отступ");
  }

  const iconLink = document.querySelector("link[rel~=icon]");
  const iconFix = "Нарисуй знак продукта: плитка со скруглением и цельная цветная фигура, SVG — recipes/favicon";
  if (/^https?:/.test(location.protocol) || iconLink) {
    const href = iconLink ? iconLink.getAttribute("href") || "" : "/favicon.ico";
    if (/^data:,?$/.test(href) || !href) add("dom-favicon", "error", "head", "favicon — пустая заглушка", iconFix);
    else if (/\/(vite|react|next|vue|svelte|tauri|logo192)\.(svg|png|ico)(\?|$)/i.test(href)) add("dom-favicon", "error", "head", "favicon осталась от шаблона: " + href.slice(0, 80), iconFix);
    else {
      let res = null;
      let unread = false;
      try { res = await fetch(new URL(href, document.baseURI)); } catch (e) { unread = true; }
      const type = res ? res.headers.get("content-type") || "" : "";
      if (!unread && (!res.ok || /text\/(html|plain)/.test(type))) add("dom-favicon", "error", "head", iconLink ? "favicon не открывается: " + href.slice(0, 80) : "нет favicon", iconFix);
      else if (!unread && /svg/.test(type + href)) {
        const svg = new DOMParser().parseFromString(await res.text(), "image/svg+xml").documentElement;
        const shapes = [...svg.querySelectorAll("path, rect, circle, ellipse, polygon, polyline, line")];
        const outline = (n) => { for (let e = n; e && e.getAttribute; e = e.parentElement) { const f = e.getAttribute("fill"); if (f) return f === "none"; } return false; };
        if (/lucide|tabler|feather|heroicon/i.test(svg.getAttribute("class") || "") || (shapes.length && shapes.every(outline))) add("dom-favicon", "error", "head", "favicon — контурная иконка интерфейса, а не знак продукта", iconFix);
      }
    }
  }

  const title = all("h1").find((el) => !el.closest("dialog"));
  if (title) {
    const a = title.getBoundingClientRect();
    const second = all("h2").find((el) => {
      const b = el.getBoundingClientRect();
      return !el.closest("dialog, article, .t-card") && b.top >= a.bottom && b.top - a.bottom < 64 && Math.abs(b.left - a.left) < 8 && px(cs(el).fontSize) >= 20;
    });
    if (second && a.top + scrollY < 160) add("dom-double-header", "error", second, "двойная шапка: заголовок «" + second.textContent.trim().slice(0, 40) + "» сразу под «" + title.textContent.trim().slice(0, 40) + "»", "Оставь один h1 экрана, действия из шапки перенеси в его строку — anti-patterns/double-header");
  }
  if (!styled) for (const el of all("button, a.t-btn")) {
    const r = el.getBoundingClientRect();
    const svg = el.querySelector("svg");
    if (ignored(el) || !svg || el.textContent.trim() || r.width < 38 || Math.abs(r.width - r.height) > 2) continue;
    const size = Math.round(svg.getBoundingClientRect().width);
    if (size < 18) add("dom-style-icons", "warning", el, "иконка " + size + " px в кнопке " + Math.round(r.width) + " px — теряется", "Иконка 20 в кнопке 40/48, 16 только в 32");
  }

  for (const el of all("input[type=checkbox], input[type=radio], [role=checkbox], [role=radio], .t-ck, .t-rd")) {
    if (ignored(el) || el.closest("td, th") || el.querySelector(".t-ck, .t-rd, input[type=checkbox], input[type=radio]")) continue;
    const r = el.getBoundingClientRect();
    if (r.width > 40 || r.height > 40) continue;
    const forLbl = el.id ? document.querySelector('label[for="' + CSS.escape(el.id) + '"]') : null;
    const wrapLbl = el.closest("label, .t-choice");
    const scope = forLbl || wrapLbl || el.nextElementSibling || el.previousElementSibling;
    if (!scope || !visible(scope)) continue;
    const w = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    let node = null;
    while (w.nextNode()) {
      const n = w.currentNode;
      if (n.textContent.trim() && !el.contains(n) && n.parentElement && visible(n.parentElement)) { node = n; break; }
    }
    if (!node) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const line = [...range.getClientRects()].find((x) => x.width > 1 && x.height > 1);
    if (!line) continue;
    const gapX = line.left >= r.right - 2 ? line.left - r.right : r.left >= line.right - 2 ? r.left - line.right : -1;
    if (gapX < 0 || gapX > 40) continue;
    const host = node.parentElement.getBoundingClientRect();
    const cy = (r.top + r.bottom) / 2;
    const dy = Math.min(Math.abs(cy - (line.top + line.bottom) / 2), Math.abs(cy - (host.top + host.bottom) / 2));
    if (dy > 3) add("dom-choice-align", "error", el, "чекбокс смещён от подписи на " + Math.round(dy) + " px по вертикали", "Поставь чекбокс и подпись в один flex-ряд с align-items: center (.t-choice)");
  }

  for (const img of document.images) if (img.complete && img.getAttribute("src") && img.naturalWidth === 0) add("dom-health", "error", img, "картинка не загрузилась: " + img.getAttribute("src").slice(0, 80), "Проверь путь или покажи заглушку");
  let low = 0;
  const scrolls = styled ? [doc, ...document.querySelectorAll("body, body *")].map((n) => [n, n.scrollLeft, n.scrollTop]) : [];
  const reach = new CSSStyleSheet();
  reach.replaceSync("* { pointer-events: auto !important }");
  if (styled) document.adoptedStyleSheets.push(reach);
  for (const el of all("body *")) {
    if (!ownText(el) || ignored(el) || el.closest("[disabled], [aria-disabled=true]") || low >= 15) continue;
    const s = cs(el);
    const large = px(s.fontSize) >= 24 || (px(s.fontSize) >= 18.66 && Number(s.fontWeight) >= 700);
    const need = large ? 3 : 4.5;
    const measure = () => {
      const color = cs(el).color;
      const fg = rgba(color);
      const bg = styled ? layerUnder(el) : bgOf(el);
      if (!bg || fg[3] < 0.1) return null;
      const mix = fg.slice(0, 3).map((v, i) => v * fg[3] + bg[i] * (1 - fg[3]));
      const l1 = lum(mix), l2 = lum(bg);
      return { color, bg, ratio: (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05) };
    };
    let got = measure();
    const until = movedAt + 1000;
    while (got && got.ratio < need && performance.now() < until) {
      await new Promise((r) => setTimeout(r, 100));
      got = measure();
    }
    if (got && got.ratio < need) { low++; add("dom-health", "error", el, "контраст " + got.ratio.toFixed(2) + ":1 (" + got.color + " на rgb(" + got.bg.slice(0, 3).join(", ") + "))", "Возьми fg / dim из палитры стиля"); }
  }
  if (styled) {
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((x) => x !== reach);
    for (const [n, left, top] of scrolls) if (n.scrollLeft !== left || n.scrollTop !== top) n.scrollTo({ left, top, behavior: "instant" });
  }
  return out;
})`;

const MAC_BROWSERS = [
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
];
const LINUX_BROWSERS = ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge", "microsoft-edge-stable"];

export function findBrowser(): string | null {
  const env = process.env.KOCKERS_BROWSER?.trim();
  if (env && fs.existsSync(env)) return env;
  if (process.platform === "win32") {
    const roots = [process.env["ProgramFiles(x86)"], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean) as string[];
    for (const root of roots) {
      for (const rel of ["Microsoft\\Edge\\Application\\msedge.exe", "Google\\Chrome\\Application\\chrome.exe"]) {
        const p = path.join(root, rel);
        if (fs.existsSync(p)) return p;
      }
    }
    return null;
  }
  if (process.platform === "darwin") return MAC_BROWSERS.find((p) => fs.existsSync(p)) ?? null;
  for (const name of LINUX_BROWSERS) {
    const r = spawnSync("which", [name], { encoding: "utf8" });
    if (r.status === 0 && r.stdout.trim()) return r.stdout.trim();
  }
  return null;
}

type CdpEvent = { method: string; params: Record<string, unknown>; sessionId?: string };

class Cdp {
  private id = 0;
  private pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
  private listeners: ((e: CdpEvent) => void)[] = [];

  private constructor(private ws: WebSocket) {
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id !== undefined) {
        const p = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) p?.reject(new Error(`${msg.error.message}`));
        else p?.resolve(msg.result);
      } else {
        for (const l of this.listeners) l(msg as CdpEvent);
      }
    });
  }

  static connect(url: string): Promise<Cdp> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      ws.addEventListener("open", () => resolve(new Cdp(ws)), { once: true });
      ws.addEventListener("error", () => reject(new Error("Не удалось подключиться к браузеру по CDP")), { once: true });
    });
  }

  send<T = Record<string, unknown>>(method: string, params: Record<string, unknown> = {}, sessionId?: string): Promise<T> {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve: resolve as (v: unknown) => void, reject }));
  }

  on(listener: (e: CdpEvent) => void): void {
    this.listeners.push(listener);
  }

  waitFor(method: string, sessionId: string, timeoutMs: number): Promise<void> {
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, timeoutMs);
      this.on((e) => {
        if (e.method === method && e.sessionId === sessionId) {
          clearTimeout(timer);
          resolve();
        }
      });
    });
  }

  close(): void {
    this.ws.close();
  }
}

function launch(browser: string, profileDir: string, timeoutMs: number): Promise<{ proc: ChildProcess; wsUrl: string }> {
  const proc = spawn(
    browser,
    [
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${profileDir}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--disable-background-networking",
      "--disable-sync",
      "--mute-audio",
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe"] },
  );
  return new Promise((resolve, reject) => {
    let buf = "";
    const timer = setTimeout(() => reject(new Error("Браузер не ответил за отведённое время")), timeoutMs);
    proc.on("error", (e) => {
      clearTimeout(timer);
      reject(e);
    });
    proc.stderr!.on("data", (chunk: Buffer) => {
      buf += chunk.toString();
      const m = /DevTools listening on (ws:\/\/\S+)/.exec(buf);
      if (m) {
        clearTimeout(timer);
        resolve({ proc, wsUrl: m[1] });
      }
    });
  });
}

async function killTree(proc: ChildProcess): Promise<void> {
  if (proc.exitCode !== null || proc.signalCode !== null || !proc.pid) return;
  const exited = new Promise((resolve) => {
    proc.once("exit", resolve);
    setTimeout(resolve, 5000);
  });
  if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(proc.pid), "/T", "/F"], { stdio: "ignore" });
  else proc.kill("SIGKILL");
  await exited;
}

async function removeDir(dir: string): Promise<void> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 250));
    }
  }
}

const PAGE_TYPES: Record<string, string> = {
  ".html": "text/html",
  ".htm": "text/html",
  ".xhtml": "application/xhtml+xml",
  ".css": "text/css",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".wasm": "application/wasm",
};

async function servePage(fileUrl: string): Promise<{ url: string; close: () => void }> {
  const source = new URL(fileUrl);
  const pagePath = fileURLToPath(source);
  if (!fs.existsSync(pagePath) || !fs.statSync(pagePath).isFile()) throw new Error(`Страница не открылась: файл не найден (${pagePath})`);
  const page = fs.realpathSync.native(pagePath);
  const root = path.dirname(page);
  const server = http.createServer((req, res) => {
    try {
      const file = fs.realpathSync.native(path.join(root, decodeURIComponent(new URL(req.url ?? "/", "http://127.0.0.1").pathname)));
      const rel = path.relative(root, file);
      if (path.isAbsolute(rel) || rel.split(path.sep).some((part) => part.startsWith("."))) throw new Error("outside");
      const body = fs.readFileSync(file);
      const type = PAGE_TYPES[path.extname(file).toLowerCase()];
      res.writeHead(200, { "Cache-Control": "no-store", ...(type ? { "Content-Type": type } : {}) }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const { port } = server.address() as { port: number };
  return {
    url: `http://127.0.0.1:${port}/${encodeURIComponent(path.basename(page))}${source.search}${source.hash}`,
    close: () => {
      server.close();
      server.closeAllConnections();
    },
  };
}

export async function runAudit(options: AuditOptions): Promise<AuditResult> {
  if (typeof WebSocket === "undefined") throw new Error("craft audit требует Node.js 22+ (встроенный WebSocket)");
  if (!/^(?:https?|file):\/\//i.test(options.url)) throw new Error(`Адрес должен начинаться с http://, https:// или file:// (получено: ${options.url})`);
  const browser = options.browserPath ?? findBrowser();
  if (!browser) throw new Error("Не найден Edge, Chrome или Chromium. Укажи путь в KOCKERS_BROWSER");
  const measures = auditMeasures(options.style);
  const viewports = options.viewports ?? AUDIT_VIEWPORTS;
  const themes = options.themes ?? ["dark", "light"];
  const timeoutMs = options.timeoutMs ?? 20000;
  const outDir = path.resolve(options.outDir ?? path.join(os.tmpdir(), `kockers-audit-${Date.now()}`));
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), "kockers-audit-profile-"));

  let proc: ChildProcess | null = null;
  let cdp: Cdp | null = null;
  let local: Awaited<ReturnType<typeof servePage>> | null = null;
  const merged = new Map<string, AuditIssue>();
  const screenshots: string[] = [];

  try {
    if (/^file:/i.test(options.url)) local = await servePage(options.url);
    const pageUrl = local?.url ?? options.url;
    const launched = await launch(browser, profileDir, timeoutMs);
    proc = launched.proc;
    cdp = await Cdp.connect(launched.wsUrl);
    const { targetId } = await cdp.send<{ targetId: string }>("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await cdp.send<{ sessionId: string }>("Target.attachToTarget", { targetId, flatten: true });
    const s = (method: string, params: Record<string, unknown> = {}) => cdp!.send(method, params, sessionId);

    let healthLog: string[] = [];
    cdp.on((e) => {
      if (e.sessionId !== sessionId) return;
      if (e.method === "Runtime.exceptionThrown") {
        const d = e.params.exceptionDetails as { text?: string; exception?: { description?: string } };
        healthLog.push(`pageerror: ${(d.exception?.description ?? d.text ?? "").split("\n")[0].slice(0, 140)}`);
      } else if (e.method === "Runtime.consoleAPICalled" && e.params.type === "error") {
        const args = e.params.args as { value?: unknown; description?: string }[];
        healthLog.push(`console.error: ${args.map((a) => String(a.value ?? a.description ?? "")).join(" ").slice(0, 140)}`);
      } else if (e.method === "Log.entryAdded") {
        const entry = e.params.entry as { level: string; text: string; url?: string };
        if (entry.level === "error" && !/favicon\.ico/.test(entry.url ?? "")) healthLog.push(`console.error: ${entry.text.slice(0, 140)}`);
      }
    });
    await s("Page.enable");
    await s("Runtime.enable");
    await s("Log.enable");

    fs.mkdirSync(outDir, { recursive: true });
    for (const vp of viewports) {
      for (const theme of themes) {
        const ctx = `${vp.width} ${theme}`;
        healthLog = [];
        await s("Emulation.setDeviceMetricsOverride", { width: vp.width, height: vp.height, deviceScaleFactor: 1, mobile: vp.width < 768 });
        await s("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: theme }] });
        const open = async () => {
          const loaded = cdp!.waitFor("Page.loadEventFired", sessionId, timeoutMs);
          const nav = await s("Page.navigate", { url: pageUrl });
          if (nav.errorText) throw new Error(`Страница не открылась: ${nav.errorText}`);
          await loaded;
        };
        await open();
        if (options.seed) {
          const seeded = await s("Runtime.evaluate", { expression: options.seed, awaitPromise: true });
          if (seeded.exceptionDetails) throw new Error(`Скрипт данных упал: ${JSON.stringify(seeded.exceptionDetails).slice(0, 300)}`);
          await open();
        }
        await s("Runtime.evaluate", {
          expression: `document.documentElement.dataset.theme = ${JSON.stringify(theme)}; ${measures.styleId ? "dispatchEvent(new Event('resize')); document.fonts.ready.then(() => " : "("}new Promise((r) => setTimeout(r, 400)))`,
          awaitPromise: true,
        });
        const record = (found: Omit<AuditIssue, "contexts">[], where: string) => {
          for (const f of found) {
            const key = `${f.ruleId}|${f.selector}|${f.fact.replace(/[\d.]+/g, "#")}`;
            const prev = merged.get(key);
            if (prev) prev.contexts.push(where);
            else merged.set(key, { ...f, contexts: [where] });
          }
        };
        const shoot = async (name: string) => {
          const shot = await s("Page.captureScreenshot", { format: "png" });
          const file = path.join(outDir, `${name}.png`);
          fs.writeFileSync(file, Buffer.from(String(shot.data), "base64"));
          screenshots.push(file);
        };
        const check = async (where: string, shotName: string, roam: boolean) => {
          if (measures.styleId) await shoot(shotName);
          const res = await s("Runtime.evaluate", { expression: `${PAGE_AUDIT}(${JSON.stringify({ ...measures, roam })})`, awaitPromise: true, returnByValue: true });
          if (res.exceptionDetails) throw new Error(`Аудит страницы упал: ${JSON.stringify(res.exceptionDetails).slice(0, 300)}`);
          const found = ((res.result as { value?: unknown }).value ?? []) as Omit<AuditIssue, "contexts">[];
          for (const line of healthLog) found.push({ ruleId: "dom-health", severity: "error", selector: "page", fact: line, fix: "Исправь ошибку в консоли" });
          healthLog = [];
          record(found, where);
          if (!measures.styleId) await shoot(shotName);
        };
        const base = vp === viewports[0] ? theme : `${theme}-${vp.width}`;
        await check(ctx, base, true);
        for (const [i, selector] of (options.clicks ?? []).entries()) {
          const where = `${ctx} → ${selector}`;
          const step = await s("Runtime.evaluate", { expression: clickStep(selector), awaitPromise: true, returnByValue: true });
          const r = ((step.result as { value?: unknown }).value ?? { missing: true, over: 0 }) as { missing: boolean; over: number };
          if (r.missing) {
            record([{ ruleId: "dom-step", severity: "error", selector, fact: "элемент для клика не найден", fix: "Проверь селектор в --click или данные из --seed" }], where);
            break;
          }
          if (r.over > 1) {
            record([{ ruleId: "dom-step-overflow", severity: "error", selector, fact: `во время перехода после клика страница шире окна на ${r.over} px`, fix: "Укороти или ограничь переход (view transition, анимация), убери источник горизонтального переполнения" }], where);
          }
          await check(where, `${base}-${i + 1}`, i + 1 === options.clicks?.length);
        }
      }
    }
  } finally {
    cdp?.close();
    if (proc) await killTree(proc);
    local?.close();
    await removeDir(profileDir);
  }

  const issues = [...merged.values()].sort((a, b) => (a.severity === b.severity ? a.ruleId.localeCompare(b.ruleId) : a.severity === "error" ? -1 : 1));
  return {
    url: options.url,
    browser,
    issues,
    summary: {
      errors: issues.filter((i) => i.severity === "error").length,
      warnings: issues.filter((i) => i.severity === "warning").length,
    },
    screenshots,
    ...(measures.styleId ? { style: { id: measures.styleId, skipped: skippedChecks(measures) } } : {}),
  };
}

export function formatAuditReport(result: AuditResult): string {
  const lines = result.issues.map(
    (i) => `${i.severity === "error" ? "FAIL" : "WARN"} [${i.ruleId}] ${i.selector} — ${i.fact} → ${i.fix} (${i.contexts.join(", ")})`,
  );
  lines.push("", `Итого: ошибок ${result.summary.errors}, предупреждений ${result.summary.warnings}.`);
  if (result.style) lines.push(`Мерки взяты из стиля ${result.style.id}. Не проверено: ${result.style.skipped.join(", ")}.`);
  if (result.screenshots.length) lines.push(`Скриншоты: ${result.screenshots.join(", ")}`);
  return lines.join("\n");
}
