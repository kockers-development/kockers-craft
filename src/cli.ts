#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { buildBrief } from "./core/brief.js";
import { agentsSnippet, formatSetupReport, setupAgents } from "./core/adapters.js";
import { formatAuditReport, runAudit } from "./core/auditor.js";
import { addKitComponents, initKit, KIT_STACKS, listKitComponents, type KitStack } from "./core/kit.js";
import {
  checkCommitMessage,
  checkContent,
  checkFiles,
  summarizeIssues,
} from "./core/checker.js";
import {
  loadIndexFromDiskOrDist,
  loadKnowledge,
  resolveRootDir,
} from "./core/loader.js";
import {
  LOCAL_PROJECTS_HINT,
  deleteProject,
  loadAllProjects,
  resolveProject,
  strictStyleOf,
  upsertProject,
} from "./core/projects.js";
import { searchEntries } from "./core/search.js";
import type {
  BriefTaskType,
  CheckIssue,
  EntryDomain,
  EntryKind,
  EntryPlatform,
  EntrySeverity,
  ProjectDesignMode,
  ProjectDesignStatus,
  ProjectScope,
  StyleDefinition,
} from "./core/types.js";
import { upsertEntry } from "./core/writer.js";
import { startUiServer } from "./ui-server.js";

interface ParsedArgs {
  positionals: string[];
  flags: Record<string, string | boolean>;
}

function parseArgs(argv: string[]): ParsedArgs {
  const positionals: string[] = [];
  const flags: Record<string, string | boolean> = {};
  const booleanFlags = new Set(["json", "help", "h", "version", "v", "install", "dry-run", "agentation", "no-open", "icons", "force", "apply"]);

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--") {
      positionals.push(...argv.slice(i + 1));
      break;
    }
    if (token.startsWith("--")) {
      const eqIdx = token.indexOf("=");
      if (eqIdx !== -1) {
        const key = token.slice(2, eqIdx);
        const val = token.slice(eqIdx + 1);
        flags[key] = val;
      } else {
        const key = token.slice(2);
        const next = argv[i + 1];
        if (!booleanFlags.has(key) && next !== undefined && !next.startsWith("--")) {
          flags[key] = next;
          i += 1;
        } else {
          flags[key] = true;
        }
      }
      continue;
    }
    if (token === "-h") {
      flags.help = true;
      continue;
    }
    if (token === "-v") {
      flags.version = true;
      continue;
    }
    positionals.push(token);
  }

  return { positionals, flags };
}

function getStringFlag(flags: Record<string, string | boolean>, ...names: string[]): string | undefined {
  for (const name of names) {
    const val = flags[name];
    if (typeof val === "string" && val.trim()) {
      return val.trim();
    }
  }
  return undefined;
}

function findStrictStyle(rootDir: string, flags: Record<string, string | boolean>): StyleDefinition | undefined {
  const styleId = getStringFlag(flags, "style") ?? strictStyleOf(resolveProject(rootDir, { cwd: process.cwd() }));
  if (!styleId) return undefined;
  const style = loadIndexFromDiskOrDist(rootDir).styles.find((st) => st.id === styleId);
  if (!style) throw new Error(`Стиль "${styleId}" не найден`);
  return style;
}

const PRIMARY_HINT = 'Акцент красит только то, что ждёт человека: ставь data-wait на запись и её кнопку. На прежних экранах с t-btn p — <html data-primary="accent">.';

function printJson(payload: unknown): void {
  process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
}

