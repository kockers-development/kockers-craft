import fs from "node:fs";
import path from "node:path";
import { KIT_ACCENTS, renderKitCss, withAccent, type KitAccent, type KitTokens } from "./kit-tokens.js";

export type KitStack = "html" | "react" | "android-compose";

export const KIT_STACKS: readonly KitStack[] = ["html", "react", "android-compose"];

const PACKAGE_RE = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)*$/;
const DEFAULT_PACKAGE = "ui.kockers";

export interface KitComponent {
  name: string;
  title: string;
  docs?: string;
  html?: string;
  react?: { files: string[]; registryDeps: string[]; peerDependencies: string[] };
  compose?: { files: string[]; registryDeps: string[]; usage: string };
  usage: string;
}

export interface KitRegistry {
  style: string;
  core: { files: string[]; html: string[]; react: string[]; tailwind: string[]; compose?: { files: string[]; setup: string[] } };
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
    stacks: KIT_STACKS.filter((s) => componentFiles(c, s).length > 0),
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
    if (componentFiles(comp, stack).length === 0) {
      const other = KIT_STACKS.filter((s) => componentFiles(comp, s).length > 0).join(" или ");
      throw new Error(`У компонента "${comp.name}" нет версии для ${stack}${other ? `, возьми --stack ${other}` : ""}.`);
    }
    const deps = stack === "react" ? comp.react?.registryDeps : stack === "android-compose" ? comp.compose?.registryDeps : [];
    for (const dep of deps ?? []) visit(dep, comp.name);
    ordered.push(comp);
  };
  for (const n of names) visit(n);
  return ordered;
}

function componentFiles(comp: KitComponent, stack: KitStack): string[] {
  if (stack === "react") return comp.react?.files ?? [];
  if (stack === "android-compose") return comp.compose?.files ?? [];
  return comp.html ? [comp.html] : [];
}

function composePackage(pkg: string | undefined): string {
  const value = pkg?.trim() || DEFAULT_PACKAGE;
  if (!PACKAGE_RE.test(value)) throw new Error(`Некорректный пакет Kotlin: "${value}" (например, com.example.app.ui.kockers).`);
  return value;
}

function composeDir(pkg: string): string {
  return `app/src/main/java/${pkg.replaceAll(".", "/")}`;
}

function readKitFile(abs: string, pkg: string | null): string | Buffer {
  return pkg === null ? fs.readFileSync(abs) : fs.readFileSync(abs, "utf8").replaceAll("__PACKAGE__", pkg);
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
    usage: usageOf(base, comp, stack),
    registryDeps: (stack === "android-compose" ? comp.compose?.registryDeps : comp.react?.registryDeps) ?? [],
    peerDependencies: stack === "react" ? (comp.react?.peerDependencies ?? []) : [],
    files: componentFiles(comp, stack).map(read),
    docs: comp.docs ? read(comp.docs).content : undefined,
  };
}

function usageOf(base: string, comp: KitComponent, stack: KitStack): string {
  if (stack === "android-compose") return comp.compose?.usage ?? comp.usage;
  return stack === "html" && comp.html ? fs.readFileSync(insideOf(base, comp.html), "utf8").trim() : comp.usage;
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
  package?: string;
}

