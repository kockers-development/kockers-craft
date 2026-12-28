import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import vm from "node:vm";
import { checkContent, checkFiles } from "../src/core/checker.js";
import { renderKitCss } from "../src/core/kit-tokens.js";
import { initKit, loadKitRegistry } from "../src/core/kit.js";

const ROOT = process.cwd();
const STYLE = "kockers-lacuna";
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

describe("kit стиля kockers-lacuna", () => {
  it("tokens.css и tailwind.css собраны из tokens.json", () => {
    const { tokensCss, tailwindCss } = renderKitCss(tokens);
    assert.equal(read("kit/tokens.css"), tokensCss);
    assert.equal(read("kit/tailwind.css"), tailwindCss);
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

  it("текст читается на доске, в гнезде и на каждой клавише", () => {
    const pairs: [string, string, number][] = [
      ["fg", "ground", 7],
      ["dim", "ground", 4.5],
      ["fg", "slot", 4.5],
      ["dim", "slot", 4.5],
      ["accent-ink", "accent", 7],
      ["raised-ink", "raised", 7],
      ["live-ink", "live", 7],
      ["danger", "ground", 4.5],
      ["danger-ink", "danger-key", 4.5],
      ["ok", "ground", 4.5],
      ["line", "ground", 3],
    ];
    for (const theme of ["dark", "light"] as const) {
      for (const [ink, bg, min] of pairs) {
        const got = contrast(colors[ink][theme], colors[bg][theme]);
        assert.ok(got >= min, `${theme}: ${ink} на ${bg} — ${got.toFixed(2)}`);
      }
    }
  });

  it("файлы реестра на месте, в описаниях только существующие классы, иконки и функции", () => {
    const registry = loadKitRegistry(ROOT, STYLE);
    const css = read("kit/kockers.css");
    const js = read("kit/kockers.js");
    const api = js.match(/window\.Kockers = \{([^}]+)\}/)?.[1].split(",").map((s) => s.trim()) ?? [];
    for (const rel of registry.core.files) assert.ok(fs.existsSync(path.join(DIR, "kit", rel)), rel);
    for (const c of registry.components) {
      assert.ok(c.html && c.docs, c.name);
      const text = read(`kit/${c.html}`) + read(`kit/${c.docs}`) + c.usage;
      for (const [, cls] of text.matchAll(/[."`\s](l-[a-z]+)\b/g)) assert.match(css, new RegExp(`\\.${cls}(?![\\w-])`), `${c.name}: ${cls}`);
      for (const [, fn] of text.matchAll(/\bKockers\.(\w+)/g)) assert.ok(api.includes(fn), `${c.name}: ${fn}`);
      for (const [, icon] of text.matchAll(/data-icon="(\w+)"/g)) assert.match(js, new RegExp(`^ {4}${icon}: `, "m"), `${c.name}: ${icon}`);
    }
  });

  it("все переменные из CSS набора и книги объявлены", () => {
    const css = read("kit/tokens.css") + read("kit/kockers.css") + read("book/book.css");
    const known = new Set([...(css + read("book/index.html") + read("book/book.js") + read("kit/kockers.js")).matchAll(/(--[\w-]+)["']?\s*[:,]/g)].map((m) => m[1]));
    for (const m of css.matchAll(/var\((--[\w-]+)\)/g)) assert.ok(known.has(m[1]), m[1]);
  });

  it("ползунок закрашен и без min и max", () => {
    const filled = (attrs: Record<string, string>) => {
      let p = "";
      const el = { min: "", max: "", ...attrs, parentElement: { style: { setProperty: (_: string, v: string) => (p = v) } } };
      const document = { readyState: "complete", addEventListener() {}, querySelectorAll: (s: string) => (s.includes("l-range") ? [el] : []) };
      vm.runInNewContext(read("kit/kockers.js"), { document, window: {} });
      return p;
    };
    assert.equal(filled({ value: "70" }), "70%");
    assert.equal(filled({ value: "12", min: "2", max: "22" }), "50%");
  });

  it("чекер пропускает набор и книгу, но ловит чужие формы", () => {
    const files = ["kit", "book"].flatMap((d) => fs.readdirSync(path.join(DIR, d), { recursive: true }).map((f) => path.join(DIR, d, String(f)))).filter((f) => /\.(?:css|html|js)$/.test(f));
    const { issues } = checkFiles(files, { styleId: STYLE });
    assert.deepEqual(issues.filter((i) => i.severity === "error").map((i) => `${i.file}:${i.line} ${i.ruleId}`), []);
    const rules = (code: string, file: string) => checkContent(code, file, { styleId: STYLE }).map((i) => i.ruleId);
    assert.ok(rules(".search-input { border-radius: 999px; background: var(--slot); }", "a.css").includes("input-not-pill"));
    assert.ok(rules(".panel { border-radius: 20px; }", "a.css").includes("non-scale-radius"));
    assert.ok(rules("<select><option>1</option></select>", "a.html").includes("no-native-pickers"));
    assert.deepEqual(rules('<select class="l-select" aria-label="Порядок"><option>1</option></select>', "a.html"), []);
    assert.ok(!rules('<select onChange={(e) => pick(e)} className="l-select" />', "A.tsx").includes("no-native-pickers"));
    const alien = rules(".card { border: 1px solid #ff3300; border-radius: 12px; box-shadow: 6px 6px 0 #000; }", "a.css");
    assert.ok(alien.includes("card-colored-border") && alien.includes("no-hard-offset-shadow"));
    assert.deepEqual(rules(".pane { border: 3px solid var(--wall); border-radius: 12px; box-shadow: inset 3px 5px 0 var(--wall); }", "a.css"), []);
  });

  it("init ставит набор, чужой акцент отклоняется", () => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "kc-lacuna-"));
    try {
      initKit(ROOT, { style: STYLE, stack: "html", cwd });
      for (const rel of loadKitRegistry(ROOT, STYLE).core.files) assert.ok(fs.existsSync(path.join(cwd, "kockers", rel)), rel);
      assert.throws(() => initKit(ROOT, { style: STYLE, stack: "html", cwd, dir: "other", accent: "amber" }), /один акцент/);
      assert.throws(() => initKit(ROOT, { style: STYLE, stack: "html", cwd, dir: "icons", icons: true }), /убери --icons/);
      assert.ok(!fs.existsSync(path.join(cwd, "icons")));
    } finally {
      fs.rmSync(cwd, { recursive: true, force: true });
    }
  });

  it("книга ссылается только на свои файлы", () => {
    for (const [, rel] of read("book/index.html").matchAll(/(?:src|href)="((?!data:|#)[^"]+)"/g)) {
      assert.ok(fs.existsSync(rel.startsWith("kit/") ? path.join(DIR, rel) : path.join(DIR, "book", rel)), rel);
    }
  });
});
