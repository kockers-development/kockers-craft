import fs from "node:fs";
import path from "node:path";
import { serializeFrontmatter } from "./frontmatter.js";
import {
  ENTRY_ID_RE,
  KnowledgeValidationError,
  STYLE_ID_RE,
  loadKnowledge,
  resolveRootDir,
  scanForSecrets,
  styleTokensCssPath,
  validateEntryRecord,
  validateStyleRecord,
} from "./loader.js";
import type {
  EntryDomain,
  EntryKind,
  EntryPlatform,
  EntrySeverity,
  KnowledgeEntry,
  KnowledgeIndex,
  StyleDefinition,
} from "./types.js";

export interface EntryUpsertInput {
  id: string;
  title: string;
  kind: EntryKind;
  domain: EntryDomain;
  platforms: EntryPlatform[];
  severity: EntrySeverity;
  tags: string[];
  summary: string;
  body: string;
  demoId?: string;
  ruleId?: string;
  source?: string;
  updated?: string;
  avoid?: string;
  instead?: string;
}

export interface StyleUpsertInput {
  id: string;
  name: string;
  tagline: string;
  status?: StyleDefinition["status"];
  author?: string;
  bestFor: string[];
  avoidFor?: string[];
  palette: StyleDefinition["palette"];
  radii: Record<string, string>;
  motion: StyleDefinition["motion"];
  typography: StyleDefinition["typography"];
  principles: string[];
  previewPreset?: string;
  law?: string;
  boundary?: string;
  signature?: string[];
  guide?: string;
  tokensCss?: string;
  tokensJson?: Record<string, unknown>;
}

const PLATFORM_GROUP_DIR: Record<string, string> = {
  "windows-tauri": "desktop-tauri",
  desktop: "desktop-tauri",
  "desktop-tauri": "desktop-tauri",
  "android-compose": "android-compose",
  web: "web-fullstack",
  "web-fullstack": "web-fullstack",
  "browser-ext": "browser-extensions",
  "browser-extensions": "browser-extensions",
  "ru-text": "ru-text",
  qa: "engineering-qa",
  "engineering-qa": "engineering-qa",
};

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === "object" && !Array.isArray(val);
}

function assertStringField(val: unknown, field: string): string {
  if (typeof val !== "string") {
    throw new Error(`Поле ${field} должно быть строкой`);
  }
  return val;
}

function assertOptionalStringField(val: unknown, field: string): string | undefined {
  if (val === undefined) return undefined;
  if (typeof val !== "string") {
    throw new Error(`Поле ${field} должно быть строкой`);
  }
  return val;
}

function assertStringArrayField(val: unknown, field: string): string[] {
  if (!Array.isArray(val) || !val.every((item) => typeof item === "string")) {
    throw new Error(`Поле ${field} должно быть массивом строк`);
  }
  return val;
}

function assertObjectField(val: unknown, field: string): Record<string, unknown> {
  if (!isPlainObject(val)) {
    throw new Error(`Поле ${field} должно быть объектом`);
  }
  return val;
}

function assertValidEntryId(id: string): string {
  if (typeof id !== "string") {
    throw new Error("Недопустимый id: ожидается непустая строка");
  }
  const clean = id.trim();
  if (!clean || clean.includes("..") || clean.includes("\\") || !ENTRY_ID_RE.test(clean)) {
    throw new Error(
      `Недопустимый id "${id}": разрешены только [a-z0-9-] и один разделитель / (без .. и пробелов)`,
    );
  }
  return clean;
}

function assertValidStyleId(id: string): string {
  if (typeof id !== "string") {
    throw new Error("Недопустимый id стиля: ожидается непустая строка");
  }
  const clean = id.trim();
  if (!clean || clean.includes("..") || clean.includes("\\") || !STYLE_ID_RE.test(clean)) {
    throw new Error(
      `Недопустимый id стиля "${id}": разрешены только символы [a-z0-9-]`,
    );
  }
  return clean;
}

