import assert from "node:assert/strict";
import fs from "node:fs";
import { execFile } from "node:child_process";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { AUDIT_CONTROLS, auditMeasures, findBrowser, formatAuditReport, runAudit, type AuditOptions, type AuditResult, type AuditStyle } from "../src/core/auditor.js";
import { checkContent, checkFiles, type CheckOptions } from "../src/core/checker.js";
import { upsertProject } from "../src/core/projects.js";
import { evaluateHookPayload } from "../src/hook.js";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const STRICT = { styleId: "kockers-soft-minimal" };
const rules = (css: string, file = "a.css", opts: CheckOptions = STRICT) => checkContent(css, file, opts).map((i) => `${i.ruleId}:${i.severity}`);

describe("craft_check --style", () => {
  it("flags visible borders on rounded blocks but not hairlines, focus rings or flat blocks", () => {
    assert.ok(rules(".card { border-radius: 28px; border: 1px solid #e0b84a; }").includes("card-colored-border:error"));
    assert.ok(rules(".card {\n  border-radius: var(--radius-card);\n  border: 2px dashed red;\n}").includes("card-colored-border:error"));
    assert.ok(rules(".card { border-radius: 16px; border: 3px solid var(--acc); border-top-color: transparent; border-right-color: transparent; border-bottom-color: transparent; }").includes("card-colored-border:error"));
    for (const ok of [
      ".card { border-radius: 28px; border: 1px solid var(--line); }",
      ".card { border-radius: 28px; border: 0; }",
      ".row { border-radius: 6px; border: 1px solid #333; }",
      ".x:focus-visible { border-radius: 28px; border: 2px solid var(--acc); }",
      ".spinner { border-radius: 999px; border: 2px solid currentColor; border-top-color: transparent; }",
    ]) {
      assert.ok(!rules(ok).some((r) => r.startsWith("card-colored-border")), ok);
    }
  });

  it("requires text inputs to be pills without a frame", () => {
    assert.ok(rules(".search input { border-radius: 8px; }").includes("input-not-pill:error"));
    assert.ok(rules(".text-field { border-radius: 999px; border: 1px solid #555; }").includes("input-not-pill:error"));
    assert.ok(!rules(".t-field { border-radius: 999px; background: var(--raised); }").some((r) => r.startsWith("input-not-pill")));
    assert.ok(!rules("input[type=checkbox] { border-radius: 4px; }").some((r) => r.startsWith("input-not-pill")));
  });

  it("rejects light weights on headings and controls only", () => {
    assert.ok(rules(".chip { font-weight: 300; }").includes("light-weight-control:error"));
    assert.ok(rules("h2 { font-weight: lighter; }").includes("light-weight-control:error"));
    assert.ok(rules('<button className="font-light">Ок</button>', "B.tsx").includes("light-weight-control:error"));
    assert.ok(!rules(".lead { font-weight: 300; }").some((r) => r.startsWith("light-weight-control")));
  });

  it("warns about radii outside the scale", () => {
    assert.ok(rules(".a { border-radius: 10px; }").includes("non-scale-radius:warning"));
    assert.ok(rules('<div style={{ borderRadius: 14 }} className="rounded-[18px]" />', "A.tsx").filter((r) => r === "non-scale-radius:warning").length === 2);
    assert.deepEqual(rules(".a { border-radius: 28px 28px 0 0; } .b { border-radius: 50%; } .c { border-radius: var(--radius-pocket); }"), []);
  });

  it("upgrades native pickers to errors and stays silent without a style", () => {
    assert.ok(rules("<select><option>1</option></select>", "F.tsx").includes("no-native-pickers:error"));
    assert.deepEqual(rules("<select><option>1</option></select>", "F.tsx", {}), ["no-native-pickers:warning"]);
    assert.deepEqual(rules(".card { border-radius: 24px; border: 1px solid gold; font-weight: 300; }", "a.css", {}), []);
  });

  it("reports a missing custom scrollbar per checked project", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kc-strict-"));
    try {
      fs.writeFileSync(path.join(dir, "app.css"), ".a { color: red; }\n");
      assert.ok(checkFiles([dir], STRICT).issues.some((i) => i.ruleId === "missing-custom-scrollbar" && i.severity === "error"));
      assert.ok(!checkFiles([dir]).issues.some((i) => i.ruleId === "missing-custom-scrollbar"));
      fs.writeFileSync(path.join(dir, "main.tsx"), 'import "./kockers/kockers.css";\n');
      assert.ok(!checkFiles([dir], STRICT).issues.some((i) => i.ruleId === "missing-custom-scrollbar"));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("marks strict style errors as must-fix in the hook for adopt-style projects", () => {
    const localDir = fs.mkdtempSync(path.join(os.tmpdir(), "kc-strict-local-"));
    const work = fs.mkdtempSync(path.join(os.tmpdir(), "kc-strict-work-"));
    const saved = process.env.KOCKERS_CRAFT_LOCAL_DIR;
    process.env.KOCKERS_CRAFT_LOCAL_DIR = localDir;
    try {
      upsertProject(REPO_ROOT, {
        id: "strict-wishlist",
        name: "Strict Wishlist",
        scope: "local",
        designMode: "adopt-style",
        designStatus: "approved",
        styleId: "kockers-soft-minimal",
        platforms: ["web"],
        match: { dirName: path.basename(work) },
        updated: "2026-12-13",
      });
      const res = evaluateHookPayload({
        toolName: "write_file",
        toolInput: { file_path: path.join(work, "Card.css"), content: ".card { border-radius: 24px; border: 1px solid #e0b84a; }" },
        cwd: work,
      });
      assert.match(res.notice ?? "", /ИСПРАВЬ ПЕРЕД СДАЧЕЙ/);
      assert.ok(res.issues.some((i) => i.ruleId === "card-colored-border" && i.severity === "error"));
    } finally {
      if (saved === undefined) delete process.env.KOCKERS_CRAFT_LOCAL_DIR;
      else process.env.KOCKERS_CRAFT_LOCAL_DIR = saved;
      fs.rmSync(localDir, { recursive: true, force: true });
      fs.rmSync(work, { recursive: true, force: true });
    }
  });
});

const styleOf = (id: string): AuditStyle => ({ id, tokensJson: JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "knowledge", "styles", id, "tokens.json"), "utf8")) });

