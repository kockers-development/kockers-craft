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

async function buildNodeBundle(entryRel, outName, options = {}) {
  ensureDist();

  const outPath = path.join(DIST, outName);
  await esbuild.build({
    entryPoints: [path.join(ROOT, entryRel)],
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

const GALLERY_STYLE = "kockers-soft-minimal";

function readKitGallery() {
  const kitDir = path.join(ROOT, "knowledge", "styles", GALLERY_STYLE, "kit");
  const read = (rel) => fs.readFileSync(path.join(kitDir, rel), "utf8");
  const registry = JSON.parse(read("registry.json"));
  return {
    style: GALLERY_STYLE,
    css: `${read("tokens.css").replaceAll('url("fonts/', 'url("/fonts/')}\n${read("kockers.css")}`,
    js: read("kockers.js"),
    components: registry.components
      .filter((c) => c.html)
      .map((c) => ({ name: c.name, title: c.title, html: read(c.html), usage: c.usage ?? "" })),
  };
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
    bundle: true,
    write: false,
    format: "iife",
    target: "es2022",
    platform: "browser",
    minify: true,
    legalComments: "none",
    define: { __KOCKERS_KIT__: JSON.stringify(readKitGallery()) },
  });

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
} else {
  console.error(`Неизвестная цель сборки: ${target}`);
  process.exit(1);
}
