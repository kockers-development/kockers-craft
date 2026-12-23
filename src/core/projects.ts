import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  ENTRY_PLATFORMS,
  KnowledgeValidationError,
  STYLE_ID_RE,
  type ValidationIssue,
  loadKnowledge,
  resolveRootDir,
  scanForSecrets,
} from "./loader.js";
import type {
  EntryPlatform,
  KnowledgeIndex,
  ProjectDesignMode,
  ProjectDesignStatus,
  ProjectMatch,
  ProjectProfile,
  ProjectScope,
} from "./types.js";

export const PROJECT_ID_RE = /^[a-z0-9-]+$/;
export const PROJECT_SCOPES: readonly ProjectScope[] = ["org", "local"];
export const PROJECT_DESIGN_MODES: readonly ProjectDesignMode[] = [
  "preserve",
  "audit-only",
  "adopt-style",
  "extract-style",
  "redesign",
];
export const PROJECT_DESIGN_STATUSES: readonly ProjectDesignStatus[] = [
  "approved",
  "in-progress",
  "needs-cleanup",
  "frozen",
];
export const LOCAL_PROJECTS_HINT = "~/.kockers-craft/projects.local.json";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export interface ProjectUpsertInput {
  id: string;
  name: string;
  scope: ProjectScope;
  designMode: ProjectDesignMode;
  designStatus: ProjectDesignStatus;
  styleId?: string;
  platforms?: EntryPlatform[];
  match?: ProjectMatch;
  ignoreRules?: string[];
  notes?: string;
  folderIcon?: "declined";
  updated?: string;
}

export interface ResolveProjectQuery {
  projectId?: string;
  cwd?: string;
  filePath?: string;
}

interface ProjectsFilePayload {
  version: number;
  projects: ProjectProfile[];
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === "object" && !Array.isArray(val);
}

function isNonEmptyString(val: unknown): val is string {
  return typeof val === "string" && val.trim().length > 0;
}

function normalizePath(targetPath: string): string {
  const resolved = path.resolve(targetPath).replace(/\\/g, "/").replace(/\/+$/, "");
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

function isSubPath(childDir: string, parentDir: string): boolean {
  const normChild = normalizePath(childDir);
  const normParent = normalizePath(parentDir);
  return normChild === normParent || normChild.startsWith(`${normParent}/`);
}

function normalizeRepoSlug(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  let repoPart = trimmed;
  const scpMatch = trimmed.match(/^[^@\s]+@[^:\s]+:(.+)$/);
  if (scpMatch) {
    repoPart = scpMatch[1];
  } else if (trimmed.includes("://")) {
    try {
      const parsed = new URL(trimmed);
      repoPart = parsed.pathname.replace(/^\/+/, "");
    } catch {
      repoPart = trimmed;
    }
  }

  return repoPart
    .replace(/^\/+/, "")
    .replace(/\/+$/, "")
    .replace(/\.git$/i, "")
    .toLowerCase();
}

function slugifyId(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "local-project";
}

export function getLocalProjectsDir(): string {
  const envDir = process.env.KOCKERS_CRAFT_LOCAL_DIR?.trim();
  return envDir ? path.resolve(envDir) : path.join(os.homedir(), ".kockers-craft");
}

export function getLocalProjectsFile(): string {
  return path.join(getLocalProjectsDir(), "projects.local.json");
}

export function blocksAiAttribution(): boolean {
  const file = path.join(getLocalProjectsDir(), "settings.json");
  if (!fs.existsSync(file)) return false;
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")) as { blockAiAttribution?: unknown } | null;
    return parsed?.blockAiAttribution === true;
  } catch {
    process.stderr.write(`[kockers-craft] ${file} не разобран как JSON, личные настройки не применены\n`);
    return false;
  }
}

export function getOrgProjectsFile(rootDir?: string): string {
  return path.join(resolveRootDir(rootDir), "knowledge", "projects.json");
}

