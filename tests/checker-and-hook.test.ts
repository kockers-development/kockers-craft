import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { checkCommitMessage, checkContent } from "../src/core/checker.js";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const HOOK_ENTRY = path.join(REPO_ROOT, "dist", "hook.mjs");

function runHook(
  payload: unknown,
  env?: NodeJS.ProcessEnv,
): {
  status: number | null;
  stdout: string;
  stderr: string;
} {
  const res = spawnSync(process.execPath, [HOOK_ENTRY, "pre-invocation"], {
    input: JSON.stringify(payload),
    encoding: "utf8",
    cwd: REPO_ROOT,
    env: env ? { ...process.env, ...env } : process.env,
  });
  return {
    status: res.status,
    stdout: res.stdout ?? "",
    stderr: res.stderr ?? "",
  };
}

describe("checker rules coverage", () => {
  it("spacing-grid catches off-grid px and ignores 0/1/2/16px and CSS functions", () => {
    const badCss = [
      ".box {",
      "  padding: 13px 16px;",
      "  margin-top: 7px;",
      "  gap: 0px;",
      "  padding-left: 1px;",
      "  padding-right: 2px;",
      "  margin-bottom: var(--space-md);",
      "  margin-inline: calc(100% - 13px);",
      "}",
    ].join("\n");

    const issues = checkContent(badCss, "Card.css");
    const spacingIssues = issues.filter((i) => i.ruleId === "spacing-grid");
    assert.equal(spacingIssues.length, 2);
    assert.match(spacingIssues[0].message, /13px/);
    assert.match(spacingIssues[1].message, /7px/);
  });

  it("no-side-border-radius catches CSS, inline JS and Tailwind rounded side borders", () => {
    const css = [
      ".card {",
      "  border-radius: 12px;",
      "  border-left: 3px solid #ef4444;",
      "}",
    ].join("\n");
    assert.ok(checkContent(css, "Card.css").some((i) => i.ruleId === "no-side-border-radius"));

    const tsx = `<div className="rounded-xl border-l-4 border-red-500 p-4">Alert</div>`;
    assert.ok(checkContent(tsx, "Alert.tsx").some((i) => i.ruleId === "no-side-border-radius"));

    const cleanDivider = [
      ".sidebar {",
      "  border-left: 1px solid rgba(255, 255, 255, 0.1);",
      "}",
    ].join("\n");
    assert.equal(
      checkContent(cleanDivider, "Sidebar.css").some((i) => i.ruleId === "no-side-border-radius"),
      false,
    );
  });

  it("no-scrollbar-width catches scrollbar-width and scrollbar-color", () => {
    const css = ".list { scrollbar-width: thin; scrollbar-color: #444 transparent; }";
    const issues = checkContent(css, "List.css").filter((i) => i.ruleId === "no-scrollbar-width");
    assert.equal(issues.length, 2);
  });

  it("no-native-pickers catches <select> and date/time inputs", () => {
    const markup = [
      "export function Form() {",
      "  return (",
      "    <form>",
      "      <select name=\"mode\"><option>A</option></select>",
      "      <input type=\"date\" />",
      "      <input type=\"time\" />",
      "    </form>",
      "  );",
      "}",
    ].join("\n");
    const issues = checkContent(markup, "Form.tsx").filter((i) => i.ruleId === "no-native-pickers");
    assert.equal(issues.length, 3);
  });

  it("no-gradient-text catches CSS background-clip: text and Tailwind bg-clip-text", () => {
    const css = [
      ".hero {",
      "  background: linear-gradient(90deg, #fff, #3b82f6);",
      "  -webkit-background-clip: text;",
      "  color: transparent;",
      "}",
    ].join("\n");
    assert.ok(checkContent(css, "Hero.css").some((i) => i.ruleId === "no-gradient-text"));

    const tsx = `<h1 className="bg-clip-text text-transparent">Title</h1>`;
    assert.ok(checkContent(tsx, "Hero.tsx").some((i) => i.ruleId === "no-gradient-text"));
  });

  it("no-hard-offset-shadow catches hard zero-blur offset shadow and allows soft shadows", () => {
    const bad = ".card { box-shadow: 4px 4px 0 #000000; }";
    assert.ok(checkContent(bad, "Card.css").some((i) => i.ruleId === "no-hard-offset-shadow"));

    const good = ".card { box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25); }";
    assert.equal(
      checkContent(good, "Card.css").some((i) => i.ruleId === "no-hard-offset-shadow"),
      false,
    );
  });

  it("no-native-title-attr catches title on button and allows aria-label", () => {
    const bad = `<button type="button" title="Удалить">×</button>`;
    assert.ok(checkContent(bad, "Toolbar.tsx").some((i) => i.ruleId === "no-native-title-attr"));

    const good = `<button type="button" aria-label="Удалить">×</button>`;
    assert.equal(
      checkContent(good, "Toolbar.tsx").some((i) => i.ruleId === "no-native-title-attr"),
      false,
    );
  });

  it("scroll-animation-both catches both/forwards and allows backwards", () => {
    const bad = ".item { animation: fadeIn 180ms ease both; }";
    assert.ok(checkContent(bad, "List.css").some((i) => i.ruleId === "scroll-animation-both"));

    const badFill = ".item { animation-fill-mode: forwards; }";
    assert.ok(checkContent(badFill, "List.css").some((i) => i.ruleId === "scroll-animation-both"));

    const good = ".item { animation: fadeIn 180ms ease backwards; }";
    assert.equal(
      checkContent(good, "List.css").some((i) => i.ruleId === "scroll-animation-both"),
      false,
    );
  });

  it("static-scale-one catches resting scale(1) and allows interactive states and keyframes", () => {
    const bad = ".card {\n  transform: scale(1);\n}";
    assert.ok(checkContent(bad, "Card.css").some((i) => i.ruleId === "static-scale-one"));

    const allowedHover = [
      ".card:hover {",
      "  transform: scale(1);",
      "}",
      "@keyframes pop {",
      "  to { transform: scale(1); }",
      "}",
    ].join("\n");
    assert.equal(
      checkContent(allowedHover, "Card.css").some((i) => i.ruleId === "static-scale-one"),
      false,
    );
  });

  it("ru-slop-phrases and ru-exclamation catch bad Russian UI copy", () => {
    const tsx = [
      "export function Panel() {",
      "  return (",
      "    <div>",
      "      <p>Произошла ошибка при попытке осуществить вход</p>",
      "      <button type=\"button\">Нажмите здесь</button>",
      "      <span>Операция выполнена успешно</span>",
      "      <span>Готово!</span>",
      "    </div>",
      "  );",
      "}",
    ].join("\n");

    const issues = checkContent(tsx, "Panel.tsx");
    const slopIssues = issues.filter((i) => i.ruleId === "ru-slop-phrases");
    const exclIssues = issues.filter((i) => i.ruleId === "ru-exclamation");

    assert.ok(slopIssues.length >= 3);
    assert.equal(exclIssues.length, 1);
  });

  it("ru-text rules catch является, Вы уверены and straight quotes, without false positives on JSX attributes", () => {
    const badTsx = [
      "export function ConfirmModal() {",
      "  return (",
      "    <div>",
      "      <p>Этот раздел является основным для проекта</p>",
      "      <p>Вы уверены?</p>",
      '      <p>Открой вкладку "Настройки" и выбери тему</p>',
      "    </div>",
      "  );",
      "}",
    ].join("\n");

    const badIssues = checkContent(badTsx, "ConfirmModal.tsx");
    const slopMessages = badIssues
      .filter((i) => i.ruleId === "ru-slop-phrases")
      .map((i) => i.message);
    assert.ok(slopMessages.some((m) => /является/i.test(m)));
    assert.ok(slopMessages.some((m) => /Вы уверены/i.test(m)));

    const quoteIssues = badIssues.filter((i) => i.ruleId === "ru-straight-quotes");
    assert.equal(quoteIssues.length, 1);
    assert.match(quoteIssues[0].message, /Настройки/);

    const cleanJsxAttrs = [
      "export function SearchBar() {",
      "  return (",
      "    <div>",
      '      <input type="search" placeholder="Поиск" aria-label="Поиск по каталогу" />',
      "      <p>Открой вкладку «Настройки»</p>",
      "    </div>",
      "  );",
      "}",
    ].join("\n");

    const cleanIssues = checkContent(cleanJsxAttrs, "SearchBar.tsx");
    assert.equal(
      cleanIssues.some((i) => i.ruleId === "ru-straight-quotes"),
      false,
    );
    assert.deepEqual(cleanIssues, []);
  });

  it("no-ai-attribution catches AI markers in commit messages and allows clean commits", () => {
    const badMsgs = [
      "feat(ui): обновить список\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
      "fix(core): правка\n\nGenerated with Claude Code",
      "chore: written by AI",
    ];

    for (const msg of badMsgs) {
      const issues = checkCommitMessage(msg);
      assert.ok(
        issues.some((i) => i.ruleId === "no-ai-attribution" && i.severity === "error"),
      );
    }

    const clean = checkCommitMessage("feat(ui): обновить отступы карточек до сетки 8px");
    assert.equal(clean.length, 0);
  });

  it("produces zero false positives on clean CSS and TSX snippets", () => {
    const cleanCss = [
      ".card {",
      "  padding: 16px;",
      "  margin-bottom: 8px;",
      "  gap: 12px;",
      "  border-radius: 12px;",
      "  border: 1px solid rgba(255, 255, 255, 0.08);",
      "  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.18);",
      "  scrollbar-gutter: stable;",
      "}",
      ".card:active {",
      "  transform: scale(0.98);",
      "}",
    ].join("\n");

    const cleanTsx = [
      "export function SavePanel({ onSave }: { onSave: () => void }) {",
      "  return (",
      "    <section className=\"rounded-xl p-4\">",
      "      <h2>Настройки профиля</h2>",
      "      <p>Изменения вступят в силу после сохранения.</p>",
      "      <button type=\"button\" aria-label=\"Сохранить настройки\" onClick={onSave}>",
      "        Сохранить",
      "      </button>",
      "    </section>",
      "  );",
      "}",
    ].join("\n");

    assert.deepEqual(checkContent(cleanCss, "Card.css"), []);
    assert.deepEqual(checkContent(cleanTsx, "SavePanel.tsx"), []);
  });
});