export function initKit(rootDir: string, opts: KitInitOptions) {
  const base = kitRoot(rootDir, opts.style);
  const registry = loadKitRegistry(rootDir, opts.style);
  if (opts.accent !== undefined && !(KIT_ACCENTS as readonly string[]).includes(opts.accent)) {
    throw new Error(`Неизвестный акцент "${opts.accent}". Доступны: ${KIT_ACCENTS.join(", ")}.`);
  }
  if (opts.stack === "android-compose") return initComposeKit(base, registry, opts);
  if (registry.core.files.length === 0) {
    throw new Error(`У стиля "${opts.style}" нет веб-набора, возьми --stack android-compose.`);
  }
  const iconsDir = path.join(base, "icons");
  if (opts.icons && !fs.existsSync(iconsDir)) throw new Error(`У стиля "${opts.style}" нет отдельных файлов иконок, убери --icons.`);
  const target = insideOf(opts.cwd, opts.dir ?? (opts.stack === "react" ? "src/kockers" : "kockers"));
  const results: KitFileResult[] = [];
  for (const rel of registry.core.files) {
    let content: string | Buffer = fs.readFileSync(insideOf(base, rel));
    if (rel === "tokens.css" && opts.accent) {
      const tokens = JSON.parse(fs.readFileSync(path.join(base, "..", "tokens.json"), "utf8")) as KitTokens;
      if (!tokens.color.tokens.some((t) => t.name === `acc-${opts.accent}`)) throw new Error(`У стиля "${opts.style}" один акцент, --accent для него не задаётся.`);
      content = renderKitCss(withAccent(tokens, opts.accent as KitAccent)).tokensCss;
    }
    writeFile(insideOf(target, rel), content, Boolean(opts.force), results, opts.cwd);
  }
  if (opts.icons) {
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

function initComposeKit(base: string, registry: KitRegistry, opts: KitInitOptions) {
  const core = registry.core.compose;
  if (!core) throw new Error(`У стиля "${opts.style}" нет набора для android-compose.`);
  if (opts.accent !== undefined) throw new Error("Акцент для android-compose задаётся в Tokens.kt после init.");
  const pkg = composePackage(opts.package);
  const target = insideOf(opts.cwd, opts.dir ?? composeDir(pkg));
  const results: KitFileResult[] = [];
  for (const rel of core.files) {
    writeFile(insideOf(target, path.basename(rel)), readKitFile(insideOf(base, rel), pkg), Boolean(opts.force), results, opts.cwd);
  }
  return {
    style: opts.style,
    stack: opts.stack,
    dir: importDir(opts.cwd, target),
    package: pkg,
    accent: null,
    files: results,
    imports: core.setup.map((l) => l.replaceAll("{package}", pkg)),
    tailwind: [] as string[],
  };
}

export interface KitAddOptions {
  style: string;
  stack: KitStack;
  names: string[];
  cwd: string;
  dir?: string;
  force?: boolean;
  package?: string;
}

export function addKitComponents(rootDir: string, opts: KitAddOptions) {
  if (opts.names.length === 0) throw new Error("Укажи хотя бы один компонент.");
  const base = kitRoot(rootDir, opts.style);
  const registry = loadKitRegistry(rootDir, opts.style);
  const comps = resolveComponents(registry, opts.names, opts.stack);
  const compose = opts.stack === "android-compose";
  const pkg = compose ? composePackage(opts.package) : null;
  const defaultDir = pkg !== null ? composeDir(pkg) : opts.stack === "react" ? "src/components/ui" : "kockers/components";
  const target = insideOf(opts.cwd, opts.dir ?? defaultDir);
  const results: KitFileResult[] = [];
  const done = new Set<string>();
  for (const comp of comps) {
    for (const rel of componentFiles(comp, opts.stack)) {
      if (done.has(rel)) continue;
      done.add(rel);
      writeFile(insideOf(target, path.basename(rel)), readKitFile(insideOf(base, rel), pkg), Boolean(opts.force), results, opts.cwd);
    }
  }
  const requested = new Set(opts.names.map((n) => n.trim().toLowerCase()));
  return {
    style: opts.style,
    stack: opts.stack,
    dir: importDir(opts.cwd, target),
    components: comps.map((c) => c.name),
    files: results,
    peerDependencies: compose ? [] : [...new Set(comps.flatMap((c) => c.react?.peerDependencies ?? []))],
    usage: comps
      .filter((c) => requested.has(c.name))
      .map((c) => ({ name: c.name, usage: usageOf(base, c, opts.stack) })),
  };
}
