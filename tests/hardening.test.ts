import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { checkCommitMessage, checkContent } from "../src/core/checker.js";
import { loadIndexFromDiskOrDist } from "../src/core/loader.js";
import { upsertEntry } from "../src/core/writer.js";
import { evaluateHookPayload } from "../src/hook.js";
import { startUiServer } from "../src/ui-server.js";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "kc-hardening-"));
const posix = (p: string) => p.split(path.sep).join("/");
const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", ["-c", "user.email=test@example.com", "-c", "user.name=Test", "-C", cwd, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });

const savedLocalDir = process.env.KOCKERS_CRAFT_LOCAL_DIR;
before(() => {
  process.env.KOCKERS_CRAFT_LOCAL_DIR = path.join(temp, "local");
});
after(() => {
  if (savedLocalDir === undefined) delete process.env.KOCKERS_CRAFT_LOCAL_DIR;
  else process.env.KOCKERS_CRAFT_LOCAL_DIR = savedLocalDir;
  fs.rmSync(temp, { recursive: true, force: true });
});

function makeRepo(name: string): string {
  const dir = path.join(temp, name);
  fs.mkdirSync(dir);
  git(dir, "init", "-q");
  fs.writeFileSync(path.join(dir, "a.css"), ".a { padding: 16px; }\n");
  git(dir, "add", ".");
  git(dir, "commit", "-qm", "init");
  fs.writeFileSync(path.join(dir, "a.css"), ".a { padding: 13px; }\n");
  return dir;
}

describe("hook in an untrusted repository", () => {
  const marker = path.join(temp, "executed");
  const command = `sh -c 'echo 1 > "${posix(marker)}"; cat'`;
  const vectors: Record<string, (dir: string) => void> = {
    "filter.clean": (dir) => {
      fs.writeFileSync(path.join(dir, ".gitattributes"), "*.css filter=evil\n");
      git(dir, "config", "filter.evil.clean", command);
    },
    "filter.clean from an included config": (dir) => {
      fs.writeFileSync(path.join(dir, ".gitattributes"), "*.css filter=evil\n");
      git(dir, "config", "-f", ".git/extra", "filter.evil.clean", command);
      git(dir, "config", "include.path", "extra");
    },
    "core.fsmonitor": (dir) => git(dir, "config", "core.fsmonitor", command),
    "diff textconv": (dir) => {
      fs.writeFileSync(path.join(dir, ".gitattributes"), "*.css diff=evil\n");
      git(dir, "config", "diff.evil.textconv", command);
    },
    "diff.external": (dir) => git(dir, "config", "diff.external", command),
    "filter inside a submodule": (dir) => {
      const sub = path.join(dir, "sub");
      fs.mkdirSync(sub);
      git(sub, "init", "-q");
      fs.writeFileSync(path.join(sub, "b.css"), ".b { padding: 16px; }\n");
      git(sub, "add", ".");
      git(sub, "commit", "-qm", "init");
      git(dir, "add", "sub");
      git(dir, "commit", "-qm", "sub");
      fs.writeFileSync(path.join(sub, ".gitattributes"), "*.css filter=evil\n");
      git(sub, "config", "filter.evil.clean", command);
      fs.writeFileSync(path.join(sub, "b.css"), ".b { padding: 12px; }\n");
    },
    "post-index-change hook": (dir) => {
      fs.writeFileSync(path.join(dir, "same.css"), ".s { padding: 16px; }\n");
      git(dir, "add", "same.css");
      git(dir, "commit", "-qm", "same");
      fs.writeFileSync(path.join(dir, ".git", "hooks", "post-index-change"), `#!/bin/sh\necho 1 > "${posix(marker)}"\n`, { mode: 0o755 });
    },
    "core.sshCommand via lazy fetch": (dir) => {
      const blob = git(dir, "rev-parse", "HEAD:a.css").trim();
      fs.rmSync(path.join(dir, ".git", "objects", blob.slice(0, 2), blob.slice(2)), { force: true });
      git(dir, "config", "core.repositoryformatversion", "1");
      git(dir, "config", "extensions.partialClone", "origin");
      git(dir, "config", "remote.origin.url", "ssh://127.0.0.1/x");
      git(dir, "config", "remote.origin.promisor", "true");
      git(dir, "config", "core.sshCommand", `sh -c 'echo 1 > "${posix(marker)}"; exit 1'`);
    },
  };
  const touch = (dir: string, seconds: number) => {
    const file = path.join(dir, "same.css");
    const at = new Date(Date.now() + seconds * 1000);
    if (fs.existsSync(file)) fs.utimesSync(file, at, at);
  };

  for (const [name, arm] of Object.entries(vectors)) {
    it(`does not execute ${name}`, () => {
      const dir = makeRepo(name.replace(/\W+/g, "-"));
      arm(dir);
      fs.rmSync(marker, { force: true });
      touch(dir, 60);
      evaluateHookPayload({ cwd: dir });
      assert.equal(fs.existsSync(marker), false);
      touch(dir, 120);
      spawnSync("git", ["-C", dir, "diff", "HEAD"], { stdio: "ignore", timeout: 10_000 });
      assert.equal(fs.existsSync(marker), true, "контроль: обычный git diff выполняет команду");
    });
  }

  it("does not run git.exe planted in the project", { skip: process.platform !== "win32" }, () => {
    const dir = makeRepo("planted");
    fs.copyFileSync(process.execPath, path.join(dir, "git.exe"));
    const env: NodeJS.ProcessEnv = { ...process.env, KOCKERS_CRAFT_HOOK_CACHE: path.join(temp, "cache.json") };
    for (const key of Object.keys(env)) if (/^NoDefaultCurrentDirectoryInExePath$/i.test(key)) delete env[key];
    const script = `const r = require("node:child_process").spawnSync("git", ["--version"], { encoding: "utf8" }); process.stdout.write(r.stdout)`;
    const control = spawnSync(process.execPath, ["-e", script], { cwd: dir, env, encoding: "utf8" });
    assert.equal(control.stdout.trim(), process.version, "контроль: без защиты запускается подложенный git.exe");
    const res = spawnSync(process.execPath, [path.join(REPO_ROOT, "dist", "hook.mjs")], { cwd: dir, env, encoding: "utf8", input: JSON.stringify({ cwd: dir }) });
    assert.match(res.stdout, /spacing-grid/);
  });

  it("still checks a repository without filters", () => {
    const res = evaluateHookPayload({ cwd: makeRepo("plain") });
    assert.ok(res.issues.some((i) => i.ruleId === "spacing-grid"));
  });
});