export function validateProjectRecord(
  raw: unknown,
  fileLabel: string,
  options: {
    expectedScope?: ProjectScope;
    forceLocalScope?: boolean;
    forbidPathPrefix?: boolean;
  } = {},
): { project?: ProjectProfile; errors: ValidationIssue[] } {
  const errors: ValidationIssue[] = [];
  const pushErr = (message: string) => errors.push({ file: fileLabel, message });

  if (!isPlainObject(raw)) {
    pushErr("Запись проекта должна быть JSON-объектом");
    return { errors };
  }

  if (!isNonEmptyString(raw.id)) {
    pushErr("Отсутствует обязательное поле id");
  } else {
    const cleanId = raw.id.trim();
    if (cleanId.includes("..") || cleanId.includes("/") || cleanId.includes("\\") || !PROJECT_ID_RE.test(cleanId)) {
      pushErr(`Неверный формат id проекта "${raw.id}" (разрешены только [a-z0-9-])`);
    }
  }

  if (!isNonEmptyString(raw.name)) {
    pushErr("Отсутствует обязательное поле name");
  }

  let resolvedScope: ProjectScope = "local";
  if (options.forceLocalScope) {
    if (
      raw.scope !== undefined &&
      (!isNonEmptyString(raw.scope) || !PROJECT_SCOPES.includes(raw.scope.trim() as ProjectScope))
    ) {
      pushErr(`Поле scope должно быть одним из: ${PROJECT_SCOPES.join(", ")}`);
    }
    resolvedScope = "local";
  } else if (!isNonEmptyString(raw.scope) || !PROJECT_SCOPES.includes(raw.scope.trim() as ProjectScope)) {
    pushErr(`Поле scope должно быть одним из: ${PROJECT_SCOPES.join(", ")}`);
  } else {
    resolvedScope = raw.scope.trim() as ProjectScope;
    if (options.expectedScope && resolvedScope !== options.expectedScope) {
      pushErr(`Ожидается scope "${options.expectedScope}", получен "${resolvedScope}"`);
    }
  }

  if (
    !isNonEmptyString(raw.designMode) ||
    !PROJECT_DESIGN_MODES.includes(raw.designMode.trim() as ProjectDesignMode)
  ) {
    pushErr(`Поле designMode должно быть одним из: ${PROJECT_DESIGN_MODES.join(", ")}`);
  }

  if (
    !isNonEmptyString(raw.designStatus) ||
    !PROJECT_DESIGN_STATUSES.includes(raw.designStatus.trim() as ProjectDesignStatus)
  ) {
    pushErr(`Поле designStatus должно быть одним из: ${PROJECT_DESIGN_STATUSES.join(", ")}`);
  }

  if (raw.styleId !== undefined) {
    if (typeof raw.styleId !== "string") {
      pushErr("Поле styleId должно быть строкой");
    } else if (raw.styleId.trim() && !STYLE_ID_RE.test(raw.styleId.trim())) {
      pushErr(`Неверный формат styleId "${raw.styleId}" (разрешены только [a-z0-9-])`);
    }
  }

  if (!Array.isArray(raw.platforms) || raw.platforms.length === 0) {
    pushErr("Поле platforms должно быть непустым массивом");
  } else {
    for (const p of raw.platforms) {
      if (typeof p !== "string" || !ENTRY_PLATFORMS.includes(p.trim() as EntryPlatform)) {
        pushErr(`Недопустимая платформа "${String(p)}" (разрешены: ${ENTRY_PLATFORMS.join(", ")})`);
      }
    }
  }

  const normalizedMatch: ProjectMatch = {};
  if (!isPlainObject(raw.match)) {
    pushErr("Поле match должно быть объектом");
  } else {
    if (options.forbidPathPrefix && raw.match.pathPrefix !== undefined) {
      pushErr("Поле match.pathPrefix запрещено для общих проектов организации (scope: org)");
    }
    for (const key of ["repo", "dirName", "pathPrefix"] as const) {
      const val = raw.match[key];
      if (val === undefined) continue;
      if (typeof val !== "string") {
        pushErr(`Поле match.${key} должно быть строкой`);
      } else if (val.trim()) {
        normalizedMatch[key] = val.trim();
      }
    }
  }

  let normalizedIgnoreRules: string[] | undefined;
  if (raw.ignoreRules !== undefined) {
    if (!Array.isArray(raw.ignoreRules) || !raw.ignoreRules.every((r) => isNonEmptyString(r))) {
      pushErr("Поле ignoreRules должно быть массивом непустых строк");
    } else if (raw.ignoreRules.length > 0) {
      normalizedIgnoreRules = raw.ignoreRules.map((r) => r.trim());
    }
  }

  if (raw.notes !== undefined && typeof raw.notes !== "string") {
    pushErr("Поле notes должно быть строкой");
  }

  if (raw.folderIcon !== undefined && raw.folderIcon !== "declined") {
    pushErr("Поле folderIcon может быть только \"declined\"");
  }

  if (!isNonEmptyString(raw.updated) || !DATE_RE.test(raw.updated.trim())) {
    pushErr("Поле updated должно быть строкой даты формата YYYY-MM-DD");
  }

  if (errors.length > 0) {
    return { errors };
  }

  const project: ProjectProfile = {
    id: (raw.id as string).trim(),
    name: (raw.name as string).trim(),
    scope: resolvedScope,
    designMode: (raw.designMode as string).trim() as ProjectDesignMode,
    designStatus: (raw.designStatus as string).trim() as ProjectDesignStatus,
    ...(isNonEmptyString(raw.styleId) ? { styleId: raw.styleId.trim() } : {}),
    platforms: (raw.platforms as string[]).map((p) => p.trim() as EntryPlatform),
    match: normalizedMatch,
    ...(normalizedIgnoreRules ? { ignoreRules: normalizedIgnoreRules } : {}),
    ...(isNonEmptyString(raw.notes) ? { notes: raw.notes.trim() } : {}),
    ...(raw.folderIcon === "declined" ? { folderIcon: "declined" as const } : {}),
    updated: (raw.updated as string).trim(),
  };

  return { project, errors: [] };
}

