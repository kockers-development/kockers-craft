import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
  extractSectionText,
  parseFrontmatter,
  parseMarkdownSections,
  serializeFrontmatter,
} from "../src/core/frontmatter.js";
import {
  KnowledgeValidationError,
  loadKnowledge,
  scanForSecrets,
} from "../src/core/loader.js";
import type { StyleDefinition } from "../src/core/types.js";
import {
  deleteEntry,
  upsertEntry,
  upsertStyle,
} from "../src/core/writer.js";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function makeTempWorkspace(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function makeSamplePalette(): StyleDefinition["palette"] {
  return {
    dark: {
      ground: "#0c0d10",
      surface: "#14161b",
      raised: "#1c1f26",
      fg: "#f4f6fa",
      dim: "#9aa3b2",
      accent: "#3b82f6",
      accentInk: "#ffffff",
      danger: "#ef4444",
      ok: "#22c55e",
      line: "rgba(255, 255, 255, 0.08)",
    },
    light: {
      ground: "#f6f7f9",
      surface: "#ffffff",
      raised: "#eef1f5",
      fg: "#111318",
      dim: "#5d6675",
      accent: "#2563eb",
      accentInk: "#ffffff",
      danger: "#dc2626",
      ok: "#16a34a",
      line: "rgba(17, 19, 24, 0.1)",
    },
  };
}

describe("frontmatter parsing and serialization", () => {
  it("parses inline arrays, multiline lists, quotes, booleans, numbers and russian strings", () => {
    const raw = [
      "---",
      "id: principles/test-entry",
      'title: "Сетка 4px: отступы и «воздух»"',
      "kind: principle",
      "domain: ui-ux",
      "platforms: [all, 'windows-tauri', \"web\"]",
      "severity: high",
      "tags:",
      "  - сетка",
      "  - 'отступы'",
      '  - "4px: шаг"',
      "summary: |",
      "  Первая строка описания.",
      "  Вторая строка описания.",
      "updated: 2026-04-01",
      "enabled: true",
      "weight: 42",
      "---",
      "",
      "## Суть",
      "Основной текст карточки на русском.",
      "",
      "## Как надо",
      "Держать ритм 4px и 8px.",
      "",
    ].join("\n");

    const parsed = parseFrontmatter(raw);
    assert.equal(parsed.hasFrontmatter, true);
    assert.equal(parsed.data.id, "principles/test-entry");
    assert.equal(parsed.data.title, "Сетка 4px: отступы и «воздух»");
    assert.deepEqual(parsed.data.platforms, ["all", "windows-tauri", "web"]);
    assert.deepEqual(parsed.data.tags, ["сетка", "отступы", "4px: шаг"]);
    assert.equal(parsed.data.summary, "Первая строка описания.\nВторая строка описания.");
    assert.equal(parsed.data.enabled, true);
    assert.equal(parsed.data.weight, 42);
    assert.match(parsed.body, /Основной текст карточки на русском\./);

    const sections = parseMarkdownSections(parsed.body);
    assert.equal(sections.length, 2);
    assert.equal(extractSectionText(parsed.body, ["Как надо"]), "Держать ритм 4px и 8px.");
  });

  it("handles missing and unclosed frontmatter properly", () => {
    const plain = "# Заголовок без метаданных\n\nТекст документа.";
    const parsed = parseFrontmatter(plain);
    assert.equal(parsed.hasFrontmatter, false);
    assert.deepEqual(parsed.data, {});
    assert.equal(parsed.body, plain);

    assert.throws(
      () => parseFrontmatter("---\nid: broken\ntitle: Без закрытия\n"),
      /Не закрыт блок YAML frontmatter/,
    );
  });

  it("performs lossless round-trip serialization", () => {
    const data: Record<string, unknown> = {
      id: "ru-text/round-trip-demo",
      title: "Заголовок: с двоеточием и \"кавычками\"",
      kind: "rule",
      domain: "copy",
      platforms: ["all", "web"],
      severity: "medium",
      tags: [
        "русский-текст",
        "интерфейс",
        "подписи-кнопок",
        "типографика",
        "длинная-категория-для-переноса-списка",
      ],
      summary: "Краткое резюме: без штампов #без-канцелярита",
      updated: "2026-04-02",
      avoid: "Строка 1\nСтрока 2",
      instead: "Короткое действие",
    };
    const body = "## Суть\n\nПиши просто и понятно.\n\n## Пример\n\nСохранить";

    const serialized = serializeFrontmatter(data, body);
    const reparsed = parseFrontmatter(serialized);

    assert.equal(reparsed.hasFrontmatter, true);
    assert.deepEqual(reparsed.data, data);
    assert.equal(reparsed.body.trim(), body.trim());
  });

  it("performs lossless round-trip for array items containing commas", () => {
    const data: Record<string, unknown> = {
      id: "ru-text/comma-tags",
      title: "Запятые в массивах",
      kind: "rule",
      domain: "copy",
      platforms: ["all"],
      severity: "medium",
      tags: ["дизайн, сетка", "отступы", "кнопки, формы"],
      summary: "Проверка экранирования запятых внутри элементов массива",
      updated: "2026-12-06",
    };
    const body = "## Суть\n\nЗапятая внутри элемента не разбивает массив.";

    const serialized = serializeFrontmatter(data, body);
    const reparsed = parseFrontmatter(serialized);

    assert.equal(reparsed.hasFrontmatter, true);
    assert.deepEqual(reparsed.data.tags, ["дизайн, сетка", "отступы", "кнопки, формы"]);
    assert.deepEqual(reparsed.data, data);
  });
});

describe("real knowledge base validation", () => {
  it("loads knowledge/ with zero errors, >=45 entries, core kinds, both styles and valid checker entryIds", () => {
    const result = loadKnowledge(REPO_ROOT, { strict: true });

    assert.equal(result.errors.length, 0);
    assert.ok(result.index.entries.length >= 45, `Expected >=45 entries, got ${result.index.entries.length}`);

    for (const kind of ["principle", "anti-pattern", "rule", "checklist"] as const) {
      assert.ok(
        result.index.counts.byKind[kind] > 0,
        `Expected at least one entry of kind "${kind}"`,
      );
    }

    const styleIds = new Set(result.index.styles.map((s) => s.id));
    assert.ok(styleIds.has("kockers-soft-minimal"));
    assert.ok(styleIds.has("material-3-expressive"));

    const entryIds = new Set(result.index.entries.map((e) => e.id));
    assert.equal(entryIds.size, result.index.entries.length);

    const checkerSource = fs.readFileSync(
      path.join(REPO_ROOT, "src", "core", "checker.ts"),
      "utf8",
    );
    const checkerEntryIds = new Set<string>();
    const re = /entryId:\s*"([^"]+)"/g;
    let match: RegExpExecArray | null;
    while ((match = re.exec(checkerSource)) !== null) {
      checkerEntryIds.add(match[1]);
    }
    assert.ok(checkerEntryIds.size >= 10);

    for (const id of checkerEntryIds) {
      assert.ok(entryIds.has(id), `checker.ts references missing entryId "${id}"`);
    }
  });
});

