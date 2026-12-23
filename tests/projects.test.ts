import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { buildBrief, renderBriefMarkdown } from "../src/core/brief.js";
import { KnowledgeValidationError, loadKnowledge } from "../src/core/loader.js";
import {
  LOCAL_PROJECTS_HINT,
  deleteProject,
  getLocalProjectsFile,
  getOrgProjectsFile,
  loadAllProjects,
  loadLocalProjects,
  loadOrgProjects,
  resolveProject,
  upsertProject,
} from "../src/core/projects.js";
import type { ProjectProfile } from "../src/core/types.js";
import { type StartedUiServer, startUiServer } from "../src/ui-server.js";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const HOOK_ENTRY = path.join(REPO_ROOT, "dist", "hook.mjs");

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function copyKnowledgeFixture(destRoot: string): void {
  fs.cpSync(path.join(REPO_ROOT, "knowledge"), path.join(destRoot, "knowledge"), {
    recursive: true,
  });
  fs.copyFileSync(path.join(REPO_ROOT, "package.json"), path.join(destRoot, "package.json"));
}

function writeGitConfig(repoDir: string, remoteUrl: string): void {
  const gitDir = path.join(repoDir, ".git");
  fs.mkdirSync(gitDir, { recursive: true });
  fs.writeFileSync(
    path.join(gitDir, "config"),
    `[core]\n\trepositoryformatversion = 0\n[remote "origin"]\n\turl = ${remoteUrl}\n`,
    "utf8",
  );
}

function runHookWithEnv(
  payload: unknown,
  localDir: string,
  cwd: string = REPO_ROOT,
): { status: number | null; stdout: string; stderr: string } {
  const res = spawnSync(process.execPath, [HOOK_ENTRY, "pre-invocation"], {
    input: JSON.stringify(payload),
    encoding: "utf8",
    cwd,
    env: {
      ...process.env,
      KOCKERS_CRAFT_LOCAL_DIR: localDir,
    },
  });
  return {
    status: res.status,
    stdout: res.stdout ?? "",
    stderr: res.stderr ?? "",
  };
}

describe("real knowledge/projects.json validation", () => {
  it("loads the 3 shared org projects without pathPrefix", () => {
    const projects = loadOrgProjects(REPO_ROOT);
    assert.equal(projects.length, 3);

    const ids = projects.map((p) => p.id).sort();
    assert.deepEqual(ids, ["kockers-craft", "kockers-ratings", "kockers-updater"]);

    for (const project of projects) {
      assert.equal(project.scope, "org");
      assert.equal(project.match.pathPrefix, undefined);
      assert.ok(project.platforms.length > 0);
    }

    const craft = projects.find((p) => p.id === "kockers-craft");
    assert.ok(craft);
    assert.equal(craft.designMode, "adopt-style");
    assert.equal(craft.styleId, "kockers-soft-minimal");

    const ratings = projects.find((p) => p.id === "kockers-ratings");
    assert.ok(ratings);
    assert.equal(ratings.designMode, "adopt-style");
    assert.equal(ratings.styleId, "kockers-premium-street");
  });
});