function resolveInsideKnowledge(knowledgeDir: string, relativePath: string): string {
  const base = path.resolve(knowledgeDir);
  const target = path.resolve(base, relativePath);
  const rel = path.relative(base, target);
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error(`Небезопасный путь за пределами knowledge/: ${relativePath}`);
  }
  return target;
}

function inferPlatformDir(domain: EntryDomain, platforms: EntryPlatform[]): string {
  if (domain === "copy") return "ru-text";
  if (domain === "qa") return "engineering-qa";
  for (const plat of platforms) {
    if (plat !== "all" && PLATFORM_GROUP_DIR[plat]) {
      return PLATFORM_GROUP_DIR[plat];
    }
  }
  return "engineering-qa";
}

export function resolveEntryRelativePath(
  id: string,
  kind: EntryKind,
  domain: EntryDomain,
  platforms: EntryPlatform[],
): string {
  const cleanId = assertValidEntryId(id);
  const parts = cleanId.split("/");
  const hasGroup = parts.length === 2;
  const group = hasGroup ? parts[0] : "";
  const name = hasGroup ? parts[1] : parts[0];

  if (kind === "principle") {
    const fileSlug = hasGroup && group !== "principles" ? `${group}-${name}` : name;
    return `principles/${fileSlug}.md`;
  }
  if (kind === "anti-pattern") {
    const fileSlug = hasGroup && group !== "anti-patterns" ? `${group}-${name}` : name;
    return `anti-patterns/${fileSlug}.md`;
  }
  if (kind === "checklist") {
    const fileSlug = hasGroup && group !== "checklists" ? `${group}-${name}` : name;
    return `checklists/${fileSlug}.md`;
  }
  if (hasGroup) {
    if (group === "recipes") {
      return `recipes/${name}.md`;
    }
    const mapped = PLATFORM_GROUP_DIR[group] ?? group;
    return `platforms/${mapped}/${name}.md`;
  }
  if (kind === "recipe") {
    return `recipes/${name}.md`;
  }
  return `platforms/${inferPlatformDir(domain, platforms)}/${name}.md`;
}

export function rebuildDistIndexIfExists(rootDir: string, index: KnowledgeIndex): void {
  const distDir = path.join(rootDir, "dist");
  if (!fs.existsSync(distDir)) return;
  const outPath = path.join(distDir, "index.json");
  fs.writeFileSync(outPath, `${JSON.stringify(index, null, 2)}\n`, "utf8");
}

function buildDefaultTokensCss(style: Omit<StyleDefinition, "guide" | "tokensCss" | "tokensJson" | "dirPath">): string {
  const lines: string[] = [":root {"];
  for (const [k, v] of Object.entries(style.palette.dark)) {
    lines.push(`  --kc-${k}: ${v};`);
  }
  for (const [k, v] of Object.entries(style.radii)) {
    lines.push(`  --kc-radius-${k}: ${v};`);
  }
  lines.push(`  --kc-font-display: ${style.typography.displayFont};`);
  lines.push(`  --kc-font-body: ${style.typography.bodyFont};`);
  lines.push(`  --kc-font-mono: ${style.typography.monoFont};`);
  lines.push("}");
  lines.push("");
  lines.push('[data-theme="light"] {');
  for (const [k, v] of Object.entries(style.palette.light)) {
    lines.push(`  --kc-${k}: ${v};`);
  }
  lines.push("}");
  return `${lines.join("\n")}\n`;
}

function buildDefaultGuide(style: Omit<StyleDefinition, "guide" | "tokensCss" | "tokensJson" | "dirPath">): string {
  const lines: string[] = [
    `# ${style.name}`,
    "",
    style.tagline,
    "",
    "## Принципы",
    ...style.principles.map((p) => `- ${p}`),
    "",
    "## Типографика и движение",
    `- Заголовки: ${style.typography.displayFont}`,
    `- Основной текст: ${style.typography.bodyFont}`,
    `- Моноширинный: ${style.typography.monoFont}`,
    `- Движение: ${style.motion.philosophy}`,
  ];
  return `${lines.join("\n")}\n`;
}

