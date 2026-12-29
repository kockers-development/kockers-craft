import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { extractSectionText, parseFrontmatter } from "./frontmatter.js";
import { loadOrgProjectsWithIssues } from "./projects.js";
import type {
  EntryDomain,
  EntryKind,
  EntryPlatform,
  EntrySeverity,
  KnowledgeEntry,
  KnowledgeIndex,
  ProjectProfile,
  StyleColorSet,
  StyleDefinition,
} from "./types.js";

export const ENTRY_KINDS: readonly EntryKind[] = [
  "principle",
  "anti-pattern",
  "rule",
  "checklist",
  "recipe",
];

export const ENTRY_DOMAINS: readonly EntryDomain[] = [
  "design",
  "ui-ux",
  "performance",
  "architecture",
  "copy",
  "qa",
  "platform",
];

export const ENTRY_PLATFORMS: readonly EntryPlatform[] = [
  "all",
  "windows-tauri",
  "android-compose",
  "web",
  "browser-ext",
  "desktop",
];

export const ENTRY_SEVERITIES: readonly EntrySeverity[] = [
  "critical",
  "high",
  "medium",
  "tip",
];

export const STYLE_STATUSES: readonly StyleDefinition["status"][] = [
  "stable",
  "draft",
  "custom",
];

export const STYLE_COLOR_KEYS: readonly (keyof StyleColorSet)[] = [
  "ground",
  "surface",
  "raised",
  "fg",
  "dim",
  "accent",
  "accentInk",
  "danger",
  "ok",
  "line",
];

