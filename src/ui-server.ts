import { execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  checkCommitMessage,
  checkContent,
  summarizeIssues,
} from "./core/checker.js";
import {
  KnowledgeValidationError,
  STYLE_ID_RE,
  loadIndexFromDiskOrDist,
  loadKnowledge,
  resolveRootDir,
} from "./core/loader.js";
import {
  LOCAL_PROJECTS_HINT,
  type ProjectUpsertInput,
  blocksAiAttribution,
  deleteProject,
  loadAllProjects,
  upsertProject,
} from "./core/projects.js";
import type { CheckIssue, KnowledgeIndex, ProjectScope } from "./core/types.js";
import {
  type EntryUpsertInput,
  type StyleUpsertInput,
  deleteEntry,
  rebuildDistIndexIfExists,
  upsertEntry,
  upsertStyle,
} from "./core/writer.js";

const DEFAULT_PORT = 4177;
const MAX_BODY_BYTES = 2 * 1024 * 1024;
const SAFE_FONT_NAME_RE = /^[A-Za-z0-9._-]+\.woff2$/;
const ALLOWED_LOCAL_HOSTS = new Set(["127.0.0.1", "localhost"]);
const BOOK_ROUTE_RE = /^\/books\/([^/]+)(\/.*)?$/;
const COVER_ROUTE_RE = /^\/styles\/([^/]+)\/cover\.webp$/;
const BOOK_CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml; charset=utf-8",
  ".woff2": "font/woff2",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".mp4": "video/mp4",
};

