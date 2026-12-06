import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { checkCommitMessage, checkContent, isTextCheckableFile, isUiFile } from "./core/checker.js";
import { resolveRootDir } from "./core/loader.js";
import { resolveProject } from "./core/projects.js";
import type { CheckIssue, ProjectProfile } from "./core/types.js";

const STYLE_ANTI_SLOP_RULES = new Set([
  "no-side-border-radius",
  "no-gradient-text",
  "no-hard-offset-shadow",
]);

function filterIssuesForProject(
  issues: CheckIssue[],
  project: ProjectProfile | null,
): CheckIssue[] {
  if (!project) return issues;
  const ignored = new Set(project.ignoreRules ?? []);
  const isProtected =
    project.designMode === "preserve" || project.designStatus === "frozen";
  const isAuditOnly = project.designMode === "audit-only";

  return issues.filter((issue) => {
    if (ignored.has(issue.ruleId)) return false;
    if (isProtected) {
      if (issue.category === "layout") return false;
      if (STYLE_ANTI_SLOP_RULES.has(issue.ruleId)) return false;
    } else if (isAuditOnly) {
      if (issue.ruleId === "spacing-grid") return false;
    }
    return true;
  });
}

const SKIP_PATH_RE =
  /(?:^|[\\/])(?:\.git|node_modules|dist|build|target|knowledge|tests?|__tests__|coverage|\.agents|\.gemini)(?:[\\/]|$)|\.(?:test|spec|stories)\.[a-z]+$/i;

const FILE_TOOL_RE = /^(?:write_file|edit_file|replace_file_content|multi_replace_file_content|write_to_file|write|edit|multiedit|create_file)$/i;
const SHELL_TOOL_RE = /^(?:run_command|bash|run_terminal_cmd|execute_command|shell)$/i;

export interface HookPayload {
  cwd?: string;
  workspacePath?: string;
  workspacePaths?: string[];
  toolName?: string;
  tool_name?: string;
  name?: string;
  toolInput?: Record<string, unknown>;
  tool_input?: Record<string, unknown>;
  arguments?: Record<string, unknown>;
  args?: Record<string, unknown>;
  params?: Record<string, unknown>;
  input?: Record<string, unknown>;
}

export interface HookEvaluation {
  blocked: boolean;
  reason?: string;
  notice?: string;
  issues: CheckIssue[];
}

function shouldSkipFile(filePath: string): boolean {
  if (!filePath) return true;
  if (SKIP_PATH_RE.test(filePath)) return true;
  return !isUiFile(filePath) && !isTextCheckableFile(filePath);
}

const GIT_COMMIT_CMD_RE =
  /\bgit\b(?:\s+(?:-[Cc]\s+(?:"[^"]*"|'[^']*'|\S+)|--(?:git-dir|work-tree)(?:=|\s+)(?:"[^"]*"|'[^']*'|\S+)|--?[A-Za-z0-9-]+(?:=(?:"[^"]*"|'[^']*'|\S+))?))*\s+commit(?:\s|$)/i;

