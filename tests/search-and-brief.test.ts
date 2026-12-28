import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BRIEF_MAX_CHARS, buildBrief, renderBriefMarkdown } from "../src/core/brief.js";
import { loadKnowledge } from "../src/core/loader.js";
import {
  normalizeSearchText,
  searchEntries,
  tokenize,
} from "../src/core/search.js";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { index } = loadKnowledge(REPO_ROOT, { strict: true });

describe("BM25 search over real knowledge base", () => {
  it("normalizes yo/e and tokenizes Russian and English queries", () => {
    assert.equal(normalizeSearchText("Жёсткая Скруглённая Ёлка"), "жесткая скругленная елка");
    assert.deepEqual(tokenize("прокрутка 165 fps"), ["прокрутка", "165", "fps"]);
  });

  it("finds relevant entries for Russian queries with morphology and yo/e equivalence", () => {
    const scrollHits = searchEntries(index, { query: "прокрутка 165 fps", limit: 5 });
    assert.ok(scrollHits.length > 0);
    assert.ok(
      scrollHits.slice(0, 3).some((h) => h.entry.id === "desktop-tauri/scroll-165fps-compositing"),
    );

    const scrollbarHits = searchEntries(index, { query: "скроллбар", limit: 5 });
    assert.ok(scrollbarHits.length > 0);
    assert.ok(
      scrollbarHits
        .slice(0, 3)
        .some((h) => h.entry.id === "anti-patterns/native-scrollbar-and-pickers"),
    );

    const borderHits = searchEntries(index, { query: "боковой border", limit: 5 });
    assert.ok(borderHits.length > 0);
    assert.ok(
      borderHits
        .slice(0, 3)
        .some((h) => h.entry.id === "anti-patterns/side-border-on-rounded-card"),
    );

    const copyHits = searchEntries(index, { query: "канцелярит", limit: 5 });
    assert.ok(copyHits.length > 0);
    assert.ok(
      copyHits.slice(0, 5).some((h) => h.entry.domain === "copy"),
    );

    const withYo = searchEntries(index, { query: "скруглённой карточке", limit: 5 });
    const withE = searchEntries(index, { query: "скругленной карточке", limit: 5 });
    assert.ok(withYo.length > 0);
    assert.deepEqual(
      withYo.map((h) => h.entry.id),
      withE.map((h) => h.entry.id),
    );
  });

  it("finds relevant entries for English technical queries", () => {
    const willChangeHits = searchEntries(index, { query: "will-change", limit: 5 });
    assert.ok(willChangeHits.length > 0);
    assert.ok(
      willChangeHits.some((h) =>
        h.entry.id.includes("scroll") || h.entry.body.toLowerCase().includes("will-change"),
      ),
    );

    const springHits = searchEntries(index, { query: "spring", limit: 5 });
    assert.ok(springHits.length > 0);
    assert.ok(
      springHits.some(
        (h) =>
          h.entry.id === "principles/motion-with-purpose" ||
          h.entry.tags.some((t) => t.toLowerCase().includes("spring")) ||
          h.entry.body.toLowerCase().includes("spring"),
      ),
    );

    const touchHits = searchEntries(index, { query: "touch target", limit: 5 });
    assert.ok(touchHits.length > 0);
    assert.ok(
      touchHits.some((h) =>
        h.entry.tags.some((t) => t.toLowerCase().includes("touch")) ||
        h.entry.body.toLowerCase().includes("touch"),
      ),
    );
  });

  it("applies facet filters: kind, platform (including all), severity, tag and limit", () => {
    const principles = searchEntries(index, { kind: "principle", limit: 50 });
    assert.ok(principles.length > 0);
    assert.ok(principles.every((h) => h.entry.kind === "principle"));

    const tauriHits = searchEntries(index, { platform: "windows-tauri", limit: 100 });
    assert.ok(tauriHits.length > 0);
    assert.ok(
      tauriHits.every(
        (h) =>
          h.entry.platforms.includes("windows-tauri") ||
          h.entry.platforms.includes("all"),
      ),
    );
    assert.ok(tauriHits.some((h) => h.entry.platforms.includes("all")));
    assert.ok(tauriHits.some((h) => h.entry.platforms.includes("windows-tauri")));
    assert.equal(
      tauriHits.some(
        (h) =>
          h.entry.platforms.includes("android-compose") &&
          !h.entry.platforms.includes("windows-tauri") &&
          !h.entry.platforms.includes("all"),
      ),
      false,
    );

    const criticalHits = searchEntries(index, { severity: "critical", limit: 50 });
    assert.ok(criticalHits.length > 0);
    assert.ok(criticalHits.every((h) => h.entry.severity === "critical"));

    const sampleTag = index.entries[0].tags[0];
    const tagHits = searchEntries(index, { tag: sampleTag, limit: 50 });
    assert.ok(tagHits.length > 0);
    assert.ok(
      tagHits.every((h) =>
        h.entry.tags.some((t) => normalizeSearchText(t) === normalizeSearchText(sampleTag)),
      ),
    );

    const limited = searchEntries(index, { limit: 3 });
    assert.equal(limited.length, 3);
  });
});

