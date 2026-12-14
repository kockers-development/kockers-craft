import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { buildBrief, hasFolderIcon } from "../src/core/brief.js";
import { loadKnowledge } from "../src/core/loader.js";
import { validateProjectRecord } from "../src/core/projects.js";
import type { ProjectProfile } from "../src/core/types.js";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dirs: string[] = [];
const tmp = () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "kc-icon-"));
  dirs.push(d);
  return d;
};
after(() => dirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

const project = (extra: Partial<ProjectProfile> = {}): ProjectProfile => ({
  id: "demo",
  name: "Demo",
  scope: "local",
  designMode: "redesign",
  designStatus: "in-progress",
  platforms: ["web"],
  match: { dirName: "demo" },
  updated: "2026-12-14",
  ...extra,
});

describe("иконка папки проекта", () => {
  it("hasFolderIcon читает desktop.ini в UTF-16 и UTF-8", () => {
    const empty = tmp();
    assert.equal(hasFolderIcon(empty), false);
    const utf16 = tmp();
    fs.writeFileSync(path.join(utf16, "desktop.ini"), Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from("[.ShellClassInfo]\r\nIconResource=C:\\i.ico,0\r\n", "utf16le")]));
    assert.equal(hasFolderIcon(utf16), true);
    const other = tmp();
    fs.writeFileSync(path.join(other, "desktop.ini"), "[.ShellClassInfo]\r\nLocalizedResourceName=X\r\n");
    assert.equal(hasFolderIcon(other), false);
  });

  it("бриф напоминает об иконке, пока проект не отказался", { skip: process.platform !== "win32" }, () => {
    const { index } = loadKnowledge(REPO_ROOT);
    const cwd = tmp();
    const ask = buildBrief(index, { platforms: ["web"], taskType: "feature", cwd, resolvedProject: project() });
    assert.ok(ask.folderIconHint?.includes("--id demo"));
    assert.ok(ask.markdown.indexOf("Иконка папки") < ask.markdown.indexOf("Порядок работы"));
    const declined = buildBrief(index, { platforms: ["web"], taskType: "feature", cwd, resolvedProject: project({ folderIcon: "declined" }) });
    assert.equal(declined.folderIconHint, undefined);
  });

  it("реестр принимает только folderIcon: declined", () => {
    const ok = validateProjectRecord({ ...project(), folderIcon: "declined" }, "test");
    assert.equal(ok.project?.folderIcon, "declined");
    const bad = validateProjectRecord({ ...project(), folderIcon: "yes" }, "test");
    assert.ok(bad.errors?.some((e) => /folderIcon/.test(e.message)));
  });
});