describe("dist/hook.mjs pre-invocation integration", () => {
  it("returns soft injectSteps on UI violation without blocking", () => {
    const res = runHook({
      toolName: "write_file",
      toolInput: {
        Path: "src/components/AlertCard.css",
        Content: ".alert {\n  padding: 13px;\n  border-radius: 12px;\n  border-left: 4px solid #ef4444;\n}\n",
      },
    });

    assert.equal(res.status, 0);
    const out = JSON.parse(res.stdout) as {
      injectSteps?: Array<{ systemMessage?: { systemMessage?: string } }>;
    };
    assert.ok(Array.isArray(out.injectSteps));
    assert.ok(out.injectSteps.length > 0);
    const notice = out.injectSteps[0]?.systemMessage?.systemMessage ?? "";
    assert.match(notice, /no-side-border-radius/);
    assert.match(notice, /spacing-grid/);
  });

  it("blocks git commit containing Co-Authored-By: Claude with exit code 2 when the setting is on", () => {
    const localDir = fs.mkdtempSync(path.join(os.tmpdir(), "kc-hook-settings-"));
    fs.writeFileSync(path.join(localDir, "settings.json"), '{ "blockAiAttribution": true }');
    const res = runHook(
      {
        toolName: "run_command",
        toolInput: {
          CommandLine: 'git commit -m "feat(ui): обновить карточки\n\nCo-Authored-By: Claude <noreply@anthropic.com>"',
        },
      },
      { KOCKERS_CRAFT_LOCAL_DIR: localDir },
    );
    fs.rmSync(localDir, { recursive: true, force: true });

    assert.equal(res.status, 2);
    const out = JSON.parse(res.stdout) as { decision?: string; reason?: string };
    assert.equal(out.decision, "block");
    assert.match(out.reason ?? "", /Co-Authored-By|Claude/i);
    assert.match(res.stderr, /\[kockers-craft\]/);
  });

  it("allows clean git commit and clean UI edit", () => {
    const commitRes = runHook({
      toolName: "run_command",
      toolInput: {
        CommandLine: 'git commit -m "feat(ui): выровнять отступы по сетке 8px"',
      },
    });
    assert.equal(commitRes.status, 0);
    assert.deepEqual(JSON.parse(commitRes.stdout), {});

    const uiRes = runHook({
      toolName: "write_file",
      toolInput: {
        Path: "src/components/Clean.css",
        Content: ".clean {\n  padding: 16px;\n  border-radius: 12px;\n}\n",
      },
    });
    assert.equal(uiRes.status, 0);
    assert.deepEqual(JSON.parse(uiRes.stdout), {});
  });

  it("deduplicates repeated git diff notices per conversation and skips subagent background checks", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "kc-hook-dedupe-"));
    const cacheFile = path.join(tmpDir, "hook-cache.json");
    try {
      execFileSync("git", ["init"], { cwd: tmpDir, stdio: "ignore" });
      execFileSync("git", ["config", "user.email", "test@example.com"], { cwd: tmpDir, stdio: "ignore" });
      execFileSync("git", ["config", "user.name", "Test"], { cwd: tmpDir, stdio: "ignore" });
      const cssFile = path.join(tmpDir, "Panel.css");
      fs.writeFileSync(cssFile, ".panel { padding: 16px; }\n", "utf8");
      execFileSync("git", ["add", "."], { cwd: tmpDir, stdio: "ignore" });
      execFileSync("git", ["commit", "-m", "init"], { cwd: tmpDir, stdio: "ignore" });

      fs.writeFileSync(cssFile, ".panel { padding: 13px; }\n", "utf8");

      const subRes = runHook(
        { cwd: tmpDir, conversationId: "conv-sub", isSubagent: true },
        { KOCKERS_CRAFT_HOOK_CACHE: cacheFile },
      );
      assert.equal(subRes.status, 0);
      assert.deepEqual(JSON.parse(subRes.stdout), {});

      const first = runHook(
        { cwd: tmpDir, conversationId: "conv-1" },
        { KOCKERS_CRAFT_HOOK_CACHE: cacheFile },
      );
      assert.equal(first.status, 0);
      const firstOut = JSON.parse(first.stdout) as { injectSteps?: unknown[] };
      assert.ok(Array.isArray(firstOut.injectSteps) && firstOut.injectSteps.length === 1);

      const second = runHook(
        { cwd: tmpDir, conversationId: "conv-1" },
        { KOCKERS_CRAFT_HOOK_CACHE: cacheFile },
      );
      assert.equal(second.status, 0);
      assert.deepEqual(JSON.parse(second.stdout), {});

      fs.writeFileSync(cssFile, ".panel { padding: 13px; margin: 7px; }\n", "utf8");
      const third = runHook(
        { cwd: tmpDir, conversationId: "conv-1" },
        { KOCKERS_CRAFT_HOOK_CACHE: cacheFile },
      );
      assert.equal(third.status, 0);
      const thirdOut = JSON.parse(third.stdout) as { injectSteps?: unknown[] };
      assert.ok(Array.isArray(thirdOut.injectSteps) && thirdOut.injectSteps.length === 1);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