function printHelp(): void {
  const lines = [
    "Kockers Craft CLI (craft)",
    "",
    "Команды:",
    "  craft search <запрос> [--kind ...] [--platform ...] [--domain ...] [--severity ...] [--tag ...] [--limit N] [--json]",
    "  craft get <id...> [--json]",
    "  craft brief --platform <p1,p2> [--task new-app|redesign|feature|bugfix|audit|copy] [--style <id>] [--project <id>] [--cwd <dir>] [--topics sqlite] [--json]",
    "  craft style list | show <id> [--json]",
    "  craft projects list [--scope org|local] [--json]",
    "  craft projects resolve [--cwd <dir>] [--id <id>] [--file <path>] [--json]",
    "  craft projects set --id <id> --name <name> --scope org|local --mode preserve|audit-only|adopt-style|extract-style|redesign --status approved|in-progress|needs-cleanup|frozen [--style <id>] [--platforms <p1,p2>] [--repo <owner/repo>] [--dir <name>] [--path <prefix>] [--ignore <r1,r2>] [--notes \"...\"] [--folder-icon declined] [--json]",
    "  craft projects set --id <id> --folder-icon declined   # только пометить: иконку папки не предлагать",
    "  craft projects remove --id <id> --scope org|local [--json]",
    "  craft init --style <id> --stack html|react|android-compose [--dir <папка>, по умолчанию html — ./kockers, react — ./src/kockers] [--package com.example.ui] [--accent amber|sand|cobalt|gold] [--icons] [--force] [--json]",
    "  craft component list --style <id> [--json]",
    "  craft component add <имена...> --style <id> [--stack react|html|android-compose] [--package com.example.ui] [--dir ./src/components/ui] [--force] [--json]",
    "  craft check <files...> [--style <id>] [--commit-msg \"...\"] [--json]",
    "  craft audit <url|file.html> [--style <id>] [--out <dir>] [--seed data.js] [--click \"<селектор> | <селектор>\"] [--json]",
    "    file.html открывается через временный сервер на 127.0.0.1: странице видна только её папка, без имён с точки",
    "    --seed — скрипт в странице до проверки (например, заполнить localStorage), после него страница перезагружается",
    "    --click — по очереди нажать элементы и проверить каждое состояние: карточки, открытые диалоги, переходы",
    "  craft add --id ... --title ... --kind ... --domain ... --platforms ... --severity ... --summary ... [--body \"...\"] [--json]",
    "  craft validate [--json]",
    "  craft ui [--port 4177]",
    "  craft setup [--apply] [--json]   (шим craft в ~/.local/bin, скилл и MCP для агентов; без --apply только план)",
  ];
  process.stdout.write(`${lines.join("\n")}\n`);
}