export function upsertEntry(
  rootDir: string,
  input: EntryUpsertInput,
): { filePath: string; entry: KnowledgeEntry; index: KnowledgeIndex } {
  if (!isPlainObject(input)) {
    throw new Error("Данные карточки должны быть объектом");
  }

  const rawId = assertStringField(input.id, "id");
  const title = assertStringField(input.title, "title");
  const kind = assertStringField(input.kind, "kind") as EntryKind;
  const domain = assertStringField(input.domain, "domain") as EntryDomain;
  const platforms = assertStringArrayField(input.platforms, "platforms") as EntryPlatform[];
  const severity = assertStringField(input.severity, "severity") as EntrySeverity;
  const tags = assertStringArrayField(input.tags, "tags");
  const summary = assertStringField(input.summary, "summary");
  const body = assertStringField(input.body, "body");
  const rawUpdated = assertOptionalStringField(input.updated, "updated");
  const demoId = assertOptionalStringField(input.demoId, "demoId");
  const ruleId = assertOptionalStringField(input.ruleId, "ruleId");
  const source = assertOptionalStringField(input.source, "source");
  const avoid = assertOptionalStringField(input.avoid, "avoid");
  const instead = assertOptionalStringField(input.instead, "instead");

  const resolvedRoot = resolveRootDir(rootDir);
  const knowledgeDir = path.join(resolvedRoot, "knowledge");
  fs.mkdirSync(knowledgeDir, { recursive: true });

  const cleanId = assertValidEntryId(rawId);
  const updated = rawUpdated?.trim() || todayIsoDate();

  const existingLoad = loadKnowledge(resolvedRoot, { strict: false });
  const existingEntry = existingLoad.index.entries.find((e) => e.id === cleanId);

  let targetRelFromKnowledge: string;
  if (existingEntry) {
    targetRelFromKnowledge = existingEntry.filePath.replace(/^knowledge\//, "");
  } else {
    targetRelFromKnowledge = resolveEntryRelativePath(
      cleanId,
      kind,
      domain,
      platforms,
    );
  }

  const targetAbsPath = resolveInsideKnowledge(knowledgeDir, targetRelFromKnowledge);
  const targetRelFromRoot = `knowledge/${targetRelFromKnowledge.split(path.sep).join("/")}`;

  const hadPrevious = fs.existsSync(targetAbsPath);
  if (hadPrevious) {
    const isSameEntry =
      Boolean(existingEntry) &&
      path.resolve(resolvedRoot, existingEntry!.filePath) === path.resolve(targetAbsPath);
    if (!isSameEntry) {
      const occupant = existingLoad.index.entries.find(
        (e) => path.resolve(resolvedRoot, e.filePath) === path.resolve(targetAbsPath),
      );
      const occupantDesc = occupant ? ` (занят карточкой "${occupant.id}")` : "";
      throw new Error(`Конфликт пути: файл "${targetRelFromRoot}" уже существует${occupantDesc}`);
    }
  }

  const fmData: Record<string, unknown> = {
    id: cleanId,
    title: title.trim(),
    kind,
    domain,
    platforms,
    severity,
    tags,
    summary: summary.trim(),
    ...(demoId?.trim() ? { demoId: demoId.trim() } : {}),
    ...(ruleId?.trim() ? { ruleId: ruleId.trim() } : {}),
    ...(source?.trim() ? { source: source.trim() } : {}),
    updated,
    ...(avoid?.trim() ? { avoid: avoid.trim() } : {}),
    ...(instead?.trim() ? { instead: instead.trim() } : {}),
  };

  const validation = validateEntryRecord(fmData, body, targetRelFromRoot);
  if (validation.errors.length > 0 || !validation.entry) {
    throw new KnowledgeValidationError(validation.errors);
  }

  const markdown = serializeFrontmatter(fmData, body);
  const secretIssues = scanForSecrets(markdown, targetRelFromRoot);
  if (secretIssues.length > 0) {
    throw new KnowledgeValidationError(secretIssues);
  }

  const previousContent = hadPrevious ? fs.readFileSync(targetAbsPath) : null;

  fs.mkdirSync(path.dirname(targetAbsPath), { recursive: true });
  try {
    fs.writeFileSync(targetAbsPath, markdown, "utf8");
    const rebuilt = loadKnowledge(resolvedRoot, { strict: true });
    const saved = rebuilt.index.entries.find((e) => e.id === cleanId) ?? validation.entry;
    return {
      filePath: targetRelFromRoot,
      entry: saved,
      index: rebuilt.index,
    };
  } catch (err) {
    if (previousContent !== null) {
      fs.writeFileSync(targetAbsPath, previousContent);
    } else if (fs.existsSync(targetAbsPath)) {
      fs.unlinkSync(targetAbsPath);
    }
    throw err;
  }
}

export function deleteEntry(
  rootDir: string,
  id: string,
): { deletedFile: string; index: KnowledgeIndex } {
  const resolvedRoot = resolveRootDir(rootDir);
  const knowledgeDir = path.join(resolvedRoot, "knowledge");
  const cleanId = assertValidEntryId(id);

  const loaded = loadKnowledge(resolvedRoot, { strict: false });
  const existing = loaded.index.entries.find((e) => e.id === cleanId);
  if (!existing) {
    throw new Error(`Карточка "${cleanId}" не найдена в базе знаний`);
  }

  const relFromKnowledge = existing.filePath.replace(/^knowledge\//, "");
  const absPath = resolveInsideKnowledge(knowledgeDir, relFromKnowledge);
  if (!fs.existsSync(absPath)) {
    throw new Error(`Файл карточки не найден: ${existing.filePath}`);
  }

  const backupContent = fs.readFileSync(absPath);
  fs.unlinkSync(absPath);
  try {
    const rebuilt = loadKnowledge(resolvedRoot, { strict: true });
    return {
      deletedFile: existing.filePath,
      index: rebuilt.index,
    };
  } catch (err) {
    fs.writeFileSync(absPath, backupContent);
    throw err;
  }
}

export function upsertStyle(
  rootDir: string,
  input: StyleUpsertInput,
): { dirPath: string; style: StyleDefinition; index: KnowledgeIndex } {
  if (!isPlainObject(input)) {
    throw new Error("Данные стиля должны быть объектом");
  }

  const rawId = assertStringField(input.id, "id");
  const name = assertStringField(input.name, "name");
  const tagline = assertStringField(input.tagline, "tagline");
  const status = assertOptionalStringField(input.status, "status") as StyleDefinition["status"] | undefined;
  const author = assertOptionalStringField(input.author, "author");
  const bestFor = assertStringArrayField(input.bestFor, "bestFor");
  const avoidFor =
    input.avoidFor !== undefined ? assertStringArrayField(input.avoidFor, "avoidFor") : [];
  const paletteObj = assertObjectField(input.palette, "palette");
  assertObjectField(paletteObj.dark, "palette.dark");
  assertObjectField(paletteObj.light, "palette.light");
  const radii = assertObjectField(input.radii, "radii") as Record<string, string>;
  const motion = assertObjectField(input.motion, "motion") as StyleDefinition["motion"];
  const typography = assertObjectField(input.typography, "typography") as StyleDefinition["typography"];
  const principles = assertStringArrayField(input.principles, "principles");
  const previewPreset = assertOptionalStringField(input.previewPreset, "previewPreset");
  const law = assertOptionalStringField(input.law, "law")?.trim();
  const boundary = assertOptionalStringField(input.boundary, "boundary")?.trim();
  const signature =
    input.signature !== undefined ? assertStringArrayField(input.signature, "signature") : undefined;
  const rawTokensCssInput = assertOptionalStringField(input.tokensCss, "tokensCss");
  const rawGuideInput = assertOptionalStringField(input.guide, "guide");
  const tokensJsonInput =
    input.tokensJson !== undefined ? assertObjectField(input.tokensJson, "tokensJson") : undefined;

  const resolvedRoot = resolveRootDir(rootDir);
  const knowledgeDir = path.join(resolvedRoot, "knowledge");
  const cleanId = assertValidStyleId(rawId);

  const styleDirAbs = resolveInsideKnowledge(knowledgeDir, `styles/${cleanId}`);
  const styleRelDir = `knowledge/styles/${cleanId}`;

  const styleJsonPayload = {
    id: cleanId,
    name: name.trim(),
    tagline: tagline.trim(),
    status: status ?? "custom",
    author: author?.trim() || "kockers-development",
    bestFor,
    avoidFor,
    palette: paletteObj as StyleDefinition["palette"],
    radii,
    motion,
    typography,
    principles,
    previewPreset: previewPreset?.trim() || cleanId,
    ...(law ? { law } : {}),
    ...(boundary ? { boundary } : {}),
    ...(signature?.length ? { signature } : {}),
  };

  const kitManaged = fs.existsSync(path.join(styleDirAbs, "kit", "tokens.css"));
  const tokensJson = kitManaged
    ? (JSON.parse(fs.readFileSync(path.join(styleDirAbs, "tokens.json"), "utf8")) as Record<string, unknown>)
    : tokensJsonInput ?? {
    id: cleanId,
    palette: paletteObj,
    radii,
    motion,
    typography,
  };
  const tokensCss = kitManaged
    ? fs.readFileSync(styleTokensCssPath(styleDirAbs), "utf8")
    : rawTokensCssInput?.trim() || buildDefaultTokensCss(styleJsonPayload);
  const guide = rawGuideInput?.trim() || buildDefaultGuide(styleJsonPayload);

  const validation = validateStyleRecord(
    styleJsonPayload,
    guide,
    tokensJson,
    tokensCss,
    styleRelDir,
    cleanId,
  );
  if (validation.errors.length > 0 || !validation.style) {
    throw new KnowledgeValidationError(validation.errors);
  }

  const rawStyleJson = `${JSON.stringify(styleJsonPayload, null, 2)}\n`;
  const rawTokensJson = `${JSON.stringify(tokensJson, null, 2)}\n`;
  const rawGuide = `${guide.trim()}\n`;
  const rawTokensCss = `${tokensCss.trim()}\n`;

  const secretIssues = [
    ...scanForSecrets(rawStyleJson, `${styleRelDir}/style.json`),
    ...scanForSecrets(rawGuide, `${styleRelDir}/GUIDE.md`),
    ...scanForSecrets(rawTokensJson, `${styleRelDir}/tokens.json`),
    ...scanForSecrets(rawTokensCss, `${styleRelDir}/tokens.css`),
  ];
  if (secretIssues.length > 0) {
    throw new KnowledgeValidationError(secretIssues);
  }

  const styleFileNames = ["style.json", "GUIDE.md", "tokens.json", "tokens.css"] as const;
  const dirExisted = fs.existsSync(styleDirAbs);
  const backups = new Map<string, Buffer | null>();
  for (const fname of styleFileNames) {
    const fpath = path.join(styleDirAbs, fname);
    backups.set(fname, fs.existsSync(fpath) ? fs.readFileSync(fpath) : null);
  }

  fs.mkdirSync(styleDirAbs, { recursive: true });
  try {
    fs.writeFileSync(path.join(styleDirAbs, "style.json"), rawStyleJson, "utf8");
    fs.writeFileSync(path.join(styleDirAbs, "GUIDE.md"), rawGuide, "utf8");
    if (!kitManaged) {
      fs.writeFileSync(path.join(styleDirAbs, "tokens.json"), rawTokensJson, "utf8");
      fs.writeFileSync(path.join(styleDirAbs, "tokens.css"), rawTokensCss, "utf8");
    }

    const rebuilt = loadKnowledge(resolvedRoot, { strict: true });
    const saved = rebuilt.index.styles.find((s) => s.id === cleanId) ?? validation.style;
    return {
      dirPath: styleRelDir,
      style: saved,
      index: rebuilt.index,
    };
  } catch (err) {
    if (!dirExisted) {
      fs.rmSync(styleDirAbs, { recursive: true, force: true });
    } else {
      for (const fname of styleFileNames) {
        const fpath = path.join(styleDirAbs, fname);
        const prev = backups.get(fname) ?? null;
        if (prev !== null) {
          fs.writeFileSync(fpath, prev);
        } else if (fs.existsSync(fpath)) {
          fs.unlinkSync(fpath);
        }
      }
    }
    throw err;
  }
}
