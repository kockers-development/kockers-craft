import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export type AdapterStatus = "update" | "ok" | "skip" | "manual";

export interface AdapterAction {
  agent: string;
  target: string;
  status: AdapterStatus;
  note?: string;
}

export interface SetupOptions {
  rootDir: string;
  home?: string;
  apply?: boolean;
  platform?: NodeJS.Platform;
}

export interface SetupResult {
  applied: boolean;
  binDir: string;
  serverPath: string;
  cliPath: string;
  actions: AdapterAction[];
  claudeCommand: string;
  agentsSnippet: string;
}

const SERVER_ID = "kockers-craft";

export function agentsSnippet(styleId = "kockers-soft-minimal"): string {
  return [
    "## Kockers Craft",
    "- Перед UI-задачей: `craft brief --platform web --task <тип> --cwd .` и рецепт экрана из брифа.",
    "- Кнопки, поля, селекты, чипы, карточки и скроллбары — только из kit (`craft component add ...`), не с нуля.",
    `- Перед сдачей: \`craft check <файлы> --style ${styleId}\` и \`craft audit <url> --style ${styleId}\` до 0 ошибок (максимум 3 круга).`,
    "- В отчёте — итог обеих проверок и что не проверено.",
  ].join("\n");
}

const slash = (p: string) => p.split(path.sep).join("/");

function readText(file: string): string | null {
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
}

function parseJson(raw: string): unknown {
  return JSON.parse(raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw);
}

export function cmdShim(cliFile: string, home: string): string {
  const prefix = home.endsWith("\\") ? home : `${home}\\`;
  const win = cliFile.replaceAll("/", "\\");
  const rel = win.toLowerCase().startsWith(prefix.toLowerCase()) ? `%USERPROFILE%\\${win.slice(prefix.length).replaceAll("%", "%%")}` : win.replaceAll("%", "%%");
  const utf8 = /[^\x00-\x7f]/.test(rel) ? "chcp 65001 >nul\r\n" : "";
  return `@echo off\r\n${utf8}node "${rel}" %*\r\n`;
}

function writeText(file: string, content: string, apply: boolean, mode?: number): void {
  if (!apply) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const prev = readText(file);
  if (prev !== null && !fs.existsSync(`${file}.kockers.bak`)) {
    fs.writeFileSync(`${file}.kockers.bak`, prev);
  }
  fs.writeFileSync(file, content, mode ? { mode } : undefined);
}

function syncFile(agent: string, file: string, content: string, apply: boolean, mode?: number): AdapterAction {
  if (readText(file) === content) return { agent, target: file, status: "ok" };
  writeText(file, content, apply, mode);
  return { agent, target: file, status: "update" };
}

function syncJson(
  agent: string,
  file: string,
  mutate: (data: Record<string, unknown>) => boolean,
  fresh: Record<string, unknown> = {},
  apply: boolean,
): AdapterAction {
  const raw = readText(file);
  let data: Record<string, unknown>;
  try {
    data = raw === null || !raw.trim() ? fresh : (parseJson(raw) as Record<string, unknown>);
  } catch {
    return { agent, target: file, status: "manual", note: "файл не разобран как JSON — добавь сервер вручную" };
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { agent, target: file, status: "manual", note: "ожидался JSON-объект" };
  }
  const before = JSON.stringify(data);
  if (!mutate(data)) {
    return { agent, target: file, status: "manual", note: "ключ для серверов занят не объектом — добавь сервер вручную" };
  }
  if (raw !== null && JSON.stringify(data) === before) return { agent, target: file, status: "ok" };
  writeText(file, `${JSON.stringify(data, null, 2)}\n`, apply);
  return { agent, target: file, status: "update" };
}

function setServer(data: Record<string, unknown>, key: string, value: unknown): boolean {
  const cur = data[key] ?? (data[key] = {});
  if (!cur || typeof cur !== "object" || Array.isArray(cur)) return false;
  (cur as Record<string, unknown>)[SERVER_ID] = value;
  return true;
}

function syncSkillDir(agent: string, srcDir: string, destDir: string, apply: boolean): AdapterAction {
  const files = fs.readdirSync(srcDir, { recursive: true, withFileTypes: true }).filter((d) => d.isFile());
  let changed = false;
  for (const d of files) {
    const src = path.join(d.parentPath, d.name);
    const dest = path.join(destDir, path.relative(srcDir, src));
    const content = fs.readFileSync(src, "utf8");
    if (readText(dest) === content) continue;
    changed = true;
    if (apply) {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, content);
    }
  }
  return { agent, target: destDir, status: changed ? "update" : "ok" };
}

