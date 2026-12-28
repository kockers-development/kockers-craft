import fs from "node:fs";
import path from "node:path";
import { resolveRootDir } from "./loader.js";
import { resolveProject } from "./projects.js";
import type {
  BriefTaskType,
  EntryDomain,
  EntryPlatform,
  EntrySeverity,
  KnowledgeEntry,
  KnowledgeIndex,
  ProjectProfile,
  StyleDefinition,
} from "./types.js";

export interface BriefOptions {
  platforms?: EntryPlatform[];
  taskType?: BriefTaskType;
  styleId?: string;
  project?: string;
  cwd?: string;
  topics?: string[];
  resolvedProject?: ProjectProfile | null;
}

export const BRIEF_MAX_CHARS = 4000;
const OPT_IN_TAGS = ["sqlite"];

export type BuildBriefOptions = BriefOptions;

export interface BriefEntryItem {
  id: string;
  title: string;
  domain: EntryDomain;
  platforms: EntryPlatform[];
  severity: EntrySeverity;
  summary: string;
}

export interface BriefStyleSummary {
  id: string;
  name: string;
  tagline: string;
  status: StyleDefinition["status"];
  bestFor: string[];
  avoidFor: string[];
}

export interface BriefSelectedStyle {
  id: string;
  name: string;
  tagline: string;
  kit: boolean;
  kitStacks: string[];
  card: string[];
}

export interface BriefProjectNotice {
  title: string;
  lines: string[];
}

export interface BriefData {
  platforms: EntryPlatform[];
  taskType: BriefTaskType;
  resolvedProject?: ProjectProfile;
  projectNotice?: BriefProjectNotice;
  folderIconHint?: string;
  pipeline: string[];
  recipes: BriefEntryItem[];
  principles: BriefEntryItem[];
  antiPatterns: BriefEntryItem[];
  rules: BriefEntryItem[];
  checklists: BriefEntryItem[];
  styleSelection?: {
    instruction: string;
    availableStyles: BriefStyleSummary[];
  };
  selectedStyle?: BriefSelectedStyle;
}

export interface BriefResult extends BriefData {
  markdown: string;
}

const SEVERITY_WEIGHT: Record<EntrySeverity, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  tip: 1,
};

const TASK_DOMAIN_PRIORITY: Record<BriefTaskType, readonly EntryDomain[]> = {
  "new-app": ["design", "ui-ux", "platform", "performance", "copy", "architecture", "qa"],
  redesign: ["design", "ui-ux", "performance", "copy", "platform", "architecture", "qa"],
  feature: ["platform", "ui-ux", "architecture", "performance", "copy", "design", "qa"],
  bugfix: ["qa", "performance", "platform", "architecture", "ui-ux", "copy", "design"],
  audit: ["qa", "ui-ux", "performance", "copy", "platform", "design", "architecture"],
  copy: ["copy", "ui-ux", "qa", "design", "platform", "architecture", "performance"],
};

function matchesPlatforms(entry: KnowledgeEntry, platforms: EntryPlatform[]): boolean {
  if (entry.platforms.includes("all")) return true;
  if (platforms.includes("all")) return true;
  return entry.platforms.some((p) => platforms.includes(p));
}

function platformSpecificity(entry: KnowledgeEntry, platforms: EntryPlatform[]): number {
  const nonAll = new Set<EntryPlatform>(platforms.filter((p) => p !== "all"));
  if (nonAll.size === 0) return entry.platforms.includes("all") ? 1 : 0;
  return entry.platforms.some((p) => nonAll.has(p)) ? 2 : 1;
}

function domainScore(domain: EntryDomain, taskType: BriefTaskType): number {
  const list = Object.hasOwn(TASK_DOMAIN_PRIORITY, taskType)
    ? TASK_DOMAIN_PRIORITY[taskType]
    : TASK_DOMAIN_PRIORITY.feature;
  const idx = list.indexOf(domain);
  return idx === -1 ? 0 : list.length - idx;
}

function toBriefItem(entry: KnowledgeEntry): BriefEntryItem {
  return {
    id: entry.id,
    title: entry.title,
    domain: entry.domain,
    platforms: entry.platforms,
    severity: entry.severity,
    summary: entry.summary,
  };
}

function cssVars(css: string, prefix: string): [string, string][] {
  const seen = new Map<string, string>();
  for (const m of css.matchAll(new RegExp(`--(${prefix}[\\w-]*):\\s*([^;]+);`, "g"))) {
    if (!seen.has(m[1])) seen.set(m[1], m[2].trim());
  }
  return [...seen];
}