function resolveFontFile(rootDir: string, fontName: string): string | null {
  const direct = path.join(rootDir, "assets", "fonts", fontName);
  if (fs.existsSync(direct)) return direct;
  const stylesDir = path.join(rootDir, "knowledge", "styles");
  if (!fs.existsSync(stylesDir)) return null;
  for (const entry of fs.readdirSync(stylesDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const candidate = path.join(stylesDir, entry.name, "kit", "fonts", fontName);
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function resolveInsideDir(baseDir: string, relPath: string): string | null {
  const abs = path.resolve(baseDir, `./${relPath}`);
  return abs.startsWith(path.resolve(baseDir) + path.sep) ? abs : null;
}

function resolveBookFile(styleDir: string, rawPath: string): string | null {
  const rel = decodeURIComponent(rawPath).replace(/^\/+/, "");
  if (rel.startsWith("kit/")) return resolveInsideDir(path.join(styleDir, "kit"), rel.slice("kit/".length));
  return resolveInsideDir(path.join(styleDir, "book"), !rel || rel.endsWith("/") ? `${rel}index.html` : rel);
}

function withAgentation(html: string): string {
  const end = html.lastIndexOf("</body>");
  return end < 0 ? html : `${html.slice(0, end)}<script src="/__dev/agentation.js"></script>${html.slice(end)}`;
}

function sendBookFile(res: http.ServerResponse, filePath: string | null, agentation = false): void {
  const contentType = filePath ? BOOK_CONTENT_TYPES[path.extname(filePath).toLowerCase()] : undefined;
  if (!filePath || !contentType || !fs.statSync(filePath, { throwIfNoEntry: false })?.isFile()) {
    sendError(res, 404, "Файл стиля не найден");
    return;
  }
  res.writeHead(200, {
    "Content-Type": contentType,
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "frame-ancestors 'self'",
    "X-Frame-Options": "SAMEORIGIN",
  });
  const body = fs.readFileSync(filePath);
  res.end(agentation && contentType.startsWith("text/html") ? withAgentation(body.toString("utf8")) : body);
}

class HttpError extends Error {
  constructor(
    readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export interface UiServerOptions {
  rootDir?: string;
  port?: number;
  strictPort?: boolean;
  agentation?: boolean;
}

export interface StartedUiServer {
  server: http.Server;
  port: number;
  url: string;
  rootDir: string;
  close: () => Promise<void>;
}

function sendJson(
  res: http.ServerResponse,
  statusCode: number,
  payload: unknown,
): void {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(body);
}

function sendError(
  res: http.ServerResponse,
  statusCode: number,
  message: string,
  details?: unknown,
): void {
  sendJson(res, statusCode, {
    ok: false,
    error: message,
    ...(details !== undefined ? { details } : {}),
  });
}

function resolveBoundPort(
  req: http.IncomingMessage,
  getBoundPort?: () => number | undefined,
): number | undefined {
  const fromProvider = getBoundPort?.();
  if (typeof fromProvider === "number" && fromProvider > 0) {
    return fromProvider;
  }
  const localPort = req.socket?.localPort;
  return typeof localPort === "number" && localPort > 0 ? localPort : undefined;
}

function isHostAllowed(req: http.IncomingMessage, boundPort?: number): boolean {
  const rawHost = req.headers.host;
  if (!rawHost || Array.isArray(rawHost)) return false;
  const trimmed = rawHost.trim().toLowerCase();
  if (!trimmed || /[\s/@\\]/.test(trimmed)) return false;
  try {
    const parsed = new URL(`http://${trimmed}`);
    if (
      parsed.username ||
      parsed.password ||
      parsed.pathname !== "/" ||
      parsed.search ||
      parsed.hash
    ) {
      return false;
    }
    if (!ALLOWED_LOCAL_HOSTS.has(parsed.hostname.toLowerCase())) {
      return false;
    }
    if (boundPort && boundPort > 0) {
      const effectivePort = parsed.port || "80";
      if (effectivePort !== String(boundPort)) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

function isOriginAllowed(req: http.IncomingMessage, boundPort?: number): boolean {
  for (const headerName of ["origin", "referer"] as const) {
    const raw = req.headers[headerName];
    if (!raw) continue;
    if (Array.isArray(raw)) return false;
    const val = raw.trim();
    if (!val || val === "null") return false;
    try {
      const parsed = new URL(val);
      if (parsed.protocol !== "http:") return false;
      if (parsed.username || parsed.password) return false;
      if (!ALLOWED_LOCAL_HOSTS.has(parsed.hostname.toLowerCase())) {
        return false;
      }
      if (boundPort && boundPort > 0) {
        const effectivePort = parsed.port || "80";
        if (effectivePort !== String(boundPort)) {
          return false;
        }
      }
    } catch {
      return false;
    }
  }
  return true;
}

async function readJsonBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  const rawContentType = req.headers["content-type"];
  const contentType = (
    Array.isArray(rawContentType) ? rawContentType[0] : rawContentType ?? ""
  ).toLowerCase();
  const mediaType = contentType.split(";")[0]?.trim() ?? "";
  if (mediaType !== "application/json") {
    throw new HttpError(415, "Ожидается Content-Type: application/json");
  }

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;

    req.on("data", (chunk: Buffer) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error("Превышен допустимый размер тела запроса (2 МБ)"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      const text = Buffer.concat(chunks).toString("utf8").trim();
      if (!text) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(text);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          reject(new Error("Ожидается JSON-объект"));
          return;
        }
        resolve(parsed as Record<string, unknown>);
      } catch {
        reject(new Error("Некорректный JSON в теле запроса"));
      }
    });

    req.on("error", (err) => {
      reject(err);
    });
  });
}

function getGitStatus(rootDir: string): {
  isGitRepo: boolean;
  branch: string;
  files: Array<{ status: string; path: string }>;
  clean: boolean;
} {
  try {
    const inside = execFileSync("git", ["-C", rootDir, "rev-parse", "--is-inside-work-tree"], {
      encoding: "utf8",
      timeout: 3000,
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (inside !== "true") {
      return { isGitRepo: false, branch: "", files: [], clean: true };
    }
    let branch = "main";
    try {
      branch = execFileSync("git", ["-C", rootDir, "rev-parse", "--abbrev-ref", "HEAD"], {
        encoding: "utf8",
        timeout: 3000,
        stdio: ["ignore", "pipe", "ignore"],
      }).trim() || "HEAD";
    } catch {
    }
    const rawStatus = execFileSync("git", ["-C", rootDir, "status", "--porcelain"], {
      encoding: "utf8",
      timeout: 4000,
      stdio: ["ignore", "pipe", "ignore"],
    });
    const files = rawStatus
      .split(/\r?\n/)
      .filter((line) => line.length >= 4)
      .map((line) => ({
        status: line.slice(0, 2).trim() || "?",
        path: line.slice(3).trim(),
      }));
    return {
      isGitRepo: true,
      branch,
      files,
      clean: files.length === 0,
    };
  } catch {
    return { isGitRepo: false, branch: "", files: [], clean: true };
  }
}

function withMergedProjects(rootDir: string, baseIndex: KnowledgeIndex): KnowledgeIndex {
  const projects = loadAllProjects(rootDir);
  return {
    ...baseIndex,
    projects,
    counts: {
      ...baseIndex.counts,
      projects: projects.length,
    },
  };
}

function loadMergedUiIndex(rootDir: string): { writable: boolean; index: KnowledgeIndex } {
  const writable = fs.existsSync(path.join(rootDir, "knowledge"));
  const rawIndex = writable
    ? loadKnowledge(rootDir, { strict: false }).index
    : loadIndexFromDiskOrDist(rootDir);
  return {
    writable,
    index: withMergedProjects(rootDir, rawIndex),
  };
}

export function createUiRequestHandler(
  rootDir: string,
  getBoundPort?: () => number | undefined,
  options: { agentation?: boolean } = {},
): http.RequestListener {
  const agentationEnabled =
    Boolean(options.agentation) || process.env.KOCKERS_CRAFT_AGENTATION === "1";
  const agentationBundlePath = path.join(rootDir, ".tmp", "agentation-overlay.js");
  return async (req, res) => {
    const boundPort = resolveBoundPort(req, getBoundPort);
    if (!isHostAllowed(req, boundPort)) {
      sendError(res, 403, "Запрос отклонён: неразрешённый заголовок Host");
      return;
    }

    const method = (req.method ?? "GET").toUpperCase();
    const parsedUrl = new URL(req.url ?? "/", "http://127.0.0.1");
    const pathname = parsedUrl.pathname;

    if (method === "POST" || method === "PUT" || method === "DELETE" || method === "PATCH") {
      if (!isOriginAllowed(req, boundPort)) {
        sendError(res, 403, "Запрос отклонён: неразрешённый Origin/Referer");
        return;
      }
    }

    try {
      if (method === "GET" && (pathname === "/" || pathname === "/index.html")) {
        const htmlPath = path.join(rootDir, "dist", "app.html");
        if (!fs.existsSync(htmlPath)) {
          res.writeHead(503, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
          res.end(
            "<!doctype html><meta charset=\"utf-8\"><title>Kockers Craft</title><body><h1>UI не собран</h1><p>Запусти <code>pnpm run build:ui</code> в корне репозитория.</p></body>",
          );
          return;
        }
        let html = fs.readFileSync(htmlPath, "utf8");
        if (agentationEnabled && fs.existsSync(agentationBundlePath)) {
          html = withAgentation(html);
        }
        res.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
          "Content-Security-Policy": "frame-ancestors 'none'",
          "X-Frame-Options": "DENY",
        });
        res.end(html);
        return;
      }

      if (method === "GET" && pathname === "/__dev/agentation.js") {
        if (!agentationEnabled || !fs.existsSync(agentationBundlePath)) {
          sendError(res, 404, "Agentation dev-оверлей отключён");
          return;
        }
        res.writeHead(200, {
          "Content-Type": "application/javascript; charset=utf-8",
          "Cache-Control": "no-store",
        });
        res.end(fs.readFileSync(agentationBundlePath));
        return;
      }

      if (method === "GET" && pathname.startsWith("/fonts/")) {
        const fontName = decodeURIComponent(pathname.slice("/fonts/".length));
        if (!SAFE_FONT_NAME_RE.test(fontName)) {
          sendError(res, 400, "Недопустимое имя шрифта");
          return;
        }
        const fontPath = resolveFontFile(rootDir, fontName);
        if (!fontPath) {
          sendError(res, 404, "Шрифт не найден");
          return;
        }
        const buf = fs.readFileSync(fontPath);
        res.writeHead(200, {
          "Content-Type": "font/woff2",
          "Cache-Control": "public, max-age=86400",
        });
        res.end(buf);
        return;
      }

      if (method === "GET" && pathname === "/assets/logo.svg") {
        const logoPath = path.join(rootDir, "assets", "logo.svg");
        if (!fs.existsSync(logoPath)) {
          sendError(res, 404, "Логотип не найден");
          return;
        }
        res.writeHead(200, {
          "Content-Type": "image/svg+xml; charset=utf-8",
          "Cache-Control": "public, max-age=3600",
        });
        res.end(fs.readFileSync(logoPath));
        return;
      }

      const styleRoute = method === "GET" ? COVER_ROUTE_RE.exec(pathname) ?? BOOK_ROUTE_RE.exec(pathname) : null;
      if (styleRoute) {
        const [, styleId, bookPath] = styleRoute;
        if (!STYLE_ID_RE.test(styleId)) {
          sendError(res, 400, "Недопустимый id стиля");
          return;
        }
        const styleDir = path.join(rootDir, "knowledge", "styles", styleId);
        if (pathname.startsWith("/styles/")) {
          sendBookFile(res, path.join(styleDir, "cover.webp"));
        } else if (!bookPath) {
          res.writeHead(302, { Location: `/books/${styleId}/${parsedUrl.search}` });
          res.end();
        } else {
          sendBookFile(res, resolveBookFile(styleDir, bookPath), agentationEnabled && fs.existsSync(agentationBundlePath));
        }
        return;
      }

      if (method === "GET" && pathname === "/api/data") {
        const { writable, index } = loadMergedUiIndex(rootDir);
        sendJson(res, 200, {
          ...index,
          localProjectsHint: LOCAL_PROJECTS_HINT,
          mode: "local",
          writable,
          repoName: path.basename(rootDir),
        });
        return;
      }

      if ((method === "POST" || method === "PUT") && pathname === "/api/entries") {
        const body = await readJsonBody(req);
        const result = upsertEntry(rootDir, body as unknown as EntryUpsertInput);
        sendJson(res, 200, {
          ok: true,
          filePath: result.filePath,
          entry: result.entry,
          index: withMergedProjects(rootDir, result.index),
        });
        return;
      }

      if (method === "DELETE" && pathname === "/api/entries") {
        const id = parsedUrl.searchParams.get("id") ?? "";
        if (!id.trim()) {
          sendError(res, 400, "Передай параметр ?id=...");
          return;
        }
        const result = deleteEntry(rootDir, id);
        sendJson(res, 200, {
          ok: true,
          deletedFile: result.deletedFile,
          index: withMergedProjects(rootDir, result.index),
        });
        return;
      }

      if (method === "POST" && pathname === "/api/styles") {
        const body = await readJsonBody(req);
        const result = upsertStyle(rootDir, body as unknown as StyleUpsertInput);
        sendJson(res, 200, {
          ok: true,
          dirPath: result.dirPath,
          style: result.style,
          index: withMergedProjects(rootDir, result.index),
        });
        return;
      }

      if (method === "GET" && pathname === "/api/projects") {
        sendJson(res, 200, {
          projects: loadAllProjects(rootDir),
          localProjectsHint: LOCAL_PROJECTS_HINT,
        });
        return;
      }

      if (method === "POST" && pathname === "/api/projects") {
        const body = await readJsonBody(req);
        const result = upsertProject(rootDir, body as unknown as ProjectUpsertInput);
        const index = result.index
          ? withMergedProjects(rootDir, result.index)
          : loadMergedUiIndex(rootDir).index;
        sendJson(res, 200, {
          ok: true,
          project: result.project,
          projects: result.projects,
          index,
        });
        return;
      }

      if (method === "DELETE" && pathname === "/api/projects") {
        const id = parsedUrl.searchParams.get("id") ?? "";
        const scope = parsedUrl.searchParams.get("scope") ?? "";
        if (!id.trim()) {
          sendError(res, 400, "Передай параметр ?id=...");
          return;
        }
        if (scope !== "org" && scope !== "local") {
          sendError(res, 400, "Передай параметр ?scope=org или ?scope=local");
          return;
        }
        const result = deleteProject(rootDir, id, scope as ProjectScope);
        const index = result.index
          ? withMergedProjects(rootDir, result.index)
          : loadMergedUiIndex(rootDir).index;
        sendJson(res, 200, {
          ok: true,
          projects: result.projects,
          index,
        });
        return;
      }

      if (method === "POST" && pathname === "/api/check") {
        const body = await readJsonBody(req);
        const issues: CheckIssue[] = [];
        let filesChecked = 0;

        if (typeof body.commitMessage === "string" && body.commitMessage.trim()) {
          filesChecked += 1;
          issues.push(...checkCommitMessage(body.commitMessage));
        }
        if (typeof body.content === "string") {
          filesChecked += 1;
          const filePath = typeof body.filePath === "string" ? body.filePath : undefined;
          issues.push(...checkContent(body.content, filePath));
        }
        if (filesChecked === 0) {
          sendError(res, 400, "Передай content или commitMessage для проверки");
          return;
        }

        sendJson(res, 200, summarizeIssues(filesChecked, issues));
        return;
      }

      if (method === "GET" && pathname === "/api/git/status") {
        sendJson(res, 200, getGitStatus(rootDir));
        return;
      }

      if (method === "POST" && pathname === "/api/git/commit") {
        const body = await readJsonBody(req);
        const message = typeof body.message === "string" ? body.message.trim() : "";
        if (!message) {
          sendError(res, 400, "Сообщение коммита не должно быть пустым");
          return;
        }

        const commitIssues = blocksAiAttribution() ? checkCommitMessage(message) : [];
        if (commitIssues.length > 0) {
          sendError(
            res,
            400,
            commitIssues.map((i) => i.message).join("; "),
            commitIssues,
          );
          return;
        }

        const stageTargets: string[] = [];
        if (fs.existsSync(path.join(rootDir, "knowledge"))) {
          stageTargets.push("knowledge");
        }
        if (fs.existsSync(path.join(rootDir, "dist", "index.json"))) {
          stageTargets.push("dist/index.json");
        }
        if (stageTargets.length === 0) {
          sendError(res, 400, "В каталоге нет knowledge/ или dist/index.json для коммита");
          return;
        }

        const pending = execFileSync("git", ["-C", rootDir, "status", "--porcelain", "--", ...stageTargets], {
          encoding: "utf8",
          timeout: 4000,
          stdio: ["ignore", "pipe", "pipe"],
        }).trim();
        if (!pending) {
          sendError(res, 400, "В knowledge/ и dist/index.json нет изменений для коммита");
          return;
        }
        rebuildDistIndexIfExists(rootDir, loadKnowledge(rootDir, { strict: true }).index);

        execFileSync("git", ["-C", rootDir, "add", "--", ...stageTargets], {
          encoding: "utf8",
          timeout: 5000,
          stdio: ["ignore", "pipe", "pipe"],
        });

        const staged = execFileSync(
          "git",
          ["-C", rootDir, "diff", "--cached", "--name-only", "--", ...stageTargets],
          {
            encoding: "utf8",
            timeout: 4000,
            stdio: ["ignore", "pipe", "pipe"],
          },
        ).trim();

        execFileSync(
          "git",
          ["-C", rootDir, "commit", "-m", message, "--", ...stageTargets],
          {
            encoding: "utf8",
            timeout: 5000,
            stdio: ["ignore", "pipe", "pipe"],
          },
        );

        const hash = execFileSync("git", ["-C", rootDir, "rev-parse", "--short", "HEAD"], {
          encoding: "utf8",
          timeout: 3000,
          stdio: ["ignore", "pipe", "ignore"],
        }).trim();

        sendJson(res, 200, {
          ok: true,
          commit: hash,
          message,
          files: staged.split(/\r?\n/).filter(Boolean),
          git: getGitStatus(rootDir),
        });
        return;
      }

      sendError(res, 404, `Маршрут не найден: ${method} ${pathname}`);
    } catch (err) {
      if (err instanceof HttpError) {
        sendError(res, err.statusCode, err.message);
        return;
      }
      if (err instanceof KnowledgeValidationError) {
        sendError(res, 400, err.message, err.issues);
        return;
      }
      const message = err instanceof Error ? err.message : String(err);
      sendError(res, 400, message);
    }
  };
}

function listenWithFallback(
  server: http.Server,
  requestedPort: number,
  strictPort: boolean,
): Promise<number> {
  const maxAttempts = strictPort ? 1 : 25;
  return new Promise((resolve, reject) => {
    let attempt = 0;

    const tryPort = (port: number) => {
      const onError = (err: NodeJS.ErrnoException) => {
        server.off("listening", onListening);
        if (err.code === "EADDRINUSE" && attempt + 1 < maxAttempts) {
          attempt += 1;
          tryPort(port + 1);
          return;
        }
        reject(err);
      };

      const onListening = () => {
        server.off("error", onError);
        const addr = server.address();
        const boundPort = typeof addr === "object" && addr ? addr.port : port;
        resolve(boundPort);
      };

      server.once("error", onError);
      server.once("listening", onListening);
      server.listen(port, "127.0.0.1");
    };

    tryPort(requestedPort);
  });
}

export async function startUiServer(
  options: UiServerOptions = {},
): Promise<StartedUiServer> {
  const rootDir = resolveRootDir(options.rootDir);
  const requestedPort = options.port ?? DEFAULT_PORT;
  let boundPort = 0;
  const server = http.createServer(
    createUiRequestHandler(rootDir, () => boundPort, {
      agentation: options.agentation,
    }),
  );

  boundPort = await listenWithFallback(
    server,
    requestedPort,
    Boolean(options.strictPort),
  );
  const url = `http://127.0.0.1:${boundPort}`;

  return {
    server,
    port: boundPort,
    url,
    rootDir,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

function isExecutedDirectly(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  if (!/^ui-server\.(?:ts|js|mjs)$/i.test(path.basename(entry))) return false;
  try {
    return fs.realpathSync(entry) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return path.resolve(entry) === path.resolve(fileURLToPath(import.meta.url));
  }
}

if (isExecutedDirectly()) {
  const portArgIdx = process.argv.indexOf("--port");
  const parsedPort =
    portArgIdx !== -1 && process.argv[portArgIdx + 1]
      ? Number.parseInt(process.argv[portArgIdx + 1], 10)
      : DEFAULT_PORT;
  const port = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : DEFAULT_PORT;

  startUiServer({ port })
    .then((started) => {
      process.stdout.write(`Kockers Craft UI запущен: ${started.url}\n`);
    })
    .catch((err) => {
      process.stderr.write(
        `[kockers-craft] ошибка запуска UI-сервера: ${err instanceof Error ? err.message : String(err)}\n`,
      );
      process.exit(1);
    });
}
