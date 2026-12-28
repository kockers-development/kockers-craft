import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { agentsSnippet, cmdShim, setupAgents } from "../src/core/adapters.js";

const rootDir = path.resolve(import.meta.dirname, "..");

function makeHome(): string {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "kc-home-"));
  fs.mkdirSync(path.join(home, ".config", "opencode"), { recursive: true });
  fs.writeFileSync(
    path.join(home, ".config", "opencode", "opencode.json"),
    JSON.stringify({ theme: "dark", mcp: { other: { type: "local", command: ["x"] } } }, null, 2),
  );
  fs.mkdirSync(path.join(home, ".cursor"));
  fs.mkdirSync(path.join(home, ".codex"));
  fs.writeFileSync(path.join(home, ".codex", "config.toml"), 'model = "x"\n');
  fs.mkdirSync(path.join(home, ".claude"));
  return home;
}

test("setup без --apply ничего не пишет", () => {
  const home = makeHome();
  try {
    const result = setupAgents({ rootDir, home, platform: "win32" });
    assert.equal(result.applied, false);
    assert.ok(result.actions.some((a) => a.status === "update"));
    assert.equal(fs.existsSync(path.join(home, ".local", "bin", "craft.cmd")), false);
    assert.equal(fs.existsSync(path.join(home, ".cursor", "mcp.json")), false);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test("setup --apply прописывает агентов и не ломает чужие настройки", () => {
  const home = makeHome();
  try {
    const result = setupAgents({ rootDir, home, apply: true, platform: "win32" });
    const cmd = fs.readFileSync(path.join(home, ".local", "bin", "craft.cmd"), "utf8");
    assert.match(cmd, /dist\\cli\.mjs" %\*/);
    assert.ok(fs.existsSync(path.join(home, ".local", "bin", "craft")));

    const oc = JSON.parse(fs.readFileSync(path.join(home, ".config", "opencode", "opencode.json"), "utf8"));
    assert.equal(oc.theme, "dark");
    assert.deepEqual(oc.mcp.other, { type: "local", command: ["x"] });
    assert.deepEqual(oc.mcp["kockers-craft"].command, ["node", result.serverPath]);
    assert.ok(fs.existsSync(path.join(home, ".config", "opencode", "opencode.json.kockers.bak")));

    for (const dir of [".agents", ".claude", path.join(".config", "opencode")]) {
      assert.ok(fs.existsSync(path.join(home, dir, "skills", "kockers-craft", "SKILL.md")), dir);
    }

    const cursor = JSON.parse(fs.readFileSync(path.join(home, ".cursor", "mcp.json"), "utf8"));
    assert.deepEqual(cursor.mcpServers["kockers-craft"].args, [result.serverPath]);

    const toml = fs.readFileSync(path.join(home, ".codex", "config.toml"), "utf8");
    assert.ok(toml.startsWith('model = "x"\n'));
    assert.equal(toml.split("[mcp_servers.kockers-craft]").length, 2);

    assert.equal(result.actions.find((a) => a.agent === "kimi")?.status, "skip");

    fs.mkdirSync(path.join(home, ".kimi-code"));
    setupAgents({ rootDir, home, apply: true, platform: "win32" });
    const kimi = JSON.parse(fs.readFileSync(path.join(home, ".kimi-code", "mcp.json"), "utf8"));
    assert.deepEqual(kimi.mcpServers["kockers-craft"].args, [result.serverPath]);
    assert.ok(fs.existsSync(path.join(home, ".kimi-code", "skills", "kockers-craft", "SKILL.md")));
    assert.equal(result.actions.find((a) => a.target.endsWith(".claude.json"))?.status, "manual");

    const again = setupAgents({ rootDir, home, apply: true, platform: "win32" });
    assert.deepEqual(
      again.actions.filter((a) => a.status === "update"),
      [],
    );
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test("setup не трогает битый JSON", () => {
  const home = makeHome();
  try {
    const file = path.join(home, ".config", "opencode", "opencode.json");
    fs.writeFileSync(file, "{ // jsonc\n}");
    const result = setupAgents({ rootDir, home, apply: true, platform: "linux" });
    assert.equal(fs.readFileSync(file, "utf8"), "{ // jsonc\n}");
    assert.equal(result.actions.find((a) => a.target === file)?.status, "manual");
    assert.equal(fs.existsSync(path.join(home, ".local", "bin", "craft.cmd")), false);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test("вставка для AGENTS.md — 5 строк с командами проверки", () => {
  const lines = agentsSnippet("kockers-soft-minimal").split("\n");
  assert.equal(lines.length, 5);
  assert.match(lines.join("\n"), /craft check .* --style kockers-soft-minimal/);
  assert.match(lines.join("\n"), /craft audit <url> --style kockers-soft-minimal/);
});

test("шим craft.cmd остаётся ASCII для кириллической домашней папки", () => {
  const shim = cmdShim("C:\\Users\\Иван\\.gemini\\config\\plugins\\kockers-craft\\dist\\cli.mjs", "C:\\Users\\Иван");
  assert.equal(shim, '@echo off\r\nnode "%USERPROFILE%\\.gemini\\config\\plugins\\kockers-craft\\dist\\cli.mjs" %*\r\n');
  assert.match(cmdShim("D:\\Проекты\\craft\\dist\\cli.mjs", "C:\\Users\\Иван"), /^@echo off\r\nchcp 65001 >nul\r\n/);
});

test("setup не дублирует секцию Codex, не затирает чужой mcp и читает JSON с BOM", () => {
  const home = makeHome();
  try {
    fs.writeFileSync(path.join(home, ".codex", "config.toml"), '[mcp_servers."kockers-craft"]\ncommand = "node"\nargs = ["x"]\n');
    const oc = path.join(home, ".config", "opencode", "opencode.json");
    fs.writeFileSync(oc, JSON.stringify({ mcp: ["legacy"], keep: 1 }));
    fs.writeFileSync(path.join(home, ".cursor", "mcp.json"), `${String.fromCharCode(0xfeff)}{"mcpServers":{"a":{"command":"x"}}}`);
    const result = setupAgents({ rootDir, home, apply: true, platform: "linux" });
    assert.equal(result.actions.find((a) => a.agent === "codex")?.status, "manual");
    assert.equal(fs.readFileSync(path.join(home, ".codex", "config.toml"), "utf8").split("mcp_servers").length, 2);
    assert.equal(result.actions.find((a) => a.target === oc)?.status, "manual");
    assert.deepEqual(JSON.parse(fs.readFileSync(oc, "utf8")).mcp, ["legacy"]);
    const cursor = JSON.parse(fs.readFileSync(path.join(home, ".cursor", "mcp.json"), "utf8"));
    assert.ok(cursor.mcpServers.a && cursor.mcpServers["kockers-craft"]);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});