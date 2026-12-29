import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  type CallToolRequest,
  CallToolRequestSchema,
  type CallToolResult,
  ListResourcesRequestSchema,
  ListToolsRequestSchema,
  ReadResourceRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { formatAuditReport, runAudit } from "./core/auditor.js";
import { buildBrief, styleLawLines } from "./core/brief.js";
import { addKitComponents, getKitComponent, initKit, listKitComponents, listKitStyles, type KitStack } from "./core/kit.js";
import {
  checkCommitMessage,
  checkContent,
  checkFiles,
  summarizeIssues,
} from "./core/checker.js";
import {
  ENTRY_DOMAINS,
  ENTRY_KINDS,
  ENTRY_PLATFORMS,
  ENTRY_SEVERITIES,
  loadIndexFromDiskOrDist,
  resolveRootDir,
} from "./core/loader.js";
import {
  LOCAL_PROJECTS_HINT,
  PROJECT_DESIGN_MODES,
  PROJECT_DESIGN_STATUSES,
  PROJECT_SCOPES,
  type ProjectUpsertInput,
  deleteProject,
  loadAllProjects,
  resolveProject,
  strictStyleOf,
  upsertProject,
} from "./core/projects.js";
import { searchEntries } from "./core/search.js";
import type {
  BriefTaskType,
  CheckIssue,
  EntryDomain,
  EntryKind,
  EntryPlatform,
  EntrySeverity,
  KnowledgeEntry,
  ProjectScope,
} from "./core/types.js";
import { upsertEntry } from "./core/writer.js";

export const APP_RESOURCE_URI = "ui://kockers-craft/app.html";
export const APP_MIME_TYPE = "text/html;profile=mcp-app";

export const STALE_NOTICE =
  "⚠️ Kockers Craft обновился, а этот MCP-сервер запущен из прежней сборки: ответ ниже может быть устаревшим. Скажи об этом пользователю и до перезапуска MCP используй команды `craft` в терминале. Если клиент держит фоновый процесс, перезапуска окна мало — нужно завершить и его.";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveAppHtmlPath(rootDir: string): string {
  if (process.env.KOCKERS_CRAFT_APP_HTML && process.env.KOCKERS_CRAFT_APP_HTML.trim()) {
    return path.resolve(process.env.KOCKERS_CRAFT_APP_HTML.trim());
  }
  const sibling = path.resolve(__dirname, "app.html");
  if (fs.existsSync(sibling)) {
    return sibling;
  }
  return path.resolve(rootDir, "dist", "app.html");
}

function readBundledAppHtml(rootDir: string): string {
  const htmlPath = resolveAppHtmlPath(rootDir);
  if (!fs.existsSync(htmlPath)) {
    throw new Error(`Файл UI ${htmlPath} не найден. Запусти "pnpm run build:ui".`);
  }
  return fs.readFileSync(htmlPath, "utf8");
}

function formatEntryMarkdown(entry: KnowledgeEntry): string {
  const meta = [
    `# ${entry.title}`,
    `- id: \`${entry.id}\``,
    `- kind: ${entry.kind} | domain: ${entry.domain} | severity: ${entry.severity}`,
    `- platforms: ${entry.platforms.join(", ")}`,
    `- tags: ${entry.tags.join(", ")}`,
    `- updated: ${entry.updated}`,
  ];
  if (entry.ruleId) meta.push(`- ruleId: \`${entry.ruleId}\``);
  if (entry.demoId) meta.push(`- demoId: \`${entry.demoId}\``);
  return `${meta.join("\n")}\n\n${entry.summary}\n\n${entry.body}`;
}