function extractCommitMessageFromCommand(command: string): string | null {
  if (!GIT_COMMIT_CMD_RE.test(command)) {
    return null;
  }

  const heredocMatch = command.match(
    /<<-?\s*['"]?([A-Za-z0-9_]+)['"]?\s*\r?\n([\s\S]*?)\r?\n\s*\1/,
  );
  if (heredocMatch) {
    return heredocMatch[2];
  }

  const msgs: string[] = [];
  const doubleRe = /(?:^|\s)(?:-[a-zA-Z]*m\s*|--message(?:=|\s+))"((?:\\.|[^"\\])*)"/g;
  let m: RegExpExecArray | null;
  while ((m = doubleRe.exec(command)) !== null) {
    msgs.push(m[1].replace(/\\n/g, "\n").replace(/\\"/g, '"'));
  }

  const singleRe = /(?:^|\s)(?:-[a-zA-Z]*m\s*|--message(?:=|\s+))'([^']*)'/g;
  while ((m = singleRe.exec(command)) !== null) {
    msgs.push(m[1]);
  }

  const bareRe = /(?:^|\s)(?:-[a-zA-Z]*m\s+|--message(?:=|\s+))([^\s"'`$;&|<>()]+)/g;
  while ((m = bareRe.exec(command)) !== null) {
    msgs.push(m[1]);
  }

  return msgs.length > 0 ? msgs.join("\n\n") : null;
}

function extractFileEditContent(input: Record<string, unknown>): {
  filePath: string;
  chunks: string[];
} {
  const filePath = String(
    input.Path ??
      input.path ??
      input.TargetFile ??
      input.file_path ??
      input.filePath ??
      "",
  ).trim();

  const chunks: string[] = [];
  for (const key of ["Content", "content", "Replacement", "ReplacementContent", "new_string", "CodeContent"] as const) {
    if (typeof input[key] === "string" && input[key].trim()) {
      chunks.push(input[key]);
    }
  }

  for (const listKey of ["Edits", "edits", "ReplacementChunks"] as const) {
    const arr = input[listKey];
    if (Array.isArray(arr)) {
      for (const item of arr) {
        if (item && typeof item === "object") {
          const obj = item as Record<string, unknown>;
          for (const k of ["Replacement", "ReplacementContent", "new_string"] as const) {
            if (typeof obj[k] === "string" && obj[k].trim()) {
              chunks.push(obj[k]);
            }
          }
        }
      }
    }
  }

  return { filePath, chunks };
}

function parseDiffAddedByFile(diffText: string, root: string): Map<string, string> {
  const files = new Map<string, string>();
  let currentFile: string | null = null;
  let addedLines: string[] = [];

  const flush = () => {
    if (currentFile && addedLines.length > 0) {
      files.set(currentFile, addedLines.join("\n"));
    }
    addedLines = [];
  };

  for (const line of diffText.split(/\r?\n/)) {
    if (line.startsWith("diff --git ")) {
      flush();
      currentFile = null;
    } else if (line.startsWith("+++ ")) {
      const rel = line.slice(4).replace(/^b\//, "").trim();
      if (rel === "/dev/null") {
        currentFile = null;
      } else {
        const full = path.join(root, rel);
        currentFile = shouldSkipFile(full) ? null : full;
      }
    } else if (line.startsWith("--- ") || line.startsWith("@@ ")) {
      continue;
    } else if (currentFile && line.startsWith("+")) {
      addedLines.push(line.slice(1));
    }
  }
  flush();
  return files;
}

function getGitAddedLines(cwd: string): Map<string, string> {
  try {
    const root = execFileSync("git", ["-C", cwd, "rev-parse", "--show-toplevel"], {
      encoding: "utf8",
      timeout: 3000,
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();

    const diff = execFileSync(
      "git",
      ["-C", root, "diff", "HEAD", "-U0", "--no-color", "--no-ext-diff"],
      {
        encoding: "utf8",
        timeout: 4000,
        maxBuffer: 8 << 20,
        stdio: ["ignore", "pipe", "ignore"],
      },
    );

    return parseDiffAddedByFile(diff, root);
  } catch {
    return new Map();
  }
}

function formatSoftNotice(issues: CheckIssue[], sourceLabel: string): string {
  const lines = [
    `kockers-craft: найдено ${issues.length} замечаний (${sourceLabel}):`,
    ...issues.slice(0, 8).map(
      (i) =>
        `- [${i.ruleId} | ${i.entryId}] ${path.basename(i.file)}:${i.line} — ${i.message} (${i.suggestion})`,
    ),
    "Подробности карточки можно прочитать через craft_get или craft get <entryId>.",
  ];
  return lines.join("\n");
}

export function evaluateHookPayload(payload: HookPayload): HookEvaluation {
  const toolName = String(
    payload.toolName ?? payload.tool_name ?? payload.name ?? "",
  ).trim();
  const toolInput = (
    payload.toolInput ??
    payload.tool_input ??
    payload.arguments ??
    payload.args ??
    payload.params ??
    payload.input ??
    {}
  ) as Record<string, unknown>;

  if (toolName && SHELL_TOOL_RE.test(toolName)) {
    const cmd = String(
      toolInput.CommandLine ?? toolInput.command ?? toolInput.cmd ?? "",
    );
    const commitMsg = extractCommitMessageFromCommand(cmd);
    if (commitMsg) {
      const commitIssues = checkCommitMessage(commitMsg);
      const blocking = commitIssues.filter((i) => i.ruleId === "no-ai-attribution");
      if (blocking.length > 0) {
        const reason = `Коммит заблокирован (${blocking[0].entryId}): ${blocking.map((b) => b.message).join("; ")}. ${blocking[0].suggestion}`;
        return {
          blocked: true,
          reason,
          issues: blocking,
        };
      }
    }
    return { blocked: false, issues: [] };
  }

  const explicitCwd =
    payload.cwd ||
    payload.workspacePath ||
    (Array.isArray(payload.workspacePaths) ? payload.workspacePaths[0] : "") ||
    "";
  const cwd = explicitCwd || process.cwd();

  if (toolName && FILE_TOOL_RE.test(toolName)) {
    const { filePath, chunks } = extractFileEditContent(toolInput);
    if (!filePath || shouldSkipFile(filePath) || chunks.length === 0) {
      return { blocked: false, issues: [] };
    }
    const rootDir = resolveRootDir();
    const project = resolveProject(rootDir, {
      filePath,
      cwd: path.isAbsolute(filePath) ? explicitCwd || undefined : cwd,
    });
    const rawIssues: CheckIssue[] = [];
    for (const chunk of chunks) {
      rawIssues.push(...checkContent(chunk, filePath));
    }
    const issues = filterIssuesForProject(rawIssues, project);
    if (issues.length === 0) {
      return { blocked: false, issues: [] };
    }
    return {
      blocked: false,
      notice: formatSoftNotice(issues, path.basename(filePath)),
      issues,
    };
  }

  if (!cwd) {
    return { blocked: false, issues: [] };
  }

  const addedByFile = getGitAddedLines(cwd);
  if (addedByFile.size === 0) {
    return { blocked: false, issues: [] };
  }

  const rootDir = resolveRootDir();
  const projectByDir = resolveProject(rootDir, { cwd });
  const issues: CheckIssue[] = [];
  for (const [filePath, addedContent] of addedByFile.entries()) {
    const fileProject = resolveProject(rootDir, { filePath, cwd }) ?? projectByDir;
    issues.push(...filterIssuesForProject(checkContent(addedContent, filePath), fileProject));
  }

  if (issues.length === 0) {
    return { blocked: false, issues: [] };
  }

  const touchedFiles = [...addedByFile.keys()].map((f) => path.basename(f));
  const label = `${touchedFiles.slice(0, 4).join(", ")}${touchedFiles.length > 4 ? "…" : ""}`;
  return {
    blocked: false,
    notice: formatSoftNotice(issues, `git diff: ${label}`),
    issues,
  };
}

function readStdinPayload(): HookPayload {
  try {
    const raw = fs.readFileSync(0, "utf8").trim();
    if (!raw) return {};
    return JSON.parse(raw) as HookPayload;
  } catch {
    return {};
  }
}

function main(): void {
  const payload = readStdinPayload();
  const evaluation = evaluateHookPayload(payload);

  if (evaluation.blocked) {
    const reason = evaluation.reason ?? "Действие заблокировано правилом Kockers Craft";
    process.stderr.write(`[kockers-craft] ${reason}\n`);
    process.stdout.write(JSON.stringify({ decision: "block", reason }));
    process.exitCode = 2;
    return;
  }

  if (!evaluation.notice) {
    process.stdout.write("{}");
    return;
  }

  process.stdout.write(
    JSON.stringify({
      injectSteps: [{ systemMessage: { systemMessage: evaluation.notice } }],
    }),
  );
}

function isExecutedDirectly(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  if (!/^hook\.(?:ts|js|mjs)$/i.test(path.basename(entry))) return false;
  try {
    return fs.realpathSync(entry) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return path.resolve(entry) === path.resolve(fileURLToPath(import.meta.url));
  }
}

if (isExecutedDirectly() && (process.argv[2] === "pre-invocation" || process.argv.length <= 2)) {
  main();
}