describe("мерки аудита из tokens.json", () => {
  const stylesDir = path.join(REPO_ROOT, "knowledge", "styles");
  const webStyles = fs.readdirSync(stylesDir).filter((id) => fs.existsSync(path.join(stylesDir, id, "kit", "html")));

  it("берёт размеры, скругления и шрифт из токенов с пометкой audit", () => {
    assert.deepEqual(auditMeasures(styleOf("kockers-lacuna")), {
      styleId: "kockers-lacuna",
      font: "Rubik",
      button: { sizes: [34, 40, 44, 48], radii: [8] },
      field: { sizes: [40, 48], radii: [8] },
      chip: { sizes: [], radii: [] },
    });
    assert.deepEqual(auditMeasures(styleOf("kockers-decant")).button, { sizes: [52], radii: [26] });
  });

  it("у каждого веб-стиля есть мерки кнопки и поля, а пометки без опечаток", () => {
    assert.ok(webStyles.includes("kockers-lacuna"));
    for (const id of webStyles.filter((x) => x !== "kockers-soft-minimal")) {
      const style = styleOf(id);
      const m = auditMeasures(style);
      assert.ok(m.font, id);
      for (const control of ["button", "field"] as const) assert.ok(m[control].sizes.length && m[control].radii.length, `${id}: ${control}`);
      for (const family of ["size", "radius"]) {
        for (const t of (style.tokensJson[family] as { tokens: { name: string; audit?: string[] }[] }).tokens) {
          for (const control of t.audit ?? []) assert.ok(control in AUDIT_CONTROLS, `${id}: ${t.name} — ${control}`);
        }
      }
    }
  });

  it("Soft Minimal меряется как вызов без стиля, стиль без пометок ничего не придумывает", () => {
    assert.equal(auditMeasures(styleOf("kockers-soft-minimal")), auditMeasures());
    const empty = { sizes: [], radii: [] };
    assert.deepEqual(auditMeasures({ id: "own", tokensJson: {} }), { styleId: "own", button: empty, field: empty, chip: empty });
  });
});

