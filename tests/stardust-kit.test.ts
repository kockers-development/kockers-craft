import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { checkContent } from "../src/core/checker.js";
import { addKitComponents, initKit, loadKitRegistry } from "../src/core/kit.js";
import { renderKitCss } from "../src/core/kit-tokens.js";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const STYLE = "kockers-stardust";
const STYLE_DIR = path.join(REPO_ROOT, "knowledge", "styles", STYLE);
const KIT = path.join(STYLE_DIR, "kit");
const read = (rel: string) => fs.readFileSync(path.join(STYLE_DIR, rel), "utf8");
const tokens = JSON.parse(read("tokens.json"));
const styleJson = JSON.parse(read("style.json"));

type Theme = "dark" | "light";
type Dot = { key?: string | number; group?: number; x: number; y: number };
interface DustApi {
  figures: Record<string, (w: number, h: number, tone: string) => Dot[]>;
  board: (w: number, h: number) => Dot[];
  swell: (x: number, y: number, spot: { l: number; r: number; y: number; h: number; pad: number }, join: boolean) => { r: number; tone: string };
  match: (alive: Dot[], points: Dot[]) => { pairs: (Dot | null)[]; left: Dot[] };
}

const colors: Record<string, Record<Theme, string>> = Object.fromEntries(tokens.color.tokens.map((t: { name: string; value: Record<Theme, string> }) => [t.name, t.value]));
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

function loadDust(): DustApi {
  class Observer {
    observe() {}
  }
  const window: { customElements: object; Kockers?: { dust: DustApi } } = { customElements: {} };
  const media = () => ({ matches: false, addEventListener() {} });
  vm.runInNewContext(read("kit/dust.js"), {
    window,
    customElements: { get: () => undefined, define() {} },
    matchMedia: media,
    HTMLElement: class {},
    IntersectionObserver: Observer,
    ResizeObserver: Observer,
    MutationObserver: Observer,
    document: { documentElement: {} },
  });
  return window.Kockers!.dust;
}

describe("kit стиля kockers-stardust", () => {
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
    assert.deepEqual(Object.values(styleJson.radii).sort(), values("radius").sort());
    for (const value of Object.values(styleJson.motion.durations)) assert.ok(values("duration").includes(value), String(value));
  });

  it("текст читается на любой поверхности, точки графика видны", () => {
    for (const theme of ["dark", "light"] as const) {
      const pairs: [string, string, number][] = [
        ...["ground", "surface", "raised", "hover", "hover-strong"].flatMap((bg): [string, string, number][] => [["fg", bg, 4.5], ["dim", bg, 4.5]]),
        ["accent-ink", "accent", 4.5],
        ["danger-ink", "danger", 4.5],
        ["danger", "surface", 4.5],
        ["accent", "raised", 3],
        ["dust-ink", "dust-field", 4.5],
        ...Array.from({ length: 8 }, (_, i): [string, string, number] => [`dust-${i + 1}`, "surface", 3]),
      ];
      for (const [ink, bg, min] of pairs) {
        const got = contrast(colors[ink][theme], colors[bg][theme]);
        assert.ok(got >= min, `${theme}: ${ink} на ${bg} — ${got.toFixed(2)}`);
      }
    }
  });

  it("файлы реестра на месте, импорты React закрыты registryDeps", () => {
    const reg = loadKitRegistry(REPO_ROOT, STYLE);
    for (const rel of reg.core.files) assert.ok(fs.existsSync(path.join(KIT, rel)), rel);
    const byName = new Map(reg.components.map((c) => [c.name, c]));
    const reach = (name: string, seen = new Set<string>()): Set<string> => {
      const comp = byName.get(name);
      assert.ok(comp, name);
      if (seen.has(name)) return seen;
      seen.add(name);
      for (const dep of comp.react?.registryDeps ?? []) reach(dep, seen);
      return seen;
    };
    for (const c of reg.components) {
      for (const rel of [c.docs, c.html, ...(c.react?.files ?? [])]) if (rel) assert.ok(fs.existsSync(path.join(KIT, rel)), `${c.name}: ${rel}`);
      const files = new Set([...reach(c.name)].flatMap((n) => byName.get(n)!.react?.files ?? []));
      for (const f of c.react?.files ?? []) {
        for (const m of read(`kit/${f}`).matchAll(/from "\.\/(\w+)"/g)) assert.ok(files.has(`react/${m[1]}.tsx`), `${c.name}: ./${m[1]}`);
      }
    }
  });

  it("у каждого компонента есть описание, в нём только существующие классы и функции", () => {
    const css = read("kit/kockers.css");
    const js = read("kit/kockers.js") + read("kit/dust.js");
    const docs = fs.readdirSync(path.join(KIT, "docs"), { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".md"));
    for (const c of loadKitRegistry(REPO_ROOT, STYLE).components) if (c.name !== "icon") assert.ok(c.docs, `${c.name}: нет описания`);
    for (const f of docs) {
      const text = read(`kit/docs/${f}`);
      assert.doesNotMatch(text, /title=|[A-Z]:\\Users/, f);
      for (const [cls] of text.matchAll(/\bt-[a-z]+(?:-[a-z]+)*/g)) assert.ok(css.includes(`.${cls}`), `${f}: ${cls}`);
      for (const [, fn] of text.matchAll(/Kockers\.(?:dust\.)?(\w+)/g)) assert.match(js, new RegExp(`\\b${fn}\\b`), `${f}: ${fn}`);
    }
  });

  it("все переменные из kockers.css объявлены", () => {
    const css = read("kit/kockers.css");
    const fromBaseUi = ["--accordion-panel-height", "--anchor-width", "--available-height"];
    const known = new Set([...(read("kit/tokens.css") + css + read("kit/kockers.js")).matchAll(/(--[\w-]+)["']?\s*[:,]/g)].map((m) => m[1]));
    for (const m of css.matchAll(/var\((--[\w-]+)\)/g)) assert.ok(known.has(m[1]) || fromBaseUi.includes(m[1]), m[1]);
  });

  it("init и add ставят движок точек вместе с набором, чужой акцент отклоняется", () => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "kc-stardust-"));
    try {
      const init = initKit(REPO_ROOT, { style: STYLE, stack: "react", cwd });
      assert.ok(fs.existsSync(path.join(cwd, "src/kockers/dust.js")));
      assert.ok(init.imports.some((l) => l.includes("dust.js")));
      const added = addKitComponents(REPO_ROOT, { style: STYLE, stack: "react", cwd, names: ["tabs"] });
      assert.deepEqual(added.files.map((f) => path.basename(f.path)).sort(), ["Dust.tsx", "Tabs.tsx"]);
      assert.throws(() => initKit(REPO_ROOT, { style: STYLE, stack: "html", cwd, accent: "amber" }), /один акцент/);
    } finally {
      fs.rmSync(cwd, { recursive: true, force: true });
    }
  });

  it("проходит чекер", () => {
    for (const f of ["kit/kockers.css", "kit/tokens.css", "kit/tailwind.css", "kit/kockers.js", "kit/dust.js"]) {
      assert.deepEqual(checkContent(read(f), path.join(STYLE_DIR, f), { styleId: STYLE }).map((i) => `${i.ruleId}:${i.line}`), [], f);
    }
  });
});

