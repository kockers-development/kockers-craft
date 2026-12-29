import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import vm from "node:vm";
import { checkContent } from "../src/core/checker.js";
import { renderKitCss } from "../src/core/kit-tokens.js";
import { loadKitRegistry } from "../src/core/kit.js";

const ROOT = process.cwd();
const STYLE = "material-3-expressive";
const DIR = path.join(ROOT, "knowledge", "styles", STYLE);
const read = (rel: string) => fs.readFileSync(path.join(DIR, rel), "utf8");
const tokens = JSON.parse(read("tokens.json"));
const styleJson = JSON.parse(read("style.json"));
const colors: Record<string, Record<"dark" | "light", string>> = Object.fromEntries(tokens.color.tokens.map((t: { name: string; value: Record<string, string> }) => [t.name, t.value]));

const luminance = (hex: string) =>
  [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

type Scheme = Record<"dark" | "light", Record<string, string>>;
const { kockers, drawRing } = (() => {
  const document = { documentElement: { dataset: {}, style: {} }, readyState: "loading", addEventListener() {}, querySelectorAll: () => [] };
  const window: { Kockers?: { scheme(seed: string): Scheme } } = {};
  const context: vm.Context = vm.createContext({
    window, document, addEventListener() {}, matchMedia: () => ({ matches: false }), ResizeObserver: class {}, HTMLElement: class {}, HTMLInputElement: class { get value() { return ""; } set value(_: string) {} }, customElements: { define(_: string, made: unknown) { context.Progress = made; } },
  });
  vm.runInContext(read("kit/kockers.js"), context);
  return { kockers: window.Kockers!, drawRing: (W: number) => vm.runInContext(`Object.assign(new Progress(), { W: ${W}, thick: 4, high: 1.6, long: 15, amp: 1, phase: 0, time: 0, wave: { setAttribute() {} }, track: { setAttribute() {} }, dot: { setAttribute() {} }, hasAttribute: () => true }).round(0, 0.5)`, context, { timeout: 500 }) };
})();

describe("kit стиля material-3-expressive", () => {
  it("tokens.css и tailwind.css собраны из tokens.json", () => {
    const { tokensCss, tailwindCss } = renderKitCss(tokens);
    assert.equal(read("kit/tokens.css"), tokensCss);
    assert.equal(read("kit/tailwind.css"), tailwindCss);
  });

  it("style.json повторяет палитру, радиусы, кривые и длительности токенов", () => {
    const alias = Object.fromEntries([...read("kit/tokens.css").matchAll(/--([\w-]+): var\(--(m3-[\w-]+)\);/g)].map((m) => [m[1], m[2]]));
    for (const theme of ["dark", "light"] as const) {
      for (const [key, value] of Object.entries(styleJson.palette[theme])) {
        assert.equal(value, colors[alias[key === "accentInk" ? "accent-ink" : key]][theme], `${theme}.${key}`);
      }
    }
    const values = (family: string) => tokens[family].tokens.map((t: { value: string }) => t.value).sort();
    assert.deepEqual(Object.values(styleJson.radii).sort(), values("radius"));
    assert.deepEqual(Object.values(styleJson.motion.durations).sort(), values("duration"));
    assert.deepEqual(Object.values(styleJson.motion.curves).sort(), values("easing"));
  });

  it("палитра токенов построена той же функцией, что и свой цвет", () => {
    const made = kockers.scheme("#6750a4");
    for (const theme of ["dark", "light"] as const) for (const [role, value] of Object.entries(made[theme])) assert.equal(colors[`m3-${role}`][theme], value, `${theme}: ${role}`);
  });

  it("контраст держится при любом исходном цвете", () => {
    for (const seed of ["#6750a4", "#0b57d0", "#f9ab00", "#ffff00", "#00ff00", "#ff0000", "#000000", "#ffffff", "#808080"]) {
      const made = kockers.scheme(seed);
      for (const theme of ["dark", "light"] as const) {
        const c = made[theme];
        const pairs: [string, string, number][] = [
          ...["primary", "secondary", "tertiary", "error"].flatMap((r): [string, string, number][] => [[`on-${r}`, r, 4.5], [`on-${r}-container`, `${r}-container`, 7], [r, "surface", 4.5]]),
          ...["surface", "surface-container-lowest", "surface-container-low", "surface-container", "surface-container-high", "surface-container-highest"].flatMap((bg): [string, string, number][] => [["on-surface", bg, 7], ["on-surface-variant", bg, 4.5]]),
          ["outline", "surface", 3], ["inverse-on-surface", "inverse-surface", 7], ["inverse-primary", "inverse-surface", 4.5], ["ok", "surface", 4.5],
        ];
        for (const [ink, bg, min] of pairs) assert.ok(contrast(c[ink], c[bg]) >= min, `${seed}, ${theme}: ${ink} на ${bg} — ${contrast(c[ink], c[bg]).toFixed(2)}`);
      }
    }
  });

  it("кольцо рисуется при любой ширине: узкое раньше зацикливалось", () => {
    for (let width = 1; width <= 60; width++) drawRing(width);
  });

  it("у всех фигур одинаковое число точек: иначе переход между ними пропадает", () => {
    const shapes = [...read("kit/shapes.css").matchAll(/--shape-([\w-]+): ?polygon\(([^)]*)\)/g)];
    assert.equal(shapes.length, 35);
    const points = shapes[0][2].split(",").length;
    for (const [, name, body] of shapes) assert.equal(body.split(",").length, points, name);
    const docs = read("kit/docs/components/Shape.md");
    for (const [, name] of shapes) assert.ok(docs.includes(name), name);
  });

  it("файлы реестра на месте, в описаниях только существующие классы, фигуры и функции", () => {
    const registry = loadKitRegistry(ROOT, STYLE);
    const css = read("kit/kockers.css") + read("kit/shapes.css");
    const js = read("kit/kockers.js");
    for (const rel of registry.core.files) assert.ok(fs.existsSync(path.join(DIR, "kit", rel)), rel);
    for (const c of registry.components) {
      assert.ok(c.html && c.docs, c.name);
      const text = read(`kit/${c.html}`) + read(`kit/${c.docs}`);
      const roles = tokens.type.groups.flatMap((g: { styles: { name: string }[] }) => g.styles.map((s) => s.name));
      for (const [, cls] of text.matchAll(/["`\s](m3-[a-z0-9_-]+)/g)) assert.ok(css.includes(`.${cls}`) || roles.includes(cls), `${c.name}: ${cls}`);
      for (const [, name] of text.matchAll(/data-shape="([\w-]+)"/g)) assert.ok(css.includes(`--shape-${name}:`), `${c.name}: ${name}`);
      for (const [, fn] of text.matchAll(/\bKockers\.(\w+)/g)) assert.match(js, new RegExp(`window\\.Kockers = \\{[^}]*\\b${fn}\\b`), `${c.name}: ${fn}`);
      for (const [, attr] of text.matchAll(/`(data-[a-z]+)/g)) {
        const key = attr.slice(5);
        assert.ok(css.includes(attr) || js.includes(attr) || js.includes(`dataset.${key}`), `${c.name}: ${attr}`);
      }
    }
  });

  it("ручка и дорожка ползунка едут от одного значения: свой переход у дорожки даёт отставание", () => {
    const rules = read("kit/kockers.css").split("\n").filter((l) => /^\.m3-slider(\.m)?(::before|::after| > i)/.test(l));
    assert.ok(rules.length >= 4);
    for (const rule of rules) assert.doesNotMatch(rule, /transition/, rule.slice(0, 60));
  });

  it("все переменные из CSS набора и книги объявлены", () => {
    const css = read("kit/tokens.css") + read("kit/shapes.css") + read("kit/kockers.css") + read("book/book.css");
    const known = new Set([...(css + read("book/index.html") + read("book/book.js") + read("kit/kockers.js")).matchAll(/(--[\w-]+)["']?\s*[:,{]/g)].map((m) => m[1]));
    for (const m of css.matchAll(/var\((--[\w-]+)\)/g)) assert.ok(known.has(m[1]), m[1]);
  });

  it("книга ссылается только на свои файлы, скрипты набора идут без defer", () => {
    const html = read("book/index.html");
    for (const [, rel] of html.matchAll(/(?:src|href)="((?!data:|#|https:)[^"]+)"/g)) {
      const file = rel.startsWith("kit/") ? path.join(DIR, rel) : path.join(DIR, "book", rel);
      assert.ok(fs.existsSync(file), rel);
    }
    assert.doesNotMatch(JSON.parse(read("kit/registry.json")).core.html.join(""), /\b(?:defer|async|module)\b/);
  });

  it("чекер меряет стиль его шкалой: рамка у поля и радиус 4 — норма, радиус 24 — нет", () => {
    const css = ".m3-field { border: 1px solid #787584; border-radius: 4px; }\n.panel { border: 1px solid #787584; border-radius: 28px; }\n.x { border-radius: 24px; }\n";
    const found = checkContent(css, "a.css", { styleId: STYLE });
    assert.deepEqual(found.filter((i) => ["input-not-pill", "card-colored-border"].includes(i.ruleId)), []);
    assert.deepEqual(found.filter((i) => i.ruleId === "non-scale-radius").map((i) => i.line), [3]);
    assert.ok(checkContent(css, "a.css", { styleId: "kockers-soft-minimal" }).some((i) => i.ruleId === "input-not-pill"));
  });
});
