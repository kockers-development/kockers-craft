import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { checkContent } from "../src/core/checker.js";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const STYLE_DIR = path.join(REPO_ROOT, "knowledge", "styles", "kockers-soft-minimal");
const KIT = path.join(STYLE_DIR, "kit");

type Tok = { name: string; value: string | Record<string, string> };
type TypeStyle = { name: string; fontWeight: number };

const read = (rel: string) => fs.readFileSync(path.join(STYLE_DIR, rel), "utf8");
const tokens = JSON.parse(read("tokens.json"));
const styleJson = JSON.parse(read("style.json"));
const guide = read("GUIDE.md");
const kitCss = read("kit/kockers.css");
const tokensCss = read("kit/tokens.css");
const tailwindCss = read("kit/tailwind.css");
const kitJs = read("kit/kockers.js");

const colors = new Map<string, Tok>(tokens.color.tokens.map((t: Tok) => [t.name, t]));
function resolveColor(name: string, theme: string): string {
  const tok = colors.get(name);
  assert.ok(tok, `нет цветового токена ${name}`);
  const raw = typeof tok.value === "string" ? tok.value : tok.value[theme];
  const ref = /^\{(.+)\}$/.exec(raw);
  return ref ? resolveColor(ref[1], theme) : raw;
}
const values = (family: string) => (tokens[family].tokens as Tok[]).map((t) => String(t.value));
const px = (list: string[]) => list.map((v) => Number.parseInt(v, 10));