describe("движок точек", () => {
  const dust = loadDust();

  it("наконечник стрелки сходится в одну точку", () => {
    const rows = new Map<number, number>();
    for (const p of dust.figures.arrow(320, 120, "accent")) rows.set(p.y, (rows.get(p.y) ?? 0) + 1);
    const widths = [...rows.entries()].sort((a, b) => a[0] - b[0]).map(([, n]) => n);
    assert.deepEqual(widths.slice(-8), [15, 13, 11, 9, 7, 5, 3, 1]);
    assert.deepEqual(new Set(widths.slice(0, -8)), new Set([3]));
  });

  it("при смене одного разряда точки другого остаются на месте", () => {
    const digit = (group: number, keys: string[]) => keys.map((k) => ({ key: `${group}:${k}`, group, x: 0, y: 0 }));
    const tens = digit(1, ["a", "b", "c"]);
    const before = [...tens, ...digit(0, ["a", "b"])];
    const { pairs, left } = dust.match(before, [...digit(1, ["a", "b", "c"]), ...digit(0, ["b", "c", "d"])]);
    assert.deepEqual(pairs.slice(0, 3), tens);
    assert.equal(pairs[3], before[4]);
    assert.equal(pairs[4], before[3]);
    assert.equal(pairs[5], null);
    assert.equal(left.length, 0);
  });

  it("табло растит точки только под выбранным пунктом, в светлой теме под подписью нет просветов", () => {
    const dots = dust.board(280, 44);
    const spot = { l: 104, r: 184, y: 22, h: 36, pad: 24 };
    for (const p of dots) {
      const { r, tone } = dust.swell(p.x, p.y, spot, true);
      assert.ok(p.x - r >= 0 && p.x + r <= 280 && p.y - r >= 0 && p.y + r <= 44, "точка за дорожкой");
      if (p.x < 102 || p.x > 186) assert.equal(tone, "line");
    }
    const covered = (join: boolean) => {
      for (let x = 128; x <= 160; x += 0.5) {
        for (let y = 16; y <= 28; y += 0.5) if (!dots.some((p) => Math.hypot(p.x - x, p.y - y) <= dust.swell(p.x, p.y, spot, join).r)) return false;
      }
      return true;
    };
    assert.equal(covered(true), true);
    assert.equal(covered(false), false);
  });
});
