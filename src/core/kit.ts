import fs from "node:fs";
import path from "node:path";
import { KIT_ACCENTS, renderKitCss, withAccent, type KitAccent, type KitTokens } from "./kit-tokens.js";

export type KitStack = "html" | "react";

export interface KitComponent {
  name: string;
  title: string;
  docs?: string;
  html?: string;
  react?: { files: string[]; registryDeps: string[]; peerDependencies: string[] };
  usage: string;
}

export interface KitRegistry {
  style: string;
  core: { files: string[]; html: string[]; react: string[]; tailwind: string[] };
  components: KitComponent[];
}

export interface KitFileResult {
  path: string;
  status: "written" | "skipped";
}

const STYLE_ID_RE = /^[a-z0-9][a-z0-9-]*$/;

function kitRoot(rootDir: string, styleId: string): string {
  if (!STYLE_ID_RE.test(styleId)) throw new Error(`Некорректный id стиля: "${styleId}".`);
  const dir = path.join(rootDir, "knowledge", "styles", styleId, "kit");
  if (!fs.existsSync(path.join(dir, "registry.json"))) {
    throw new Error(`У стиля "${styleId}" нет готового набора kit/registry.json.`);
  }
  return dir;
}

function insideOf(base: string, rel: string): string {
  const abs = path.resolve(base, rel);
  const relBack = path.relative(base, abs);
  if (relBack.startsWith("..") || path.isAbsolute(relBack)) {
    throw new Error(`Путь "${rel}" выходит за пределы "${base}".`);
  }
  return abs;
}

export function loadKitRegistry(rootDir: string, styleId: string): KitRegistry {
  return JSON.parse(fs.readFileSync(path.join(kitRoot(rootDir, styleId), "registry.json"), "utf8")) as KitRegistry;
}

export function listKitStyles(rootDir: string): string[] {
  const stylesDir = path.join(rootDir, "knowledge", "styles");
  if (!fs.existsSync(stylesDir)) return [];
  return fs.readdirSync(stylesDir).filter((id) => fs.existsSync(path.join(stylesDir, id, "kit", "registry.json"))).sort();
}

export function listKitComponents(rootDir: string, styleId: string) {
  return loadKitRegistry(rootDir, styleId).components.map((c) => ({
    name: c.name,
    title: c.title,
    stacks: [c.html ? "html" : null, c.react ? "react" : null].filter((s): s is KitStack => s !== null),
    peerDependencies: c.react?.peerDependencies ?? [],
  }));
}

function resolveComponents(registry: KitRegistry, names: string[], stack: KitStack): KitComponent[] {
  const byName = new Map(registry.components.map((c) => [c.name.toLowerCase(), c]));
  const ordered: KitComponent[] = [];
  const seen = new Set<string>();
  const visit = (raw: string, requestedBy?: string) => {
    const name = raw.trim().toLowerCase();
    const comp = byName.get(name);
    if (!comp) {
      const known = registry.components.map((c) => c.name).join(", ");
      throw new Error(`Компонент "${raw}" не найден${requestedBy ? ` (нужен для ${requestedBy})` : ""}. Доступны: ${known}.`);
    }
    if (seen.has(comp.name)) return;
    seen.add(comp.name);
    if (stack === "react") {
      if (!comp.react) throw new Error(`У компонента "${comp.name}" нет React-версии, возьми --stack html.`);
      for (const dep of comp.react.registryDeps) visit(dep, comp.name);
    } else if (!comp.html) {
      throw new Error(`У компонента "${comp.name}" нет HTML-сниппета, возьми --stack react.`);
    }
    ordered.push(comp);
  };
  for (const n of names) visit(n);
  return ordered;
}

function componentFiles(comp: KitComponent, stack: KitStack): string[] {
  return stack === "react" ? (comp.react?.files ?? []) : comp.html ? [comp.html] : [];
}

export function getKitComponent(rootDir: string, styleId: string, name: string, stack: KitStack) {
  const base = kitRoot(rootDir, styleId);
  const registry = loadKitRegistry(rootDir, styleId);
  const [comp] = resolveComponents(registry, [name], stack).slice(-1);
  const read = (rel: string) => ({ path: rel, content: fs.readFileSync(insideOf(base, rel), "utf8") });
  return {
    name: comp.name,
    title: comp.title,
    stack,
    usage: comp.usage,
    registryDeps: comp.react?.registryDeps ?? [],
    peerDependencies: comp.react?.peerDependencies ?? [],
    files: componentFiles(comp, stack).map(read),
    docs: comp.docs ? read(comp.docs).content : undefined,
  };
}