describe("kit стиля kockers-soft-minimal", () => {
  it("содержит CSS, JS, шрифты, иконки, знак и описания компонентов", () => {
    for (const f of ["tokens.css", "kockers.css", "kockers.js", "tailwind.css"]) {
      assert.ok(fs.existsSync(path.join(KIT, f)), f);
    }
    assert.deepEqual(fs.readdirSync(path.join(KIT, "fonts")).sort(), [
      "KockersSans-Bold.woff2",
      "KockersSans-Medium.woff2",
      "KockersSans-Regular.woff2",
    ]);
    assert.equal(fs.readdirSync(path.join(KIT, "icons")).filter((f) => f.endsWith(".svg")).length, 28);
    assert.ok(fs.readdirSync(path.join(KIT, "brand")).includes("kockers-mark.svg"));
    const docs = fs.readdirSync(path.join(KIT, "docs", "components"));
    for (const name of ["Select", "Accordion", "Tabs", "Table", "MediaCard", "Dropzone", "Button", "Dialog"]) {
      assert.ok(docs.includes(`${name}.md`), name);
    }
  });

  it("каждый шрифт из tokens.json лежит в kit и подключён через @font-face", () => {
    for (const f of tokens.type.fonts) {
      assert.ok(fs.existsSync(path.join(KIT, f.file)), f.file);
      assert.ok(tokensCss.includes(`url("${f.file}")`), f.file);
    }
  });

  it("не использует вес 300 ни в заголовках, ни в контролах", () => {
    const styles: TypeStyle[] = tokens.type.groups.flatMap((g: { styles: TypeStyle[] }) => g.styles);
    for (const s of styles) assert.ok(s.fontWeight >= 400, `${s.name}: ${s.fontWeight}`);
    for (const name of ["display-56", "screen-42", "section-28", "dialog-22", "card-18", "tile-15"]) {
      assert.equal(styles.find((s) => s.name === name)?.fontWeight, 700, name);
    }
    for (const [label, text] of [["kockers.css", kitCss], ["tokens.css", tokensCss], ["tailwind.css", tailwindCss]]) {
      assert.doesNotMatch(text, /font-weight:\s*300\b/, label);
    }
    assert.ok(tokens.type.fonts.every((f: { weight: string }) => f.weight !== "300"));
    assert.doesNotMatch(guide, /`300`(?!\s*не)/);
  });

  it("tokens.css совпадает с tokens.json по цветам обеих тем и статичным токенам", () => {
    for (const tok of tokens.color.tokens as Tok[]) {
      for (const theme of ["dark", "light"]) {
        const raw = typeof tok.value === "string" ? tok.value : tok.value[theme];
        const css = raw.startsWith("{") ? `var(--${raw.slice(1, -1)})` : raw;
        assert.ok(tokensCss.includes(`--${tok.name}: ${css};`), `${tok.name} (${theme})`);
      }
    }
    for (const family of ["spacing", "radius", "size", "duration", "easing", "scale", "opacity", "zIndex"]) {
      for (const tok of tokens[family].tokens as Tok[]) {
        assert.ok(tokensCss.includes(`--${tok.name}: ${tok.value};`), `${family}: ${tok.name}`);
      }
    }
  });

  it("style.json совпадает с tokens.json по палитре, радиусам и движению", () => {
    const paletteMap: Record<string, string> = {
      ground: "ground", surface: "cosmic", raised: "raised", fg: "fg", dim: "dim",
      accent: "accent", accentInk: "accent-ink", danger: "danger", ok: "ok", line: "line",
    };
    for (const theme of ["dark", "light"]) {
      for (const [key, tokenName] of Object.entries(paletteMap)) {
        assert.equal(styleJson.palette[theme][key].toLowerCase(), resolveColor(tokenName, theme).toLowerCase(), `${theme}.${key}`);
      }
    }
    assert.deepEqual(Object.values(styleJson.radii).sort(), values("radius").sort());
    for (const [name, value] of Object.entries(styleJson.motion.durations)) {
      assert.ok(values("duration").includes(value as string), `duration ${name}`);
    }
    for (const value of Object.values(styleJson.motion.curves)) {
      assert.ok(values("easing").includes(value as string), String(value));
    }
  });

  it("GUIDE.md называет те же радиусы, высоты и шрифтовые веса, что tokens.json", () => {
    const radiusLine = guide.split("\n").find((l) => l.includes("**Шесть радиусов:**")) ?? "";
    const guideRadii = [...radiusLine.matchAll(/`(\d+) px`/g)].map((m) => Number(m[1]));
    assert.deepEqual(guideRadii, px(values("radius")));
    const heightLine = guide.split("\n").find((l) => l.includes("**Высоты:**")) ?? "";
    const guideHeights = [...new Set([...heightLine.matchAll(/`(\d+)`/g)].map((m) => Number(m[1])))];
    const sizeHeights = (tokens.size.tokens as Tok[])
      .filter((t) => ["size-kbd", "size-chip", "size-sm", "size-item", "size-md", "size-field", "size-lg"].includes(t.name))
      .map((t) => Number.parseInt(String(t.value), 10));
    assert.deepEqual(guideHeights, sizeHeights);
    const weightsLine = guide.split("\n").find((l) => l.includes("**Шрифты:**")) ?? "";
    const guideWeights = [...weightsLine.matchAll(/`(\d00)`/g)].map((m) => m[1]).filter((w) => w !== "300");
    assert.deepEqual(guideWeights, tokens.type.fonts.map((f: { weight: string }) => f.weight));
  });

  it("акценты названы нейтрально, старые имена остались алиасами", () => {
    const names = [...colors.keys()];
    for (const n of ["acc-amber", "acc-sand", "acc-cobalt", "acc-gold"]) assert.ok(names.includes(n), n);
    assert.ok(!names.some((n) => /acc-(echo|markdown|horizon|buffer)/.test(n)));
    assert.equal(tokens.color.aliases.tokens["acc-echo"], "acc-amber");
    assert.ok(tokensCss.includes("--acc-echo: var(--acc-amber);"));
    assert.ok(tokensCss.includes("--surface: var(--cosmic);"));
  });

  it("описывает новые компоненты в CSS и JS", () => {
    for (const cls of [".t-select", ".t-accordion", ".t-table", ".t-card.media", ".t-card.summary", ".t-dropzone", ".t-grid", '[role="tab"]', '[aria-selected="true"]']) {
      assert.ok(kitCss.includes(cls), cls);
    }
    for (const fn of ["select: select", "tabs: tabs", "tips: tips", "dropzone: dropzone"]) {
      assert.ok(kitJs.includes(fn), fn);
    }
  });

  it("радиусы kit только из шкалы или концентрические производные", () => {
    const scale = new Set([...px(values("radius")), 0]);
    for (const m of kitCss.matchAll(/border-radius:\s*([^;}]+)/g)) {
      for (const lit of m[1].matchAll(/(?<![-\w(])(\d+)px/g)) {
        assert.ok(scale.has(Number(lit[1])), `радиус ${lit[1]}px вне шкалы: ${m[0]}`);
      }
    }
  });

  it("проходит собственный чекер без замечаний", () => {
    for (const f of ["kit/kockers.css", "kit/tokens.css", "kit/tailwind.css", "kit/kockers.js"]) {
      const issues = checkContent(read(f), path.join(STYLE_DIR, f));
      assert.deepEqual(issues.map((i) => `${i.ruleId}:${i.line}`), [], f);
    }
  });

  it("документация не требует title= и не содержит приватных данных", () => {
    const files = [
      ...fs.readdirSync(path.join(KIT, "docs")).filter((f) => f.endsWith(".md")).map((f) => path.join(KIT, "docs", f)),
      ...fs.readdirSync(path.join(KIT, "docs", "components")).map((f) => path.join(KIT, "docs", "components", f)),
      path.join(STYLE_DIR, "GUIDE.md"),
    ];
    for (const file of files) {
      const text = fs.readFileSync(file, "utf8");
      assert.doesNotMatch(text, /(?<!не )в `title`/, file);
      assert.doesNotMatch(text, /[A-Z]:\\Users|stillmvd|Bulychev|claude|gemini/i, file);
    }
  });
});