describe("project registry upsert, validation and resolution", () => {
  const prevLocalDir = process.env.KOCKERS_CRAFT_LOCAL_DIR;
  const tempDirs: string[] = [];
  let tempRoot = "";
  let tempLocalDir = "";

  before(() => {
    tempRoot = makeTempDir("kc-proj-root-");
    tempLocalDir = makeTempDir("kc-proj-local-");
    tempDirs.push(tempRoot, tempLocalDir);
    copyKnowledgeFixture(tempRoot);
    process.env.KOCKERS_CRAFT_LOCAL_DIR = tempLocalDir;
  });

  after(() => {
    if (prevLocalDir === undefined) {
      delete process.env.KOCKERS_CRAFT_LOCAL_DIR;
    } else {
      process.env.KOCKERS_CRAFT_LOCAL_DIR = prevLocalDir;
    }
    for (const dir of tempDirs) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("upsertProject with scope local writes only to projects.local.json and leaves knowledge/projects.json untouched", () => {
    const orgFile = getOrgProjectsFile(tempRoot);
    const orgBefore = fs.readFileSync(orgFile, "utf8");

    const localProjectDir = makeTempDir("kc-private-app-");
    tempDirs.push(localProjectDir);

    const result = upsertProject(tempRoot, {
      id: "my-private-app",
      name: "My Private App",
      scope: "local",
      designMode: "preserve",
      designStatus: "approved",
      platforms: ["desktop"],
      match: {
        pathPrefix: localProjectDir,
        dirName: path.basename(localProjectDir),
      },
      notes: "Личный проект с локальным путём",
      updated: "2026-12-06",
    });

    assert.equal(result.scope, "local");
    assert.equal(result.project.id, "my-private-app");
    assert.equal(result.filePath, getLocalProjectsFile());
    assert.ok(fs.existsSync(getLocalProjectsFile()));
    assert.equal(fs.readFileSync(orgFile, "utf8"), orgBefore);

    const localList = loadLocalProjects();
    assert.ok(localList.some((p) => p.id === "my-private-app" && p.match.pathPrefix === localProjectDir));

    const all = loadAllProjects(tempRoot);
    assert.ok(all.some((p) => p.id === "my-private-app" && p.scope === "local"));
    assert.ok(all.some((p) => p.id === "kockers-craft" && p.scope === "org"));

    const deleted = deleteProject(tempRoot, "my-private-app", "local");
    assert.equal(deleted.deletedId, "my-private-app");
    assert.equal(loadLocalProjects().some((p) => p.id === "my-private-app"), false);
    assert.equal(fs.readFileSync(orgFile, "utf8"), orgBefore);
  });

  it("upsertProject with scope org rejects pathPrefix and secrets, and saves valid org projects", () => {
    const orgFile = getOrgProjectsFile(tempRoot);
    const orgBefore = fs.readFileSync(orgFile, "utf8");

    assert.throws(
      () =>
        upsertProject(tempRoot, {
          id: "bad-org-prefix",
          name: "Bad Org Prefix",
          scope: "org",
          designMode: "preserve",
          designStatus: "approved",
          platforms: ["web"],
          match: {
            pathPrefix: "/home/alice/projects/bad-org-prefix",
          },
          updated: "2026-12-06",
        }),
      /pathPrefix/,
    );
    assert.equal(fs.readFileSync(orgFile, "utf8"), orgBefore);

    assert.throws(
      () =>
        upsertProject(tempRoot, {
          id: "bad-org-secret",
          name: "Bad Org Secret",
          scope: "org",
          designMode: "preserve",
          designStatus: "approved",
          platforms: ["web"],
          match: {
            repo: "kockers-development/bad-org-secret",
          },
          notes: "Токен: ghp_1234567890abcdefghijklmnop",
          updated: "2026-12-06",
        }),
      KnowledgeValidationError,
    );
    assert.equal(fs.readFileSync(orgFile, "utf8"), orgBefore);

    assert.throws(
      () =>
        upsertProject(tempRoot, {
          id: "bad-org-slashpath",
          name: "Bad Org SlashPath",
          scope: "org",
          designMode: "preserve",
          designStatus: "approved",
          platforms: ["desktop"],
          match: {
            dirName: "BadOrgSlashPath",
          },
          notes: "Хранится в C:/Users/alice/Projects/App",
          updated: "2026-12-06",
        }),
      KnowledgeValidationError,
    );
    assert.equal(fs.readFileSync(orgFile, "utf8"), orgBefore);

    const saved = upsertProject(tempRoot, {
      id: "new-org-app",
      name: "New Org App",
      scope: "org",
      designMode: "adopt-style",
      designStatus: "approved",
      styleId: "kockers-soft-minimal",
      platforms: ["web"],
      match: {
        repo: "kockers-development/new-org-app",
        dirName: "New Org App",
      },
      updated: "2026-12-06",
    });

    assert.equal(saved.scope, "org");
    assert.equal(saved.filePath, "knowledge/projects.json");
    assert.ok(saved.index);
    assert.ok(loadOrgProjects(tempRoot).some((p) => p.id === "new-org-app"));

    const removed = deleteProject(tempRoot, "new-org-app", "org");
    assert.equal(removed.deletedId, "new-org-app");
    assert.equal(loadOrgProjects(tempRoot).some((p) => p.id === "new-org-app"), false);
  });

  it("upsertProject with scope org rejects Windows backslash user path inside JSON fields", () => {
    const orgFile = getOrgProjectsFile(tempRoot);
    const orgBefore = fs.readFileSync(orgFile, "utf8");

    assert.throws(
      () =>
        upsertProject(tempRoot, {
          id: "bad-org-winpath",
          name: "Bad Org WinPath",
          scope: "org",
          designMode: "preserve",
          designStatus: "approved",
          platforms: ["desktop"],
          match: {
            dirName: "BadOrgWinPath",
          },
          notes: "Хранится в C:\\Users\\alice\\Projects\\App",
          updated: "2026-12-06",
        }),
      KnowledgeValidationError,
    );
    assert.equal(fs.readFileSync(orgFile, "utf8"), orgBefore);
  });

  it("resolveProject follows priority: .kockers-craft.json > local (pathPrefix > repo > dirName) > org (repo > dirName)", () => {
    const resolveRoot = makeTempDir("kc-resolve-root-");
    const resolveLocalDir = makeTempDir("kc-resolve-local-");
    const sandbox = makeTempDir("kc-resolve-ws-");
    tempDirs.push(resolveRoot, resolveLocalDir, sandbox);
    copyKnowledgeFixture(resolveRoot);

    const savedEnv = process.env.KOCKERS_CRAFT_LOCAL_DIR;
    process.env.KOCKERS_CRAFT_LOCAL_DIR = resolveLocalDir;

    try {
      const workDir = path.join(sandbox, "SharedDirName");
      const nestedDir = path.join(workDir, "src", "components");
      fs.mkdirSync(nestedDir, { recursive: true });
      writeGitConfig(workDir, "git@github.com:org-team/shared-repo.git");

      upsertProject(resolveRoot, {
        id: "org-by-dir",
        name: "Org By Dir",
        scope: "org",
        designMode: "audit-only",
        designStatus: "approved",
        platforms: ["web"],
        match: { dirName: "SharedDirName" },
        updated: "2026-12-06",
      });

      assert.equal(resolveProject(resolveRoot, { cwd: nestedDir })?.id, "org-by-dir");

      upsertProject(resolveRoot, {
        id: "org-by-repo",
        name: "Org By Repo",
        scope: "org",
        designMode: "preserve",
        designStatus: "approved",
        platforms: ["web"],
        match: { repo: "org-team/shared-repo" },
        updated: "2026-12-06",
      });

      assert.equal(resolveProject(resolveRoot, { cwd: nestedDir })?.id, "org-by-repo");

      upsertProject(resolveRoot, {
        id: "local-by-dir",
        name: "Local By Dir",
        scope: "local",
        designMode: "extract-style",
        designStatus: "in-progress",
        platforms: ["web"],
        match: { dirName: "SharedDirName" },
        updated: "2026-12-06",
      });

      assert.equal(resolveProject(resolveRoot, { cwd: nestedDir })?.id, "local-by-dir");

      upsertProject(resolveRoot, {
        id: "local-by-repo",
        name: "Local By Repo",
        scope: "local",
        designMode: "adopt-style",
        designStatus: "approved",
        styleId: "kockers-soft-minimal",
        platforms: ["web"],
        match: { repo: "https://github.com/org-team/shared-repo.git" },
        updated: "2026-12-06",
      });

      assert.equal(resolveProject(resolveRoot, { cwd: nestedDir })?.id, "local-by-repo");

      upsertProject(resolveRoot, {
        id: "local-by-prefix",
        name: "Local By Prefix",
        scope: "local",
        designMode: "preserve",
        designStatus: "frozen",
        platforms: ["web"],
        match: { pathPrefix: workDir },
        updated: "2026-12-06",
      });

      assert.equal(resolveProject(resolveRoot, { cwd: nestedDir })?.id, "local-by-prefix");

      const markerPath = path.join(workDir, ".kockers-craft.json");
      fs.writeFileSync(
        markerPath,
        JSON.stringify({
          id: "marker-wins",
          name: "Marker Wins",
          designMode: "preserve",
          designStatus: "approved",
          platforms: ["web"],
          ignoreRules: ["spacing-grid"],
        }),
        "utf8",
      );

      const resolvedWithMarker = resolveProject(resolveRoot, {
        cwd: nestedDir,
        filePath: path.join(nestedDir, "Card.css"),
      });
      assert.equal(resolvedWithMarker?.id, "marker-wins");
      assert.deepEqual(resolvedWithMarker?.ignoreRules, ["spacing-grid"]);
    } finally {
      process.env.KOCKERS_CRAFT_LOCAL_DIR = savedEnv;
    }
  });
});

describe("buildBrief and renderBriefMarkdown project modes", () => {
  const index = loadKnowledge(REPO_ROOT, { strict: true }).index;

  function makeProject(overrides: Partial<ProjectProfile>): ProjectProfile {
    return {
      id: "demo-app",
      name: "Demo App",
      scope: "local",
      designMode: "preserve",
      designStatus: "approved",
      platforms: ["web"],
      match: { dirName: "Demo App" },
      updated: "2026-12-06",
      ...overrides,
    };
  }

  it("outputs priority design protection directive for preserve and frozen projects and suppresses style selection", () => {
    const preserveBrief = buildBrief(index, {
      taskType: "redesign",
      platforms: ["web"],
      resolvedProject: makeProject({
        designMode: "preserve",
        designStatus: "approved",
        notes: "Сохраняем текущую палитру",
      }),
    });

    assert.equal(preserveBrief.styleSelection, undefined);
    assert.ok(preserveBrief.projectNotice);
    assert.match(preserveBrief.projectNotice.title, /дизайн защищён/i);
    assert.match(preserveBrief.markdown, /## Статус проекта: дизайн защищён/);
    assert.match(preserveBrief.markdown, /НЕ меняй палитру/);
    assert.match(preserveBrief.markdown, /Сохраняем текущую палитру/);
    assert.equal(preserveBrief.markdown, renderBriefMarkdown(preserveBrief));

    const frozenBrief = buildBrief(index, {
      taskType: "redesign",
      platforms: ["web"],
      resolvedProject: makeProject({
        designMode: "redesign",
        designStatus: "frozen",
      }),
    });

    assert.equal(frozenBrief.styleSelection, undefined);
    assert.ok(frozenBrief.projectNotice);
    assert.match(frozenBrief.projectNotice.title, /дизайн защищён/i);
    assert.match(frozenBrief.markdown, /НЕ меняй палитру/);
  });

  it("proposes extracting project style into Kockers Craft for extract-style mode", () => {
    const brief = buildBrief(index, {
      taskType: "feature",
      platforms: ["web"],
      resolvedProject: makeProject({
        name: "Brand Studio",
        designMode: "extract-style",
        designStatus: "approved",
      }),
    });

    assert.equal(brief.styleSelection, undefined);
    assert.ok(brief.projectNotice);
    assert.match(brief.projectNotice.title, /extract-style/);
    assert.match(brief.markdown, /У проекта свой стиль/);
    assert.match(brief.markdown, /Kockers Craft/);
    assert.equal(brief.markdown, renderBriefMarkdown(brief));
  });

  it("auto-selects project styleId for adopt-style mode", () => {
    const brief = buildBrief(index, {
      taskType: "feature",
      platforms: ["web"],
      resolvedProject: makeProject({
        name: "Craft Web",
        designMode: "adopt-style",
        designStatus: "approved",
        styleId: "kockers-soft-minimal",
      }),
    });

    assert.ok(brief.selectedStyle);
    assert.equal(brief.selectedStyle.id, "kockers-soft-minimal");
    assert.ok(brief.projectNotice);
    assert.match(brief.projectNotice.title, /adopt-style/);
    assert.match(brief.markdown, /## Выбранный стиль: .*kockers-soft-minimal/);
    assert.equal(brief.markdown, renderBriefMarkdown(brief));
  });

  it("outputs solidarity notice for unregistered project on feature and redesign tasks, but not on new-app", () => {
    for (const taskType of ["feature", "redesign"] as const) {
      const brief = buildBrief(index, {
        taskType,
        platforms: ["web"],
        resolvedProject: null,
      });
      assert.ok(brief.projectNotice);
      assert.equal(brief.projectNotice.title, "Солидарность с существующим дизайном");
      assert.match(brief.markdown, /## Солидарность с существующим дизайном/);
      assert.match(brief.markdown, /Не переписывай дизайн существующего проекта самовольно/);
      assert.equal(brief.markdown, renderBriefMarkdown(brief));
    }

    const newAppBrief = buildBrief(index, {
      taskType: "new-app",
      platforms: ["web"],
      resolvedProject: null,
    });
    assert.equal(newAppBrief.projectNotice, undefined);
    assert.ok(newAppBrief.styleSelection);
  });
});

describe("dist/hook.mjs project-aware filtering and git commands", () => {
  const tempDirs: string[] = [];
  let tempLocalDir = "";
  let preserveDir = "";
  let ignoreDir = "";

  before(() => {
    tempLocalDir = makeTempDir("kc-hook-local-");
    preserveDir = makeTempDir("kc-hook-preserve-");
    ignoreDir = makeTempDir("kc-hook-ignore-");
    tempDirs.push(tempLocalDir, preserveDir, ignoreDir);

    fs.mkdirSync(path.join(preserveDir, "src"), { recursive: true });
    fs.writeFileSync(
      path.join(preserveDir, ".kockers-craft.json"),
      JSON.stringify({
        id: "preserved-ui",
        name: "Preserved UI",
        designMode: "preserve",
        designStatus: "approved",
        platforms: ["web"],
      }),
      "utf8",
    );

    fs.mkdirSync(path.join(ignoreDir, "src"), { recursive: true });
    fs.writeFileSync(
      path.join(ignoreDir, ".kockers-craft.json"),
      JSON.stringify({
        id: "custom-ignore-ui",
        name: "Custom Ignore UI",
        designMode: "redesign",
        designStatus: "in-progress",
        platforms: ["web"],
        ignoreRules: ["scroll-animation-both"],
      }),
      "utf8",
    );
  });

  after(() => {
    for (const dir of tempDirs) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("suppresses spacing-grid and no-side-border-radius in preserve project, but still catches scroll-animation-both and blocks AI commit", () => {
    const cssPath = path.join(preserveDir, "src", "Card.css");

    const styleOnly = runHookWithEnv(
      {
        cwd: preserveDir,
        toolName: "write_file",
        toolInput: {
          Path: cssPath,
          Content: ".card {\n  padding: 13px;\n  border-radius: 12px;\n  border-left: 4px solid #ef4444;\n}\n",
        },
      },
      tempLocalDir,
      preserveDir,
    );
    assert.equal(styleOnly.status, 0);
    assert.deepEqual(JSON.parse(styleOnly.stdout), {});

    const perfViolation = runHookWithEnv(
      {
        cwd: preserveDir,
        toolName: "write_file",
        toolInput: {
          Path: cssPath,
          Content: [
            ".card {",
            "  padding: 13px;",
            "  border-radius: 12px;",
            "  border-left: 4px solid #ef4444;",
            "  animation: fadeIn 200ms ease both;",
            "}",
          ].join("\n"),
        },
      },
      tempLocalDir,
      preserveDir,
    );
    assert.equal(perfViolation.status, 0);
    const out = JSON.parse(perfViolation.stdout) as {
      injectSteps?: Array<{ systemMessage?: { systemMessage?: string } }>;
    };
    const notice = out.injectSteps?.[0]?.systemMessage?.systemMessage ?? "";
    assert.match(notice, /scroll-animation-both/);
    assert.doesNotMatch(notice, /spacing-grid/);
    assert.doesNotMatch(notice, /no-side-border-radius/);

    fs.writeFileSync(path.join(tempLocalDir, "settings.json"), '{ "blockAiAttribution": true }');
    const aiCommit = runHookWithEnv(
      {
        cwd: preserveDir,
        toolName: "run_command",
        toolInput: {
          CommandLine: 'git commit -m "fix(ui): правка\n\nCo-Authored-By: Claude <noreply@anthropic.com>"',
        },
      },
      tempLocalDir,
      preserveDir,
    );
    assert.equal(aiCommit.status, 2);
    const blockedOut = JSON.parse(aiCommit.stdout) as { decision?: string };
    assert.equal(blockedOut.decision, "block");
  });

  it("respects ignoreRules from .kockers-craft.json", () => {
    const cssPath = path.join(ignoreDir, "src", "Anim.css");

    const ignoredOnly = runHookWithEnv(
      {
        cwd: ignoreDir,
        toolName: "write_file",
        toolInput: {
          Path: cssPath,
          Content: ".item {\n  animation: fadeIn 180ms ease both;\n}\n",
        },
      },
      tempLocalDir,
      ignoreDir,
    );
    assert.equal(ignoredOnly.status, 0);
    assert.deepEqual(JSON.parse(ignoredOnly.stdout), {});

    const otherRule = runHookWithEnv(
      {
        cwd: ignoreDir,
        toolName: "write_file",
        toolInput: {
          Path: cssPath,
          Content: ".item {\n  animation: fadeIn 180ms ease both;\n  scrollbar-width: thin;\n}\n",
        },
      },
      tempLocalDir,
      ignoreDir,
    );
    assert.equal(otherRule.status, 0);
    const out = JSON.parse(otherRule.stdout) as {
      injectSteps?: Array<{ systemMessage?: { systemMessage?: string } }>;
    };
    const notice = out.injectSteps?.[0]?.systemMessage?.systemMessage ?? "";
    assert.match(notice, /no-scrollbar-width/);
    assert.doesNotMatch(notice, /scroll-animation-both/);
  });

  it("does not block git commit --amend --no-edit and git log", () => {
    const amendRes = runHookWithEnv(
      {
        cwd: preserveDir,
        toolName: "run_command",
        toolInput: {
          CommandLine: "git commit --amend --no-edit",
        },
      },
      tempLocalDir,
      preserveDir,
    );
    assert.equal(amendRes.status, 0);
    assert.deepEqual(JSON.parse(amendRes.stdout), {});

    const logRes = runHookWithEnv(
      {
        cwd: preserveDir,
        toolName: "run_command",
        toolInput: {
          CommandLine: 'git log -n 5 --grep="Claude"',
        },
      },
      tempLocalDir,
      preserveDir,
    );
    assert.equal(logRes.status, 0);
    assert.deepEqual(JSON.parse(logRes.stdout), {});
  });
});

describe("UI server /api/projects CRUD", () => {
  const prevLocalDir = process.env.KOCKERS_CRAFT_LOCAL_DIR;
  let tempRoot = "";
  let tempLocalDir = "";
  let started: StartedUiServer | null = null;

  before(async () => {
    tempRoot = makeTempDir("kc-api-proj-root-");
    tempLocalDir = makeTempDir("kc-api-proj-local-");
    copyKnowledgeFixture(tempRoot);
    process.env.KOCKERS_CRAFT_LOCAL_DIR = tempLocalDir;

    started = await startUiServer({
      rootDir: tempRoot,
      port: 0,
      strictPort: true,
    });
  });

  after(async () => {
    if (started) {
      await started.close();
      started = null;
    }
    if (prevLocalDir === undefined) {
      delete process.env.KOCKERS_CRAFT_LOCAL_DIR;
    } else {
      process.env.KOCKERS_CRAFT_LOCAL_DIR = prevLocalDir;
    }
    if (tempRoot) {
      fs.rmSync(tempRoot, { recursive: true, force: true });
    }
    if (tempLocalDir) {
      fs.rmSync(tempLocalDir, { recursive: true, force: true });
    }
  });

  it("supports GET, POST and DELETE /api/projects for local and org scopes", async () => {
    assert.ok(started);

    const initialRes = await fetch(`${started.url}/api/projects`);
    assert.equal(initialRes.status, 200);
    const initialBody = (await initialRes.json()) as {
      projects: ProjectProfile[];
      localProjectsHint: string;
    };
    assert.equal(initialBody.localProjectsHint, LOCAL_PROJECTS_HINT);
    assert.equal(initialBody.projects.length, 3);

    const orgFile = getOrgProjectsFile(tempRoot);
    const orgBefore = fs.readFileSync(orgFile, "utf8");

    const createLocalRes = await fetch(`${started.url}/api/projects`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: started.url,
      },
      body: JSON.stringify({
        id: "api-local-proj",
        name: "API Local Project",
        scope: "local",
        designMode: "preserve",
        designStatus: "approved",
        platforms: ["desktop"],
        match: {
          pathPrefix: path.join(tempLocalDir, "workspace"),
        },
        updated: "2026-12-06",
      }),
    });
    assert.equal(createLocalRes.status, 200);
    const createLocalBody = (await createLocalRes.json()) as {
      ok: boolean;
      project: ProjectProfile;
      projects: ProjectProfile[];
    };
    assert.equal(createLocalBody.ok, true);
    assert.equal(createLocalBody.project.id, "api-local-proj");
    assert.ok(createLocalBody.projects.some((p) => p.id === "api-local-proj" && p.scope === "local"));
    assert.equal(fs.readFileSync(orgFile, "utf8"), orgBefore);

    const badOrgRes = await fetch(`${started.url}/api/projects`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: started.url,
      },
      body: JSON.stringify({
        id: "api-bad-org",
        name: "API Bad Org",
        scope: "org",
        designMode: "preserve",
        designStatus: "approved",
        platforms: ["web"],
        match: { pathPrefix: "/tmp/forbidden" },
        updated: "2026-12-06",
      }),
    });
    assert.equal(badOrgRes.status, 400);

    const createOrgRes = await fetch(`${started.url}/api/projects`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: started.url,
      },
      body: JSON.stringify({
        id: "api-org-proj",
        name: "API Org Project",
        scope: "org",
        designMode: "audit-only",
        designStatus: "approved",
        platforms: ["web"],
        match: { repo: "kockers-development/api-org-proj" },
        updated: "2026-12-06",
      }),
    });
    assert.equal(createOrgRes.status, 200);
    const createOrgBody = (await createOrgRes.json()) as {
      ok: boolean;
      project: ProjectProfile;
      projects: ProjectProfile[];
    };
    assert.equal(createOrgBody.ok, true);
    assert.equal(createOrgBody.project.id, "api-org-proj");
    assert.ok(createOrgBody.projects.some((p) => p.id === "api-org-proj" && p.scope === "org"));

    const delLocalRes = await fetch(
      `${started.url}/api/projects?id=api-local-proj&scope=local`,
      {
        method: "DELETE",
        headers: { Origin: started.url },
      },
    );
    assert.equal(delLocalRes.status, 200);
    const delLocalBody = (await delLocalRes.json()) as {
      ok: boolean;
      projects: ProjectProfile[];
    };
    assert.equal(delLocalBody.ok, true);
    assert.equal(delLocalBody.projects.some((p) => p.id === "api-local-proj"), false);

    const delOrgRes = await fetch(
      `${started.url}/api/projects?id=api-org-proj&scope=org`,
      {
        method: "DELETE",
        headers: { Origin: started.url },
      },
    );
    assert.equal(delOrgRes.status, 200);
    const delOrgBody = (await delOrgRes.json()) as {
      ok: boolean;
      projects: ProjectProfile[];
    };
    assert.equal(delOrgBody.ok, true);
    assert.equal(delOrgBody.projects.some((p) => p.id === "api-org-proj"), false);

    const badDeleteRes = await fetch(`${started.url}/api/projects?id=kockers-craft&scope=bad`, {
      method: "DELETE",
      headers: { Origin: started.url },
    });
    assert.equal(badDeleteRes.status, 400);
  });
});