function writeFile(target: string, content: string | Buffer, force: boolean, results: KitFileResult[], cwd: string): void {
  const rel = path.relative(cwd, target).split(path.sep).join("/");
  if (fs.existsSync(target) && !force) {
    results.push({ path: rel, status: "skipped" });
    return;
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content);
  results.push({ path: rel, status: "written" });
}

function importDir(cwd: string, abs: string): string {
  const rel = path.relative(cwd, abs).split(path.sep).join("/");
  return rel.startsWith(".") ? rel : `./${rel}`;
}

export interface KitInitOptions {
  style: string;
  stack: KitStack;
  cwd: string;
  dir?: string;
  accent?: string;
  icons?: boolean;
  force?: boolean;
}

export function initKit(rootDir: string, opts: KitInitOptions) {
  const base = kitRoot(rootDir, opts.style);
  const registry = loadKitRegistry(rootDir, opts.style);
  if (opts.accent !== undefined && !(KIT_ACCENTS as readonly string[]).includes(opts.accent)) {
    throw new Error(`Неизвестный акцент "${opts.accent}". Доступны: ${KIT_ACCENTS.join(", ")}.`);
  }
  const target = insideOf(opts.cwd, opts.dir ?? (opts.stack === "react" ? "src/kockers" : "kockers"));
  const results: KitFileResult[] = [];
  for (const rel of registry.core.files) {
    let content: string | Buffer = fs.readFileSync(insideOf(base, rel));
    if (rel === "tokens.css" && opts.accent) {
      const tokens = JSON.parse(fs.readFileSync(path.join(base, "..", "tokens.json"), "utf8")) as KitTokens;
      content = renderKitCss(withAccent(tokens, opts.accent as KitAccent)).tokensCss;
    }
    writeFile(insideOf(target, rel), content, Boolean(opts.force), results, opts.cwd);
  }
  if (opts.icons) {
    const iconsDir = path.join(base, "icons");
    for (const f of fs.readdirSync(iconsDir).filter((n) => n.endsWith(".svg"))) {
      writeFile(insideOf(target, `icons/${f}`), fs.readFileSync(path.join(iconsDir, f)), Boolean(opts.force), results, opts.cwd);
    }
  }
  const dir = importDir(opts.cwd, target);
  const fill = (lines: string[]) => lines.map((l) => l.replaceAll("{dir}", dir));
  return {
    style: opts.style,
    stack: opts.stack,
    dir,
    accent: opts.accent ?? null,
    files: results,
    imports: fill(opts.stack === "react" ? registry.core.react : registry.core.html),
    tailwind: fill(registry.core.tailwind),
  };
}

export interface KitAddOptions {
  style: string;
  stack: KitStack;
  names: string[];
  cwd: string;
  dir?: string;
  force?: boolean;
}

export function addKitComponents(rootDir: string, opts: KitAddOptions) {
  if (opts.names.length === 0) throw new Error("Укажи хотя бы один компонент.");
  const base = kitRoot(rootDir, opts.style);
  const registry = loadKitRegistry(rootDir, opts.style);
  const comps = resolveComponents(registry, opts.names, opts.stack);
  const target = insideOf(opts.cwd, opts.dir ?? (opts.stack === "react" ? "src/components/ui" : "kockers/components"));
  const results: KitFileResult[] = [];
  const done = new Set<string>();
  for (const comp of comps) {
    for (const rel of componentFiles(comp, opts.stack)) {
      if (done.has(rel)) continue;
      done.add(rel);
      writeFile(insideOf(target, path.basename(rel)), fs.readFileSync(insideOf(base, rel)), Boolean(opts.force), results, opts.cwd);
    }
  }
  const requested = new Set(opts.names.map((n) => n.trim().toLowerCase()));
  return {
    style: opts.style,
    stack: opts.stack,
    dir: importDir(opts.cwd, target),
    components: comps.map((c) => c.name),
    files: results,
    peerDependencies: [...new Set(comps.flatMap((c) => c.react?.peerDependencies ?? []))],
    usage: comps.filter((c) => requested.has(c.name)).map((c) => ({ name: c.name, usage: c.usage })),
  };
}
