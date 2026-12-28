import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { checkContent } from "../src/core/checker.js";
import { addKitComponents, getKitComponent, initKit, listKitComponents, loadKitRegistry } from "../src/core/kit.js";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const STYLE = "kockers-premium-street";
const STYLE_DIR = path.join(REPO_ROOT, "knowledge", "styles", STYLE);
const KIT = path.join(STYLE_DIR, "kit");

type Tok = { name: string; value: string | Record<string, string> };
type TypeStyle = { name: string; fontWeight: number };
type TierItem = { id: string; name: string; range?: string; tokens: Record<string, Record<string, string>> };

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

const tmpRoots: string[] = [];
function tmpProject(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kc-street-"));
  tmpRoots.push(dir);
  return dir;
}

after(() => {
  for (const dir of tmpRoots) fs.rmSync(dir, { recursive: true, force: true });
});

describe("kit стиля kockers-premium-street", () => {
  it("содержит CSS, JS, 5 шрифтов, 34 иконки и документацию компонентов", () => {
    for (const f of ["tokens.css", "kockers.css", "kockers.js", "tailwind.css", "registry.json"]) {
      assert.ok(fs.existsSync(path.join(KIT, f)), f);
    }
    assert.equal(fs.readdirSync(path.join(KIT, "fonts")).filter((f) => f.endsWith(".woff2")).length, 5);
    const icons = fs.readdirSync(path.join(KIT, "icons")).map((f) => path.basename(f, ".svg")).sort();
    assert.equal(icons.length, 34);
    const drawn = kitJs.slice(kitJs.indexOf("var ICONS = {"), kitJs.indexOf("};", kitJs.indexOf("var ICONS = {")));
    assert.deepEqual([...drawn.matchAll(/^    "([\w-]+)":/gm)].map((m) => m[1]).sort(), icons);
    const docs = fs.readdirSync(path.join(KIT, "docs", "components"));
    for (const name of ["Button", "TierBadge", "Slider", "Select", "Card", "Chip", "Dialog", "Table", "Tabs"]) {
      assert.ok(docs.includes(`${name}.md`), name);
    }
  });

  it("каждый шрифт из tokens.json лежит в kit и подключён через @font-face", () => {
    for (const f of tokens.type.fonts) {
      assert.ok(fs.existsSync(path.join(KIT, f.file)), f.file);
      assert.ok(tokensCss.includes(`url("${f.file}")`), f.file);
    }
  });

  it("не использует вес 300 ни в токенах, ни в CSS", () => {
    const styles: TypeStyle[] = tokens.type.groups.flatMap((g: { styles: TypeStyle[] }) => g.styles);
    for (const s of styles) assert.ok(s.fontWeight >= 400, `${s.name}: ${s.fontWeight}`);
    for (const [label, text] of [["kockers.css", kitCss], ["tokens.css", tokensCss], ["tailwind.css", tailwindCss]]) {
      assert.doesNotMatch(text, /font-weight:\s*300\b/, label);
    }
    assert.ok(tokens.type.fonts.every((f: { weight: string }) => f.weight !== "300"));
    assert.doesNotMatch(guide, /`300`(?!\s*не)/);
  });

  it("текст читается на бумаге каждого ранга в обеих темах", () => {
    const luminance = (hex: string) =>
      [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
        .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
    const contrast = (a: string, b: string) => {
      const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
      return (high + 0.05) / (low + 0.05);
    };
    for (const theme of ["light", "dark"]) {
      const ink = resolveColor("accent-ink", theme);
      for (const fill of ["accent", "crimson", "cut"]) assert.ok(contrast(ink, resolveColor(fill, theme)) >= 4.5, `accent-ink на ${fill} (${theme})`);
      for (const tier of tokens.tiers.items as TierItem[]) {
        const of = (name: string) => tier.tokens[name]?.[theme] ?? resolveColor(name, theme);
        for (const text of ["fg", "dim", "danger", "ok"]) {
          for (const paper of ["ground", "surface", "raised"]) {
            const got = contrast(of(text), of(paper));
            assert.ok(got >= 4.5, `${tier.id} ${theme}: ${text} на ${paper} ${got.toFixed(2)}`);
          }
        }
        assert.ok(contrast(of("tier-accent-ink"), of("tier-accent")) >= 4.5, `${tier.id} ${theme}: плашка ранга`);
        assert.equal(tier.tokens.accent, undefined, `${tier.id} меняет лайм`);
      }
    }
  });

  it("наклейка бывает только у своего: край и тень завязаны на data-mine", () => {
    const rules = [...kitCss.replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)];
    const stickers = rules.filter(([, , body]) => /box-shadow:[^;]*var\(--sh-mine/.test(body)).map(([, selector]) => selector.trim());
    assert.ok(stickers.length > 0);
    for (const part of stickers.flatMap((selector) => selector.split(/,(?![^(]*\))/))) assert.match(part, /data-mine|data-peel|\.t-rate|\.t-sticker|\.sticker-diecut/, part);
    const quiet = rules.filter(([, selector]) => /(?:^|[\s,(])\.t-(?:card|avg|tier-badge|table|btn)\b/.test(selector) && !/:hover|:active|data-mine|:focus|\.t-rate/.test(selector));
    for (const [, selector, body] of quiet) assert.doesNotMatch(body, /box-shadow:(?! none| inset)/, selector.trim());
    for (const f of fs.readdirSync(path.join(KIT, "html"))) {
      const html = read(`kit/html/${f}`);
      assert.doesNotMatch(html, /<[^>]*\bt-(?:avg|tier-badge)\b[^>]*data-mine/, f);
    }
  });

  it("tokens.css синхронизирован с tokens.json включая все 7 тем рангов", () => {
    for (const tok of tokens.color.tokens as Tok[]) {
      for (const theme of ["light", "dark"]) {
        const raw = typeof tok.value === "string" ? tok.value : tok.value[theme];
        const css = raw.startsWith("{") ? `var(--${raw.slice(1, -1)})` : raw;
        assert.ok(tokensCss.includes(`--${tok.name}: ${css};`), `${tok.name} (${theme})`);
      }
    }
    const tierItems: TierItem[] = tokens.tiers.items;
    assert.deepEqual(
      tierItems.map((t) => t.id),
      ["unrated", "dirt", "bronze", "silver", "gold", "platinum", "diamond"],
    );
    for (const tier of tierItems) {
      assert.ok(tokensCss.includes(`[data-tier="${tier.id}"]`), `tier selector ${tier.id}`);
      assert.ok(tokensCss.includes(`[data-theme="dark"][data-tier="${tier.id}"]`), `dark tier selector ${tier.id}`);
      for (const theme of ["light", "dark"]) {
        assert.ok(tokensCss.includes(`--tier-accent: ${tier.tokens["tier-accent"][theme]};`), `${tier.id} ${theme}`);
      }
    }
    for (const family of ["spacing", "radius", "size", "duration", "easing", "zIndex"]) {
      for (const tok of tokens[family].tokens as Tok[]) {
        assert.ok(tokensCss.includes(`--${tok.name}: ${tok.value};`), `${family}: ${tok.name}`);
      }
    }
  });

  it("style.json совпадает с tokens.json по палитре, радиусам и движению", () => {
    const paletteMap: Record<string, string> = {
      ground: "ground", surface: "surface", raised: "raised", fg: "fg", dim: "dim",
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

  it("GUIDE.md называет те же радиусы и высоты, что tokens.json", () => {
    const radiusLine = guide.split("\n").find((l) => l.includes("**Радиусы:**")) ?? "";
    const guideRadii = [...radiusLine.matchAll(/`(\d+) px`/g)].map((m) => Number(m[1]));
    assert.deepEqual(guideRadii, px(values("radius")));
    const heightLine = guide.split("\n").find((l) => l.includes("**Высоты:**")) ?? "";
    const guideHeights = [...new Set([...heightLine.matchAll(/`(\d+)`/g)].map((m) => Number(m[1])))];
    const sizeHeights = (tokens.size.tokens as Tok[])
      .filter((t) => ["size-kbd", "size-chip", "size-sm", "size-opt", "size-item", "size-touch", "size-md", "size-lg"].includes(t.name))
      .map((t) => Number.parseInt(String(t.value), 10));
    assert.deepEqual(guideHeights, sizeHeights);
  });

  it("описывает уличные компоненты и API рангов в CSS и JS", () => {
    for (const cls of [".btn-street", ".input-street", ".card-poster", ".sticker-diecut", ".t-tier-badge", ".t-slider", ".t-rate", ".t-opt", ".t-strip", ".t-nav"]) {
      assert.ok(kitCss.includes(cls), cls);
    }
    for (const fn of ["tier: tier", "fromScore", "select: select", "tabs: tabs", "dropzone: dropzone", "mine: mine", "stick: stick", "sound: sound"]) {
      assert.ok(kitJs.includes(fn), fn);
    }
  });

  it("реестр компонентов валиден и относительные импорты React закрыты registryDeps", () => {
    const reg = loadKitRegistry(REPO_ROOT, STYLE);
    const names = new Set(reg.components.map((c) => c.name));
    for (const rel of reg.core.files) assert.ok(fs.existsSync(path.join(KIT, rel)), rel);
    const fileOwner = new Map<string, string>();
    for (const c of reg.components) {
      for (const rel of [c.docs, c.html, ...(c.react?.files ?? [])].filter((x): x is string => Boolean(x))) {
        assert.ok(fs.existsSync(path.join(KIT, rel)), `${c.name}: ${rel}`);
      }
      for (const dep of c.react?.registryDeps ?? []) assert.ok(names.has(dep), `${c.name} → ${dep}`);
      assert.ok(c.usage.split("\n").length <= 10, `${c.name}: пример длиннее 10 строк`);
      for (const f of c.react?.files ?? []) if (!fileOwner.has(path.basename(f, ".tsx"))) fileOwner.set(path.basename(f, ".tsx"), c.name);
    }
    for (const c of reg.components) {
      const own = new Set((c.react?.files ?? []).map((f) => path.basename(f, ".tsx")));
      const reachable = new Set<string>([c.name]);
      const queue = [...(c.react?.registryDeps ?? [])];
      while (queue.length) {
        const n = queue.shift()!;
        if (reachable.has(n)) continue;
        reachable.add(n);
        queue.push(...(reg.components.find((x) => x.name === n)?.react?.registryDeps ?? []));
      }
      for (const f of c.react?.files ?? []) {
        const src = fs.readFileSync(path.join(KIT, f), "utf8");
        for (const m of src.matchAll(/from "\.\/(\w+)"/g)) {
          const owner = fileOwner.get(m[1]);
          assert.ok(own.has(m[1]) || (owner && reachable.has(owner)), `${c.name}: импорт ./${m[1]} не в registryDeps`);
        }
      }
    }
    const list = listKitComponents(REPO_ROOT, STYLE);
    assert.ok(list.some((c) => c.name === "tier-badge"));
    assert.ok(list.some((c) => c.name === "slider"));
    const badge = getKitComponent(REPO_ROOT, STYLE, "tier-badge", "react");
    assert.equal(badge.files[0].path, "react/TierBadge.tsx");
  });

  it("initKit и addKitComponents разворачивают HTML и React для kockers-premium-street", () => {
    const htmlCwd = tmpProject();
    const htmlRes = initKit(REPO_ROOT, { style: STYLE, stack: "html", cwd: htmlCwd, icons: true });
    for (const rel of ["tokens.css", "kockers.css", "kockers.js", "tailwind.css", "fonts/SofiaSans.woff2", "icons/search.svg"]) {
      assert.ok(fs.existsSync(path.join(htmlCwd, "kockers", rel)), rel);
    }
    assert.ok(htmlRes.files.every((f) => f.status === "written"));

    const reactCwd = tmpProject();
    initKit(REPO_ROOT, { style: STYLE, stack: "react", cwd: reactCwd });
    const addRes = addKitComponents(REPO_ROOT, { style: STYLE, stack: "react", cwd: reactCwd, names: ["tier-badge", "slider", "card"] });
    const uiFiles = fs.readdirSync(path.join(reactCwd, "src", "components", "ui")).sort();
    assert.deepEqual(uiFiles, ["Card.tsx", "Slider.tsx", "TierBadge.tsx"]);
    assert.deepEqual(addRes.usage.map((u) => u.name).sort(), ["card", "slider", "tier-badge"]);
  });

  it("проходит чекер со styleId=kockers-premium-street и ловит запрещённые формы", () => {
    for (const f of ["kit/kockers.css", "kit/tokens.css", "kit/tailwind.css", "kit/kockers.js"]) {
      const issues = checkContent(read(f), path.join(STYLE_DIR, f), { styleId: STYLE });
      assert.deepEqual(issues.map((i) => `${i.ruleId}:${i.line}`), [], f);
    }
    const badTailwind = checkContent('<div class="rounded-md border-l-4">bad</div>', "Card.tsx", { styleId: STYLE });
    assert.ok(badTailwind.some((i) => i.ruleId === "non-scale-radius"));
    assert.ok(badTailwind.some((i) => i.ruleId === "no-side-border-radius"));
    const badSideBorder = checkContent(".card { border-radius: 24px; border-left: 4px solid #32E05B; }", "card.css", { styleId: STYLE });
    assert.ok(badSideBorder.some((i) => i.ruleId === "no-side-border-radius"));
    const allowedHardShadow = checkContent(".card { border-radius: 24px; border: 2px solid #0B1536; box-shadow: 5px 5px 0 #0B1536; }", "card.css", { styleId: STYLE });
    assert.deepEqual(allowedHardShadow, []);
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