export function createKockersCraftServer(customRootDir?: string): Server {
  process.env.NoDefaultCurrentDirectoryInExePath = "1";
  const rootDir = resolveRootDir(customRootDir);
  const pkgVersion = loadIndexFromDiskOrDist(rootDir).version || "3.0.0";

  const server = new Server(
    {
      name: "kockers-craft",
      version: pkgVersion,
    },
    {
      capabilities: {
        tools: {},
        resources: {},
      },
    },
  );

  server.setRequestHandler(ListResourcesRequestSchema, async () => {
    return {
      resources: [
        {
          uri: APP_RESOURCE_URI,
          name: "Kockers Craft",
          description:
            "Интерактивный дашборд Kockers Craft: каталог практик, превью анти-паттернов, подстили дизайна и проверка кода.",
          mimeType: APP_MIME_TYPE,
          _meta: {
            ui: {
              prefersBorder: false,
            },
          },
        },
      ],
    };
  });

  server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
    if (request.params.uri !== APP_RESOURCE_URI) {
      throw new Error(`Неизвестный ресурс: ${request.params.uri}`);
    }
    const html = readBundledAppHtml(rootDir);
    return {
      contents: [
        {
          uri: APP_RESOURCE_URI,
          mimeType: APP_MIME_TYPE,
          text: html,
          _meta: {
            ui: {
              prefersBorder: false,
            },
          },
        },
      ],
    };
  });

  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: [
        {
          name: "craft_search",
          title: "Поиск в базе Kockers Craft",
          description:
            "Полнотекстовый BM25-поиск по базе знаний Kockers Craft с фасетными фильтрами (kind, domain, platform, severity, tag). Возвращает компактные карточки без полного тела.",
          inputSchema: {
            type: "object",
            properties: {
              query: { type: "string", description: "Поисковый запрос на русском или английском." },
              kind: { type: "string", enum: [...ENTRY_KINDS] },
              domain: { type: "string", enum: [...ENTRY_DOMAINS] },
              platform: { type: "string", enum: [...ENTRY_PLATFORMS] },
              severity: { type: "string", enum: [...ENTRY_SEVERITIES] },
              tag: { type: "string" },
              limit: { type: "number", minimum: 1, maximum: 100 },
            },
            additionalProperties: false,
          },
        },
        {
          name: "craft_get",
          title: "Получить карточки по id",
          description:
            "Возвращает полное содержимое одной или нескольких карточек знаний Kockers Craft по их id.",
          inputSchema: {
            type: "object",
            properties: {
              id: { type: "string", description: "Одиночный id карточки." },
              ids: {
                type: "array",
                items: { type: "string" },
                description: "Список id карточек.",
              },
            },
            additionalProperties: false,
          },
        },
        {
          name: "craft_brief",
          title: "Собрать компактный бриф для задачи",
          description:
            "Компактный бриф до 4000 символов под платформу и тип задачи: карточка выбранного стиля, порядок работы с kit, рецепты экранов, принципы, анти-паттерны и правила одной строкой (полный текст — craft_get). Для new-app и redesign без styleId — выбор стиля с пользователем. Узкие темы вроде sqlite включаются только через topics.",
          inputSchema: {
            type: "object",
            properties: {
              platforms: {
                type: "array",
                items: { type: "string", enum: [...ENTRY_PLATFORMS] },
              },
              platform: { type: "string", enum: [...ENTRY_PLATFORMS] },
              taskType: {
                type: "string",
                enum: ["new-app", "redesign", "feature", "bugfix", "audit", "copy"],
              },
              styleId: { type: "string" },
              project: {
                type: "string",
                description: "Идентификатор проекта в реестре (необязательно).",
              },
              cwd: {
                type: "string",
                description: "Рабочая директория проекта для определения режима дизайна.",
              },
              topics: {
                type: "array",
                items: { type: "string" },
                description: "Узкие темы, которые нужно включить явно (например, sqlite).",
              },
            },
            additionalProperties: false,
          },
        },
        {
          name: "craft_styles",
          title: "Подстили дизайна Kockers Craft",
          description:
            "Возвращает список доступных подстилей дизайна либо полный гайд и токены выбранного стиля (styleId).",
          inputSchema: {
            type: "object",
            properties: {
              styleId: { type: "string", description: "Идентификатор стиля для получения гайда и токенов." },
            },
            additionalProperties: false,
          },
        },
        {
          name: "craft_kit",
          title: "Готовый набор стиля (kit)",
          description:
            "Набор токенов, CSS, шрифтов и компонентов стиля. action=list — компоненты; get — код компонента и его документация; init — скопировать токены, kockers.css, kockers.js, tailwind.css и шрифты в проект; add — скопировать компоненты (React и Compose — с зависимостями из реестра). Для android-compose init копирует Theme.kt, Tokens.kt, Shapes.kt и Typography.kt в пакет package. Для init и add нужен абсолютный cwd проекта; dir задаётся относительно него и не может выходить за его пределы. Существующие файлы не перезаписываются без force.",
          inputSchema: {
            type: "object",
            properties: {
              action: { type: "string", enum: ["list", "get", "init", "add"] },
              style: { type: "string", description: "Идентификатор стиля, по умолчанию kockers-soft-minimal." },
              stack: { type: "string", enum: ["html", "react", "android-compose"], description: "Стек: html, react или android-compose (по умолчанию react)." },
              package: { type: "string", description: "Для android-compose: пакет Kotlin, например com.example.app.ui.kockers." },
              name: { type: "string", description: "Компонент для action=get." },
              names: { type: "array", items: { type: "string" }, description: "Компоненты для action=add." },
              cwd: { type: "string", description: "Абсолютный путь к корню проекта (для init и add)." },
              dir: { type: "string", description: "Папка внутри проекта, куда копировать файлы." },
              accent: { type: "string", enum: ["amber", "sand", "cobalt", "gold"], description: "Акцент для init." },
              icons: { type: "boolean", description: "Для init: скопировать SVG-иконки." },
              force: { type: "boolean", description: "Перезаписать существующие файлы." },
            },
            required: ["action"],
            additionalProperties: false,
          },
        },
        {
          name: "craft_check",
          title: "Проверить код, текст или коммит",
          description:
            "Запускает статический анализатор Kockers Craft на фрагменте кода/текста, списке файлов или сообщении коммита. С styleId (или в проекте adopt-style) включает строгий режим стиля: нативные пикеры, рамки на скруглённых блоках, поля не-капсулы, тонкие начертания контролов и отсутствие кастомного скроллбара — ошибки.",
          inputSchema: {
            type: "object",
            properties: {
              content: { type: "string", description: "Исходный код или UI-текст для проверки." },
              filePath: { type: "string", description: "Виртуальный путь файла (определяет правила по расширению)." },
              files: {
                type: "array",
                items: { type: "string" },
                description: "Пути к файлам или папкам на диске.",
              },
              commitMessage: { type: "string", description: "Текст сообщения коммита." },
              styleId: { type: "string", description: "Стиль проекта для строгой проверки (например, kockers-soft-minimal)." },
              cwd: { type: "string", description: "Рабочая папка проекта: стиль берётся из реестра, если проект adopt-style." },
            },
            additionalProperties: false,
          },
        },
        {
          name: "craft_audit",
          title: "Живой аудит страницы в браузере",
          description:
            "Открывает страницу в системном Edge/Chrome (headless) на 1440 и 390 px в тёмной и светлой теме и проверяет живой DOM: горизонтальный скролл и обрезку текста (с seed и clicks — ещё и в состояниях с данными и открытыми диалогами), нативные контролы, скроллбар, шрифт, размеры кнопок, полей и чипов, рамки и высоту карточек, концентричность радиусов, ошибки консоли, битые картинки и контраст. Мерки берёт из стиля styleId, без него — из Kockers Soft Minimal. Возвращает FAIL с селектором и способом исправления и пути к скриншотам. Запусти перед сдачей UI до 0 ошибок.",
          inputSchema: {
            type: "object",
            properties: {
              url: { type: "string", description: "Адрес страницы (http://localhost:5173) или абсолютный путь к .html (странице видна только её папка, для файлов выше подними свой сервер)." },
              styleId: { type: "string", description: "Стиль проекта: размеры, скругления и шрифт берутся из его токенов (по умолчанию kockers-soft-minimal)." },
              outDir: { type: "string", description: "Папка для скриншотов (по умолчанию временная)." },
              seed: { type: "string", description: "Абсолютный путь к .js, который выполняется в странице до проверки (например, заполняет localStorage), после чего страница перезагружается." },
              clicks: { type: "array", items: { type: "string" }, description: "Селекторы, которые нажимаются по очереди; после каждого клика проверяется новое состояние (карточки, открытые диалоги), во время перехода ловится горизонтальный скролл." },
            },
            required: ["url"],
            additionalProperties: false,
          },
        },
        {
          name: "craft_add_entry",
          title: "Добавить или обновить карточку знания",
          description:
            "Безопасно сохраняет новую или обновляет существующую карточку в knowledge/. Поиск видит её сразу, dist/index.json не меняется.",
          inputSchema: {
            type: "object",
            properties: {
              id: { type: "string" },
              title: { type: "string" },
              kind: { type: "string", enum: [...ENTRY_KINDS] },
              domain: { type: "string", enum: [...ENTRY_DOMAINS] },
              platforms: {
                type: "array",
                items: { type: "string", enum: [...ENTRY_PLATFORMS] },
              },
              severity: { type: "string", enum: [...ENTRY_SEVERITIES] },
              tags: { type: "array", items: { type: "string" } },
              summary: { type: "string" },
              body: { type: "string" },
              demoId: { type: "string" },
              ruleId: { type: "string" },
              source: { type: "string" },
              avoid: { type: "string" },
              instead: { type: "string" },
            },
            required: ["id", "title", "kind", "domain", "platforms", "severity", "tags", "summary", "body"],
            additionalProperties: false,
          },
        },
        {
          name: "craft_projects",
          title: "Реестр проектов и защита дизайна",
          description:
            "Управляет общими проектами организации (knowledge/projects.json) и личными проектами (~/.kockers-craft/projects.local.json), а также определяет режим дизайна проекта по cwd или filePath.",
          inputSchema: {
            type: "object",
            properties: {
              action: {
                type: "string",
                enum: ["list", "resolve", "set", "remove"],
                description: "Действие с реестром проектов.",
              },
              id: { type: "string", description: "Идентификатор проекта (для resolve/set/remove)." },
              scope: {
                type: "string",
                enum: [...PROJECT_SCOPES],
                description: "Слой хранения: org (в репо) или local (приватно на ПК).",
              },
              cwd: { type: "string", description: "Директория проекта для resolve." },
              filePath: { type: "string", description: "Путь к файлу проекта для resolve." },
              project: {
                type: "object",
                description: "Профиль проекта для action=set.",
                properties: {
                  id: { type: "string" },
                  name: { type: "string" },
                  scope: { type: "string", enum: [...PROJECT_SCOPES] },
                  designMode: { type: "string", enum: [...PROJECT_DESIGN_MODES] },
                  designStatus: { type: "string", enum: [...PROJECT_DESIGN_STATUSES] },
                  styleId: { type: "string" },
                  platforms: {
                    type: "array",
                    items: { type: "string", enum: [...ENTRY_PLATFORMS] },
                  },
                  match: {
                    type: "object",
                    properties: {
                      repo: { type: "string" },
                      dirName: { type: "string" },
                      pathPrefix: { type: "string" },
                    },
                  },
                  ignoreRules: {
                    type: "array",
                    items: { type: "string" },
                  },
                  notes: { type: "string" },
                  folderIcon: { type: "string", enum: ["declined"], description: "declined — пользователь отказался от иконки папки, больше не предлагать." },
                  updated: { type: "string" },
                },
              },
            },
            required: ["action"],
            additionalProperties: false,
          },
        },
        {
          name: "open_kockers_craft",
          title: "Открыть дашборд Kockers Craft",
          description:
            "Открывает интерактивный GUI-дашборд Kockers Craft с каталогом знаний, живыми превью анти-паттернов, подстилями дизайна и чекером.",
          inputSchema: {
            type: "object",
            properties: {
              tab: {
                type: "string",
                enum: ["catalog", "anti-patterns", "styles", "components", "checklists", "projects"],
              },
              query: { type: "string" },
            },
            additionalProperties: false,
          },
          _meta: {
            ui: {
              resourceUri: APP_RESOURCE_URI,
            },
            "com.google.antigravity/ui": {
              entrypoints: [
                { type: "aux_pane", title: "Kockers Craft" },
                { type: "global", title: "Kockers Craft" },
              ],
            },
          },
        },
      ],
    };
  });

  const builtAt = fs.statSync(__filename).mtimeMs;
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const result = await callTool(request);
    if (fs.existsSync(__filename) && fs.statSync(__filename).mtimeMs !== builtAt) result.content.unshift({ type: "text", text: STALE_NOTICE });
    return result;
  });

  const callTool = async (request: CallToolRequest): Promise<CallToolResult> => {
    const toolName = request.params.name;
    const args = (request.params.arguments ?? {}) as Record<string, unknown>;

    try {
      if (toolName === "craft_search") {
        const index = loadIndexFromDiskOrDist(rootDir);
        const hits = searchEntries(index, {
          query: typeof args.query === "string" ? args.query : undefined,
          kind: typeof args.kind === "string" ? (args.kind as EntryKind) : undefined,
          domain: typeof args.domain === "string" ? (args.domain as EntryDomain) : undefined,
          platform: typeof args.platform === "string" ? (args.platform as EntryPlatform) : undefined,
          severity: typeof args.severity === "string" ? (args.severity as EntrySeverity) : undefined,
          tag: typeof args.tag === "string" ? args.tag : undefined,
          limit: typeof args.limit === "number" ? args.limit : undefined,
        });

        const textLines = hits.length
          ? hits.map(
              (h) =>
                `- [${h.entry.severity}] \`${h.entry.id}\` **${h.entry.title}** (${h.entry.platforms.join(", ")}) — ${h.entry.summary}`,
            )
          : ["По запросу ничего не найдено."];

        return {
          content: [{ type: "text", text: textLines.join("\n") }],
          structuredContent: {
            totalHits: hits.length,
            hits: hits.map((h) => ({
              score: h.score,
              matchedTerms: h.matchedTerms,
              entry: {
                id: h.entry.id,
                title: h.entry.title,
                kind: h.entry.kind,
                domain: h.entry.domain,
                platforms: h.entry.platforms,
                severity: h.entry.severity,
                tags: h.entry.tags,
                summary: h.entry.summary,
                demoId: h.entry.demoId,
                ruleId: h.entry.ruleId,
                updated: h.entry.updated,
              },
            })),
          },
        };
      }

      if (toolName === "craft_get") {
        const index = loadIndexFromDiskOrDist(rootDir);
        const wantedIds: string[] = [];
        if (typeof args.id === "string" && args.id.trim()) {
          wantedIds.push(args.id.trim());
        }
        if (Array.isArray(args.ids)) {
          for (const item of args.ids) {
            if (typeof item === "string" && item.trim()) {
              wantedIds.push(item.trim());
            }
          }
        }
        if (wantedIds.length === 0) {
          return {
            isError: true,
            content: [{ type: "text", text: "Укажи id или массив ids для загрузки карточек." }],
          };
        }

        const uniqueIds = Array.from(new Set(wantedIds));
        const byId = new Map(index.entries.map((e) => [e.id, e]));
        const found: KnowledgeEntry[] = [];
        const missingIds: string[] = [];

        for (const id of uniqueIds) {
          const item = byId.get(id);
          if (item) found.push(item);
          else missingIds.push(id);
        }

        const sections = found.map(formatEntryMarkdown);
        if (missingIds.length > 0) {
          sections.push(`Не найдены: ${missingIds.join(", ")}`);
        }

        return {
          content: [{ type: "text", text: sections.join("\n\n---\n\n") }],
          structuredContent: {
            entries: found,
            missingIds,
          },
        };
      }

      if (toolName === "craft_brief") {
        const index = loadIndexFromDiskOrDist(rootDir);
        const platforms: EntryPlatform[] = [];
        if (Array.isArray(args.platforms)) {
          for (const p of args.platforms) {
            if (typeof p === "string") platforms.push(p as EntryPlatform);
          }
        } else if (typeof args.platform === "string") {
          platforms.push(args.platform as EntryPlatform);
        }

        const taskType =
          typeof args.taskType === "string" ? (args.taskType as BriefTaskType) : "feature";
        const styleId = typeof args.styleId === "string" ? args.styleId : undefined;
        const projectId = typeof args.project === "string" ? args.project : undefined;
        const cwd = typeof args.cwd === "string" ? args.cwd : undefined;
        const resolvedProject =
          projectId?.trim() || cwd?.trim()
            ? resolveProject(rootDir, { projectId, cwd })
            : null;
        const brief = buildBrief(index, {
          platforms,
          taskType,
          styleId,
          project: projectId,
          cwd,
          topics: Array.isArray(args.topics) ? args.topics.filter((t): t is string => typeof t === "string") : undefined,
          resolvedProject,
        });

        return {
          content: [{ type: "text", text: brief.markdown }],
          structuredContent: brief as unknown as Record<string, unknown>,
        };
      }

      if (toolName === "craft_styles") {
        const index = loadIndexFromDiskOrDist(rootDir);
        const styleId = typeof args.styleId === "string" ? args.styleId.trim() : "";

        if (!styleId) {
          const text = index.styles.length
            ? index.styles
                .map(
                  (s) =>
                    `- **${s.id}** («${s.name}», ${s.status}) — ${s.tagline}. Подходит: ${s.bestFor.join("; ")}`,
                )
                .join("\n")
            : "В базе пока нет подстилей дизайна.";
          return {
            content: [{ type: "text", text }],
            structuredContent: {
              styles: index.styles.map((s) => ({
                id: s.id,
                name: s.name,
                tagline: s.tagline,
                status: s.status,
                author: s.author,
                bestFor: s.bestFor,
                avoidFor: s.avoidFor,
                palette: s.palette,
                radii: s.radii,
                typography: s.typography,
                motion: s.motion,
                principles: s.principles,
                previewPreset: s.previewPreset,
                law: s.law,
                boundary: s.boundary,
                signature: s.signature,
                coverTone: s.coverTone,
                cover: s.cover,
                book: s.book,
              })),
            },
          };
        }

        const style = index.styles.find((s) => s.id.toLowerCase() === styleId.toLowerCase());
        if (!style) {
          const available = index.styles.map((s) => s.id).join(", ") || "нет стилей";
          return {
            isError: true,
            content: [{ type: "text", text: `Стиль "${styleId}" не найден. Доступны: ${available}` }],
          };
        }

        const lawLines = styleLawLines(style);
        const text = [
          `# Стиль: ${style.name} (\`${style.id}\`)`,
          style.tagline,
          "",
          ...(lawLines.length ? [...lawLines, ""] : []),
          style.guide,
          "",
          "## CSS-токены",
          "```css",
          style.tokensCss,
          "```",
        ].join("\n");

        return {
          content: [{ type: "text", text }],
          structuredContent: { style },
        };
      }

      if (toolName === "craft_check") {
        const issues: CheckIssue[] = [];
        let filesChecked = 0;
        const styleId =
          (typeof args.styleId === "string" && args.styleId.trim()) ||
          (typeof args.cwd === "string" && args.cwd.trim() ? strictStyleOf(resolveProject(rootDir, { cwd: args.cwd })) : undefined) ||
          undefined;

        if (typeof args.commitMessage === "string" && args.commitMessage.trim()) {
          filesChecked += 1;
          issues.push(...checkCommitMessage(args.commitMessage));
        }
        if (Array.isArray(args.files) && args.files.length > 0) {
          const paths = args.files.filter((f): f is string => typeof f === "string" && f.trim().length > 0);
          const res = checkFiles(paths, { styleId });
          filesChecked += res.filesChecked;
          issues.push(...res.issues);
        }
        if (typeof args.content === "string") {
          filesChecked += 1;
          const filePath = typeof args.filePath === "string" ? args.filePath : undefined;
          issues.push(...checkContent(args.content, filePath, { styleId }));
        }

        const result = summarizeIssues(filesChecked, issues);
        const text = result.issues.length
          ? [
              `Найдено замечаний: ${result.issues.length} (ошибок: ${result.summary.errors}, предупреждений: ${result.summary.warnings}, заметок: ${result.summary.infos})`,
              ...result.issues.map(
                (i) =>
                  `- [${i.severity}] ${i.file}:${i.line} (${i.ruleId} → ${i.entryId}): ${i.message}. ${i.suggestion}`,
              ),
            ].join("\n")
          : `Проверено (${result.filesChecked}): замечаний нет.`;

        return {
          content: [{ type: "text", text }],
          structuredContent: result as unknown as Record<string, unknown>,
        };
      }

      if (toolName === "craft_audit") {
        const raw = typeof args.url === "string" ? args.url.trim() : "";
        if (!raw) throw new Error("Укажи url страницы");
        const url = /^[a-z]+:\/\//i.test(raw) ? raw : pathToFileURL(path.resolve(raw)).href;
        const clicks = Array.isArray(args.clicks) ? args.clicks.filter((c): c is string => typeof c === "string" && c.trim() !== "") : [];
        const styleId = typeof args.styleId === "string" ? args.styleId.trim() : "";
        const style = styleId ? loadIndexFromDiskOrDist(rootDir).styles.find((s) => s.id === styleId) : undefined;
        if (styleId && !style) throw new Error(`Стиль "${styleId}" не найден`);
        const result = await runAudit({
          url,
          ...(style ? { style } : {}),
          outDir: typeof args.outDir === "string" ? args.outDir : undefined,
          ...(typeof args.seed === "string" && args.seed.trim() ? { seed: fs.readFileSync(path.resolve(args.seed.trim()), "utf8") } : {}),
          ...(clicks.length ? { clicks } : {}),
        });
        return {
          content: [{ type: "text", text: formatAuditReport(result) }],
          structuredContent: result as unknown as Record<string, unknown>,
        };
      }

      if (toolName === "craft_add_entry") {
        const res = upsertEntry(rootDir, {
          id: String(args.id ?? ""),
          title: String(args.title ?? ""),
          kind: args.kind as EntryKind,
          domain: args.domain as EntryDomain,
          platforms: Array.isArray(args.platforms)
            ? (args.platforms as EntryPlatform[])
            : [],
          severity: args.severity as EntrySeverity,
          tags: Array.isArray(args.tags) ? args.tags.map(String) : [],
          summary: String(args.summary ?? ""),
          body: String(args.body ?? ""),
          demoId: typeof args.demoId === "string" ? args.demoId : undefined,
          ruleId: typeof args.ruleId === "string" ? args.ruleId : undefined,
          source: typeof args.source === "string" ? args.source : undefined,
          avoid: typeof args.avoid === "string" ? args.avoid : undefined,
          instead: typeof args.instead === "string" ? args.instead : undefined,
        });

        return {
          content: [
            {
              type: "text",
              text: `Сохранено: ${res.filePath} (всего карточек в базе: ${res.index.counts.total})`,
            },
          ],
          structuredContent: {
            filePath: res.filePath,
            entry: res.entry,
            counts: res.index.counts,
          },
        };
      }

      if (toolName === "craft_projects") {
        const action = typeof args.action === "string" ? args.action.trim() : "";

        if (action === "list") {
          const scopeFilter =
            typeof args.scope === "string" && PROJECT_SCOPES.includes(args.scope as ProjectScope)
              ? (args.scope as ProjectScope)
              : undefined;
          const all = loadAllProjects(rootDir);
          const projects = scopeFilter ? all.filter((p) => p.scope === scopeFilter) : all;
          const text = projects.length
            ? projects
                .map(
                  (p) =>
                    `- [${p.scope}] \`${p.id}\` **${p.name}** — режим: \`${p.designMode}\`, статус: \`${p.designStatus}\`${p.styleId ? `, стиль: \`${p.styleId}\`` : ""}`,
                )
                .join("\n")
            : "В реестре пока нет проектов.";
          return {
            content: [{ type: "text", text }],
            structuredContent: {
              projects,
              localProjectsHint: LOCAL_PROJECTS_HINT,
            },
          };
        }

        if (action === "resolve") {
          const resolved = resolveProject(rootDir, {
            projectId: typeof args.id === "string" ? args.id : undefined,
            cwd: typeof args.cwd === "string" ? args.cwd : undefined,
            filePath: typeof args.filePath === "string" ? args.filePath : undefined,
          });
          if (!resolved) {
            return {
              content: [
                {
                  type: "text",
                  text: "Проект не найден в реестре. Если это существующий проект со своим дизайном — уточни режим (preserve / audit-only / extract-style / adopt-style) и сохрани через craft_projects (scope: local для личных, org для общих).",
                },
              ],
              structuredContent: {
                found: false,
                project: null,
              },
            };
          }
          const lines = [
            `Проект: **${resolved.name}** (\`${resolved.id}\`, слой: \`${resolved.scope}\`)`,
            `- designMode: \`${resolved.designMode}\` | designStatus: \`${resolved.designStatus}\``,
            `- platforms: ${resolved.platforms.join(", ")}`,
          ];
          if (resolved.styleId) lines.push(`- styleId: \`${resolved.styleId}\``);
          if (resolved.notes) lines.push(`- notes: ${resolved.notes}`);
          if (resolved.folderIcon) lines.push(`- folderIcon: ${resolved.folderIcon}`);
          return {
            content: [{ type: "text", text: lines.join("\n") }],
            structuredContent: {
              found: true,
              project: resolved,
            },
          };
        }

        if (action === "set") {
          const rawProject =
            args.project && typeof args.project === "object" && !Array.isArray(args.project)
              ? (args.project as Record<string, unknown>)
              : null;
          if (!rawProject) {
            return {
              isError: true,
              content: [{ type: "text", text: "Передай объект project для сохранения (action=set)." }],
            };
          }
          const payload: Record<string, unknown> = {
            ...rawProject,
            ...(typeof args.id === "string" && args.id.trim() && rawProject.id === undefined
              ? { id: args.id.trim() }
              : {}),
            ...(typeof args.scope === "string" && args.scope.trim() && rawProject.scope === undefined
              ? { scope: args.scope.trim() }
              : {}),
          };
          const saved = upsertProject(rootDir, payload as unknown as ProjectUpsertInput);
          const location =
            saved.scope === "org" ? "knowledge/projects.json" : LOCAL_PROJECTS_HINT;
          return {
            content: [
              {
                type: "text",
                text: `Проект \`${saved.project.id}\` (${saved.scope}) сохранён в ${location}.`,
              },
            ],
            structuredContent: {
              ok: true,
              project: saved.project,
              projects: saved.projects,
              localProjectsHint: LOCAL_PROJECTS_HINT,
            },
          };
        }

        if (action === "remove") {
          const id = typeof args.id === "string" ? args.id.trim() : "";
          const scope = typeof args.scope === "string" ? args.scope.trim() : "";
          if (!id || (scope !== "org" && scope !== "local")) {
            return {
              isError: true,
              content: [
                {
                  type: "text",
                  text: "Для удаления (action=remove) передай id и scope (org или local).",
                },
              ],
            };
          }
          const removed = deleteProject(rootDir, id, scope);
          return {
            content: [
              {
                type: "text",
                text: `Проект \`${removed.deletedId}\` удалён из слоя ${removed.scope}.`,
              },
            ],
            structuredContent: {
              ok: true,
              deletedId: removed.deletedId,
              scope: removed.scope,
              projects: removed.projects,
              localProjectsHint: LOCAL_PROJECTS_HINT,
            },
          };
        }

        return {
          isError: true,
          content: [
            {
              type: "text",
              text: `Неизвестное действие "${action}" (доступны: list, resolve, set, remove).`,
            },
          ],
        };
      }

      if (toolName === "craft_kit") {
        const action = typeof args.action === "string" ? args.action : "list";
        const style = typeof args.style === "string" && args.style.trim() ? args.style.trim() : "kockers-soft-minimal";
        const stack: KitStack = args.stack === "html" || args.stack === "android-compose" ? args.stack : "react";
        const pkg = typeof args.package === "string" ? args.package : undefined;
        const force = args.force === true;
        const dir = typeof args.dir === "string" && args.dir.trim() ? args.dir.trim() : undefined;
        const requireCwd = () => {
          const cwd = typeof args.cwd === "string" ? args.cwd.trim() : "";
          if (!cwd || !path.isAbsolute(cwd) || !fs.existsSync(cwd) || !fs.statSync(cwd).isDirectory()) {
            throw new Error("Для init и add укажи cwd — абсолютный путь к существующей папке проекта.");
          }
          return cwd;
        };
        const fileLines = (files: { path: string; status: string }[]) =>
          files.map((f) => `${f.status === "written" ? "+" : "= (уже есть)"} ${f.path}`).join("\n");

        if (action === "list") {
          const components = listKitComponents(rootDir, style);
          return {
            content: [{ type: "text", text: components.map((c) => `- ${c.name} (${c.stacks.join("/")})`).join("\n") }],
            structuredContent: { style, styles: listKitStyles(rootDir), components },
          };
        }
        if (action === "get") {
          if (typeof args.name !== "string" || !args.name.trim()) throw new Error("Укажи name компонента.");
          const comp = getKitComponent(rootDir, style, args.name, stack);
          const text = [`${comp.title} (${stack})`, "", comp.usage, ...comp.files.map((f) => `\n--- ${f.path}\n${f.content}`)].join("\n");
          return { content: [{ type: "text", text }], structuredContent: comp };
        }
        if (action === "init") {
          const accent = typeof args.accent === "string" ? args.accent : undefined;
          const res = initKit(rootDir, { style, stack, cwd: requireCwd(), dir, accent, icons: args.icons === true, force, package: pkg });
          const tailwind = res.tailwind.length ? `\n\nTailwind v4:\n${res.tailwind.join("\n")}` : "";
          const text = `${fileLines(res.files)}\n\nПодключение:\n${res.imports.join("\n")}${tailwind}`;
          return { content: [{ type: "text", text }], structuredContent: res };
        }
        if (action === "add") {
          const names = Array.isArray(args.names) ? args.names.filter((n): n is string => typeof n === "string") : [];
          const res = addKitComponents(rootDir, { style, stack, names, cwd: requireCwd(), dir, force, package: pkg });
          const peers = res.peerDependencies.length ? `\n\nЗависимости: ${res.peerDependencies.join(" ")}` : "";
          return { content: [{ type: "text", text: `${fileLines(res.files)}${peers}` }], structuredContent: res };
        }
        return {
          isError: true,
          content: [{ type: "text", text: `Неизвестное действие "${action}" (доступны: list, get, init, add).` }],
        };
      }

      if (toolName === "open_kockers_craft") {
        const index = loadIndexFromDiskOrDist(rootDir);
        const projects = loadAllProjects(rootDir);
        const writable = fs.existsSync(path.join(rootDir, "knowledge"));
        const summary = `Kockers Craft: ${index.counts.total} карточек, ${index.counts.styles} стилей дизайна, ${projects.length} проектов (v${index.version}).`;
        return {
          content: [{ type: "text", text: summary }],
          structuredContent: {
            ...index,
            projects,
            counts: {
              ...index.counts,
              projects: projects.length,
            },
            localProjectsHint: LOCAL_PROJECTS_HINT,
            mode: "mcp",
            writable,
            initialTab: typeof args.tab === "string" ? args.tab : "catalog",
            initialQuery: typeof args.query === "string" ? args.query : "",
          },
        };
      }

      throw new Error(`Неизвестный инструмент: ${toolName}`);
    } catch (err) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: err instanceof Error ? err.message : String(err),
          },
        ],
      };
    }
  };

  return server;
}

function isExecutedDirectly(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  if (!/^server\.(?:ts|js|mjs)$/i.test(path.basename(entry))) return false;
  try {
    return fs.realpathSync(entry) === fs.realpathSync(__filename);
  } catch {
    return path.resolve(entry) === path.resolve(__filename);
  }
}

async function main(): Promise<void> {
  const server = createKockersCraftServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

if (isExecutedDirectly()) {
  main().catch((err) => {
    process.stderr.write(
      `[kockers-craft] fatal error: ${err instanceof Error ? err.stack ?? err.message : String(err)}\n`,
    );
    process.exit(1);
  });
}