const browser = findBrowser();

describe("craft audit", { skip: browser ? false : "нет Edge/Chrome/Chromium" }, () => {
  let server: http.Server;
  let base = "";
  const outRoot = fs.mkdtempSync(path.join(os.tmpdir(), "kc-audit-shots-"));
  process.env.TEMP = process.env.TMP = process.env.TMPDIR = outRoot;
  const types: Record<string, string> = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".woff2": "font/woff2" };

  before(async () => {
    server = http.createServer((req, res) => {
      const file = path.join(REPO_ROOT, decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname));
      if (!file.startsWith(REPO_ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404).end();
        return;
      }
      res.writeHead(200, { "content-type": types[path.extname(file)] ?? "application/octet-stream" }).end(fs.readFileSync(file));
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    base = `http://127.0.0.1:${(server.address() as { port: number }).port}/tests/fixtures/audit`;
  });

  after(() => {
    server.close();
    fs.rmSync(outRoot, { recursive: true, force: true });
  });

  const audit = (name: string): Promise<AuditResult> => runAudit({ url: `${base}/${name}.html`, outDir: path.join(outRoot, name) });

  it("passes the reference page built on kockers.css", async () => {
    const res = await audit("good");
    assert.deepEqual(res.issues.map((i) => `${i.ruleId} ${i.selector} ${i.fact}`), []);
    assert.equal(res.screenshots.length, 4);
    assert.ok(res.screenshots.every((f) => fs.statSync(f).size > 1000));
  });

  it("catches every planted bug of the broken wishlist", async () => {
    const res = await audit("broken");
    const has = (ruleId: string, fact: RegExp) => res.issues.some((i) => i.ruleId === ruleId && i.severity === "error" && fact.test(i.fact));
    const expected: [string, RegExp][] = [
      ["dom-overflow-x", /документ шире окна/],
      ["dom-overflow-x", /текст обрезан без многоточия/],
      ["dom-overflow-y", /вылезает за блок по высоте/],
      ["dom-native-controls", /<select>/],
      ["dom-native-controls", /пикер date/],
      ["dom-native-controls", /title/],
      ["dom-scrollbar", /нет правила ::-webkit-scrollbar/],
      ["dom-scrollbar", /scrollbar-width/],
      ["dom-fonts", /Kockers/],
      ["dom-style-buttons", /высота 64/],
      ["dom-style-buttons", /не капсула/],
      ["dom-style-inputs", /высота поля/],
      ["dom-style-inputs", /рамка/],
      ["dom-style-chips", /font-weight 300/],
      ["dom-style-cards", /рамка на карточке/],
      ["dom-style-cards", /разной высоты/],
      ["dom-health", /картинка не загрузилась/],
      ["dom-health", /контраст/],
      ["dom-health", /Не удалось загрузить список/],
      ["dom-favicon", /нет favicon/],
    ];
    for (const [ruleId, fact] of expected) assert.ok(has(ruleId, fact), `${ruleId} ${fact}`);
    assert.ok(res.issues.every((i) => i.contexts.length === 4));
    assert.ok(!fs.readdirSync(os.tmpdir()).some((d) => d.startsWith("kockers-audit-profile-")));
  });

  const one = { viewports: [{ width: 1440, height: 900 }], themes: ["dark" as const] };

  it("держит границы мерок Soft Minimal", async () => {
    const url = `${base}/bounds.html`;
    const [bare, soft] = await Promise.all([undefined, styleOf("kockers-soft-minimal")].map((style, i) => runAudit({ url, outDir: path.join(outRoot, `bounds-${i}`), ...one, style })));
    assert.deepEqual(bare.issues.filter((i) => /^dom-style-(?:buttons|inputs)$/.test(i.ruleId)).map((i) => i.selector).sort(), ["#b18", "#f19", "#f47", "#h37", "#h51"]);
    assert.deepEqual(soft.issues, bare.issues);
  });

  it("находит слой под текстом и возвращает страницу на место", async () => {
    const res = await runAudit({ url: `${base}/layers.html`, outDir: path.join(outRoot, "layers"), ...one, style: { id: "own", tokensJson: {} }, clicks: ["#open", "#item"] });
    const contrast = res.issues.filter((i) => /контраст/.test(i.fact));
    assert.deepEqual(contrast.map((i) => i.selector), ["#chat > p:nth-of-type(1)", "#lost > span", "#pale > span", "#hid > span", "#flat > span", "#bare > span"], JSON.stringify(contrast));
    assert.ok(!res.issues.some((i) => i.ruleId === "dom-step"));
    assert.ok(res.issues.some((i) => /меню=открыто страница=0 список=0/.test(i.fact)), JSON.stringify(res.issues));
  });

  it("берёт стиль проекта и флаг --style в CLI", async () => {
    const work = fs.mkdtempSync(path.join(outRoot, "cli-"));
    const localDir = path.join(work, "local");
    const app = path.join(work, "app");
    fs.mkdirSync(app);
    const env = { ...process.env, KOCKERS_CRAFT_LOCAL_DIR: localDir };
    const saved = process.env.KOCKERS_CRAFT_LOCAL_DIR;
    process.env.KOCKERS_CRAFT_LOCAL_DIR = localDir;
    try {
      upsertProject(REPO_ROOT, { id: "audit-app", name: "Audit App", scope: "local", designMode: "adopt-style", designStatus: "approved", styleId: "kockers-lacuna", platforms: ["web"], match: { dirName: "app" }, updated: "2026-12-28" });
    } finally {
      if (saved === undefined) delete process.env.KOCKERS_CRAFT_LOCAL_DIR;
      else process.env.KOCKERS_CRAFT_LOCAL_DIR = saved;
    }
    const cli = (...args: string[]) =>
      new Promise<{ out: string; err: string }>((resolve) => execFile(process.execPath, [path.join(REPO_ROOT, "dist", "cli.mjs"), "audit", `${base}/lacuna.html`, "--out", path.join(work, "shots"), ...args], { cwd: app, env }, (_, out, err) => resolve({ out, err })));
    const project = JSON.parse((await cli("--json")).out) as AuditResult;
    assert.equal(project.style?.id, "kockers-lacuna");
    assert.deepEqual(project.issues, []);
    assert.match((await cli("--style", "nope")).err, /Стиль "nope" не найден/);
  });

  const lacuna = (name: string, options: Partial<AuditOptions> = {}): Promise<AuditResult> =>
    runAudit({ url: `${base}/${name}.html`, outDir: path.join(outRoot, name), ...one, ...options });

  it("мерит страницу по её стилю и видит клавишу под текстом", async () => {
    const [own, soft] = await Promise.all([lacuna("lacuna", { style: styleOf("kockers-lacuna") }), lacuna("lacuna")]);
    assert.deepEqual(own.issues.map((i) => `${i.ruleId} ${i.selector} ${i.fact}`), []);
    assert.match(formatAuditReport(own), /Мерки взяты из стиля kockers-lacuna\. Не проверено: высота чипов/);
    for (const [ruleId, fact] of [["dom-fonts", /Kockers не подключён/], ["dom-native-controls", /<select>/], ["dom-style-buttons", /не капсула/], ["dom-style-inputs", /вместо капсулы/], ["dom-health", /контраст 1\.04/]] as const) {
      assert.ok(soft.issues.some((i) => i.ruleId === ruleId && fact.test(i.fact)), `без стиля: ${ruleId}`);
    }
    assert.equal(soft.style, undefined);
  });

  it("ловит отступления от мерок стиля", async () => {
    const res = await lacuna("lacuna-broken", { style: styleOf("kockers-lacuna") });
    const facts = res.issues.map((i) => `${i.ruleId} ${i.selector} ${i.fact}`);
    const expected = [
      /^dom-fonts html шрифт Rubik объявлен, но не загрузился/,
      /^dom-health #format .*контраст 1\.\d+:1/,
      /^dom-native-controls #native нативный <select>/,
      /^dom-overflow-y #cramped текст вылезает/,
      /^dom-style-buttons #pill радиус 999px вместо 8 px/,
      /^dom-style-buttons #tall высота 58 px/,
      /^dom-style-inputs #field высота поля 44 px вне 40\/48/,
      /^dom-style-inputs #field радиус 22px вместо 8 px/,
    ];
    for (const re of expected) assert.ok(facts.some((f) => re.test(f)), `${re}\n${facts.join("\n")}`);
    assert.equal(facts.length, expected.length, facts.join("\n"));
  });

  it("catches a stacked header, an outline favicon, a lost icon and a misaligned checkbox", async () => {
    const res = await audit("header");
    assert.deepEqual(res.issues.map((i) => i.ruleId).sort(), ["dom-choice-align", "dom-double-header", "dom-favicon", "dom-style-icons"]);
    assert.ok(res.issues.some((i) => /контурная иконка/.test(i.fact)));
    assert.ok(res.issues.some((i) => i.ruleId === "dom-choice-align" && /смещён от подписи/.test(i.fact)));
  });

  it("seed and clicks reach states with data and an open dialog", async () => {
    const url = `${base}/steps.html`;
    const one = { viewports: [{ width: 1440, height: 900 }], themes: ["dark" as const] };
    const bare = await runAudit({ url, outDir: path.join(outRoot, "steps-bare"), ...one, clicks: ["#item"] });
    assert.ok(bare.issues.some((i) => i.ruleId === "dom-step" && i.selector === "#item"));
    const res = await runAudit({ url, outDir: path.join(outRoot, "steps"), ...one, seed: `localStorage.setItem("items", '["Рюкзак"]')`, clicks: ["#item"] });
    const ids = res.issues.map((i) => i.ruleId);
    assert.ok(!ids.includes("dom-step"), JSON.stringify(res.issues));
    assert.ok(res.issues.some((i) => i.ruleId === "dom-step-overflow" && /шире окна/.test(i.fact)));
    assert.ok(res.issues.some((i) => i.ruleId === "dom-style-buttons" && /высота 64/.test(i.fact) && i.contexts.every((c) => c.includes("→ #item"))));
    assert.equal(res.screenshots.length, 2);
  });

  it("serves the page folder and hides everything else", async () => {
    const temp = fs.mkdtempSync(path.join(outRoot, "local-"));
    const site = path.join(temp, "site");
    fs.mkdirSync(site);
    fs.writeFileSync(path.join(temp, "secret.txt"), "secret");
    fs.writeFileSync(path.join(site, ".env"), "secret");
    fs.writeFileSync(path.join(site, "data.json"), '{"ok":true}');
    const secret = pathToFileURL(path.join(temp, "secret.txt")).href;
    fs.writeFileSync(
      path.join(site, "страница 1.html"),
      `<!doctype html><meta charset="utf-8"><title>t</title><body><script>
        const read = (u) => fetch(u).then((r) => r.ok ? r.text() : "").catch(() => "");
        (async () => {
          console.error("own=" + (await read("data.json")).includes("ok"));
          for (const u of ["/..%2Fsecret.txt", "/%2e%2e/secret.txt", "/..%5Csecret.txt", "/.env", "/ENV~1", ${JSON.stringify(secret)}]) console.error("leak=" + (await read(u)).includes("secret"));
        })();
      </script></body>`,
    );
    const res = await runAudit({ url: `${pathToFileURL(path.join(site, "страница 1.html")).href}?a=1`, outDir: path.join(temp, "shots"), viewports: [{ width: 800, height: 600 }], themes: ["dark"] });
    const facts = res.issues.map((i) => i.fact).join("\n");
    assert.match(facts, /own=true/);
    assert.match(facts, /leak=false/);
    assert.doesNotMatch(facts, /leak=true/);
    assert.match(res.url, /^file:/);
    await assert.rejects(runAudit({ url: pathToFileURL(path.join(site, "нет.html")).href }), /файл не найден/);
  });
});