describe("secret and local path leak detector", () => {
  const tempDirs: string[] = [];

  after(() => {
    for (const dir of tempDirs) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("detects Windows user paths, GitHub tokens and private keys", () => {
    const winPathIssues = scanForSecrets(
      "Путь к настройкам: C:\\Users\\alice\\AppData\\Local\\app",
      "test.md",
    );
    assert.ok(winPathIssues.length > 0);

    const ghTokenIssues = scanForSecrets(
      "token = ghp_1234567890abcdefghijklmnop",
      "test.md",
    );
    assert.ok(ghTokenIssues.length > 0);

    const keyIssues = scanForSecrets(
      "-----BEGIN RSA PRIVATE KEY-----\nMIIE...",
      "test.md",
    );
    assert.ok(keyIssues.length > 0);

    const placeholderClean = scanForSecrets(
      "Используй шаблон C:\\Users\\<user>\\AppData\\Local\\app",
      "test.md",
    );
    assert.equal(placeholderClean.length, 0);
  });

  it("rejects knowledge file with leaked secret in strict mode", () => {
    const tmpRoot = makeTempWorkspace("kc-secret-test-");
    tempDirs.push(tmpRoot);

    const entryDir = path.join(tmpRoot, "knowledge", "principles");
    fs.mkdirSync(entryDir, { recursive: true });
    const badFile = path.join(entryDir, "leak.md");
    const content = serializeFrontmatter(
      {
        id: "principles/leak-demo",
        title: "Опасная карточка",
        kind: "principle",
        domain: "qa",
        platforms: ["all"],
        severity: "high",
        tags: ["security"],
        summary: "Содержит локальный путь и токен",
        updated: "2026-04-02",
      },
      "Локальный путь C:\\Users\\developer\\secret и токен ghp_1234567890abcdefghij123456",
    );
    fs.writeFileSync(badFile, content, "utf8");

    assert.throws(
      () => loadKnowledge(tmpRoot, { strict: true }),
      (err: unknown) =>
        err instanceof KnowledgeValidationError &&
        err.issues.length >= 2,
    );
  });
});

describe("writer CRUD and path traversal protection", () => {
  const tempDirs: string[] = [];

  after(() => {
    for (const dir of tempDirs) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("creates, updates and deletes entries in a temporary directory", () => {
    const tmpRoot = makeTempWorkspace("kc-writer-test-");
    tempDirs.push(tmpRoot);

    const created = upsertEntry(tmpRoot, {
      id: "principles/temp-card",
      title: "Временная карточка",
      kind: "principle",
      domain: "design",
      platforms: ["all"],
      severity: "high",
      tags: ["тест", "дизайн"],
      summary: "Первая версия карточки",
      body: "## Суть\n\nНачальное содержание.",
      updated: "2026-04-01",
    });

    assert.equal(created.entry.id, "principles/temp-card");
    assert.equal(created.filePath, "knowledge/principles/temp-card.md");
    assert.equal(created.index.entries.length, 1);
    assert.ok(fs.existsSync(path.join(tmpRoot, created.filePath)));

    const updated = upsertEntry(tmpRoot, {
      id: "principles/temp-card",
      title: "Обновлённая карточка",
      kind: "principle",
      domain: "design",
      platforms: ["all", "web"],
      severity: "critical",
      tags: ["тест", "обновлено"],
      summary: "Вторая версия карточки",
      body: "## Суть\n\nОбновлённое содержание.",
      updated: "2026-04-02",
    });

    assert.equal(updated.filePath, created.filePath);
    assert.equal(updated.entry.title, "Обновлённая карточка");
    assert.equal(updated.entry.severity, "critical");
    assert.equal(updated.index.entries.length, 1);

    const deleted = deleteEntry(tmpRoot, "principles/temp-card");
    assert.equal(deleted.deletedFile, created.filePath);
    assert.equal(deleted.index.entries.length, 0);
    assert.equal(fs.existsSync(path.join(tmpRoot, created.filePath)), false);

    assert.throws(
      () => deleteEntry(tmpRoot, "principles/temp-card"),
      /не найдена/,
    );
  });

  it("throws on target file path collision in upsertEntry without overwriting existing entry", () => {
    const tmpRoot = makeTempWorkspace("kc-collision-test-");
    tempDirs.push(tmpRoot);

    const first = upsertEntry(tmpRoot, {
      id: "principles/shared-slug",
      title: "Исходная карточка",
      kind: "principle",
      domain: "design",
      platforms: ["all"],
      severity: "high",
      tags: ["дизайн"],
      summary: "Не должна быть перезаписана",
      body: "## Суть\n\nОригинальный текст первой карточки.",
      updated: "2026-12-06",
    });

    const absPath = path.join(tmpRoot, first.filePath);
    const originalContent = fs.readFileSync(absPath, "utf8");

    assert.throws(
      () =>
        upsertEntry(tmpRoot, {
          id: "shared-slug",
          title: "Конфликтующая карточка",
          kind: "principle",
          domain: "design",
          platforms: ["all"],
          severity: "medium",
          tags: ["конфликт"],
          summary: "Пытается занять тот же путь файла",
          body: "## Суть\n\nЧужое содержимое.",
          updated: "2026-12-06",
        }),
      /Конфликт пути/,
    );

    assert.equal(fs.readFileSync(absPath, "utf8"), originalContent);
    const loaded = loadKnowledge(tmpRoot, { strict: true });
    assert.equal(loaded.index.entries.length, 1);
    assert.equal(loaded.index.entries[0].id, "principles/shared-slug");
    assert.equal(loaded.index.entries[0].title, "Исходная карточка");
  });

  it("creates and validates custom style via upsertStyle", () => {
    const tmpRoot = makeTempWorkspace("kc-style-test-");
    tempDirs.push(tmpRoot);

    const saved = upsertStyle(tmpRoot, {
      id: "nordic-calm",
      name: "Nordic Calm",
      tagline: "Спокойный минимализм с холодной палитрой",
      bestFor: ["утилиты", "аналитика"],
      avoidFor: ["игры"],
      palette: makeSamplePalette(),
      radii: { sm: "6px", md: "12px", lg: "16px" },
      motion: {
        philosophy: "Короткие плавные переходы без отскоков",
        curves: { standard: "cubic-bezier(0.2, 0, 0, 1)" },
        durations: { fast: "120ms", base: "180ms" },
      },
      typography: {
        displayFont: "Inter",
        bodyFont: "Inter",
        monoFont: "JetBrains Mono",
        notes: "Табличные цифры для метрик",
      },
      principles: ["Чистый контраст", "Воздух вокруг данных"],
    });

    assert.equal(saved.dirPath, "knowledge/styles/nordic-calm");
    assert.equal(saved.style.id, "nordic-calm");
    assert.equal(saved.index.styles.length, 1);

    const absDir = path.join(tmpRoot, saved.dirPath);
    assert.ok(fs.existsSync(path.join(absDir, "style.json")));
    assert.ok(fs.existsSync(path.join(absDir, "GUIDE.md")));
    assert.ok(fs.existsSync(path.join(absDir, "tokens.json")));
    assert.ok(fs.existsSync(path.join(absDir, "tokens.css")));

    assert.equal(saved.style.law, undefined);
    assert.equal(saved.style.cover, undefined);
    assert.equal(saved.style.book, undefined);
  });

  it("keeps law, boundary, signature and coverTone, and detects cover and book files", () => {
    const tmpRoot = makeTempWorkspace("kc-style-law-test-");
    tempDirs.push(tmpRoot);

    const saved = upsertStyle(tmpRoot, {
      id: "two-vessels",
      name: "Two Vessels",
      tagline: "Прибавить можно, только убавив",
      bestFor: ["учёт времени"],
      palette: makeSamplePalette(),
      radii: { md: "12px" },
      motion: { philosophy: "Перелив", curves: { flow: "ease" }, durations: { base: "400ms" } },
      typography: { displayFont: "Inter", bodyFont: "Inter", monoFont: "Consolas", notes: "Цифры табличные" },
      principles: ["Сумма постоянна"],
      law: " Сумма не меняется ",
      boundary: "Только величины, которые можно перелить",
      signature: ["матовый фон", "два сосуда"],
    });
    assert.equal(saved.style.law, "Сумма не меняется");
    assert.equal(saved.style.boundary, "Только величины, которые можно перелить");
    assert.deepEqual(saved.style.signature, ["матовый фон", "два сосуда"]);

    const absDir = path.join(tmpRoot, saved.dirPath);
    const styleJsonPath = path.join(absDir, "style.json");
    const styleJson = JSON.parse(fs.readFileSync(styleJsonPath, "utf8")) as Record<string, unknown>;
    const write = (patch: Record<string, unknown>) =>
      fs.writeFileSync(styleJsonPath, JSON.stringify({ ...styleJson, ...patch }), "utf8");

    fs.writeFileSync(path.join(absDir, "cover.webp"), "webp");
    fs.mkdirSync(path.join(absDir, "book"));
    fs.writeFileSync(path.join(absDir, "book", "index.html"), "<!doctype html>");
    write({ coverTone: "light" });
    const [style] = loadKnowledge(tmpRoot, { strict: true }).index.styles;
    assert.equal(style.coverTone, "light");
    assert.equal(style.cover, true);
    assert.equal(style.book, true);

    for (const bad of [{ law: 7 }, { boundary: "" }, { signature: "один" }, { signature: [] }, { coverTone: "blue" }]) {
      write(bad);
      const { errors } = loadKnowledge(tmpRoot, { strict: false });
      assert.equal(errors.length, 1, JSON.stringify(bad));
      assert.match(errors[0].message, new RegExp(Object.keys(bad)[0]));
    }
  });

  it("blocks path traversal and invalid ids in upsertEntry, deleteEntry and upsertStyle", () => {
    const tmpRoot = makeTempWorkspace("kc-traversal-test-");
    tempDirs.push(tmpRoot);

    const badEntryIds = [
      "../evil",
      "principles/../../evil",
      "a/b/c",
      "Invalid_Upper",
      "space id",
      "win\\slash",
      "",
    ];

    for (const badId of badEntryIds) {
      assert.throws(
        () =>
          upsertEntry(tmpRoot, {
            id: badId,
            title: "Плохой id",
            kind: "principle",
            domain: "qa",
            platforms: ["all"],
            severity: "medium",
            tags: ["test"],
            summary: "Проверка валидации id",
            body: "## Суть\n\nТест.",
          }),
        /Недопустимый id/,
      );

      assert.throws(() => deleteEntry(tmpRoot, badId), /Недопустимый id/);
    }

    const badStyleIds = ["../evil", "nested/style", "Bad_Style", "with space", ""];
    for (const badStyleId of badStyleIds) {
      assert.throws(
        () =>
          upsertStyle(tmpRoot, {
            id: badStyleId,
            name: "Evil Style",
            tagline: "Bad",
            bestFor: ["test"],
            palette: makeSamplePalette(),
            radii: { md: "8px" },
            motion: {
              philosophy: "none",
              curves: { standard: "ease" },
              durations: { fast: "100ms" },
            },
            typography: {
              displayFont: "sans-serif",
              bodyFont: "sans-serif",
              monoFont: "monospace",
              notes: "none",
            },
            principles: ["one"],
          }),
        /Недопустимый id стиля/,
      );
    }

    assert.throws(
      () =>
        upsertEntry(tmpRoot, {
          id: "principles/secret-leak",
          title: "Секрет",
          kind: "principle",
          domain: "qa",
          platforms: ["all"],
          severity: "high",
          tags: ["security"],
          summary: "Секретный ключ внутри тела",
          body: "Токен: ghp_1234567890abcdefghijklmnop",
        }),
      KnowledgeValidationError,
    );
    assert.equal(
      fs.existsSync(path.join(tmpRoot, "knowledge", "principles", "secret-leak.md")),
      false,
    );
  });
});