export function setupAgents(options: SetupOptions): SetupResult {
  const home = options.home ?? os.homedir();
  const apply = Boolean(options.apply);
  const isWin = (options.platform ?? process.platform) === "win32";
  const serverPath = slash(path.join(options.rootDir, "dist", "server.mjs"));
  const cliPath = slash(path.join(options.rootDir, "dist", "cli.mjs"));
  const skillSrc = path.join(options.rootDir, "skills", "kockers-craft");
  const binDir = path.join(home, ".local", "bin");
  const at = (...parts: string[]) => path.join(home, ...parts);
  const has = (...parts: string[]) => fs.existsSync(at(...parts));
  const actions: AdapterAction[] = [];

  actions.push(syncFile("craft", path.join(binDir, "craft"), `#!/bin/sh\nexec node "${cliPath}" "$@"\n`, apply, 0o755));
  if (isWin) {
    actions.push(syncFile("craft", path.join(binDir, "craft.cmd"), cmdShim(path.join(options.rootDir, "dist", "cli.mjs"), home), apply));
  }

  actions.push(syncSkillDir("agents", skillSrc, at(".agents", "skills", SERVER_ID), apply));

  if (has(".claude")) {
    actions.push(syncSkillDir("claude-code", skillSrc, at(".claude", "skills", SERVER_ID), apply));
  } else {
    actions.push({ agent: "claude-code", target: at(".claude"), status: "skip", note: "не найден" });
  }

  if (has(".config", "opencode")) {
    actions.push(syncSkillDir("opencode", skillSrc, at(".config", "opencode", "skills", SERVER_ID), apply));
    actions.push(
      syncJson(
        "opencode",
        at(".config", "opencode", "opencode.json"),
        (data) => setServer(data, "mcp", { type: "local", command: ["node", serverPath], enabled: true }),
        { $schema: "https://opencode.ai/config.json" },
        apply,
      ),
    );
  } else {
    actions.push({ agent: "opencode", target: at(".config", "opencode"), status: "skip", note: "не найден" });
  }

  const kimiDir = has(".kimi-code") ? ".kimi-code" : ".kimi";
  for (const [agent, dir, file] of [
    ["cursor", ".cursor", "mcp.json"],
    ["kimi", kimiDir, "mcp.json"],
  ] as const) {
    if (!has(dir)) {
      actions.push({ agent, target: at(dir), status: "skip", note: "не найден" });
      continue;
    }
    if (dir === ".kimi-code") actions.push(syncSkillDir(agent, skillSrc, at(dir, "skills", SERVER_ID), apply));
    actions.push(
      syncJson(agent, at(dir, file), (data) => setServer(data, "mcpServers", { command: "node", args: [serverPath] }), {}, apply),
    );
  }

  const codexFile = at(".codex", "config.toml");
  if (!has(".codex")) {
    actions.push({ agent: "codex", target: at(".codex"), status: "skip", note: "не найден" });
  } else {
    const toml = readText(codexFile) ?? "";
    const section = `[mcp_servers.${SERVER_ID}]\ncommand = "node"\nargs = ["${serverPath}"]\n`;
    if (new RegExp(`^\\s*\\[mcp_servers\\.(?:"${SERVER_ID}"|'${SERVER_ID}'|${SERVER_ID})\\]`, "m").test(toml)) {
      actions.push(
        toml.includes(`args = ["${serverPath}"]`)
          ? { agent: "codex", target: codexFile, status: "ok" }
          : { agent: "codex", target: codexFile, status: "manual", note: `поправь args на ["${serverPath}"]` },
      );
    } else {
      const sep = toml && !toml.endsWith("\n") ? "\n\n" : toml ? "\n" : "";
      writeText(codexFile, `${toml}${sep}${section}`, apply);
      actions.push({ agent: "codex", target: codexFile, status: "update" });
    }
  }

  const claudeCommand = `claude mcp add --scope user ${SERVER_ID} -- node "${serverPath}"`;
  if (has(".claude")) {
    let registered = false;
    try {
      const cfg = parseJson(readText(at(".claude.json")) ?? "{}") as { mcpServers?: Record<string, unknown> };
      registered = Boolean(cfg?.mcpServers?.[SERVER_ID]);
    } catch {
      registered = false;
    }
    actions.push(
      registered
        ? { agent: "claude-code", target: at(".claude.json"), status: "ok" }
        : { agent: "claude-code", target: at(".claude.json"), status: "manual", note: claudeCommand },
    );
  }

  return { applied: apply, binDir, serverPath, cliPath, actions, claudeCommand, agentsSnippet: agentsSnippet() };
}

const STATUS_LABEL: Record<AdapterStatus, string> = {
  update: "обновлено",
  ok: "уже актуально",
  skip: "пропущено",
  manual: "вручную",
};

export function formatSetupReport(result: SetupResult): string {
  const label = (s: AdapterStatus) =>
    s === "update" && !result.applied ? "будет обновлено" : STATUS_LABEL[s];
  const lines = result.actions.map(
    (a) => `${label(a.status).padEnd(16)} ${a.agent.padEnd(12)} ${a.target}${a.note ? ` — ${a.note}` : ""}`,
  );
  if (!result.applied) lines.push("", "Это план. Запусти с --apply, чтобы записать изменения.");
  lines.push("", `Добавь ${result.binDir} в PATH, если команда craft не находится.`);
  lines.push("", "Вставка для AGENTS.md или CLAUDE.md проекта:", result.agentsSnippet);
  return lines.join("\n");
}
