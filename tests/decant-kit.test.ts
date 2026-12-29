import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import vm from "node:vm";
import { renderKitCss } from "../src/core/kit-tokens.js";
import { loadKitRegistry } from "../src/core/kit.js";
import { loadKnowledge } from "../src/core/loader.js";

const ROOT = process.cwd();
const STYLE = "kockers-decant";
const DIR = path.join(ROOT, "knowledge", "styles", STYLE);
const read = (rel: string) => fs.readFileSync(path.join(DIR, rel), "utf8");
const tokens = JSON.parse(read("tokens.json"));
const styleJson = JSON.parse(read("style.json"));
const colors = Object.fromEntries(tokens.color.tokens.map((t: { name: string; value: Record<string, string> }) => [t.name, t.value]));

const luminance = (hex: string) =>
  [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe("kit стиля kockers-decant", () => {
  it("tokens.css и tailwind.css собраны из tokens.json, у шрифта объявлена ось ширины", () => {
    const { tokensCss, tailwindCss } = renderKitCss(tokens);
    assert.equal(read("kit/tokens.css"), tokensCss);
    assert.equal(read("kit/tailwind.css"), tailwindCss);
    assert.match(tokensCss, /font-weight: 100 900; font-stretch: 50% 200%;/);
  });

  it("style.json повторяет палитру, радиусы и длительности токенов", () => {
    for (const theme of ["dark", "light"] as const) {
      for (const [key, value] of Object.entries(styleJson.palette[theme])) {
        assert.equal(value, colors[key === "accentInk" ? "accent-ink" : key][theme], `${theme}.${key}`);
      }
    }
    const values = (family: string) => tokens[family].tokens.map((t: { value: string }) => t.value);
    assert.deepEqual(Object.values(styleJson.radii), values("radius"));
    assert.deepEqual(Object.values(styleJson.motion.durations), values("duration"));
    assert.deepEqual(Object.values(styleJson.motion.curves), values("easing"));
  });

  it("текст читается на фарфоре и на ртути", () => {
    for (const theme of ["dark", "light"] as const) {
      const pairs: [string, string, number][] = [
        ...["ground", "surface", "raised", "dry"].flatMap((bg): [string, string, number][] => [["fg", bg, 4.5], ["dim", bg, 4.5]]),
        ["accent-ink", "accent", 7],
        ["accent-ink", "accent-2", 4.5],
        ["danger", "surface", 4.5],
        ["ok", "surface", 4.5],
        ["line", "surface", 3],
      ];
      for (const [ink, bg, min] of pairs) {
        const got = contrast(colors[ink][theme], colors[bg][theme]);
        assert.ok(got >= min, `${theme}: ${ink} на ${bg} — ${got.toFixed(2)}`);
      }
    }
  });

  it("файлы реестра на месте, в описаниях только существующие классы и функции", () => {
    const registry = loadKitRegistry(ROOT, STYLE);
    const css = read("kit/kockers.css");
    const js = ["kockers.js", "decant.js", "law.js"].map((f) => read(`kit/${f}`)).join("\n");
    for (const rel of registry.core.files) assert.ok(fs.existsSync(path.join(DIR, "kit", rel)), rel);
    for (const c of registry.components) {
      assert.ok(c.html && c.docs, c.name);
      const text = read(`kit/${c.html}`) + read(`kit/${c.docs}`);
      for (const [, cls] of text.matchAll(/[."\s](d-[a-z]+(?:__[a-z]+)?)\b/g)) assert.ok(css.includes(`.${cls}`), `${c.name}: ${cls}`);
      for (const [, fn] of text.matchAll(/\b(?:Law|Kockers)\.(\w+)/g)) assert.match(js, new RegExp(`\\b${fn}\\b`), `${c.name}: ${fn}`);
      for (const [, attr] of text.matchAll(/`(data-[a-z]+)/g)) {
        const key = attr.slice(5).replace(/-(\w)/g, (_, l: string) => l.toUpperCase());
        assert.ok(css.includes(attr) || js.includes(attr) || js.includes(`dataset.${key}`), `${c.name}: ${attr}`);
      }
    }
  });

  it("у каждого компонента есть React-версия: классы, функции и импорты существуют", () => {
    const registry = loadKitRegistry(ROOT, STYLE);
    const css = read("kit/kockers.css");
    const js = ["kockers.js", "decant.js", "law.js"].map((f) => read(`kit/${f}`)).join("\n");
    for (const c of registry.components) {
      const src = c.react!.files.map((f) => read(`kit/${f}`)).join("\n");
      for (const [, cls] of src.matchAll(/["\s`](d-[a-z]+)\b/g)) assert.ok(css.includes(`.${cls}`), `${c.name}: ${cls}`);
      for (const [, fn] of src.matchAll(/window\.Law\.(\w+)/g)) assert.match(js, new RegExp(`window\\.Law = \\{[^}]*\\b${fn}\\b`), `${c.name}: ${fn}`);
      for (const [, name] of src.matchAll(/from "\.\/(\w+)"/g)) assert.ok(c.react!.registryDeps.includes(name.toLowerCase()), `${c.name}: импорт ./${name} не в registryDeps`);
      assert.equal(/@base-ui\/react/.test(src), c.react!.peerDependencies.includes("@base-ui/react"), `${c.name}: peer @base-ui/react`);
      assert.ok(c.usage.split("\n").length <= 10, `${c.name}: пример длиннее 10 строк`);
    }
  });

  it("все переменные из CSS набора и книги объявлены", () => {
    const css = read("kit/tokens.css") + read("kit/kockers.css") + read("book/book.css");
    const known = new Set([...(css + read("book/index.html") + read("book/book.js") + read("kit/law.js") + read("kit/decant.js")).matchAll(/(--[\w-]+)["']?\s*[:,]/g)].map((m) => m[1]));
    for (const m of css.matchAll(/var\((--[\w-]+)\)/g)) assert.ok(known.has(m[1]), m[1]);
  });

  it("у каждого стиля каталога есть закон, граница, признаки и обложка", () => {
    const { styles } = loadKnowledge(ROOT).index;
    for (const s of styles) {
      assert.ok(s.law && s.boundary && s.coverTone && s.cover, s.id);
      assert.ok((s.signature ?? []).length >= 3, s.id);
      assert.ok((s.law ?? "").length <= 80, `${s.id}: закон длиннее 80 знаков`);
    }
  });

  it("сосуд раскладывает лужи честно: площадь равна числу, пустая остаётся, ничего не перекрывается", () => {
    const defined: Record<string, { prototype: object }> = {};
    const window = { document: { readyState: "complete", querySelectorAll: () => [], addEventListener() {} } } as Record<string, unknown>;
    vm.runInNewContext(read("kit/law.js"), {
      window, document: window.document, HTMLElement: class {}, matchMedia: () => ({ matches: true, addEventListener() {} }), addEventListener() {},
      customElements: { define: (name: string, c: { prototype: object }) => (defined[name] = c) }, Decant: { loop() {}, halt() {} },
    });
    const proto = defined["kockers-tray"].prototype;
    type Slot = { x: number; y: number; w: number; h: number };
    const days = [[7, 7, 3, 2, 2, 2, 1], [0, 8, 2, 1, 2, 2, 9], [7, 0, 3, 3, 3, 2, 6], [7, 6, 0, 3, 3, 5, 0], [0, 24, 0, 0, 0, 0, 0]];
    for (const [W, H] of [[1376, 520], [350, 440], [280, 440]]) {
      const tray = Object.assign(Object.create(proto), { gap: 10, total: 24, clientWidth: W, clientHeight: H, parts: days[0].map((had, i) => ({ had, dry: i === 0, el: { toggleAttribute() {} } })) });
      for (const day of [...days, ...days]) {
        day.forEach((had, i) => (tray.parts[i].had = had));
        tray.plan();
        const wet = tray.parts.filter((p: { had: number; dry: boolean }) => p.had || !p.dry), slots: Slot[] = wet.map((p: { slot: Slot }) => p.slot), at = `${W}×${H}, ${day}`;
        for (const [i, a] of slots.entries()) {
          assert.ok(a.w > 8 && a.h > 8 && a.x - a.w / 2 > -1 && a.x + a.w / 2 < W + 1 && a.y + a.h / 2 < H + 1, `${at}: лужа ${i} вне сосуда`);
          if (wet[i].had) assert.ok(Math.abs((a.w * a.h) / (tray.k * wet[i].had) - 1) < 0.02, `${at}: площадь лужи ${i}`);
          for (const b of slots.slice(i + 1)) assert.ok(Math.abs(a.x - b.x) > (a.w + b.w) / 2 - 1 || Math.abs(a.y - b.y) > (a.h + b.h) / 2 - 1, `${at}: перекрытие`);
        }
      }
    }
  });

  it("скрипты набора подключаются без defer: заготовки вызывают их сразу", () => {
    const { core } = JSON.parse(read("kit/registry.json"));
    assert.match(read("kit/html/tabs.html") + read("kit/html/dialog.html"), /<script>/);
    assert.doesNotMatch(core.html.join(""), /\b(?:defer|async|module)\b/);
  });

  it("книга ссылается только на свои файлы", () => {
    const html = read("book/index.html");
    for (const [, rel] of html.matchAll(/(?:src|href)="((?!data:|#)[^"]+)"/g)) {
      const file = rel.startsWith("kit/") ? path.join(DIR, rel) : path.join(DIR, "book", rel);
      assert.ok(fs.existsSync(file), rel);
    }
  });
});
