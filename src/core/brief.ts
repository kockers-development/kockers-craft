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
  resolvedProject?: ProjectProfile | null;
}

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
  guideSummary: string;
  palette: StyleDefinition["palette"];
  radii: Record<string, string>;
  motion: StyleDefinition["motion"];
  typography: StyleDefinition["typography"];
  principles: string[];
  tokensCss: string;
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

function compactGuide(guide: string, maxChars = 1400): string {
  const clean = guide.trim();
  if (clean.length <= maxChars) return clean;
  const cut = clean.slice(0, maxChars);
  const lastBreak = cut.lastIndexOf("\n");
  const base = lastBreak > maxChars * 0.6 ? cut.slice(0, lastBreak) : cut;
  return `${base.trimEnd()}\n…`;
}

export function renderBriefMarkdown(brief: BriefData): string {
  const lines: string[] = [];
  lines.push(
    `# Бриф Kockers Craft (${brief.taskType}, платформы: ${brief.platforms.join(", ")})`,
  );

  if (brief.projectNotice) {
    lines.push("");
    lines.push(`## ${brief.projectNotice.title}`);
    for (const line of brief.projectNotice.lines) {
      lines.push(line);
    }
  }

  if (brief.styleSelection) {
    lines.push("");
    lines.push("## Выбор подстиля дизайна");
    lines.push(brief.styleSelection.instruction);
    if (brief.styleSelection.availableStyles.length > 0) {
      for (const style of brief.styleSelection.availableStyles) {
        lines.push(
          `- **${style.id}** («${style.name}»): ${style.tagline}. Подходит: ${style.bestFor.join("; ")}.`,
        );
      }
    } else {
      lines.push("- Подстили в базе ещё не добавлены — предложи референсы для нового стиля.");
    }
  }

  if (brief.selectedStyle) {
    const s = brief.selectedStyle;
    lines.push("");
    lines.push(`## Выбранный стиль: ${s.name} (${s.id})`);
    lines.push(s.tagline);
    lines.push(
      `- **Тёмная палитра:** ground ${s.palette.dark.ground}, surface ${s.palette.dark.surface}, raised ${s.palette.dark.raised}, fg ${s.palette.dark.fg}, accent ${s.palette.dark.accent}`,
    );
    lines.push(
      `- **Светлая палитра:** ground ${s.palette.light.ground}, surface ${s.palette.light.surface}, raised ${s.palette.light.raised}, fg ${s.palette.light.fg}, accent ${s.palette.light.accent}`,
    );
    lines.push(
      `- **Шрифты:** display ${s.typography.displayFont}; body ${s.typography.bodyFont}; mono ${s.typography.monoFont}`,
    );
    lines.push(
      `- **Скругления:** ${Object.entries(s.radii).map(([k, v]) => `${k}=${v}`).join(", ")}`,
    );
    lines.push(`- **Движение:** ${s.motion.philosophy}`);
    if (s.guideSummary) {
      lines.push("");
      lines.push("### Краткий гайд стиля");
      lines.push(s.guideSummary);
    }
  }

  if (brief.principles.length > 0) {
    lines.push("");
    lines.push("## Базовые принципы");
    for (const item of brief.principles) {
      lines.push(`- \`${item.id}\` **${item.title}** — ${item.summary}`);
    }
  }

  if (brief.antiPatterns.length > 0) {
    lines.push("");
    lines.push("## Критичные анти-паттерны (против AI-slop)");
    for (const item of brief.antiPatterns) {
      lines.push(`- [${item.severity}] \`${item.id}\` **${item.title}** — ${item.summary}`);
    }
  }

  if (brief.rules.length > 0) {
    lines.push("");
    lines.push("## Правила под платформу и задачу");
    for (const item of brief.rules) {
      lines.push(`- [${item.severity}] \`${item.id}\` **${item.title}** — ${item.summary}`);
    }
  }

  if (brief.checklists.length > 0) {
    lines.push("");
    lines.push("## Чеклисты");
    for (const item of brief.checklists) {
      lines.push(`- \`${item.id}\` **${item.title}** — ${item.summary}`);
    }
  }

  lines.push("");
  lines.push(
    "Полный текст карточки: `craft_get({ ids: [\"...\"] })`, полный гайд и токены стиля: `craft_styles({ styleId: \"...\" })`, проверка кода перед сдачей: `craft_check`.",
  );

  return lines.join("\n");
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

  const scoped = index.entries.filter((entry) => matchesPlatforms(entry, platforms));

  const principles = scoped
    .filter((e) => e.kind === "principle")
    .sort((a, b) => {
      const sevDiff = SEVERITY_WEIGHT[b.severity] - SEVERITY_WEIGHT[a.severity];
      if (sevDiff !== 0) return sevDiff;
      return a.id.localeCompare(b.id);
    })
    .slice(0, 10)
    .map(toBriefItem);

  const antiPatterns = scoped
    .filter(
      (e) =>
        e.kind === "anti-pattern" &&
        (e.severity === "critical" || e.severity === "high"),
    )
    .sort((a, b) => {
      const sevDiff = SEVERITY_WEIGHT[b.severity] - SEVERITY_WEIGHT[a.severity];
      if (sevDiff !== 0) return sevDiff;
      const domDiff = domainScore(b.domain, taskType) - domainScore(a.domain, taskType);
      if (domDiff !== 0) return domDiff;
      return a.id.localeCompare(b.id);
    })
    .slice(0, 16)
    .map(toBriefItem);

  const rules = scoped
    .filter((e) => e.kind === "rule" || e.kind === "recipe")
    .sort((a, b) => {
      const specDiff =
        platformSpecificity(b, platforms) - platformSpecificity(a, platforms);
      if (specDiff !== 0) return specDiff;
      const domDiff = domainScore(b.domain, taskType) - domainScore(a.domain, taskType);
      if (domDiff !== 0) return domDiff;
      const sevDiff = SEVERITY_WEIGHT[b.severity] - SEVERITY_WEIGHT[a.severity];
      if (sevDiff !== 0) return sevDiff;
      return a.id.localeCompare(b.id);
    })
    .slice(0, 14)
    .map(toBriefItem);

  const checklists = scoped
    .filter((e) => e.kind === "checklist")
    .sort((a, b) => {
      const specDiff =
        platformSpecificity(b, platforms) - platformSpecificity(a, platforms);
      if (specDiff !== 0) return specDiff;
      return a.id.localeCompare(b.id);
    })
    .slice(0, 3)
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
  if (!suppressStyleSelection && (taskType === "new-app" || taskType === "redesign")) {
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
      guideSummary: compactGuide(found.guide),
      palette: found.palette,
      radii: found.radii,
      motion: found.motion,
      typography: found.typography,
      principles: found.principles,
      tokensCss: found.tokensCss,
    };
  }

  const data: BriefData = {
    platforms,
    taskType,
    ...(resolvedProject ? { resolvedProject } : {}),
    ...(projectNotice ? { projectNotice } : {}),
    principles,
    antiPatterns,
    rules,
    checklists,
    ...(styleSelection ? { styleSelection } : {}),
    ...(selectedStyle ? { selectedStyle } : {}),
  };

  return {
    ...data,
    markdown: renderBriefMarkdown(data),
  };
}