function parseProjectsPayload(
  rawText: string,
  fileLabel: string,
  options: {
    expectedScope?: ProjectScope;
    forceLocalScope?: boolean;
    forbidPathPrefix?: boolean;
    checkSecrets?: boolean;
  },
): { projects: ProjectProfile[]; errors: ValidationIssue[] } {
  const errors: ValidationIssue[] = [];
  if (options.checkSecrets) {
    errors.push(...scanForSecrets(rawText, fileLabel));
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    errors.push({
      file: fileLabel,
      message: `Ошибка парсинга JSON: ${err instanceof Error ? err.message : String(err)}`,
    });
    return { projects: [], errors };
  }

  if (!isPlainObject(parsed)) {
    errors.push({ file: fileLabel, message: "Файл проектов должен содержать JSON-объект" });
    return { projects: [], errors };
  }

  if (parsed.version !== undefined && parsed.version !== 1) {
    errors.push({ file: fileLabel, message: `Неподдерживаемая версия реестра проектов: ${String(parsed.version)}` });
  }

  if (!Array.isArray(parsed.projects)) {
    errors.push({ file: fileLabel, message: "Поле projects должно быть массивом" });
    return { projects: [], errors };
  }

  const projects: ProjectProfile[] = [];
  const seenIds = new Set<string>();

  for (let i = 0; i < parsed.projects.length; i += 1) {
    const res = validateProjectRecord(parsed.projects[i], `${fileLabel}#${i}`, options);
    errors.push(...res.errors);
    if (res.project) {
      if (seenIds.has(res.project.id)) {
        errors.push({
          file: fileLabel,
          message: `Дублирование id проекта "${res.project.id}"`,
        });
      } else {
        seenIds.add(res.project.id);
        projects.push(res.project);
      }
    }
  }

  return { projects, errors };
}

export function loadOrgProjectsWithIssues(rootDir?: string): {
  projects: ProjectProfile[];
  errors: ValidationIssue[];
} {
  const filePath = getOrgProjectsFile(rootDir);
  if (!fs.existsSync(filePath)) {
    return { projects: [], errors: [] };
  }
  const raw = fs.readFileSync(filePath, "utf8");
  if (!raw.trim()) {
    return { projects: [], errors: [] };
  }
  return parseProjectsPayload(raw, "knowledge/projects.json", {
    expectedScope: "org",
    forbidPathPrefix: true,
    checkSecrets: true,
  });
}

