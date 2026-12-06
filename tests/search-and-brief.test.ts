import assert from "node:assert/strict";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { buildBrief, renderBriefMarkdown } from "../src/core/brief.js";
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
    assert.ok(brief.selectedStyle.guideSummary.length > 0);
    assert.ok(brief.selectedStyle.tokensCss.length > 0);

    assert.match(brief.markdown, /## Выбранный стиль: Kockers Soft Minimal \(kockers-soft-minimal\)/);
    assert.match(brief.markdown, /### Краткий гайд стиля/);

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
});