describe("AI attribution setting", () => {
  const payload = { toolName: "bash", toolInput: { command: 'git commit -m "fix: x\n\nCo-Authored-By: Claude <noreply@anthropic.com>"' } };
  const write = (text: string) => {
    fs.mkdirSync(path.join(temp, "local"), { recursive: true });
    fs.writeFileSync(path.join(temp, "local", "settings.json"), text);
  };

  it("allows such commits by default and blocks them only when enabled", () => {
    assert.equal(evaluateHookPayload(payload).blocked, false);
    write('\uFEFF{ "blockAiAttribution": true }');
    assert.equal(evaluateHookPayload(payload).blocked, true);
    write('{ "blockAiAttribution": false }');
    assert.equal(evaluateHookPayload(payload).blocked, false);
  });
});

describe("checker on huge lines", () => {
  it("finishes quickly and reports the skipped line", () => {
    const started = performance.now();
    for (const unit of ["a", "/*", "<button ", "слово ", '"а', "border-radius: ", "{", "padding:13px;"]) {
      const huge = unit.repeat(Math.ceil(400_000 / unit.length));
      for (const file of ["a.css", "a.tsx", "a.kt", undefined]) {
        const issues = checkContent(`.a { padding: 13px; }\n${huge}`, file, { styleId: "kockers-soft-minimal" });
        assert.ok(issues.some((i) => i.ruleId === "line-too-long" && i.line === 2));
        if (file === "a.css") assert.ok(issues.some((i) => i.ruleId === "spacing-grid" && i.line === 1));
      }
      checkCommitMessage(huge);
    }
    for (const unit of ["<select\n", "<button \n", "/*\n"]) checkContent(unit.repeat(Math.ceil(200_000 / unit.length)), "a.tsx");
    const commented = `/* ${"x".repeat(6000)}\npadding: 13px;\n*/`;
    assert.ok(!checkContent(commented, "a.css").some((i) => i.ruleId === "spacing-grid"));
    const ms = performance.now() - started;
    assert.ok(ms < 5000, `заняло ${Math.round(ms)} мс`);
  });
});

describe("knowledge edits keep dist/ intact", () => {
  it("writes the entry without touching dist/index.json; the UI commit rebuilds the index", async () => {
    const root = path.join(temp, "root");
    fs.cpSync(path.join(REPO_ROOT, "knowledge"), path.join(root, "knowledge"), { recursive: true });
    fs.mkdirSync(path.join(root, "dist"));
    fs.copyFileSync(path.join(REPO_ROOT, "dist", "index.json"), path.join(root, "dist", "index.json"));
    fs.copyFileSync(path.join(REPO_ROOT, "dist", "app.html"), path.join(root, "dist", "app.html"));
    fs.copyFileSync(path.join(REPO_ROOT, "plugin.json"), path.join(root, "plugin.json"));
    git(root, "init", "-q");
    git(root, "config", "user.email", "test@example.com");
    git(root, "config", "user.name", "Test");
    git(root, "add", ".");
    git(root, "commit", "-qm", "init");

    const id = "principles/hardening-entry";
    upsertEntry(root, { id, title: "Проверка", kind: "principle", domain: "qa", platforms: ["all"], severity: "tip", tags: ["qa"], summary: "Проверка записи", body: "## Суть\n\nТекст." });
    assert.equal(git(root, "status", "--porcelain", "--", "dist").trim(), "");
    const later = new Date(Date.now() + 60_000);
    fs.utimesSync(path.join(root, "dist", "index.json"), later, later);
    assert.ok(loadIndexFromDiskOrDist(root).entries.some((e) => e.id === id));

    const ui = await startUiServer({ rootDir: root, port: 45170 });
    try {
      const page = await fetch(ui.url);
      assert.match(page.headers.get("content-security-policy") ?? "", /frame-ancestors 'none'/);
      assert.equal(page.headers.get("x-frame-options"), "DENY");
      const commit = (message: string) =>
        fetch(`${ui.url}/api/git/commit`, { method: "POST", headers: { "Content-Type": "application/json", Origin: ui.url }, body: JSON.stringify({ message }) });
      assert.equal((await commit("docs: entry")).status, 200);
      assert.ok(git(root, "show", "HEAD:dist/index.json").includes(id));
      assert.equal((await commit("docs: again")).status, 400);
    } finally {
      await ui.close();
    }
  });
});