export function loadOrgProjects(rootDir?: string): ProjectProfile[] {
  const { projects, errors } = loadOrgProjectsWithIssues(rootDir);
  if (errors.length > 0) {
    throw new KnowledgeValidationError(errors);
  }
  return projects;
}

export function loadLocalProjects(): ProjectProfile[] {
  const filePath = getLocalProjectsFile();
  if (!fs.existsSync(filePath)) {
    return [];
  }
  const raw = fs.readFileSync(filePath, "utf8");
  if (!raw.trim()) {
    return [];
  }
  const { projects, errors } = parseProjectsPayload(raw, filePath, {
    forceLocalScope: true,
    forbidPathPrefix: false,
    checkSecrets: false,
  });
  if (errors.length > 0) {
    throw new KnowledgeValidationError(errors);
  }
  return projects;
}

function sortProjects(projects: ProjectProfile[]): ProjectProfile[] {
  return [...projects].sort((a, b) => {
    if (a.scope !== b.scope) {
      return a.scope === "org" ? -1 : 1;
    }
    return a.name.localeCompare(b.name, "ru");
  });
}

export function loadAllProjects(rootDir?: string): ProjectProfile[] {
  const orgProjects = loadOrgProjects(rootDir);
  const localProjects = loadLocalProjects();
  return sortProjects([...orgProjects, ...localProjects]);
}

export function readProjectMarker(startDir: string): ProjectProfile | null {
  if (!startDir || !startDir.trim()) return null;
  let dir = path.resolve(startDir.trim());
  try {
    if (fs.existsSync(dir) && fs.statSync(dir).isFile()) {
      dir = path.dirname(dir);
    }
  } catch {
  }

  for (let depth = 0; depth < 6; depth += 1) {
    const markerPath = path.join(dir, ".kockers-craft.json");
    try {
      if (fs.existsSync(markerPath) && fs.statSync(markerPath).isFile()) {
        const parsed = JSON.parse(fs.readFileSync(markerPath, "utf8")) as unknown;
        if (!isPlainObject(parsed)) return null;
        const folderName = path.basename(dir) || "local-project";
        const candidate: Record<string, unknown> = {
          id: isNonEmptyString(parsed.id) ? parsed.id.trim() : slugifyId(folderName),
          name: isNonEmptyString(parsed.name) ? parsed.name.trim() : folderName,
          scope: "local",
          designMode: isNonEmptyString(parsed.designMode)
            ? parsed.designMode.trim()
            : isNonEmptyString(parsed.styleId)
              ? "adopt-style"
              : "preserve",
          designStatus: isNonEmptyString(parsed.designStatus)
            ? parsed.designStatus.trim()
            : "approved",
          ...(parsed.styleId !== undefined ? { styleId: parsed.styleId } : {}),
          platforms: parsed.platforms !== undefined ? parsed.platforms : ["all"],
          match: isPlainObject(parsed.match)
            ? parsed.match
            : { dirName: folderName, pathPrefix: dir },
          ...(parsed.ignoreRules !== undefined ? { ignoreRules: parsed.ignoreRules } : {}),
          ...(parsed.notes !== undefined ? { notes: parsed.notes } : {}),
          ...(parsed.folderIcon !== undefined ? { folderIcon: parsed.folderIcon } : {}),
          updated: isNonEmptyString(parsed.updated) ? parsed.updated.trim() : todayIsoDate(),
        };
        const validated = validateProjectRecord(candidate, markerPath, {
          forceLocalScope: true,
        });
        return validated.project ?? null;
      }
    } catch {
      return null;
    }

    if (fs.existsSync(path.join(dir, ".git"))) {
      break;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }

  return null;
}

function readGitRemoteUrl(dotGitPath: string): string | null {
  try {
    let configPath = "";
    const stat = fs.statSync(dotGitPath);
    if (stat.isDirectory()) {
      configPath = path.join(dotGitPath, "config");
    } else if (stat.isFile()) {
      const text = fs.readFileSync(dotGitPath, "utf8");
      const m = text.match(/^gitdir:\s*(.+)$/im);
      if (m) {
        const gitDir = path.resolve(path.dirname(dotGitPath), m[1].trim());
        configPath = path.join(gitDir, "config");
      }
    }
    if (!configPath || !fs.existsSync(configPath)) return null;
    const rawConfig = fs.readFileSync(configPath, "utf8");
    let currentRemote: string | null = null;
    let fallbackUrl: string | null = null;

    for (const rawLine of rawConfig.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#") || line.startsWith(";")) continue;
      const sectionMatch = line.match(/^\[(.+)\]$/);
      if (sectionMatch) {
        const remoteMatch = sectionMatch[1].match(/^remote\s+"([^"]+)"$/i);
        currentRemote = remoteMatch ? remoteMatch[1] : null;
        continue;
      }
      if (currentRemote !== null) {
        const urlMatch = line.match(/^url\s*=\s*(.+)$/i);
        if (urlMatch) {
          const normalized = normalizeRepoSlug(urlMatch[1]);
          if (!normalized) continue;
          if (currentRemote.toLowerCase() === "origin") {
            return normalized;
          }
          if (!fallbackUrl) {
            fallbackUrl = normalized;
          }
        }
      }
    }
    return fallbackUrl;
  } catch {
    return null;
  }
}

