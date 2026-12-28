import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import vm from "node:vm";
import * as esbuild from "esbuild";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");

const NODE_ESM_BANNER =
  'import { createRequire as __kcCreateRequire } from "node:module"; const require = __kcCreateRequire(import.meta.url);';

function ensureDist() {
  fs.mkdirSync(DIST, { recursive: true });
}

async function buildIndex() {
  ensureDist();

  const bundled = await esbuild.build({
    entryPoints: [path.join(ROOT, "src", "core", "loader.ts")],
    bundle: true,
    write: false,
    format: "esm",
    platform: "node",
    target: "node20",
    banner: { js: NODE_ESM_BANNER },
  });

  const tmpFile = path.join(
    os.tmpdir(),
    `kc-loader-${process.pid}-${Date.now()}.mjs`,
  );
  try {
    fs.writeFileSync(tmpFile, bundled.outputFiles[0].text, "utf8");
    const mod = await import(pathToFileURL(tmpFile).href);
    const result = mod.loadKnowledge(ROOT, { strict: false });

    for (const warning of result.warnings) {
      console.warn(`[build:index] warning: ${warning.file}: ${warning.message}`);
    }

    if (result.errors.length > 0) {
      for (const err of result.errors) {
        console.error(`[build:index] error: ${err.file}: ${err.message}`);
      }
      throw new Error(`Валидация knowledge/ завершилась с ${result.errors.length} ошибками`);
    }

    const outPath = path.join(DIST, "index.json");
    const json = `${JSON.stringify(result.index, null, 2)}\n`;
    fs.writeFileSync(outPath, json, "utf8");
    const kb = (Buffer.byteLength(json, "utf8") / 1024).toFixed(1);
    console.log(
      `[build:index] wrote ${outPath} (${kb} KB, entries: ${result.index.counts.total}, styles: ${result.index.counts.styles})`,
    );
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
}

async function importTs(entryRel, label) {
  const bundled = await esbuild.build({
    entryPoints: [path.join(ROOT, entryRel)],
    bundle: true,
    write: false,
    format: "esm",
    platform: "node",
    target: "node20",
    banner: { js: NODE_ESM_BANNER },
  });
  const tmpFile = path.join(os.tmpdir(), `kc-${label}-${process.pid}-${Date.now()}.mjs`);
  fs.writeFileSync(tmpFile, bundled.outputFiles[0].text, "utf8");
  try {
    return await import(pathToFileURL(tmpFile).href);
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
}

async function buildTokens() {
  const mod = await importTs("src/core/kit-tokens.ts", "kit-tokens");
  for (const id of mod.buildStyleKits(ROOT)) {
    console.log(`[build:tokens] ${id}: kit/tokens.css, kit/tailwind.css, kit/react/Icon.tsx`);
  }
}

const bundledPackages = new Map();

function collectPackages(metafile) {
  for (const input of Object.keys(metafile.inputs)) {
    const match = /^(.*node_modules\/((?:@[^/]+\/)?[^/]+))\//.exec(input);
    if (match) bundledPackages.set(path.resolve(ROOT, match[1]), match[2]);
  }
}

function writeThirdPartyLicenses() {
  const sections = [...bundledPackages]
    .map(([dir, name]) => {
      const pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
      const file = fs.readdirSync(dir).find((f) => /^licen[cs]e(?:\.|-|$)/i.test(f));
      if (!file) throw new Error(`[build:licenses] у пакета ${name} нет файла лицензии`);
      const text = fs.readFileSync(path.join(dir, file), "utf8").replace(/\r\n/g, "\n").trim();
      return `${name} ${pkg.version} (${pkg.license})\n\n${text}`;
    })
    .sort();
  const assets = fs.readFileSync(path.join(__dirname, "asset-licenses.txt"), "utf8").trim();
  const rule = `\n\n${"=".repeat(80)}\n\n`;
  const intro = "Kockers Craft распространяется по лицензии MIT (файл LICENSE).\nНиже — лицензии сторонних библиотек из dist/, а также иконок и шрифтов из knowledge/ и dist/app.html.";
  fs.writeFileSync(path.join(ROOT, "THIRD_PARTY_LICENSES"), `${[intro, ...sections, assets].join(rule)}\n`, "utf8");
  console.log(`[build:licenses] пакетов: ${sections.length}`);
}

async function buildNodeBundle(entryRel, outName, options = {}) {
  ensureDist();

  const outPath = path.join(DIST, outName);
  const result = await esbuild.build({
    entryPoints: [path.join(ROOT, entryRel)],
    absWorkingDir: ROOT,
    metafile: true,
    bundle: true,
    outfile: outPath,
    platform: "node",
    format: "esm",
    target: "node20",
    minify: false,
    banner: {
      js: NODE_ESM_BANNER,
    },
  });

  collectPackages(result.metafile);

  if (options.shebang) {
    let text = fs.readFileSync(outPath, "utf8");
    text = text.replace(/^(?:#![^\n]*\r?\n)+/, "");
    text = `#!/usr/bin/env node\n${text}`;
    fs.writeFileSync(outPath, text, "utf8");
    if (process.platform !== "win32") {
      fs.chmodSync(outPath, 0o755);
    }
  }

  const stat = fs.statSync(outPath);
  const kb = (stat.size / 1024).toFixed(1);
  console.log(`[build:${options.label || outName}] wrote ${outPath} (${kb} KB)`);
}

async function buildServer() {
  await buildNodeBundle("src/server.ts", "server.mjs", { label: "server" });
}

async function buildCli() {
  await buildNodeBundle("src/cli.ts", "cli.mjs", {
    label: "cli",
    shebang: true,
  });
}

async function buildHook() {
  await buildNodeBundle("src/hook.ts", "hook.mjs", { label: "hook" });
}

function readKitGalleries() {
  const stylesRoot = path.join(ROOT, "knowledge", "styles");
  if (!fs.existsSync(stylesRoot)) return [];
  const styleDirs = fs
    .readdirSync(stylesRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort((a, b) => {
      if (a === "kockers-soft-minimal") return -1;
      if (b === "kockers-soft-minimal") return 1;
      return a.localeCompare(b);
    });

  const galleries = [];
  for (const styleId of styleDirs) {
    const styleDir = path.join(stylesRoot, styleId);
    const kitDir = path.join(styleDir, "kit");
    const required = ["registry.json", "tokens.css", "kockers.css", "kockers.js"];
    if (!required.every((f) => fs.existsSync(path.join(kitDir, f)))) continue;
    const read = (rel) => fs.readFileSync(path.join(kitDir, rel), "utf8");
    const registry = JSON.parse(read("registry.json"));
    const styleMetaPath = path.join(styleDir, "style.json");
    const styleMeta = fs.existsSync(styleMetaPath)
      ? JSON.parse(fs.readFileSync(styleMetaPath, "utf8"))
      : {};
    const tokensPath = path.join(styleDir, "tokens.json");
    const tokensData = fs.existsSync(tokensPath)
      ? JSON.parse(fs.readFileSync(tokensPath, "utf8"))
      : {};
    const tiers = Array.isArray(tokensData?.tiers?.items)
      ? tokensData.tiers.items.map((t) => ({ id: t.id, name: t.name, range: t.range ?? "" }))
      : [];
    galleries.push({
      style: styleId,
      title: styleMeta.name ?? styleId,
      css: registry.core.files.filter((f) => f.endsWith(".css") && f !== "tailwind.css").map(read).join("\n").replaceAll('url("fonts/', 'url("/fonts/'),
      js: registry.core.files.filter((f) => f.endsWith(".js")).map(read).join("\n"),
      scene: fs.existsSync(path.join(kitDir, "scene.html")) ? read("scene.html") : "",
      tiers,
      stack: registry.components.some((c) => c.react) ? "react" : "html",
      components: registry.components
        .filter((c) => c.html)
        .map((c) => ({ name: c.name, title: c.title, html: read(c.html), usage: c.usage ?? "" })),
    });
  }
  return galleries;
}

async function buildUi() {
  const mainTsPath = path.join(ROOT, "ui", "main.ts");
  const stylesCssPath = path.join(ROOT, "ui", "styles.css");
  const indexHtmlPath = path.join(ROOT, "ui", "index.html");

  if (!fs.existsSync(mainTsPath)) {
    console.warn("[build:ui] ui/main.ts не найден — сборка app.html пропущена");
    return;
  }

  ensureDist();

  const bundled = await esbuild.build({
    entryPoints: [mainTsPath],
    absWorkingDir: ROOT,
    metafile: true,
    bundle: true,
    write: false,
    format: "iife",
    target: "es2022",
    platform: "browser",
    minify: true,
    legalComments: "none",
    define: { __KOCKERS_KITS__: JSON.stringify(readKitGalleries()) },
  });

  collectPackages(bundled.metafile);

  const jsCode = bundled.outputFiles[0].text.replace(/<\/script>/gi, "<\\/script>");
  const cssCode = fs.existsSync(stylesCssPath)
    ? fs.readFileSync(stylesCssPath, "utf8")
    : "";
  const templateHtml = fs.readFileSync(indexHtmlPath, "utf8");

  const finalHtml = templateHtml
    .replace("<!-- INLINE_STYLES -->", () => `<style>\n${cssCode}\n</style>`)
    .replace("<!-- INLINE_SCRIPT -->", () => `<script>\n${jsCode}\n</script>`);

  if (finalHtml.includes("<!-- INLINE_")) {
    throw new Error("[build:ui] Обнаружен незаменённый INLINE-плейсхолдер в dist/app.html");
  }

  const scriptMatch = finalHtml.match(/<script>\n([\s\S]*?)\n<\/script>/);
  if (!scriptMatch || !scriptMatch[1]) {
    throw new Error("[build:ui] Отсутствует встроенный блок <script> в dist/app.html");
  }
  new vm.Script(scriptMatch[1], { filename: "dist/app.html#inline-script" });

  const outPath = path.join(DIST, "app.html");
  fs.writeFileSync(outPath, finalHtml, "utf8");
  const kb = (Buffer.byteLength(finalHtml, "utf8") / 1024).toFixed(1);
  console.log(`[build:ui] wrote ${outPath} (${kb} KB)`);
}

async function buildAgentation() {
  const entry = path.join(ROOT, "ui", "agentation-dev.tsx");
  if (!fs.existsSync(entry)) {
    throw new Error("[build:agentation] ui/agentation-dev.tsx не найден");
  }
  const tmpDir = path.join(ROOT, ".tmp");
  fs.mkdirSync(tmpDir, { recursive: true });
  const outPath = path.join(tmpDir, "agentation-overlay.js");
  await esbuild.build({
    entryPoints: [entry],
    bundle: true,
    outfile: outPath,
    format: "iife",
    target: "es2022",
    platform: "browser",
    minify: true,
    legalComments: "none",
    define: {
      "process.env.NODE_ENV": '"development"',
    },
  });
  const stat = fs.statSync(outPath);
  const kb = (stat.size / 1024).toFixed(1);
  console.log(`[build:agentation] wrote ${outPath} (${kb} KB)`);
}

const target = process.argv[2] ?? "all";

if (target === "tokens") {
  await buildTokens();
} else if (target === "index") {
  await buildIndex();
} else if (target === "server") {
  await buildServer();
} else if (target === "cli") {
  await buildCli();
} else if (target === "hook") {
  await buildHook();
} else if (target === "ui") {
  await buildUi();
} else if (target === "agentation") {
  await buildAgentation();
} else if (target === "all") {
  await buildTokens();
  await buildIndex();
  await buildServer();
  await buildCli();
  await buildHook();
  await buildUi();
  writeThirdPartyLicenses();
} else {
  console.error(`Неизвестная цель сборки: ${target}`);
  process.exit(1);
}
