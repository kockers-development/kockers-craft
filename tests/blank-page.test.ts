import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { pathToFileURL } from "node:url";
import { findBrowser, runAudit } from "../src/core/auditor.js";
import { addKitComponents, initKit, listKitStyles, loadKitRegistry } from "../src/core/kit.js";

const ROOT = process.cwd();
const PHOTO = path.join(ROOT, "knowledge", "styles", "kockers-soft-minimal", "cover.webp");
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "kc-blank-"));
after(() => fs.rmSync(temp, { recursive: true, force: true }));

const PROBE = `(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const bad = [];
  await Promise.all([...document.querySelectorAll("iframe")].map(async (frame) => {
    const d = frame.contentDocument, all = (q) => [...d.querySelectorAll(q)];
    const seen = (el) => el.checkVisibility() && el.getBoundingClientRect().width > 0;
    const fail = (what) => bad.push(frame.name + ": " + what);
    if (!all("body *").some(seen)) fail("пусто");
    if (all(":not(:defined)").length) fail("нет элемента " + all(":not(:defined)")[0].localName);
    if (all("i[data-icon]").length) fail("иконки не вставлены");
    if (all("img").some((i) => i.complete && !i.naturalWidth)) fail("картинка не загрузилась");
    for (const box of all("dialog")) {
      for (const b of all("button").filter((b) => !b.closest("dialog") && !box.open)) { b.click(); await wait(60); }
      if (!box.open) fail("диалог не открылся");
      box.close();
    }
    for (const b of all("[aria-haspopup][aria-expanded=false], button[aria-expanded=false]").filter(seen)) {
      b.click(); await wait(60);
      if (b.getAttribute("aria-expanded") !== "true") fail("не раскрылось: " + b.textContent.trim());
    }
    for (const t of all("[role=tab][aria-selected=false]").filter(seen)) {
      t.click(); await wait(60);
      const panel = d.getElementById(t.getAttribute("aria-controls"));
      if (t.getAttribute("aria-selected") !== "true" || (panel && !seen(panel))) fail("вкладка не выбралась: " + t.textContent.trim());
    }
    for (const s of all("[role=switch]:enabled")) {
      const state = () => s.checked ?? s.getAttribute("aria-checked"), was = state();
      s.click(); await wait(60);
      if (state() === was) fail("тумблер не переключился");
    }
  }));
  if (bad.length) throw bad.slice(0, 4).join("; ");
})()`;

describe("заготовки набора на пустой странице", { skip: findBrowser() ? false : "нет Edge/Chrome/Chromium", concurrency: 2 }, () => {
  for (const style of listKitStyles(ROOT)) {
    it(style, async () => {
      const cwd = path.join(temp, style);
      fs.mkdirSync(cwd);
      const { imports } = initKit(ROOT, { style, stack: "html", cwd });
      const names = loadKitRegistry(ROOT, style).components.filter((c) => c.html).map((c) => c.name);
      const { usage } = addKitComponents(ROOT, { style, stack: "html", cwd, names });
      for (const c of usage) fs.writeFileSync(path.join(cwd, `${c.name}.html`), page(imports, c.usage));
      fs.copyFileSync(PHOTO, path.join(cwd, "photo.jpg"));
      const url = path.join(cwd, "index.html");
      fs.writeFileSync(url, page([], names.map((n) => `<iframe name="${n}" src="${n}.html" width="600" height="500"></iframe>`).join("")));
      const res = await runAudit({ url: pathToFileURL(url).href, outDir: path.join(cwd, "shots"), viewports: [{ width: 1280, height: 900 }], themes: ["light"], seed: PROBE });
      assert.deepEqual(res.issues.filter((i) => i.ruleId === "dom-health").map((i) => i.fact), []);
    });
  }
});

function page(head: string[], body: string): string {
  return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>Заготовка</title>${head.join("")}</head><body>${body}</body></html>`;
}