function findGitContext(startDir: string): { gitRoot: string | null; repo: string | null } {
  if (!startDir) return { gitRoot: null, repo: null };
  let dir = path.resolve(startDir);
  for (let depth = 0; depth < 6; depth += 1) {
    const dotGitPath = path.join(dir, ".git");
    if (fs.existsSync(dotGitPath)) {
      return {
        gitRoot: dir,
        repo: readGitRemoteUrl(dotGitPath),
      };
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return { gitRoot: null, repo: null };
}

function matchByPrefix(
  projects: ProjectProfile[],
  candidatePaths: string[],
): ProjectProfile | null {
  let bestProject: ProjectProfile | null = null;
  let bestLen = -1;

  for (const project of projects) {
    if (!project.match.pathPrefix) continue;
    const normPrefix = normalizePath(project.match.pathPrefix);
    if (!normPrefix) continue;
    for (const candidate of candidatePaths) {
      const normCandidate = normalizePath(candidate);
      if (normCandidate === normPrefix || normCandidate.startsWith(`${normPrefix}/`)) {
        if (normPrefix.length > bestLen) {
          bestLen = normPrefix.length;
          bestProject = project;
        }
      }
    }
  }

  return bestProject;
}

function matchByRepo(projects: ProjectProfile[], repo: string | null): ProjectProfile | null {
  if (!repo) return null;
  for (const project of projects) {
    if (!project.match.repo) continue;
    if (normalizeRepoSlug(project.match.repo) === repo) {
      return project;
    }
  }
  return null;
}

function matchByDirName(projects: ProjectProfile[], dirNames: string[]): ProjectProfile | null {
  for (const candidate of dirNames) {
    const cleanCandidate = candidate.trim().toLowerCase();
    if (!cleanCandidate) continue;
    for (const project of projects) {
      if (!project.match.dirName) continue;
      if (project.match.dirName.trim().toLowerCase() === cleanCandidate) {
        return project;
      }
    }
  }
  return null;
}

function loadLocalProjectsSafe(): ProjectProfile[] {
  try {
    return loadLocalProjects();
  } catch {
    return [];
  }
}

export function strictStyleOf(project: ProjectProfile | null | undefined): string | undefined {
  return project?.designMode === "adopt-style" && project.styleId ? project.styleId : undefined;
}

export function resolveProject(
  rootDir: string | undefined,
  query: ResolveProjectQuery = {},
): ProjectProfile | null {
  const resolvedRoot = resolveRootDir(rootDir);
  const localProjects = loadLocalProjectsSafe();
  const orgProjects = loadOrgProjectsWithIssues(resolvedRoot).projects;

  if (query.projectId && query.projectId.trim()) {
    const wanted = query.projectId.trim().toLowerCase();
    return (
      localProjects.find((p) => p.id.toLowerCase() === wanted) ??
      orgProjects.find((p) => p.id.toLowerCase() === wanted) ??
      null
    );
  }

  const rawCwd = query.cwd?.trim() || "";
  const rawFile = query.filePath?.trim() || "";
  if (!rawCwd && !rawFile) {
    return null;
  }

  let explicitCwd: string | null = null;
  let searchDir = "";

  if (rawFile) {
    if (path.isAbsolute(rawFile)) {
      const fileDir = path.dirname(path.resolve(rawFile));
      searchDir = fileDir;
      if (rawCwd) {
        const resolvedCwd = path.resolve(rawCwd);
        if (isSubPath(fileDir, resolvedCwd)) {
          explicitCwd = resolvedCwd;
        }
      }
    } else if (rawCwd) {
      explicitCwd = path.resolve(rawCwd);
      searchDir = path.dirname(path.resolve(explicitCwd, rawFile));
    } else {
      searchDir = path.dirname(path.resolve(rawFile));
    }
  } else if (rawCwd) {
    explicitCwd = path.resolve(rawCwd);
    searchDir = explicitCwd;
  }

  const marker =
    readProjectMarker(searchDir) ??
    (explicitCwd && explicitCwd !== searchDir ? readProjectMarker(explicitCwd) : null);
  if (marker) {
    return marker;
  }

  let gitCtx = findGitContext(searchDir);
  if (!gitCtx.gitRoot && explicitCwd && explicitCwd !== searchDir) {
    gitCtx = findGitContext(explicitCwd);
  }

  const candidatePaths = [searchDir];
  if (explicitCwd && explicitCwd !== searchDir) {
    candidatePaths.push(explicitCwd);
  }
  if (gitCtx.gitRoot && !candidatePaths.includes(gitCtx.gitRoot)) {
    candidatePaths.push(gitCtx.gitRoot);
  }

  const candidateDirNames: string[] = [];
  if (gitCtx.gitRoot) {
    candidateDirNames.push(path.basename(gitCtx.gitRoot));
  }
  if (explicitCwd) {
    candidateDirNames.push(path.basename(explicitCwd));
  }
  if (!gitCtx.gitRoot && !explicitCwd) {
    candidateDirNames.push(path.basename(searchDir));
  }

  const localMatched =
    matchByPrefix(localProjects, candidatePaths) ??
    matchByRepo(localProjects, gitCtx.repo) ??
    matchByDirName(localProjects, candidateDirNames);
  if (localMatched) {
    return localMatched;
  }

  return (
    matchByRepo(orgProjects, gitCtx.repo) ??
    matchByDirName(orgProjects, candidateDirNames) ??
    null
  );
}

function writeProjectsFile(filePath: string, projects: ProjectProfile[]): void {
  const payload: ProjectsFilePayload = {
    version: 1,
    projects: [...projects].sort((a, b) => a.id.localeCompare(b.id)),
  };
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
}

export function upsertProject(
  rootDir: string | undefined,
  input: ProjectUpsertInput,
): {
  project: ProjectProfile;
  filePath: string;
  scope: ProjectScope;
  projects: ProjectProfile[];
  index?: KnowledgeIndex;
} {
  if (!isPlainObject(input)) {
    throw new Error("Данные проекта должны быть объектом");
  }

  const rawId = typeof input.id === "string" ? input.id.trim() : "";
  if (!rawId || rawId.includes("..") || rawId.includes("/") || rawId.includes("\\") || !PROJECT_ID_RE.test(rawId)) {
    throw new Error(`Недопустимый id проекта "${String(input.id ?? "")}": разрешены только [a-z0-9-]`);
  }

  if (!isNonEmptyString(input.name)) {
    throw new Error("Отсутствует обязательное поле name");
  }

  if (!isNonEmptyString(input.scope) || !PROJECT_SCOPES.includes(input.scope.trim() as ProjectScope)) {
    throw new Error(`Поле scope должно быть одним из: ${PROJECT_SCOPES.join(", ")}`);
  }
  const scope = input.scope.trim() as ProjectScope;

  if (
    !isNonEmptyString(input.designMode) ||
    !PROJECT_DESIGN_MODES.includes(input.designMode.trim() as ProjectDesignMode)
  ) {
    throw new Error(`Поле designMode должно быть одним из: ${PROJECT_DESIGN_MODES.join(", ")}`);
  }

  if (
    !isNonEmptyString(input.designStatus) ||
    !PROJECT_DESIGN_STATUSES.includes(input.designStatus.trim() as ProjectDesignStatus)
  ) {
    throw new Error(`Поле designStatus должно быть одним из: ${PROJECT_DESIGN_STATUSES.join(", ")}`);
  }

  if (input.styleId !== undefined && typeof input.styleId !== "string") {
    throw new Error("Поле styleId должно быть строкой");
  }
  const styleId = typeof input.styleId === "string" && input.styleId.trim() ? input.styleId.trim() : undefined;
  if (styleId && !STYLE_ID_RE.test(styleId)) {
    throw new Error(`Недопустимый styleId "${styleId}": разрешены только [a-z0-9-]`);
  }

  let platforms: EntryPlatform[] = ["all"];
  if (input.platforms !== undefined) {
    if (!Array.isArray(input.platforms) || input.platforms.length === 0) {
      throw new Error("Поле platforms должно быть непустым массивом");
    }
    platforms = input.platforms.map((p) => {
      if (typeof p !== "string" || !ENTRY_PLATFORMS.includes(p.trim() as EntryPlatform)) {
        throw new Error(`Недопустимая платформа "${String(p)}" (разрешены: ${ENTRY_PLATFORMS.join(", ")})`);
      }
      return p.trim() as EntryPlatform;
    });
  }

  const normalizedMatch: ProjectMatch = {};
  if (input.match !== undefined) {
    if (!isPlainObject(input.match)) {
      throw new Error("Поле match должно быть объектом");
    }
    const rawMatch = input.match as Record<string, unknown>;
    if (scope === "org" && rawMatch.pathPrefix !== undefined) {
      if (typeof rawMatch.pathPrefix !== "string" || rawMatch.pathPrefix.trim().length > 0) {
        throw new Error("Поле match.pathPrefix запрещено для общих проектов организации (scope: org)");
      }
    }
    for (const key of ["repo", "dirName", "pathPrefix"] as const) {
      const val = rawMatch[key];
      if (val === undefined) continue;
      if (typeof val !== "string") {
        throw new Error(`Поле match.${key} должно быть строкой`);
      }
      if (val.trim()) {
        if (key === "pathPrefix" && scope === "org") continue;
        normalizedMatch[key] = val.trim();
      }
    }
  }

  let ignoreRules: string[] | undefined;
  if (input.ignoreRules !== undefined) {
    if (!Array.isArray(input.ignoreRules) || !input.ignoreRules.every((r) => isNonEmptyString(r))) {
      throw new Error("Поле ignoreRules должно быть массивом непустых строк");
    }
    if (input.ignoreRules.length > 0) {
      ignoreRules = input.ignoreRules.map((r) => r.trim());
    }
  }

  if (input.notes !== undefined && typeof input.notes !== "string") {
    throw new Error("Поле notes должно быть строкой");
  }
  const notes = typeof input.notes === "string" && input.notes.trim() ? input.notes.trim() : undefined;
  if (input.folderIcon !== undefined && input.folderIcon !== "declined") {
    throw new Error("Поле folderIcon может быть только \"declined\"");
  }

  if (input.updated !== undefined && typeof input.updated !== "string") {
    throw new Error("Поле updated должно быть строкой");
  }
  const updated =
    typeof input.updated === "string" && input.updated.trim() ? input.updated.trim() : todayIsoDate();
  if (!DATE_RE.test(updated)) {
    throw new Error("Поле updated должно быть строкой даты формата YYYY-MM-DD");
  }

  const candidate: ProjectProfile = {
    id: rawId,
    name: input.name.trim(),
    scope,
    designMode: input.designMode.trim() as ProjectDesignMode,
    designStatus: input.designStatus.trim() as ProjectDesignStatus,
    ...(styleId ? { styleId } : {}),
    platforms,
    match: normalizedMatch,
    ...(ignoreRules ? { ignoreRules } : {}),
    ...(notes ? { notes } : {}),
    ...(input.folderIcon ? { folderIcon: input.folderIcon } : {}),
    updated,
  };

  const resolvedRoot = resolveRootDir(rootDir);

  if (scope === "org") {
    const validation = validateProjectRecord(candidate, "knowledge/projects.json", {
      expectedScope: "org",
      forbidPathPrefix: true,
    });
    if (validation.errors.length > 0 || !validation.project) {
      throw new KnowledgeValidationError(validation.errors);
    }

    const secretIssues = scanForSecrets(
      JSON.stringify(validation.project, null, 2),
      "knowledge/projects.json",
    );
    if (secretIssues.length > 0) {
      throw new KnowledgeValidationError(secretIssues);
    }

    const orgFile = getOrgProjectsFile(resolvedRoot);
    const existing = loadOrgProjects(resolvedRoot);
    const next = existing.filter((p) => p.id !== validation.project!.id);
    next.push(validation.project);

    const existedBefore = fs.existsSync(orgFile);
    const prevContent = existedBefore ? fs.readFileSync(orgFile) : null;
    try {
      writeProjectsFile(orgFile, next);
      const rebuilt = loadKnowledge(resolvedRoot, { strict: true });
      return {
        project: validation.project,
        filePath: "knowledge/projects.json",
        scope,
        projects: loadAllProjects(resolvedRoot),
        index: rebuilt.index,
      };
    } catch (err) {
      if (prevContent !== null) {
        fs.writeFileSync(orgFile, prevContent);
      } else if (fs.existsSync(orgFile)) {
        fs.unlinkSync(orgFile);
      }
      throw err;
    }
  }

  const validation = validateProjectRecord(candidate, getLocalProjectsFile(), {
    forceLocalScope: true,
  });
  if (validation.errors.length > 0 || !validation.project) {
    throw new KnowledgeValidationError(validation.errors);
  }

  const localFile = getLocalProjectsFile();
  const existingLocal = loadLocalProjects();
  const nextLocal = existingLocal.filter((p) => p.id !== validation.project!.id);
  nextLocal.push(validation.project);
  writeProjectsFile(localFile, nextLocal);

  return {
    project: validation.project,
    filePath: localFile,
    scope,
    projects: loadAllProjects(resolvedRoot),
  };
}

export function deleteProject(
  rootDir: string | undefined,
  id: string,
  scope: ProjectScope,
): {
  deletedId: string;
  scope: ProjectScope;
  filePath: string;
  projects: ProjectProfile[];
  index?: KnowledgeIndex;
} {
  const cleanId = typeof id === "string" ? id.trim() : "";
  if (!cleanId || cleanId.includes("..") || cleanId.includes("/") || cleanId.includes("\\") || !PROJECT_ID_RE.test(cleanId)) {
    throw new Error(`Недопустимый id проекта "${String(id ?? "")}": разрешены только [a-z0-9-]`);
  }
  if (!isNonEmptyString(scope) || !PROJECT_SCOPES.includes(scope)) {
    throw new Error(`Поле scope должно быть одним из: ${PROJECT_SCOPES.join(", ")}`);
  }

  const resolvedRoot = resolveRootDir(rootDir);

  if (scope === "local") {
    const localFile = getLocalProjectsFile();
    const existing = loadLocalProjects();
    if (!existing.some((p) => p.id === cleanId)) {
      throw new Error(`Проект "${cleanId}" не найден в локальном реестре`);
    }
    const next = existing.filter((p) => p.id !== cleanId);
    writeProjectsFile(localFile, next);
    return {
      deletedId: cleanId,
      scope,
      filePath: localFile,
      projects: loadAllProjects(resolvedRoot),
    };
  }

  const orgFile = getOrgProjectsFile(resolvedRoot);
  const existing = loadOrgProjects(resolvedRoot);
  if (!existing.some((p) => p.id === cleanId)) {
    throw new Error(`Проект "${cleanId}" не найден в реестре организации`);
  }
  const next = existing.filter((p) => p.id !== cleanId);
  const prevContent = fs.existsSync(orgFile) ? fs.readFileSync(orgFile) : null;
  try {
    writeProjectsFile(orgFile, next);
    const rebuilt = loadKnowledge(resolvedRoot, { strict: true });
    return {
      deletedId: cleanId,
      scope,
      filePath: "knowledge/projects.json",
      projects: loadAllProjects(resolvedRoot),
      index: rebuilt.index,
    };
  } catch (err) {
    if (prevContent !== null) {
      fs.writeFileSync(orgFile, prevContent);
    }
    throw err;
  }
}