function sentences(text: string): string[] {
  return text.trim().split(/(?<=[.!?])\s+/).filter(Boolean);
}

function firstSentence(text: string): string {
  return sentences(text)[0] ?? "";
}

export function styleLawLines(style: StyleDefinition): string[] {
  return [
    ...(style.law ? [`- Закон: ${style.law}`] : []),
    ...(style.boundary ? [`- Граница: ${style.boundary}`] : []),
    ...(style.signature?.length ? [`- Узнаётся по: ${style.signature.join("; ")}`] : []),
  ];
}

export function buildStyleCard(style: StyleDefinition): string[] {
  const d = style.palette.dark;
  const l = style.palette.light;
  const px = (v: string) => v.replace(/px$/, "");
  const lines = [
    ...styleLawLines(style),
    `- Поверхности: ground ${d.ground} → surface ${d.surface} → raised ${d.raised}; текст ${d.fg} / ${d.dim}; акцент ${d.accent}. Светлая: ${l.ground} → ${l.surface} → ${l.raised}, текст ${l.fg}.`,
    `- Радиусы: ${Object.entries(style.radii).map(([k, v]) => `${k} ${px(v)}`).join(" · ")}.`,
  ];
  const heights = cssVars(style.tokensCss, "size-").filter(([n]) => !/icon|dialog|scrollbar|touch/.test(n));
  if (heights.length) lines.push(`- Высоты: ${heights.map(([n, v]) => `${n.replace(/^size-/, "")} ${px(v)}`).join(" · ")}.`);
  const weights = [...new Set([...style.tokensCss.matchAll(/^\.[\w-]+ \{[^}]*font-weight: (\d+)/gm)].map((m) => m[1]))].sort((a, b) => Number(b) - Number(a));
  const font = style.typography.bodyFont.split(",")[0].replace(/"/g, "").trim();
  const typeNote = sentences(style.typography.notes).find((s) => !s.includes(font)) ?? "";
  lines.push(`- Шрифт: ${font}${weights.length ? `, веса ${weights.join("/")}` : ""}. ${typeNote}`.trimEnd());
  lines.push(`- Движение: ${firstSentence(style.motion.philosophy)}`);
  for (const p of style.principles.slice(0, 5)) lines.push(`- ${p}`);
  return lines;
}

function itemLine(item: BriefEntryItem): string {
  return `- \`${item.id}\` — ${item.title}`;
}

export function renderBriefMarkdown(brief: BriefData): string {
  const lines: string[] = [`# Бриф Kockers Craft · ${brief.taskType} · ${brief.platforms.join(", ")}`];
  const section = (title: string, body: string[]) => {
    if (body.length) lines.push("", `## ${title}`, ...body);
  };

  if (brief.projectNotice) section(brief.projectNotice.title, brief.projectNotice.lines);
  if (brief.folderIconHint) section("Иконка папки проекта — спроси пользователя до начала работы", [brief.folderIconHint]);

  if (brief.styleSelection) {
    section("Выбор подстиля дизайна", [
      brief.styleSelection.instruction,
      ...(brief.styleSelection.availableStyles.length
        ? brief.styleSelection.availableStyles.map((s) => `- **${s.id}** («${s.name}») — ${s.tagline}`)
        : ["- Подстилей в базе нет — попроси референсы для нового стиля."]),
    ]);
  }

  if (brief.selectedStyle) {
    const s = brief.selectedStyle;
    section(`Выбранный стиль: ${s.name} (${s.id})`, [s.tagline, ...s.card]);
  }

  section("Порядок работы", brief.pipeline.map((step, i) => `${i + 1}. ${step}`));
  section("Рецепты экранов", brief.recipes.map(itemLine));
  section("Принципы", brief.principles.map(itemLine));
  section("Анти-паттерны", brief.antiPatterns.map(itemLine));
  section("Правила платформы", brief.rules.map(itemLine));
  section("Чеклисты", brief.checklists.map(itemLine));

  lines.push("", "Полный текст любой карточки: `craft_get({ ids: [\"...\"] })`; гайд и токены стиля: `craft_styles({ styleId })`.");
  return lines.join("\n");
}

function fitBudget(data: BriefData): string {
  const lists = ["rules", "antiPatterns", "principles", "checklists"] as const;
  let markdown = renderBriefMarkdown(data);
  while (markdown.length > BRIEF_MAX_CHARS) {
    const longest = [...lists].sort((a, b) => data[b].length - data[a].length)[0];
    const key = data[longest].length > 2 ? longest : ([...lists, "recipes"] as const).find((k) => data[k].length > 0);
    if (!key) break;
    data[key] = data[key].slice(0, -1);
    markdown = renderBriefMarkdown(data);
  }
  return markdown;
}

export function buildBrief(
  index: KnowledgeIndex,
  options: BriefOptions = {},
): BriefResult {
  const platforms: EntryPlatform[] =
    options.platforms && options.platforms.length > 0 ? options.platforms : ["all"];
  const rawTaskType = options.taskType ?? "feature";
  if (typeof rawTaskType !== "string" || !Object.hasOwn(TASK_DOMAIN_PRIORITY, rawTaskType)) {
    const allowed = Object.keys(TASK_DOMAIN_PRIORITY).join(", ");
    throw new Error(`Недопустимый taskType "${String(rawTaskType)}" (доступны: ${allowed})`);
  }
  const taskType = rawTaskType as BriefTaskType;

  const topics = new Set((options.topics ?? []).map((t) => t.trim().toLowerCase()).filter(Boolean));
  const scoped = index.entries.filter(
    (entry) =>
      matchesPlatforms(entry, platforms) &&
      !entry.tags.some((t) => OPT_IN_TAGS.includes(t) && !topics.has(t)),
  );

  const recipes =
    taskType === "bugfix" || taskType === "copy"
      ? []
      : scoped
          .filter((e) => e.kind === "recipe")
          .sort((a, b) => SEVERITY_WEIGHT[b.severity] - SEVERITY_WEIGHT[a.severity] || a.id.localeCompare(b.id))
          .map(toBriefItem);

  const topicBoost = (e: KnowledgeEntry) => (e.tags.some((t) => topics.has(t)) ? 1 : 0);

  const principles = scoped
    .filter((e) => e.kind === "principle")
    .sort((a, b) => {
      if (topicBoost(a) !== topicBoost(b)) return topicBoost(b) - topicBoost(a);
      const sevDiff = SEVERITY_WEIGHT[b.severity] - SEVERITY_WEIGHT[a.severity];
      if (sevDiff !== 0) return sevDiff;
      return a.id.localeCompare(b.id);
    })
    .slice(0, 6)
    .map(toBriefItem);

  const antiPatterns = scoped
    .filter(
      (e) =>
        e.kind === "anti-pattern" &&
        (e.severity === "critical" || e.severity === "high"),
    )
    .sort((a, b) => {
      if (topicBoost(a) !== topicBoost(b)) return topicBoost(b) - topicBoost(a);
      const sevDiff = SEVERITY_WEIGHT[b.severity] - SEVERITY_WEIGHT[a.severity];
      if (sevDiff !== 0) return sevDiff;
      const domDiff = domainScore(b.domain, taskType) - domainScore(a.domain, taskType);
      if (domDiff !== 0) return domDiff;
      return a.id.localeCompare(b.id);
    })
    .slice(0, 10)
    .map(toBriefItem);

  const rules = scoped
    .filter((e) => e.kind === "rule")
    .sort((a, b) => {
      if (topicBoost(a) !== topicBoost(b)) return topicBoost(b) - topicBoost(a);
      const specDiff =
        platformSpecificity(b, platforms) - platformSpecificity(a, platforms);
      if (specDiff !== 0) return specDiff;
      const domDiff = domainScore(b.domain, taskType) - domainScore(a.domain, taskType);
      if (domDiff !== 0) return domDiff;
      const sevDiff = SEVERITY_WEIGHT[b.severity] - SEVERITY_WEIGHT[a.severity];
      if (sevDiff !== 0) return sevDiff;
      return a.id.localeCompare(b.id);
    })
    .slice(0, 8)
    .map(toBriefItem);

  const checklists = scoped
    .filter((e) => e.kind === "checklist")
    .sort((a, b) => {
      const specDiff =
        platformSpecificity(b, platforms) - platformSpecificity(a, platforms);
      if (specDiff !== 0) return specDiff;
      return a.id.localeCompare(b.id);
    })
    .slice(0, 2)
    .map(toBriefItem);

  let resolvedProject: ProjectProfile | null = null;
  if (options.resolvedProject !== undefined) {
    resolvedProject = options.resolvedProject;
  } else if (options.project?.trim() || options.cwd?.trim()) {
    resolvedProject = resolveProject(resolveRootDir(), {
      projectId: options.project,
      cwd: options.cwd,
    });
    if (!resolvedProject && options.project?.trim() && index.projects?.length) {
      const wanted = options.project.trim().toLowerCase();
      resolvedProject = index.projects.find((p) => p.id.toLowerCase() === wanted) ?? null;
    }
  }

  let projectNotice: BriefProjectNotice | undefined;
  let effectiveStyleId = options.styleId?.trim() || undefined;
  let suppressStyleSelection = false;

  if (resolvedProject) {
    const metaLine = `Проект: **${resolvedProject.name}** (\`${resolvedProject.id}\`, слой: ${resolvedProject.scope}, режим: \`${resolvedProject.designMode}\`, статус: \`${resolvedProject.designStatus}\`).`;
    if (resolvedProject.designMode === "preserve" || resolvedProject.designStatus === "frozen") {
      suppressStyleSelection = true;
      const noticeLines = [
        metaLine,
        "НЕ меняй палитру, типографику, скругления и визуальный стиль без прямого запроса пользователя; применяй только инженерные правила, оптимизации и указанные заметки проекта.",
      ];
      if (resolvedProject.styleId) {
        noticeLines.push(
          `Привязанный стиль: \`${resolvedProject.styleId}\` — не навязывай смену стиля.`,
        );
      }
      if (resolvedProject.notes) {
        noticeLines.push(`Заметки проекта: ${resolvedProject.notes}`);
      }
      projectNotice = {
        title: "Статус проекта: дизайн защищён",
        lines: noticeLines,
      };
    } else if (resolvedProject.designMode === "audit-only") {
      suppressStyleSelection = true;
      const noticeLines = [
        metaLine,
        "Дизайн-код проекта сохраняется; предлагай только устранение анти-паттернов, UX-косяков и оптимизацию производительности.",
      ];
      if (resolvedProject.notes) {
        noticeLines.push(`Заметки проекта: ${resolvedProject.notes}`);
      }
      projectNotice = {
        title: `Статус проекта: ${resolvedProject.name} (audit-only)`,
        lines: noticeLines,
      };
    } else if (resolvedProject.designMode === "extract-style") {
      suppressStyleSelection = true;
      const noticeLines = [
        metaLine,
        "У проекта свой стиль — предложи пользователю сохранить его в общую базу `Kockers Craft` (пайплайн: название → токены → гайд → живая карточка в GUI).",
      ];
      if (resolvedProject.notes) {
        noticeLines.push(`Заметки проекта: ${resolvedProject.notes}`);
      }
      projectNotice = {
        title: `Статус проекта: ${resolvedProject.name} (extract-style)`,
        lines: noticeLines,
      };
    } else if (resolvedProject.designMode === "adopt-style") {
      if (!effectiveStyleId && resolvedProject.styleId) {
        effectiveStyleId = resolvedProject.styleId;
      }
      const noticeLines = [
        metaLine,
        ...(effectiveStyleId ? [`Используется стиль проекта: \`${effectiveStyleId}\`.`] : []),
        ...(resolvedProject.notes ? [`Заметки проекта: ${resolvedProject.notes}`] : []),
      ];
      projectNotice = {
        title: `Статус проекта: ${resolvedProject.name} (adopt-style)`,
        lines: noticeLines,
      };
    } else if (resolvedProject.designMode === "redesign") {
      const noticeLines = [
        metaLine,
        "Дизайн проекта открыт к переработке и выбору стиля.",
        ...(resolvedProject.notes ? [`Заметки проекта: ${resolvedProject.notes}`] : []),
      ];
      projectNotice = {
        title: `Статус проекта: ${resolvedProject.name} (redesign)`,
        lines: noticeLines,
      };
    }
  } else if (taskType !== "new-app") {
    projectNotice = {
      title: "Солидарность с существующим дизайном",
      lines: [
        "Не переписывай дизайн существующего проекта самовольно.",
        "Если у проекта уже есть свой стиль — предложи пользователю выбор (`preserve` / `audit-only` / `extract-style` / `adopt-style`) и сохрани статус проекта через `craft_projects` (`scope: \"local\"` для личного проекта, `scope: \"org\"` для общего в `kockers-development`).",
      ],
    };
  }

  let styleSelection: BriefData["styleSelection"];
  if (!suppressStyleSelection && !effectiveStyleId && (taskType === "new-app" || taskType === "redesign")) {
    styleSelection = {
      instruction:
        "Перед тем как верстать UI, предложи пользователю выбрать один из подстилей дизайна ниже или прислать визуальные референсы (скриншоты, ссылки, примеры) для разработки нового стиля. Базовые принципы и анти-паттерны Kockers Craft действуют при любом выбранном стиле.",
      availableStyles: index.styles.map((s) => ({
        id: s.id,
        name: s.name,
        tagline: s.tagline,
        status: s.status,
        bestFor: s.bestFor,
        avoidFor: s.avoidFor,
      })),
    };
  }

  let selectedStyle: BriefSelectedStyle | undefined;
  if (effectiveStyleId) {
    const wanted = effectiveStyleId.toLowerCase();
    const found = index.styles.find((s) => s.id.toLowerCase() === wanted);
    if (!found) {
      const available = index.styles.map((s) => s.id).join(", ") || "нет доступных стилей";
      throw new Error(`Подстиль "${effectiveStyleId}" не найден (доступны: ${available})`);
    }
    selectedStyle = {
      id: found.id,
      name: found.name,
      tagline: found.tagline,
      kit: Boolean(found.kit),
      kitStacks: found.kitStacks ?? [],
      card: buildStyleCard(found),
    };
  }

  const styleFrozen = suppressStyleSelection && !selectedStyle;
  const kitStacks = selectedStyle?.kitStacks ?? [];
  const composeKit = platforms.includes("android-compose") && kitStacks.includes("android-compose");
  const webStacks = kitStacks.filter((s) => s !== "android-compose").join("|");
  const kitInit = composeKit
    ? `craft init --style ${selectedStyle?.id} --stack android-compose --package <пакет>`
    : webStacks
      ? `craft init --style ${selectedStyle?.id} --stack ${webStacks}`
      : "";
  const kitAdd = composeKit
    ? "craft component add button card field --stack android-compose --package <пакет>"
    : `craft component add select dialog card --stack ${webStacks || "react"} (тот же, что в init)`;
  const pipeline = styleFrozen
    ? [
        "Сохраняй дизайн проекта: правь только то, что просит задача, и устраняй анти-паттерны ниже.",
        "Перед сдачей — `craft_check` по изменённым файлам до 0 ошибок.",
      ]
    : [
        selectedStyle?.kit && kitInit
          ? `Подключи набор: \`${kitInit}\` (MCP: \`craft_kit\` action init), компоненты — \`${kitAdd}\`.`
          : selectedStyle
            ? `Возьми токены и гайд: \`craft_styles({ styleId: "${selectedStyle.id}" })\`.`
            : "Согласуй стиль с пользователем (выбор выше), затем подключи его набор через `craft init`.",
        "Собирай экран по подходящему рецепту только из классов и компонентов набора: никаких своих контролов, нативных select и дат, случайных отступов и цветов.",
        `Перед сдачей — \`craft_check\` по изменённым файлам и \`craft_audit\` по живой странице, оба ${selectedStyle ? `со \`styleId: "${selectedStyle.id}"\` ` : ""}до 0 ошибок.`,
      ];

  const iconDir = options.cwd?.trim();
  const folderIconHint =
    iconDir && process.platform === "win32" && resolvedProject?.folderIcon !== "declined" && !hasFolderIcon(iconDir)
      ? `У папки проекта нет иконки. Один раз предложи пользователю сгенерировать её (скилл \`folder-icon\`). Откажется — \`craft projects set --id ${resolvedProject?.id ?? "<id>"} --folder-icon declined\`, и бриф больше не напомнит.`
      : undefined;

  const data: BriefData = {
    platforms,
    taskType,
    ...(resolvedProject ? { resolvedProject } : {}),
    ...(projectNotice ? { projectNotice } : {}),
    ...(folderIconHint ? { folderIconHint } : {}),
    pipeline,
    recipes,
    principles,
    antiPatterns,
    rules,
    checklists,
    ...(styleSelection ? { styleSelection } : {}),
    ...(selectedStyle ? { selectedStyle } : {}),
  };

  const markdown = fitBudget(data);
  return { ...data, markdown };
}

export function hasFolderIcon(dir: string): boolean {
  const ini = path.join(dir, "desktop.ini");
  if (!fs.existsSync(ini)) return false;
  const buf = fs.readFileSync(ini);
  const text = buf[0] === 0xff && buf[1] === 0xfe ? buf.toString("utf16le") : buf.toString("utf8");
  return /^\s*Icon(?:Resource|File)\s*=/im.test(text);
}