async function run(): Promise<void> {
  process.env.NoDefaultCurrentDirectoryInExePath = "1";
  const rootDir = resolveRootDir();
  const rawArgs = process.argv.slice(2);
  const { positionals, flags } = parseArgs(rawArgs);
  const asJson = Boolean(flags.json);

  if (flags.version) {
    const idx = loadIndexFromDiskOrDist(rootDir);
    if (asJson) printJson({ version: idx.version });
    else process.stdout.write(`${idx.version}\n`);
    return;
  }

  const command = positionals[0];
  if (!command || flags.help) {
    printHelp();
    return;
  }

  if (command === "search") {
    const query = positionals.slice(1).join(" ").trim() || getStringFlag(flags, "query") || "";
    const limitStr = getStringFlag(flags, "limit");
    const limit = limitStr ? Number.parseInt(limitStr, 10) : undefined;
    const index = loadIndexFromDiskOrDist(rootDir);
    const hits = searchEntries(index, {
      query: query || undefined,
      kind: getStringFlag(flags, "kind") as EntryKind | undefined,
      domain: getStringFlag(flags, "domain") as EntryDomain | undefined,
      platform: getStringFlag(flags, "platform") as EntryPlatform | undefined,
      severity: getStringFlag(flags, "severity") as EntrySeverity | undefined,
      tag: getStringFlag(flags, "tag"),
      limit: Number.isFinite(limit) ? limit : undefined,
    });

    if (asJson) {
      printJson({ totalHits: hits.length, hits });
      return;
    }
    if (hits.length === 0) {
      process.stdout.write("Ничего не найдено.\n");
      return;
    }
    for (const hit of hits) {
      process.stdout.write(
        `[${hit.entry.severity}] ${hit.entry.id} (${hit.score}) — ${hit.entry.title}\n  ${hit.entry.summary}\n`,
      );
    }
    return;
  }

  if (command === "get") {
    const ids = positionals.slice(1);
    if (ids.length === 0) {
      throw new Error("Укажи хотя бы один id: craft get <id>");
    }
    const index = loadIndexFromDiskOrDist(rootDir);
    const byId = new Map(index.entries.map((e) => [e.id, e]));
    const entries = [];
    const missing = [];
    for (const id of ids) {
      const found = byId.get(id);
      if (found) entries.push(found);
      else missing.push(id);
    }
    if (asJson) {
      printJson({ entries, missing });
      if (missing.length > 0 && entries.length === 0) process.exitCode = 1;
      return;
    }
    for (const entry of entries) {
      process.stdout.write(
        `# ${entry.title}\nid: ${entry.id} | ${entry.kind} | ${entry.domain} | ${entry.severity}\nplatforms: ${entry.platforms.join(", ")}\ntags: ${entry.tags.join(", ")}\n\n${entry.summary}\n\n${entry.body}\n\n`,
      );
    }
    if (missing.length > 0) {
      process.stderr.write(`Не найдены: ${missing.join(", ")}\n`);
      process.exitCode = 1;
    }
    return;
  }

  if (command === "brief") {
    const rawPlat = getStringFlag(flags, "platform", "platforms") ?? "all";
    const platforms = rawPlat
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean) as EntryPlatform[];
    const taskType = (getStringFlag(flags, "task", "task-type", "taskType") ??
      "feature") as BriefTaskType;
    const styleId = getStringFlag(flags, "style", "styleId");
    const projectId = getStringFlag(flags, "project");
    const cwd = getStringFlag(flags, "cwd");
    const resolvedProject =
      projectId || cwd ? resolveProject(rootDir, { projectId, cwd }) : null;

    const index = loadIndexFromDiskOrDist(rootDir);
    const brief = buildBrief(index, {
      platforms,
      taskType,
      styleId,
      project: projectId,
      cwd,
      topics: getStringFlag(flags, "topics")?.split(","),
      resolvedProject,
    });

    if (asJson) {
      printJson(brief);
      return;
    }
    process.stdout.write(`${brief.markdown}\n`);
    return;
  }

  if (command === "style" || command === "styles") {
    const sub = positionals[1] ?? "list";
    const index = loadIndexFromDiskOrDist(rootDir);

    if (sub === "list") {
      if (asJson) {
        printJson({ styles: index.styles });
        return;
      }
      if (index.styles.length === 0) {
        process.stdout.write("Подстили дизайна не найдены.\n");
        return;
      }
      for (const s of index.styles) {
        process.stdout.write(
          `- ${s.id} («${s.name}», ${s.status}): ${s.tagline}\n  Подходит: ${s.bestFor.join("; ")}\n`,
        );
      }
      return;
    }

    if (sub === "show") {
      const styleId = positionals[2] ?? getStringFlag(flags, "id");
      if (!styleId) {
        throw new Error("Укажи id стиля: craft style show <id>");
      }
      const style = index.styles.find((s) => s.id.toLowerCase() === styleId.toLowerCase());
      if (!style) {
        const available = index.styles.map((s) => s.id).join(", ");
        throw new Error(`Стиль "${styleId}" не найден (доступны: ${available || "нет"})`);
      }
      if (asJson) {
        printJson({ style });
        return;
      }
      process.stdout.write(
        `# ${style.name} (${style.id})\n${style.tagline}\n\n${style.guide}\n\n## CSS-токены\n${style.tokensCss}\n`,
      );
      return;
    }

    throw new Error(`Неизвестная подкоманда style: ${sub} (используй list или show <id>)`);
  }

  if (command === "projects" || command === "project") {
    const sub = positionals[1] ?? "list";

    if (sub === "list") {
      const scopeFlag = getStringFlag(flags, "scope");
      let projects = loadAllProjects(rootDir);
      if (scopeFlag) {
        if (scopeFlag !== "org" && scopeFlag !== "local") {
          throw new Error(`Недопустимый scope "${scopeFlag}" (используй org или local)`);
        }
        projects = projects.filter((p) => p.scope === scopeFlag);
      }
      if (asJson) {
        printJson({ projects, localProjectsHint: LOCAL_PROJECTS_HINT });
        return;
      }
      if (projects.length === 0) {
        process.stdout.write("Проекты в реестре не найдены.\n");
        return;
      }
      for (const p of projects) {
        process.stdout.write(
          `[${p.scope}] ${p.id} — ${p.name} | mode: ${p.designMode} | status: ${p.designStatus}${p.styleId ? ` | style: ${p.styleId}` : ""}\n`,
        );
      }
      return;
    }

    if (sub === "resolve") {
      const id = getStringFlag(flags, "id");
      const filePath = getStringFlag(flags, "file", "filePath", "file-path");
      const cwd = getStringFlag(flags, "cwd") ?? (!id && !filePath ? process.cwd() : undefined);
      const project = resolveProject(rootDir, { projectId: id, cwd, filePath });
      if (asJson) {
        printJson({ found: Boolean(project), project });
        return;
      }
      if (!project) {
        process.stdout.write(
          "Проект не найден в реестре. Сохрани режим через: craft projects set ...\n",
        );
        return;
      }
      process.stdout.write(
        `${project.id} (${project.name})\n  scope: ${project.scope} | mode: ${project.designMode} | status: ${project.designStatus}${project.styleId ? ` | style: ${project.styleId}` : ""}\n  platforms: ${project.platforms.join(", ")}\n${project.notes ? `  notes: ${project.notes}\n` : ""}${project.folderIcon ? `  folderIcon: ${project.folderIcon}\n` : ""}`,
      );
      return;
    }

    if (sub === "set") {
      const id = getStringFlag(flags, "id") ?? "";
      const name = getStringFlag(flags, "name") ?? "";
      const scope = (getStringFlag(flags, "scope") ?? "") as ProjectScope;
      const designMode = (getStringFlag(flags, "mode", "design-mode", "designMode") ??
        "") as ProjectDesignMode;
      const designStatus = (getStringFlag(flags, "status", "design-status", "designStatus") ??
        "") as ProjectDesignStatus;
      const styleId = getStringFlag(flags, "style", "style-id", "styleId");
      const platformsRaw = getStringFlag(flags, "platforms", "platform") ?? "all";
      const repo = getStringFlag(flags, "repo");
      const dirName = getStringFlag(flags, "dir", "dir-name", "dirName");
      const pathPrefix = getStringFlag(flags, "path", "path-prefix", "pathPrefix");
      const ignoreRaw = getStringFlag(flags, "ignore", "ignore-rules", "ignoreRules");
      const notes = getStringFlag(flags, "notes");
      const folderIconFlag = getStringFlag(flags, "folder-icon", "folderIcon");
      const existing = loadAllProjects(rootDir).find((p) => p.id === id.trim());
      const folderIcon = (folderIconFlag ?? existing?.folderIcon) as "declined" | undefined;

      const res = !name && existing && folderIconFlag
        ? upsertProject(rootDir, { ...existing, folderIcon, updated: undefined })
        : upsertProject(rootDir, {
        id,
        name,
        scope,
        designMode,
        designStatus,
        ...(styleId ? { styleId } : {}),
        platforms: platformsRaw
          .split(",")
          .map((p) => p.trim())
          .filter(Boolean) as EntryPlatform[],
        match: {
          ...(repo ? { repo } : {}),
          ...(dirName ? { dirName } : {}),
          ...(pathPrefix ? { pathPrefix } : {}),
        },
        ...(ignoreRaw
          ? {
              ignoreRules: ignoreRaw
                .split(",")
                .map((r) => r.trim())
                .filter(Boolean),
            }
          : {}),
        ...(notes ? { notes } : {}),
        ...(folderIcon ? { folderIcon } : {}),
      });

      if (asJson) {
        printJson(res);
      } else {
        process.stdout.write(
          `Проект ${res.project.id} (${res.scope}) сохранён: ${res.filePath}\n`,
        );
      }
      return;
    }

    if (sub === "remove") {
      const id = getStringFlag(flags, "id") ?? positionals[2] ?? "";
      const scope = (getStringFlag(flags, "scope") ?? "") as ProjectScope;
      const res = deleteProject(rootDir, id, scope);
      if (asJson) {
        printJson(res);
      } else {
        process.stdout.write(`Проект ${res.deletedId} удалён из слоя ${res.scope}.\n`);
      }
      return;
    }

    throw new Error(
      `Неизвестная подкоманда projects: ${sub} (используй list, resolve, set или remove)`,
    );
  }

  if (command === "init" || command === "component" || command === "components") {
    const style = getStringFlag(flags, "style") ?? "kockers-soft-minimal";
    const htmlKit = fs.existsSync(path.join(process.cwd(), "kockers", "tokens.css")) && !fs.existsSync(path.join(process.cwd(), "src", "kockers", "tokens.css"));
    const stackRaw = getStringFlag(flags, "stack") ?? (command === "init" ? undefined : htmlKit ? "html" : "react");
    if (!(KIT_STACKS as readonly string[]).includes(stackRaw ?? "")) {
      throw new Error("Укажи --stack html, react или android-compose.");
    }
    const stack = stackRaw as KitStack;
    const pkg = getStringFlag(flags, "package");
    const cwd = process.cwd();
    const dir = getStringFlag(flags, "dir");
    const force = Boolean(flags.force);
    const printFiles = (files: { path: string; status: string }[]) => {
      for (const f of files) {
        const note = f.status === "skipped" ? " (уже есть, пропущен; --force перезапишет)" : "";
        process.stdout.write(`  ${f.status === "written" ? "+" : "="} ${f.path}${note}\n`);
      }
    };

    if (command === "init") {
      const res = initKit(rootDir, { style, stack, cwd, dir, accent: getStringFlag(flags, "accent"), icons: Boolean(flags.icons), force, package: pkg });
      if (asJson) {
        printJson({ ...res, ...(res.accent ? { primaryHint: PRIMARY_HINT } : {}), agentsSnippet: agentsSnippet(res.style) });
        return;
      }
      process.stdout.write(`Набор стиля ${res.style} скопирован в ${res.dir}:\n`);
      printFiles(res.files);
      const where = stack === "android-compose" ? "build.gradle.kts и Activity" : stack === "react" ? "точке входа приложения" : "<head>";
      process.stdout.write(`\nПодключи в ${where}:\n${res.imports.map((l) => `  ${l}`).join("\n")}\n`);
      if (res.tailwind.length) {
        process.stdout.write(`\nС Tailwind v4 — в главном CSS:\n${res.tailwind.map((l) => `  ${l}`).join("\n")}\n`);
      }
      if (res.accent) {
        process.stdout.write(`\n${PRIMARY_HINT}\n`);
      }
      process.stdout.write(`\nДопиши в AGENTS.md или CLAUDE.md проекта:\n${agentsSnippet(res.style)}\n`);
      return;
    }

    const sub = positionals[1] ?? "list";
    if (sub === "list") {
      const list = listKitComponents(rootDir, style);
      if (asJson) {
        printJson({ style, components: list });
        return;
      }
      for (const c of list) {
        const peers = c.peerDependencies.length ? ` · react: ${c.peerDependencies.join(", ")}` : "";
        process.stdout.write(`- ${c.name.padEnd(14)} ${c.stacks.join("/")}${peers}\n`);
      }
      return;
    }
    if (sub === "add") {
      const res = addKitComponents(rootDir, { style, stack, names: positionals.slice(2), cwd, dir, force, package: pkg });
      if (asJson) {
        printJson(res);
        return;
      }
      process.stdout.write(`Компоненты (${res.components.join(", ")}) добавлены в ${res.dir}:\n`);
      printFiles(res.files);
      if (res.peerDependencies.length) {
        process.stdout.write(`\nНужны зависимости: pnpm add ${res.peerDependencies.join(" ")}\n`);
      }
      for (const u of res.usage) {
        process.stdout.write(`\n${u.name}:\n${u.usage.split("\n").map((l) => `  ${l}`).join("\n")}\n`);
      }
      return;
    }
    throw new Error(`Неизвестная подкоманда "${sub}" (доступны: list, add).`);
  }

  if (command === "audit") {
    const target = positionals[1];
    if (!target) throw new Error("Укажи адрес страницы: craft audit http://localhost:5173");
    const url = /^[a-z]+:\/\//i.test(target) ? target : pathToFileURL(path.resolve(target)).href;
    const seedFile = getStringFlag(flags, "seed");
    const clicks = getStringFlag(flags, "click")?.split(" | ").map((x) => x.trim()).filter(Boolean);
    const style = findStrictStyle(rootDir, flags);
    const result = await runAudit({
      url,
      ...(style ? { style } : {}),
      outDir: getStringFlag(flags, "out"),
      ...(seedFile ? { seed: fs.readFileSync(path.resolve(seedFile), "utf8") } : {}),
      ...(clicks?.length ? { clicks } : {}),
    });
    if (asJson) printJson(result);
    else process.stdout.write(`${formatAuditReport(result)}\n`);
    if (result.summary.errors > 0) process.exitCode = 1;
    return;
  }

  if (command === "check") {
    const targets = positionals.slice(1);
    const commitMsg = getStringFlag(flags, "commit-msg", "commitMsg");
    const styleId = findStrictStyle(rootDir, flags)?.id;
    const issues: CheckIssue[] = [];
    let filesChecked = 0;

    if (commitMsg) {
      filesChecked += 1;
      issues.push(...checkCommitMessage(commitMsg));
    }

    const fileTargets = targets.filter((t) => t !== "-");
    if (targets.includes("-")) {
      const stdinText = fs.readFileSync(0, "utf8");
      filesChecked += 1;
      issues.push(...checkContent(stdinText, undefined, { styleId }));
    }
    if (fileTargets.length > 0) {
      const res = checkFiles(fileTargets, { styleId });
      filesChecked += res.filesChecked;
      issues.push(...res.issues);
    }

    if (filesChecked === 0) {
      throw new Error("Укажи файлы/каталоги или --commit-msg \"...\" для проверки");
    }

    const result = summarizeIssues(filesChecked, issues);
    if (asJson) {
      printJson(result);
    } else if (result.issues.length === 0) {
      process.stdout.write(`Проверено (${result.filesChecked}): замечаний нет.\n`);
    } else {
      for (const issue of result.issues) {
        process.stdout.write(
          `[${issue.severity}] ${issue.file}:${issue.line} (${issue.ruleId} -> ${issue.entryId})\n  ${issue.message}\n  Совет: ${issue.suggestion}\n`,
        );
      }
      process.stdout.write(
        `\nИтого: ошибок ${result.summary.errors}, предупреждений ${result.summary.warnings}, заметок ${result.summary.infos}.\n`,
      );
    }

    if (result.summary.errors > 0) {
      process.exitCode = 1;
    }
    return;
  }

  if (command === "add") {
    const id = getStringFlag(flags, "id") ?? "";
    const title = getStringFlag(flags, "title") ?? "";
    const kind = getStringFlag(flags, "kind") as EntryKind;
    const domain = getStringFlag(flags, "domain") as EntryDomain;
    const platformsRaw = getStringFlag(flags, "platforms", "platform") ?? "all";
    const severity = (getStringFlag(flags, "severity") ?? "medium") as EntrySeverity;
    const summary = getStringFlag(flags, "summary") ?? "";
    const bodyArg = getStringFlag(flags, "body");
    const tagsRaw = getStringFlag(flags, "tags") ?? "";

    const body =
      bodyArg ??
      `## Суть\n\n${summary}\n\n## Решение\n\nЗаполни практические шаги.\n`;

    const result = upsertEntry(rootDir, {
      id,
      title,
      kind,
      domain,
      platforms: platformsRaw
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean) as EntryPlatform[],
      severity,
      tags: tagsRaw
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      summary,
      body,
      demoId: getStringFlag(flags, "demo-id", "demoId"),
      ruleId: getStringFlag(flags, "rule-id", "ruleId"),
      source: getStringFlag(flags, "source"),
      avoid: getStringFlag(flags, "avoid"),
      instead: getStringFlag(flags, "instead"),
    });

    if (asJson) {
      printJson(result);
    } else {
      process.stdout.write(
        `Карточка сохранена: ${result.filePath} (всего в базе: ${result.index.counts.total})\n`,
      );
    }
    return;
  }

  if (command === "validate") {
    const res = loadKnowledge(rootDir, { strict: false });
    if (asJson) {
      printJson({
        valid: res.errors.length === 0,
        counts: res.index.counts,
        errors: res.errors,
        warnings: res.warnings,
      });
    } else {
      for (const w of res.warnings) {
        process.stdout.write(`[warning] ${w.file}: ${w.message}\n`);
      }
      if (res.errors.length === 0) {
        process.stdout.write(
          `База знаний валидна: ${res.index.counts.total} карточек, ${res.index.counts.styles} стилей, ${res.index.counts.projects ?? 0} проектов.\n`,
        );
      } else {
        for (const err of res.errors) {
          process.stderr.write(`[error] ${err.file}: ${err.message}\n`);
        }
        process.stderr.write(`Найдено ошибок валидации: ${res.errors.length}\n`);
      }
    }
    if (res.errors.length > 0) {
      process.exitCode = 1;
    }
    return;
  }

  if (command === "ui") {
    const portStr = getStringFlag(flags, "port");
    const parsedPort = portStr ? Number.parseInt(portStr, 10) : 4177;
    const port = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 4177;
    const started = await startUiServer({
      rootDir,
      port,
      agentation: Boolean(flags.agentation),
    });
    if (asJson) {
      printJson({ url: started.url, port: started.port, rootDir: started.rootDir });
    } else {
      process.stdout.write(`Kockers Craft UI запущен: ${started.url}\nНажми Ctrl+C для остановки.\n`);
    }
    const shutdown = () => {
      void started.close().then(() => process.exit(0));
    };
    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
    return;
  }

  if (command === "setup" || command === "sync-adapters") {
    const result = setupAgents({ rootDir, apply: Boolean(flags.apply) });
    if (asJson) {
      printJson(result);
      return;
    }
    process.stdout.write(`${formatSetupReport(result)}\n`);
    return;
  }
  throw new Error(`Неизвестная команда: ${command}. Запусти craft --help для справки.`);
}

run().catch((err) => {
  process.stderr.write(
    `[craft] ${err instanceof Error ? err.message : String(err)}\n`,
  );
  process.exit(1);
});