export const ENTRY_ID_RE = /^[a-z0-9-]+(?:\/[a-z0-9-]+)?$/;
export const STYLE_ID_RE = /^[a-z0-9-]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const SECRET_RULES: ReadonlyArray<{ re: RegExp; reason: string }> = [
  {
    re: /[A-Za-z]:\\{1,2}Users\\{1,2}(?![<{[%])[^\\\s"'`<>]+/gi,
    reason: "Найден локальный путь Windows с именем пользователя (C:\\Users\\…)",
  },
  {
    re: /[A-Za-z]:\/Users\/(?![<{[%])[^/\s"'`<>]+/gi,
    reason: "Найден локальный путь Windows с именем пользователя (C:/Users/…)",
  },
  {
    re: /\/(?:Users|home)\/(?![<{[%])[A-Za-z0-9._-]+\//g,
    reason: "Найден локальный домашний путь (/Users/… или /home/…)",
  },
  {
    re: /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g,
    reason: "Найден токен GitHub",
  },
  {
    re: /\bsk-(?:proj-|ant-|live-|test-)?[A-Za-z0-9_-]{16,}\b/g,
    reason: "Найден секретный ключ формата sk-…",
  },
  {
    re: /\bAKIA[0-9A-Z]{16}\b/g,
    reason: "Найден ключ доступа AWS (AKIA…)",
  },
  {
    re: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g,
    reason: "Найден токен Slack (xox…)",
  },
  {
    re: /\bAIza[0-9A-Za-z_-]{35}\b/g,
    reason: "Найден ключ Google API (AIza…)",
  },
  {
    re: /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/g,
    reason: "Найден приватный криптографический ключ (PRIVATE KEY)",
  },
];

export interface ValidationIssue {
  file: string;
  message: string;
}

export interface LoadKnowledgeResult {
  index: KnowledgeIndex;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}

export class KnowledgeValidationError extends Error {
  readonly issues: ValidationIssue[];

  constructor(issues: ValidationIssue[]) {
    const details = issues.map((item) => `- ${item.file}: ${item.message}`).join("\n");
    super(`Ошибки валидации базы знаний (${issues.length}):\n${details}`);
    this.name = "KnowledgeValidationError";
    this.issues = issues;
  }
}

export function resolveRootDir(hintDir?: string): string {
  if (hintDir && hintDir.trim()) {
    return path.resolve(hintDir.trim());
  }
  if (process.env.KOCKERS_CRAFT_ROOT && process.env.KOCKERS_CRAFT_ROOT.trim()) {
    return path.resolve(process.env.KOCKERS_CRAFT_ROOT.trim());
  }

  const starts = [
    path.dirname(fileURLToPath(import.meta.url)),
    process.cwd(),
  ];

  for (const start of starts) {
    let dir = path.resolve(start);
    for (let depth = 0; depth < 6; depth += 1) {
      if (
        fs.existsSync(path.join(dir, "plugin.json")) ||
        fs.existsSync(path.join(dir, "knowledge")) ||
        fs.existsSync(path.join(dir, "dist", "index.json"))
      ) {
        return dir;
      }
      const parent = path.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }

  return path.resolve(process.cwd());
}

function toPosixRelative(rootDir: string, targetPath: string): string {
  return path.relative(rootDir, targetPath).split(path.sep).join("/");
}

function readPackageVersion(rootDir: string): string {
  try {
    const pkgPath = path.join(rootDir, "package.json");
    if (fs.existsSync(pkgPath)) {
      const parsed = JSON.parse(fs.readFileSync(pkgPath, "utf8")) as { version?: unknown };
      if (typeof parsed.version === "string" && parsed.version.trim()) {
        return parsed.version.trim();
      }
    }
  } catch {
  }
  try {
    const pluginPath = path.join(rootDir, "plugin.json");
    if (fs.existsSync(pluginPath)) {
      const parsed = JSON.parse(fs.readFileSync(pluginPath, "utf8")) as { version?: unknown };
      if (typeof parsed.version === "string" && parsed.version.trim()) {
        return parsed.version.trim();
      }
    }
  } catch {
  }
  return "3.0.0";
}

export function buildEmptyIndex(version = "3.0.0"): KnowledgeIndex {
  return {
    version,
    builtAt: new Date().toISOString(),
    counts: {
      total: 0,
      byKind: {
        principle: 0,
        "anti-pattern": 0,
        rule: 0,
        checklist: 0,
        recipe: 0,
      },
      byPlatform: {},
      styles: 0,
      projects: 0,
    },
    entries: [],
    styles: [],
    projects: [],
  };
}

export function scanForSecrets(text: string, fileLabel: string): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const rule of SECRET_RULES) {
    rule.re.lastIndex = 0;
    const match = rule.re.exec(text);
    if (match) {
      issues.push({
        file: fileLabel,
        message: `${rule.reason}: "${match[0].slice(0, 48)}"`,
      });
    }
  }
  return issues;
}

function isNonEmptyString(val: unknown): val is string {
  return typeof val === "string" && val.trim().length > 0;
}

function isStringArray(val: unknown): val is string[] {
  return Array.isArray(val) && val.every((item) => typeof item === "string" && item.trim().length > 0);
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === "object" && !Array.isArray(val);
}

export function validateEntryRecord(
  raw: Record<string, unknown>,
  body: string,
  filePath: string,
): { entry?: KnowledgeEntry; errors: ValidationIssue[] } {
  const errors: ValidationIssue[] = [];
  const pushErr = (message: string) => errors.push({ file: filePath, message });

  if (!isNonEmptyString(raw.id)) {
    pushErr("Отсутствует обязательное поле id");
  } else if (!ENTRY_ID_RE.test(raw.id.trim())) {
    pushErr(`Неверный формат id "${raw.id}" (разрешены [a-z0-9-] и один слэш <группа>/<имя>)`);
  }

  if (!isNonEmptyString(raw.title)) {
    pushErr("Отсутствует обязательное поле title");
  }

  if (!isNonEmptyString(raw.kind) || !ENTRY_KINDS.includes(raw.kind as EntryKind)) {
    pushErr(`Поле kind должно быть одним из: ${ENTRY_KINDS.join(", ")}`);
  }

  if (!isNonEmptyString(raw.domain) || !ENTRY_DOMAINS.includes(raw.domain as EntryDomain)) {
    pushErr(`Поле domain должно быть одним из: ${ENTRY_DOMAINS.join(", ")}`);
  }

  if (!Array.isArray(raw.platforms) || raw.platforms.length === 0) {
    pushErr("Поле platforms должно быть непустым массивом");
  } else {
    for (const p of raw.platforms) {
      if (typeof p !== "string" || !ENTRY_PLATFORMS.includes(p as EntryPlatform)) {
        pushErr(`Недопустимая платформа "${String(p)}" (разрешены: ${ENTRY_PLATFORMS.join(", ")})`);
      }
    }
  }

  if (!isNonEmptyString(raw.severity) || !ENTRY_SEVERITIES.includes(raw.severity as EntrySeverity)) {
    pushErr(`Поле severity должно быть одним из: ${ENTRY_SEVERITIES.join(", ")}`);
  }

  if (!Array.isArray(raw.tags) || !raw.tags.every((t) => isNonEmptyString(t))) {
    pushErr("Поле tags должно быть массивом непустых строк");
  }

  if (!isNonEmptyString(raw.summary)) {
    pushErr("Отсутствует обязательное поле summary");
  }

  if (!isNonEmptyString(raw.updated) || !DATE_RE.test(raw.updated.trim())) {
    pushErr("Поле updated должно быть строкой даты формата YYYY-MM-DD");
  }

  if (!body.trim()) {
    pushErr("Пустое тело Markdown-карточки");
  }

  for (const optKey of ["demoId", "ruleId", "source", "avoid", "instead"] as const) {
    if (raw[optKey] !== undefined && typeof raw[optKey] !== "string") {
      pushErr(`Опциональное поле ${optKey} должно быть строкой`);
    }
  }

  if (errors.length > 0) {
    return { errors };
  }

  const trimmedBody = body.trim();
  const avoidFromBody = extractSectionText(trimmedBody, ["Как не надо"]);
  const insteadFromBody = extractSectionText(trimmedBody, ["Как надо"]);

  const entry: KnowledgeEntry = {
    id: (raw.id as string).trim(),
    title: (raw.title as string).trim(),
    kind: raw.kind as EntryKind,
    domain: raw.domain as EntryDomain,
    platforms: (raw.platforms as string[]).map((p) => p.trim() as EntryPlatform),
    severity: raw.severity as EntrySeverity,
    tags: (raw.tags as string[]).map((t) => t.trim()),
    summary: (raw.summary as string).trim(),
    body: trimmedBody,
    filePath,
    updated: (raw.updated as string).trim(),
  };

  if (isNonEmptyString(raw.demoId)) entry.demoId = raw.demoId.trim();
  if (isNonEmptyString(raw.ruleId)) entry.ruleId = raw.ruleId.trim();
  if (isNonEmptyString(raw.source)) entry.source = raw.source.trim();

  if (isNonEmptyString(raw.avoid)) {
    entry.avoid = raw.avoid.trim();
  } else if (avoidFromBody) {
    entry.avoid = avoidFromBody;
  }

  if (isNonEmptyString(raw.instead)) {
    entry.instead = raw.instead.trim();
  } else if (insteadFromBody) {
    entry.instead = insteadFromBody;
  }

  return { entry, errors: [] };
}

function validateColorSet(
  raw: unknown,
  themeName: string,
  filePath: string,
  errors: ValidationIssue[],
): StyleColorSet | undefined {
  if (!isPlainObject(raw)) {
    errors.push({ file: filePath, message: `Отсутствует объект palette.${themeName}` });
    return undefined;
  }
  const result = {} as StyleColorSet;
  for (const key of STYLE_COLOR_KEYS) {
    if (!isNonEmptyString(raw[key])) {
      errors.push({ file: filePath, message: `Отсутствует цвет palette.${themeName}.${key}` });
    } else {
      result[key] = raw[key].trim();
    }
  }
  return result;
}

function validateStringRecord(
  raw: unknown,
  fieldLabel: string,
  filePath: string,
  errors: ValidationIssue[],
): Record<string, string> {
  if (!isPlainObject(raw)) {
    errors.push({ file: filePath, message: `Поле ${fieldLabel} должно быть объектом` });
    return {};
  }
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v !== "string" && typeof v !== "number") {
      errors.push({ file: filePath, message: `Значение ${fieldLabel}.${k} должно быть строкой` });
    } else {
      out[k] = String(v).trim();
    }
  }
  return out;
}

export function validateStyleRecord(
  styleJson: unknown,
  guide: string,
  tokensJson: unknown,
  tokensCss: string,
  dirPath: string,
  expectedId: string,
): { style?: StyleDefinition; errors: ValidationIssue[] } {
  const errors: ValidationIssue[] = [];
  const styleFile = `${dirPath}/style.json`;

  if (!isPlainObject(styleJson)) {
    errors.push({ file: styleFile, message: "style.json должен содержать JSON-объект" });
    return { errors };
  }

  if (!isNonEmptyString(styleJson.id) || !STYLE_ID_RE.test(styleJson.id.trim())) {
    errors.push({ file: styleFile, message: "Некорректный id стиля (разрешены [a-z0-9-])" });
  } else if (styleJson.id.trim() !== expectedId) {
    errors.push({
      file: styleFile,
      message: `id стиля "${styleJson.id}" не совпадает с именем папки "${expectedId}"`,
    });
  }

  if (!isNonEmptyString(styleJson.name)) {
    errors.push({ file: styleFile, message: "Отсутствует поле name" });
  }
  if (!isNonEmptyString(styleJson.tagline)) {
    errors.push({ file: styleFile, message: "Отсутствует поле tagline" });
  }
  if (
    !isNonEmptyString(styleJson.status) ||
    !STYLE_STATUSES.includes(styleJson.status as StyleDefinition["status"])
  ) {
    errors.push({ file: styleFile, message: `status должен быть одним из: ${STYLE_STATUSES.join(", ")}` });
  }
  if (!isNonEmptyString(styleJson.author)) {
    errors.push({ file: styleFile, message: "Отсутствует поле author" });
  }
  if (!isStringArray(styleJson.bestFor) || styleJson.bestFor.length === 0) {
    errors.push({ file: styleFile, message: "Поле bestFor должно быть непустым массивом строк" });
  }
  if (!Array.isArray(styleJson.avoidFor) || !styleJson.avoidFor.every((s) => isNonEmptyString(s))) {
    errors.push({ file: styleFile, message: "Поле avoidFor должно быть массивом строк" });
  }
  if (!isStringArray(styleJson.principles) || styleJson.principles.length === 0) {
    errors.push({ file: styleFile, message: "Поле principles должно быть непустым массивом строк" });
  }
  if (!isNonEmptyString(styleJson.previewPreset)) {
    errors.push({ file: styleFile, message: "Отсутствует поле previewPreset" });
  }
  for (const key of ["law", "boundary"] as const) {
    if (styleJson[key] !== undefined && !isNonEmptyString(styleJson[key])) {
      errors.push({ file: styleFile, message: `Поле ${key} должно быть непустой строкой` });
    }
  }
  if (
    styleJson.signature !== undefined &&
    (!isStringArray(styleJson.signature) || styleJson.signature.length === 0)
  ) {
    errors.push({ file: styleFile, message: "Поле signature должно быть непустым массивом строк" });
  }
  if (styleJson.coverTone !== undefined && styleJson.coverTone !== "dark" && styleJson.coverTone !== "light") {
    errors.push({ file: styleFile, message: "coverTone должен быть dark или light" });
  }

  let darkPalette: StyleColorSet | undefined;
  let lightPalette: StyleColorSet | undefined;
  if (!isPlainObject(styleJson.palette)) {
    errors.push({ file: styleFile, message: "Отсутствует объект palette" });
  } else {
    darkPalette = validateColorSet(styleJson.palette.dark, "dark", styleFile, errors);
    lightPalette = validateColorSet(styleJson.palette.light, "light", styleFile, errors);
  }

  const radii = validateStringRecord(styleJson.radii, "radii", styleFile, errors);

  let motionObj: StyleDefinition["motion"] = {
    philosophy: "",
    curves: {},
    durations: {},
  };
  if (!isPlainObject(styleJson.motion)) {
    errors.push({ file: styleFile, message: "Отсутствует объект motion" });
  } else {
    if (!isNonEmptyString(styleJson.motion.philosophy)) {
      errors.push({ file: styleFile, message: "Отсутствует motion.philosophy" });
    }
    const curves = validateStringRecord(styleJson.motion.curves, "motion.curves", styleFile, errors);
    const durations = validateStringRecord(styleJson.motion.durations, "motion.durations", styleFile, errors);
    motionObj = {
      philosophy: isNonEmptyString(styleJson.motion.philosophy) ? styleJson.motion.philosophy.trim() : "",
      curves,
      durations,
    };
  }

  let typoObj: StyleDefinition["typography"] = {
    displayFont: "",
    bodyFont: "",
    monoFont: "",
    notes: "",
  };
  if (!isPlainObject(styleJson.typography)) {
    errors.push({ file: styleFile, message: "Отсутствует объект typography" });
  } else {
    for (const k of ["displayFont", "bodyFont", "monoFont", "notes"] as const) {
      if (typeof styleJson.typography[k] !== "string") {
        errors.push({ file: styleFile, message: `Поле typography.${k} должно быть строкой` });
      }
    }
    typoObj = {
      displayFont: String(styleJson.typography.displayFont ?? "").trim(),
      bodyFont: String(styleJson.typography.bodyFont ?? "").trim(),
      monoFont: String(styleJson.typography.monoFont ?? "").trim(),
      notes: String(styleJson.typography.notes ?? "").trim(),
    };
  }

  if (!guide.trim()) {
    errors.push({ file: `${dirPath}/GUIDE.md`, message: "Файл GUIDE.md не должен быть пустым" });
  }
  if (!isPlainObject(tokensJson)) {
    errors.push({ file: `${dirPath}/tokens.json`, message: "Файл tokens.json должен содержать JSON-объект" });
  }
  if (!tokensCss.trim()) {
    errors.push({ file: `${dirPath}/tokens.css`, message: "Файл tokens.css не должен быть пустым" });
  }

  if (errors.length > 0 || !darkPalette || !lightPalette) {
    return { errors };
  }

  return {
    errors: [],
    style: {
      id: (styleJson.id as string).trim(),
      name: (styleJson.name as string).trim(),
      tagline: (styleJson.tagline as string).trim(),
      status: styleJson.status as StyleDefinition["status"],
      author: (styleJson.author as string).trim(),
      bestFor: (styleJson.bestFor as string[]).map((s) => s.trim()),
      avoidFor: (styleJson.avoidFor as string[]).map((s) => s.trim()),
      palette: {
        dark: darkPalette,
        light: lightPalette,
      },
      radii,
      motion: motionObj,
      typography: typoObj,
      principles: (styleJson.principles as string[]).map((s) => s.trim()),
      previewPreset: (styleJson.previewPreset as string).trim(),
      guide: guide.trim(),
      tokensCss: tokensCss.trim(),
      tokensJson: tokensJson as Record<string, unknown>,
      dirPath,
      ...(styleJson.law !== undefined ? { law: (styleJson.law as string).trim() } : {}),
      ...(styleJson.boundary !== undefined ? { boundary: (styleJson.boundary as string).trim() } : {}),
      ...(styleJson.signature !== undefined
        ? { signature: (styleJson.signature as string[]).map((s) => s.trim()) }
        : {}),
      ...(styleJson.coverTone !== undefined
        ? { coverTone: styleJson.coverTone as StyleDefinition["coverTone"] }
        : {}),
    },
  };
}

export function styleTokensCssPath(styleAbsDir: string): string {
  const kitPath = path.join(styleAbsDir, "kit", "tokens.css");
  return fs.existsSync(kitPath) ? kitPath : path.join(styleAbsDir, "tokens.css");
}

function collectMarkdownFiles(dir: string, stylesRoot: string): string[] {
  const result: string[] = [];
  if (!fs.existsSync(dir)) return result;
  const items = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const item of items) {
    const fullPath = path.join(dir, item.name);
    if (item.isDirectory()) {
      if (path.resolve(fullPath) === path.resolve(stylesRoot)) {
        continue;
      }
      result.push(...collectMarkdownFiles(fullPath, stylesRoot));
    } else if (item.isFile() && item.name.toLowerCase().endsWith(".md")) {
      result.push(fullPath);
    }
  }
  return result;
}

export function buildCounts(
  entries: KnowledgeEntry[],
  styles: StyleDefinition[],
  projects: ProjectProfile[] = [],
): KnowledgeIndex["counts"] {
  const byKind: Record<EntryKind, number> = {
    principle: 0,
    "anti-pattern": 0,
    rule: 0,
    checklist: 0,
    recipe: 0,
  };
  const byPlatform: Record<string, number> = {};

  for (const entry of entries) {
    byKind[entry.kind] = (byKind[entry.kind] ?? 0) + 1;
    for (const plat of entry.platforms) {
      byPlatform[plat] = (byPlatform[plat] ?? 0) + 1;
    }
  }

  return {
    total: entries.length,
    byKind,
    byPlatform,
    styles: styles.length,
    projects: projects.length,
  };
}

export function loadKnowledge(
  rootDir: string,
  options: { strict?: boolean } = {},
): LoadKnowledgeResult {
  const resolvedRoot = resolveRootDir(rootDir);
  const knowledgeDir = path.join(resolvedRoot, "knowledge");
  const stylesDir = path.join(knowledgeDir, "styles");
  const version = readPackageVersion(resolvedRoot);
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  if (!fs.existsSync(knowledgeDir)) {
    warnings.push({
      file: "knowledge",
      message: "Каталог knowledge/ не найден, собран пустой индекс",
    });
    return {
      index: buildEmptyIndex(version),
      errors,
      warnings,
    };
  }

  const mdFiles = collectMarkdownFiles(knowledgeDir, stylesDir);
  const entries: KnowledgeEntry[] = [];
  const seenEntryIds = new Map<string, string>();

  for (const absPath of mdFiles) {
    const relPath = toPosixRelative(resolvedRoot, absPath);
    const raw = fs.readFileSync(absPath, "utf8");
    errors.push(...scanForSecrets(raw, relPath));

    let parsed;
    try {
      parsed = parseFrontmatter(raw);
    } catch (err) {
      errors.push({
        file: relPath,
        message: err instanceof Error ? err.message : String(err),
      });
      continue;
    }

    if (!parsed.hasFrontmatter) {
      errors.push({
        file: relPath,
        message: "Отсутствует блок YAML frontmatter (--- ... ---)",
      });
      continue;
    }

    const validated = validateEntryRecord(parsed.data, parsed.body, relPath);
    errors.push(...validated.errors);

    if (validated.entry) {
      const prevFile = seenEntryIds.get(validated.entry.id);
      if (prevFile) {
        errors.push({
          file: relPath,
          message: `Дублирование id "${validated.entry.id}" (уже определён в ${prevFile})`,
        });
      } else {
        seenEntryIds.set(validated.entry.id, relPath);
        entries.push(validated.entry);
      }
    }
  }

  const styles: StyleDefinition[] = [];
  const seenStyleIds = new Map<string, string>();

  if (fs.existsSync(stylesDir)) {
    const dirs = fs
      .readdirSync(stylesDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .sort((a, b) => a.name.localeCompare(b.name));

    for (const dirEntry of dirs) {
      const styleAbsDir = path.join(stylesDir, dirEntry.name);
      const styleRelDir = toPosixRelative(resolvedRoot, styleAbsDir);
      const styleJsonPath = path.join(styleAbsDir, "style.json");
      const guidePath = path.join(styleAbsDir, "GUIDE.md");
      const tokensJsonPath = path.join(styleAbsDir, "tokens.json");
      const tokensCssPath = styleTokensCssPath(styleAbsDir);

      const missingFiles: string[] = [];
      for (const [fname, fpath] of [
        ["style.json", styleJsonPath],
        ["GUIDE.md", guidePath],
        ["tokens.json", tokensJsonPath],
        ["tokens.css", tokensCssPath],
      ] as const) {
        if (!fs.existsSync(fpath)) {
          missingFiles.push(fname);
          errors.push({
            file: `${styleRelDir}/${fname}`,
            message: `Отсутствует обязательный файл подстиля ${fname}`,
          });
        }
      }

      if (missingFiles.length > 0) {
        continue;
      }

      const rawStyleJson = fs.readFileSync(styleJsonPath, "utf8");
      const rawGuide = fs.readFileSync(guidePath, "utf8");
      const rawTokensJson = fs.readFileSync(tokensJsonPath, "utf8");
      const rawTokensCss = fs.readFileSync(tokensCssPath, "utf8");

      errors.push(
        ...scanForSecrets(rawStyleJson, `${styleRelDir}/style.json`),
        ...scanForSecrets(rawGuide, `${styleRelDir}/GUIDE.md`),
        ...scanForSecrets(rawTokensJson, `${styleRelDir}/tokens.json`),
        ...scanForSecrets(rawTokensCss, `${styleRelDir}/tokens.css`),
      );

      let parsedStyleJson: unknown;
      try {
        parsedStyleJson = JSON.parse(rawStyleJson);
      } catch (err) {
        errors.push({
          file: `${styleRelDir}/style.json`,
          message: `Ошибка парсинга JSON: ${err instanceof Error ? err.message : String(err)}`,
        });
        continue;
      }

      let parsedTokensJson: unknown;
      try {
        parsedTokensJson = JSON.parse(rawTokensJson);
      } catch (err) {
        errors.push({
          file: `${styleRelDir}/tokens.json`,
          message: `Ошибка парсинга JSON: ${err instanceof Error ? err.message : String(err)}`,
        });
        continue;
      }

      const validatedStyle = validateStyleRecord(
        parsedStyleJson,
        rawGuide,
        parsedTokensJson,
        rawTokensCss,
        styleRelDir,
        dirEntry.name,
      );
      errors.push(...validatedStyle.errors);

      if (validatedStyle.style) {
        const prevStyleDir = seenStyleIds.get(validatedStyle.style.id);
        if (prevStyleDir) {
          errors.push({
            file: styleRelDir,
            message: `Дублирование id стиля "${validatedStyle.style.id}" (уже определён в ${prevStyleDir})`,
          });
        } else {
          seenStyleIds.set(validatedStyle.style.id, styleRelDir);
          if (fs.existsSync(path.join(styleAbsDir, "cover.webp"))) validatedStyle.style.cover = true;
          if (fs.existsSync(path.join(styleAbsDir, "book", "index.html"))) validatedStyle.style.book = true;
          const registryPath = path.join(styleAbsDir, "kit", "registry.json");
          if (fs.existsSync(registryPath)) {
            const { core, components } = JSON.parse(fs.readFileSync(registryPath, "utf8")) as {
              core?: { files?: string[]; compose?: unknown };
              components?: { react?: unknown; html?: unknown }[];
            };
            validatedStyle.style.kit = true;
            validatedStyle.style.kitStacks = [
              ...(core?.files?.length && components?.some((c) => c.react) ? ["react"] : []),
              ...(core?.files?.length ? ["html"] : []),
              ...(core?.compose ? ["android-compose"] : []),
            ];
          }
          styles.push(validatedStyle.style);
        }
      }
    }
  }

  const loadedProjects = loadOrgProjectsWithIssues(resolvedRoot);
  errors.push(...loadedProjects.errors);
  const projects = [...loadedProjects.projects].sort((a, b) => a.name.localeCompare(b.name, "ru"));

  entries.sort((a, b) => a.id.localeCompare(b.id));
  styles.sort((a, b) => a.id.localeCompare(b.id));

  if (entries.length === 0 && styles.length === 0 && projects.length === 0 && errors.length === 0) {
    warnings.push({
      file: "knowledge",
      message: "База знаний пока пуста (0 карточек и 0 стилей)",
    });
  }

  if (options.strict && errors.length > 0) {
    throw new KnowledgeValidationError(errors);
  }

  const index: KnowledgeIndex = {
    version,
    builtAt: new Date().toISOString(),
    counts: buildCounts(entries, styles, projects),
    entries,
    styles,
    projects,
  };

  return { index, errors, warnings };
}

function readDistIndex(distIndexPath: string): KnowledgeIndex | null {
  try {
    if (!fs.existsSync(distIndexPath)) return null;
    const parsed = JSON.parse(fs.readFileSync(distIndexPath, "utf8")) as KnowledgeIndex;
    if (parsed && Array.isArray(parsed.entries) && Array.isArray(parsed.styles)) {
      return parsed;
    }
  } catch {
  }
  return null;
}

export function loadIndexFromDiskOrDist(rootDir?: string): KnowledgeIndex {
  const resolvedRoot = resolveRootDir(rootDir);
  const knowledgeDir = path.join(resolvedRoot, "knowledge");
  const distIndexPath = path.join(resolvedRoot, "dist", "index.json");

  const hasKnowledge = fs.existsSync(knowledgeDir);
  if (!hasKnowledge) {
    const prebuilt = readDistIndex(distIndexPath);
    if (prebuilt) return prebuilt;
    return buildEmptyIndex(readPackageVersion(resolvedRoot));
  }

  const loaded = loadKnowledge(resolvedRoot, { strict: false });
  if (loaded.index.entries.length === 0 && loaded.index.styles.length === 0) {
    const prebuilt = readDistIndex(distIndexPath);
    if (prebuilt) return prebuilt;
  }
  return loaded.index;
}