describe("buildBrief and renderBriefMarkdown", () => {
  it("includes style selection and reference prompt for new-app and redesign", () => {
    for (const taskType of ["new-app", "redesign"] as const) {
      const brief = buildBrief(index, {
        taskType,
        platforms: ["windows-tauri"],
      });

      assert.ok(brief.styleSelection, `Expected styleSelection for ${taskType}`);
      const styleNames = brief.styleSelection.availableStyles.map((s) => s.name);
      assert.ok(styleNames.includes("Kockers Soft Minimal"));
      assert.ok(styleNames.includes("Material 3 Expressive"));
      assert.match(brief.styleSelection.instruction, /референс/i);

      assert.match(brief.markdown, /## Выбор подстиля дизайна/);
      assert.match(brief.markdown, /Kockers Soft Minimal/);
      assert.match(brief.markdown, /Material 3 Expressive/);
      assert.match(brief.markdown, /референс/i);

      const reRendered = renderBriefMarkdown(brief);
      assert.equal(reRendered, brief.markdown);
    }
  });

  it("omits styleSelection for bugfix and feature when not needed", () => {
    const bugfixBrief = buildBrief(index, { taskType: "bugfix", platforms: ["web"] });
    assert.equal(bugfixBrief.styleSelection, undefined);
    assert.equal(bugfixBrief.selectedStyle, undefined);
    assert.ok(bugfixBrief.principles.length > 0);
    assert.ok(bugfixBrief.antiPatterns.length > 0);
  });

  it("includes style guide and tokens when styleId is provided", () => {
    const brief = buildBrief(index, {
      taskType: "new-app",
      platforms: ["web"],
      styleId: "kockers-soft-minimal",
    });

    assert.ok(brief.selectedStyle);
    assert.equal(brief.selectedStyle.id, "kockers-soft-minimal");
    assert.equal(brief.selectedStyle.name, "Kockers Soft Minimal");
    assert.equal(brief.selectedStyle.kit, true);
    assert.ok(brief.selectedStyle.card.length >= 5 && brief.selectedStyle.card.length <= 25);

    assert.match(brief.markdown, /## Выбранный стиль: Kockers Soft Minimal \(kockers-soft-minimal\)/);
    assert.match(brief.markdown, /- Радиусы: .*card 28/);
    assert.match(brief.markdown, /- Высоты: .*field 44/);
    assert.match(brief.markdown, /craft init --style kockers-soft-minimal/);
    assert.doesNotMatch(brief.markdown, /## Выбор подстиля дизайна/);

    const m3Brief = buildBrief(index, {
      taskType: "redesign",
      platforms: ["android-compose"],
      styleId: "material-3-expressive",
    });
    assert.ok(m3Brief.selectedStyle);
    assert.equal(m3Brief.selectedStyle.name, "Material 3 Expressive");
    assert.match(m3Brief.markdown, /## Выбранный стиль: Material 3 Expressive \(material-3-expressive\)/);

    assert.throws(
      () => buildBrief(index, { taskType: "new-app", styleId: "non-existent-style" }),
      /не найден/,
    );
  });

  it("stays within the v2 budget without desktop and sqlite leaks or truncation", () => {
    const cases: Parameters<typeof buildBrief>[1][] = [
      { taskType: "new-app", platforms: ["web"], styleId: "kockers-soft-minimal" },
      { taskType: "new-app", platforms: ["web"] },
      { taskType: "redesign", platforms: ["android-compose"], styleId: "material-3-expressive" },
      { taskType: "feature", platforms: ["windows-tauri"] },
      { taskType: "audit", platforms: ["all"] },
    ];
    for (const opts of cases) {
      const { markdown } = buildBrief(index, opts);
      assert.ok(markdown.length <= BRIEF_MAX_CHARS, `${JSON.stringify(opts)}: ${markdown.length}`);
      assert.doesNotMatch(markdown, /…/);
      assert.doesNotMatch(markdown, /SQLite/i);
    }
    const web = buildBrief(index, cases[0]).markdown;
    assert.doesNotMatch(web, /WebView2|165fps/i);
    assert.match(web, /## Порядок работы\n1\. .*\n2\. .*\n3\. .*craft_check/);
    assert.match(web, /recipes\/form-dialog/);
  });

  it("puts law, boundary and signature first in the style card and never trims them", () => {
    const base = index.styles.find((s) => s.id === "kockers-soft-minimal");
    assert.ok(base);
    const style = {
      ...base,
      law: `Закон стиля ${"очень ".repeat(30)}длинный.`,
      boundary: `Граница стиля ${"тоже ".repeat(30)}длинная.`,
      signature: Array.from({ length: 5 }, (_, i) => `признак ${i + 1} ${"с подробностями ".repeat(6)}`.trim()),
    };
    const { selectedStyle, markdown } = buildBrief(
      { ...index, styles: [style] },
      { taskType: "new-app", platforms: ["web"], styleId: style.id },
    );
    assert.deepEqual(selectedStyle?.card.slice(0, 3), [
      `- Закон: ${style.law}`,
      `- Граница: ${style.boundary}`,
      `- Узнаётся по: ${style.signature.join("; ")}`,
    ]);
    assert.match(selectedStyle?.card[3] ?? "", /^- Поверхности: /);
    assert.ok(markdown.length <= BRIEF_MAX_CHARS, String(markdown.length));
    for (const line of selectedStyle?.card ?? []) assert.ok(markdown.includes(line), line);
  });

  it("includes opt-in topics only when requested", () => {
    const plain = buildBrief(index, { taskType: "feature", platforms: ["windows-tauri"] });
    const withSqlite = buildBrief(index, { taskType: "feature", platforms: ["windows-tauri"], topics: ["sqlite"] });
    const sqliteIds = index.entries.filter((e) => e.tags.includes("sqlite")).map((e) => e.id);
    assert.ok(sqliteIds.length > 0);
    const ids = (b: typeof plain) => [...b.principles, ...b.antiPatterns, ...b.rules, ...b.checklists].map((i) => i.id);
    assert.ok(!ids(plain).some((id) => sqliteIds.includes(id)));
    assert.ok(ids(withSqlite).some((id) => sqliteIds.includes(id)));
  });

  it("omits recipes for bugfix", () => {
    assert.equal(buildBrief(index, { taskType: "bugfix", platforms: ["web"] }).recipes.length, 0);
  });
});

describe("recipes", () => {
  const kitCss = (id: string): string => fs.readFileSync(path.join(process.cwd(), "knowledge/styles", id, "kit/kockers.css"), "utf8");
  const recipes = index.entries.filter((e) => e.kind === "recipe");

  it("has nine screen recipes", () => {
    assert.equal(recipes.length, 9);
  });

  it("uses only kit classes that exist in kockers.css", () => {
    for (const r of recipes) {
      const css = kitCss(r.tags.includes("kockers-premium-street") ? "kockers-premium-street" : "kockers-soft-minimal");
      for (const m of r.body.matchAll(/class="([^"]+)"/g)) {
        for (const cls of m[1].split(/\s+/).filter((c) => c.startsWith("t-"))) {
          assert.ok(css.includes(`.${cls}`), `${r.id}: .${cls}`);
        }
      }
    }
  });
});
