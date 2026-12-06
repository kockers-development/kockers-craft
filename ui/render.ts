import type {
  CheckIssue,
  CheckResult,
  EntryDomain,
  EntryKind,
  EntryPlatform,
  EntrySeverity,
  KnowledgeEntry,
  KnowledgeIndex,
  ProjectDesignMode,
  ProjectDesignStatus,
  ProjectProfile,
  ProjectScope,
  StyleColorSet,
  StyleDefinition,
} from "../src/core/types.js";
import {
  type NotifyFn,
  createIcon,
  h,
  renderAntiPatternDemo,
  renderStyleScene,
} from "./demos.js";

export type TabId = "catalog" | "anti-patterns" | "styles" | "checklists" | "projects";
export type EnvMode = "local" | "mcp" | "standalone";
export type KindFilter = "all" | EntryKind;
export type PlatformFilter =
  | "all"
  | "windows-tauri"
  | "android-compose"
  | "web"
  | "browser-ext"
  | "copy"
  | "qa";
export type ProjectScopeFilter = "all" | ProjectScope;
export type ProjectModeFilter = "all" | ProjectDesignMode;
export type StyleSubtab = "tokens" | "principles" | "guide";

export type ProjectFormValues = Omit<ProjectProfile, "updated">;

export interface GitStatus {
  isGitRepo: boolean;
  branch: string;
  files: Array<{ status: string; path: string }>;
  clean: boolean;
}

export interface EntryFormValues {
  id: string;
  title: string;
  kind: EntryKind;
  domain: EntryDomain;
  platforms: EntryPlatform[];
  severity: EntrySeverity;
  tags: string[];
  summary: string;
  body: string;
  demoId?: string;
  ruleId?: string;
  source?: string;
  avoid?: string;
  instead?: string;
}

export interface StyleFormValues {
  id: string;
  name: string;
  tagline: string;
  bestFor: string[];
  avoidFor: string[];
  principles: string[];
  dark: StyleColorSet;
  light: StyleColorSet;
  radiiCard: string;
  radiiControl: string;
  motionPhilosophy: string;
  displayFont: string;
  bodyFont: string;
  monoFont: string;
}

export interface UiState {
  mode: EnvMode;
  writable: boolean;
  theme: "dark" | "light";
  tab: TabId;
  index: KnowledgeIndex;
  searchQuery: string;
  kindFilter: KindFilter;
  platformFilter: PlatformFilter;
  openEntryId: string | null;
  styleThemes: Record<string, "dark" | "light">;
  styleSubtabs: Record<string, StyleSubtab>;
  activeChecklistId: string;
  checklistChecks: Record<string, Record<number, boolean>>;
  playgroundMode: "code" | "commit";
  playgroundExt: string;
  playgroundText: string;
  playgroundRunning: boolean;
  playgroundResult: CheckResult | null;
  playgroundNote: string | null;
  gitStatus: GitStatus;
  projects: ProjectProfile[];
  localProjectsHint: string;
  projectScopeFilter: ProjectScopeFilter;
  projectModeFilter: ProjectModeFilter;
}

export interface AppActions {
  onSearchChange: (query: string) => void;
  onKindFilter: (kind: KindFilter) => void;
  onPlatformFilter: (platform: PlatformFilter) => void;
  onResetFilters: () => void;
  onProjectScopeFilter: (scope: ProjectScopeFilter) => void;
  onProjectModeFilter: (mode: ProjectModeFilter) => void;
  onResetProjectFilters: () => void;
  onOpenEntry: (id: string) => void;
  onCloseDrawer: () => void;
  onOpenEntryEditor: (entry?: KnowledgeEntry) => void;
  onOpenDeleteConfirm: (entry: KnowledgeEntry) => void;
  onOpenProjectEditor: (project?: ProjectProfile) => void;
  onOpenProjectDeleteConfirm: (project: ProjectProfile) => void;
  onOpenStyleCreator: () => void;
  onCloseModal: () => void;
  onStyleThemeToggle: (styleId: string, theme: "dark" | "light") => void;
  onStyleSubtabChange: (styleId: string, subtab: StyleSubtab) => void;
  onSelectChecklist: (id: string) => void;
  onToggleChecklistItem: (checklistId: string, idx: number) => void;
  onResetChecklist: (checklistId: string) => void;
  onPlaygroundModeChange: (mode: "code" | "commit") => void;
  onPlaygroundExtChange: (ext: string) => void;
  onPlaygroundTextChange: (text: string) => void;
  onRunCheck: () => void;
  onCopyText: (text: string, label: string) => void;
  onSaveEntry: (values: EntryFormValues) => Promise<string | null>;
  onConfirmDeleteEntry: (id: string) => Promise<void>;
  onSaveProject: (values: ProjectFormValues, previous?: ProjectProfile) => Promise<string | null>;
  onConfirmDeleteProject: (project: ProjectProfile) => Promise<void>;
  onSaveStyle: (values: StyleFormValues) => Promise<string | null>;
  onCommitGit: (message: string) => Promise<string | null>;
  notify: NotifyFn;
}

const RU_PLURAL = new Intl.PluralRules("ru-RU");

function plural(n: number, one: string, few: string, many: string): string {
  const form = RU_PLURAL.select(n);
  if (form === "one") return `${n} ${one}`;
  if (form === "few") return `${n} ${few}`;
  return `${n} ${many}`;
}

export const KIND_LABELS: Record<EntryKind, string> = {
  principle: "Принцип",
  "anti-pattern": "Анти-паттерн",
  rule: "Правило",
  checklist: "Чеклист",
  recipe: "Рецепт",
};

export const DOMAIN_LABELS: Record<EntryDomain, string> = {
  design: "Дизайн",
  "ui-ux": "UI / UX",
  performance: "Скорость",
  architecture: "Архитектура",
  copy: "Тексты",
  qa: "QA",
  platform: "Платформа",
};

export const PLATFORM_LABELS: Record<EntryPlatform, string> = {
  all: "Все платформы",
  "windows-tauri": "Windows / Tauri",
  "android-compose": "Android",
  web: "Web",
  "browser-ext": "Расширения",
  desktop: "Десктоп",
};

export const SEVERITY_LABELS: Record<EntrySeverity, string> = {
  critical: "Критично",
  high: "Важно",
  medium: "Рекомендация",
  tip: "Совет",
};

const SEVERITY_DOT_CLASS: Record<EntrySeverity, string> = {
  critical: "status-dot--danger",
  high: "status-dot--warn",
  medium: "status-dot--info",
  tip: "status-dot--ok",
};

const PROJECT_SCOPE_LABELS: Record<ProjectScope, string> = {
  org: "Общий (org)",
  local: "Личный (ПК)",
};

const PROJECT_MODE_LABELS: Record<ProjectDesignMode, string> = {
  preserve: "Дизайн защищён",
  "audit-only": "Анти-паттерны и перф",
  "adopt-style": "По стилю",
  "extract-style": "Вынести стиль в базу",
  redesign: "Редизайн",
};

const PROJECT_MODE_SHORT_LABELS: Record<ProjectDesignMode, string> = {
  preserve: "Дизайн защищён",
  "audit-only": "Анти-паттерны и перф",
  "adopt-style": "По стилю",
  "extract-style": "Вынести стиль",
  redesign: "Редизайн",
};

const PROJECT_MODE_HINTS: Record<ProjectDesignMode, string> = {
  preserve: "Агент не меняет цвета, шрифты и визуальный язык проекта.",
  "audit-only": "Агент проверяет код на анти-паттерны и скорость, но не перерисовывает макет.",
  "adopt-style": "Агент применяет токены и компоненты выбранного стиля из базы.",
  "extract-style": "Агент разбирает интерфейс проекта, чтобы оформить и вынести стиль в базу.",
  redesign: "Проект открыт для обновления визуала — можно предлагать новый стиль и скетчи.",
};

const PROJECT_MODE_DOT_CLASS: Record<ProjectDesignMode, string> = {
  preserve: "status-dot--ok",
  "audit-only": "",
  "adopt-style": "",
  "extract-style": "status-dot--accent",
  redesign: "status-dot--warn",
};

const PROJECT_STATUS_LABELS: Record<ProjectDesignStatus, string> = {
  approved: "Утверждён",
  "in-progress": "В работе",
  "needs-cleanup": "Нужна чистка",
  frozen: "Заморожен",
};

const PROJECT_STATUS_DOT_CLASS: Record<ProjectDesignStatus, string> = {
  approved: "status-dot--ok",
  "in-progress": "status-dot--accent",
  "needs-cleanup": "status-dot--warn",
  frozen: "",
};

const COLOR_TOKEN_LABELS: Record<keyof StyleColorSet, string> = {
  ground: "Фон окна",
  surface: "Карточка",
  raised: "Карман",
  fg: "Основной текст",
  dim: "Вторичный текст",
  accent: "Акцент",
  accentInk: "Текст на акценте",
  danger: "Ошибка",
  ok: "Успех",
  line: "Разделитель",
};

function normalizeQuery(text: string): string {
  return text.toLowerCase().replace(/ё/g, "е").trim();
}

export function filterCatalogEntries(state: UiState): KnowledgeEntry[] {
  const terms = normalizeQuery(state.searchQuery).split(/\s+/).filter(Boolean);
  return state.index.entries.filter((entry) => {
    if (state.kindFilter !== "all" && entry.kind !== state.kindFilter) {
      return false;
    }
    if (state.platformFilter !== "all") {
      if (state.platformFilter === "copy") {
        if (entry.domain !== "copy") return false;
      } else if (state.platformFilter === "qa") {
        if (entry.domain !== "qa") return false;
      } else if (state.platformFilter === "windows-tauri") {
        if (!entry.platforms.includes("windows-tauri") && !entry.platforms.includes("desktop")) {
          return false;
        }
      } else if (!entry.platforms.includes(state.platformFilter)) {
        return false;
      }
    }
    if (terms.length > 0) {
      const haystack = normalizeQuery(
        `${entry.id} ${entry.title} ${entry.summary} ${entry.tags.join(" ")} ${entry.body}`,
      );
      for (const term of terms) {
        if (!haystack.includes(term)) return false;
      }
    }
    return true;
  });
}

function appendInlineMarkdown(parent: HTMLElement, text: string): void {
  const tokenRe = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parent.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      const strong = h("strong");
      appendInlineMarkdown(strong, token.slice(2, -2));
      parent.appendChild(strong);
    } else if (token.startsWith("`") && token.endsWith("`")) {
      parent.appendChild(h("code", { text: token.slice(1, -1) }));
    } else if (token.startsWith("[")) {
      const sep = token.indexOf("](");
      const label = token.slice(1, sep);
      const url = token.slice(sep + 2, -1).trim();
      if (/^https?:\/\//i.test(url)) {
        parent.appendChild(
          h("a", {
            text: label,
            attrs: { href: url, target: "_blank", rel: "noopener noreferrer" },
          }),
        );
      } else {
        parent.appendChild(document.createTextNode(label));
      }
    }
    lastIndex = tokenRe.lastIndex;
  }
  if (lastIndex < text.length) {
    parent.appendChild(document.createTextNode(text.slice(lastIndex)));
  }
}

export function renderMarkdown(markdown: string, onCopyCode: (code: string) => void): HTMLElement {
  const root = h("div", { className: "md-body" });
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i += 1;
      continue;
    }

    if (line.trim().startsWith("```")) {
      const lang = line.trim().slice(3).trim() || "text";
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      const codeText = codeLines.join("\n");
      const block = h(
        "div",
        { className: "code-block" },
        h(
          "div",
          { className: "code-block__head" },
          h("span", { className: "code-block__lang", text: lang }),
          h(
            "button",
            {
              className: "btn btn--surface btn--sm",
              attrs: { type: "button" },
              onClick: () => onCopyCode(codeText),
            },
            createIcon("copy", 14),
            "Копировать",
          ),
        ),
        h("pre", null, h("code", { text: codeText })),
      );
      root.appendChild(block);
      continue;
    }

    const headingMatch = line.match(/^(#{1,4})\s+(\S.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const tag = level === 1 ? "h1" : level === 2 ? "h2" : level === 3 ? "h3" : "h4";
      const heading = h(tag);
      appendInlineMarkdown(heading, headingMatch[2].trim());
      root.appendChild(heading);
      i += 1;
      continue;
    }

    if (line.trim().startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i += 1;
      }
      const bq = h("blockquote");
      appendInlineMarkdown(bq, quoteLines.join(" "));
      root.appendChild(bq);
      continue;
    }

    if (
      line.trim().startsWith("|") &&
      i + 1 < lines.length &&
      /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])
    ) {
      const parseCells = (row: string) =>
        row
          .trim()
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((c) => c.trim());
      const headers = parseCells(line);
      i += 2;
      const tbody = h("tbody");
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        const cells = parseCells(lines[i]);
        const tr = h("tr");
        for (let c = 0; c < headers.length; c += 1) {
          const td = h("td");
          appendInlineMarkdown(td, cells[c] ?? "");
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
        i += 1;
      }
      const theadRow = h("tr");
      for (const headCell of headers) {
        const th = h("th");
        appendInlineMarkdown(th, headCell);
        theadRow.appendChild(th);
      }
      root.appendChild(
        h("div", { className: "md-table-wrap" }, h("table", { className: "md-table" }, h("thead", null, theadRow), tbody)),
      );
      continue;
    }

    if (/^\s*[-*]\s+/.test(line)) {
      const ul = h("ul");
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        const itemText = lines[i].replace(/^\s*[-*]\s+/, "").replace(/^\[[ xX]\]\s+/, "");
        const li = h("li");
        appendInlineMarkdown(li, itemText);
        ul.appendChild(li);
        i += 1;
      }
      root.appendChild(ul);
      continue;
    }

    if (/^\s*\d+\.\s+/.test(line)) {
      const ol = h("ol");
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        const itemText = lines[i].replace(/^\s*\d+\.\s+/, "");
        const li = h("li");
        appendInlineMarkdown(li, itemText);
        ol.appendChild(li);
        i += 1;
      }
      root.appendChild(ol);
      continue;
    }

    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith("```") &&
      !/^#{1,4}\s+\S/.test(lines[i]) &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !lines[i].trim().startsWith(">")
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    if (paraLines.length === 0) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    const p = h("p");
    appendInlineMarkdown(p, paraLines.join(" "));
    root.appendChild(p);
  }

  return root;
}

function makeSeverityBadge(severity: EntrySeverity): HTMLElement {
  return h(
    "span",
    { className: `severity-badge severity-badge--${severity}` },
    h("span", { className: `status-dot ${SEVERITY_DOT_CLASS[severity]}`, attrs: { "aria-hidden": "true" } }),
    SEVERITY_LABELS[severity],
  );
}

function attachCardPressBehavior(card: HTMLElement): void {
  let startX = 0;
  let startY = 0;
  let active = false;

  const clear = () => {
    active = false;
    delete card.dataset.pressed;
  };

  card.addEventListener("pointerdown", (e) => {
    const target = e.target as HTMLElement | null;
    if (target && target.closest("button, a") && target.closest("button, a") !== card) {
      return;
    }
    startX = e.clientX;
    startY = e.clientY;
    active = true;
    card.dataset.pressed = "";
  });

  card.addEventListener("pointermove", (e) => {
    if (!active) return;
    if (Math.hypot(e.clientX - startX, e.clientY - startY) > 4) {
      clear();
    }
  });

  card.addEventListener("pointerup", clear);
  card.addEventListener("pointerleave", clear);
  card.addEventListener("pointercancel", clear);
}

function renderCatalogView(state: UiState, actions: AppActions): HTMLElement {
  const wrap = h("div", { className: "main-inner" });

  const searchInput = h("input", {
    className: "search-box__input",
    attrs: {
      id: "catalog-search",
      type: "text",
      placeholder: "Найти правило, тег или анти-паттерн…",
      value: state.searchQuery,
      "aria-label": "Поиск по базе знаний",
    },
  });

  const clearBtn = h(
    "button",
    {
      className: "search-box__clear",
      attrs: {
        id: "catalog-clear",
        type: "button",
        "aria-label": "Очистить поиск",
        ...(state.searchQuery ? {} : { hidden: "" }),
      },
      onClick: () => {
        searchInput.value = "";
        actions.onSearchChange("");
        searchInput.focus();
      },
    },
    createIcon("close", 12),
  );

  searchInput.addEventListener("input", () => {
    clearBtn.hidden = searchInput.value.length === 0;
    actions.onSearchChange(searchInput.value);
  });

  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && searchInput.value) {
      e.preventDefault();
      e.stopPropagation();
      searchInput.value = "";
      clearBtn.hidden = true;
      actions.onSearchChange("");
    }
  });

  const filtered = filterCatalogEntries(state);
  const countEl = h("span", {
    className: "catalog-meta",
    attrs: { id: "catalog-count" },
    text: `Показано ${plural(filtered.length, "запись", "записи", "записей")}`,
  });

  const kindChips = h("div", { className: "chip-group" });
  const kindItems: Array<{ id: KindFilter; label: string }> = [
    { id: "all", label: "Все" },
    { id: "anti-pattern", label: "Анти-паттерны" },
    { id: "principle", label: "Принципы" },
    { id: "rule", label: "Правила" },
    { id: "checklist", label: "Чеклисты" },
  ];
  if (state.index.counts.byKind.recipe > 0) {
    kindItems.push({ id: "recipe", label: "Рецепты" });
  }
  for (const item of kindItems) {
    kindChips.appendChild(
      h("button", {
        className: `chip${state.kindFilter === item.id ? " is-active" : ""}`,
        text: item.label,
        attrs: { type: "button" },
        onClick: () => actions.onKindFilter(item.id),
      }),
    );
  }

  const platChips = h("div", { className: "chip-group" });
  const platItems: Array<{ id: PlatformFilter; label: string }> = [
    { id: "all", label: "Все" },
    { id: "windows-tauri", label: "Windows / Tauri" },
    { id: "android-compose", label: "Android" },
    { id: "web", label: "Web" },
    { id: "browser-ext", label: "Расширения" },
    { id: "copy", label: "Тексты" },
    { id: "qa", label: "QA" },
  ];
  for (const item of platItems) {
    platChips.appendChild(
      h("button", {
        className: `chip${state.platformFilter === item.id ? " is-active" : ""}`,
        text: item.label,
        attrs: { type: "button" },
        onClick: () => actions.onPlatformFilter(item.id),
      }),
    );
  }

  const toolbar = h(
    "section",
    { className: "toolbar-card" },
    h(
      "div",
      { className: "search-row" },
      h(
        "div",
        { className: "search-box" },
        h("span", { className: "search-box__icon" }, createIcon("search", 16)),
        searchInput,
        clearBtn,
        h("kbd", { className: "kbd kbd--desktop", text: "/" }),
      ),
      countEl,
    ),
    h(
      "div",
      { className: "filter-rows" },
      h("div", { className: "filter-row" }, h("span", { className: "filter-row__label", text: "Тип" }), kindChips),
      h("div", { className: "filter-row" }, h("span", { className: "filter-row__label", text: "Фокус" }), platChips),
    ),
  );

  const resultsHost = h("div", { attrs: { id: "catalog-results" } }, buildCatalogResults(filtered, actions));
  wrap.append(toolbar, resultsHost);
  return wrap;
}

function buildCatalogResults(filtered: KnowledgeEntry[], actions: AppActions): HTMLElement {
  if (filtered.length === 0) {
    return h(
      "div",
      { className: "empty-state" },
      h("div", { className: "empty-state__title", text: "По этим фильтрам записей не нашлось" }),
      h("div", {
        className: "empty-state__desc",
        text: "Измени запрос или сбрось фильтры «Тип» и «Фокус», чтобы снова увидеть всю базу",
      }),
      h("button", {
        className: "btn btn--soft btn--sm",
        text: "Сбросить фильтры",
        attrs: { type: "button" },
        onClick: actions.onResetFilters,
      }),
    );
  }

  const grid = h("div", { className: "entries-grid" });
  for (const entry of filtered) {
    const card = h("button", {
      className: "entry-card",
      attrs: { type: "button" },
      onClick: () => actions.onOpenEntry(entry.id),
    });
    attachCardPressBehavior(card);

    const top = h(
      "div",
      { className: "entry-card__top" },
      makeSeverityBadge(entry.severity),
      h("span", { className: "kind-pill", text: KIND_LABELS[entry.kind] }),
    );

    const mid = h(
      "div",
      { className: "entry-card__body" },
      h("div", { className: "entry-card__title", text: entry.title }),
      h("div", { className: "entry-card__summary", text: entry.summary }),
    );

    const footTags = h("div", { className: "tags-row" });
    if (entry.platforms.length > 0) {
      const firstPlatform = entry.platforms[0];
      footTags.appendChild(h("span", { className: "tag-pill", text: PLATFORM_LABELS[firstPlatform] }));
    }
    for (const tag of entry.tags.slice(0, 2)) {
      footTags.appendChild(h("span", { className: "tag-pill", text: `#${tag}` }));
    }
    const extraTags = entry.tags.length > 2 ? entry.tags.length - 2 : 0;

    card.append(
      top,
      mid,
      h(
        "div",
        { className: "entry-card__foot" },
        footTags,
        extraTags > 0 ? h("span", { className: "tags-more", text: `+${extraTags}` }) : null,
      ),
    );
    grid.appendChild(card);
  }

  return grid;
}

export function renderCatalogResults(
  root: HTMLElement,
  state: UiState,
  actions: AppActions,
): void {
  const resultsHost = root.querySelector<HTMLElement>("#catalog-results");
  const countEl = root.querySelector<HTMLElement>("#catalog-count");
  if (!resultsHost || !countEl) {
    renderMainView(root, state, actions);
    return;
  }
  const searchInput = root.querySelector<HTMLInputElement>("#catalog-search");
  if (searchInput && searchInput.value !== state.searchQuery) {
    searchInput.value = state.searchQuery;
  }
  const clearBtn = root.querySelector<HTMLButtonElement>("#catalog-clear");
  if (clearBtn) {
    clearBtn.hidden = state.searchQuery.length === 0;
  }
  const filtered = filterCatalogEntries(state);
  countEl.textContent = `Показано ${plural(filtered.length, "запись", "записи", "записей")}`;
  resultsHost.replaceChildren(buildCatalogResults(filtered, actions));
}

function renderAntiPatternsView(state: UiState, actions: AppActions): HTMLElement {
  const wrap = h("div", { className: "main-inner" });
  const heading = h("h1", { className: "section-title" });
  heading.append(document.createTextNode("Галерея "), h("b", { text: "анти-паттернов" }));

  wrap.appendChild(
    h(
      "div",
      { className: "section-head" },
      h(
        "div",
        null,
        heading,
        h("p", {
          className: "section-lead",
          text: "Живые пары «Как не надо / Как надо» против шаблонных ошибок интерфейса, анимаций и русского текста.",
        }),
      ),
    ),
  );

  const items = state.index.entries.filter((e) => e.kind === "anti-pattern" || Boolean(e.demoId));
  if (items.length === 0) {
    wrap.appendChild(
      h(
        "div",
        { className: "empty-state" },
        h("div", { className: "empty-state__title", text: "Анти-паттерны не загружены" }),
        h("div", { className: "empty-state__desc", text: "Проверь, есть ли карточки в базе, или создай первую" }),
      ),
    );
    return wrap;
  }

  const grid = h("div", { className: "anti-grid" });
  for (const entry of items) {
    const card = h("article", { className: "anti-card" });

    const headLeft = h(
      "div",
      null,
      h(
        "div",
        { className: "tags-row" },
        makeSeverityBadge(entry.severity),
        entry.ruleId ? h("span", { className: "tag-pill tag-pill--mono", text: entry.ruleId }) : null,
      ),
      h("h2", { className: "anti-card__title", text: entry.title }),
    );

    const openBtn = h("button", {
      className: "btn btn--soft btn--sm",
      text: "Открыть карточку",
      attrs: { type: "button" },
      onClick: () => actions.onOpenEntry(entry.id),
    });

    card.appendChild(h("div", { className: "anti-card__head" }, headLeft, openBtn));
    card.appendChild(h("p", { className: "anti-card__summary", text: entry.summary }));

    if (entry.demoId) {
      const demo = renderAntiPatternDemo(entry.demoId, actions.notify);
      if (demo) card.appendChild(demo);
    }

    if (entry.avoid || entry.instead) {
      card.appendChild(
        h(
          "div",
          { className: "demo-anti-notes" },
          h(
            "div",
            { className: "demo-note-box" },
            h("strong", { text: "Как не надо" }),
            entry.avoid || "Указано в теле карточки",
          ),
          h(
            "div",
            { className: "demo-note-box" },
            h("strong", { text: "Как надо" }),
            entry.instead || "Указано в теле карточки",
          ),
        ),
      );
    }

    grid.appendChild(card);
  }

  wrap.appendChild(grid);
  return wrap;
}

function renderStylesView(state: UiState, actions: AppActions): HTMLElement {
  const wrap = h("div", { className: "main-inner" });
  const heading = h("h1", { className: "section-title" });
  heading.append(document.createTextNode("Стили "), h("b", { text: "дизайна" }));

  const headRight =
    state.mode === "local" && state.writable
      ? h(
          "button",
          {
            className: "btn btn--primary",
            attrs: { type: "button" },
            onClick: actions.onOpenStyleCreator,
          },
          createIcon("plus", 16),
          "Новый стиль",
        )
      : null;

  wrap.appendChild(
    h(
      "div",
      { className: "section-head" },
      h(
        "div",
        null,
        heading,
        h("p", {
          className: "section-lead",
          text: "Живые интерактивные витрины подстилей с независимым переключением темы, копированием токенов и полным гайдом.",
        }),
      ),
      headRight,
    ),
  );

  const list = h("div", { className: "styles-list" });
  for (const style of state.index.styles) {
    const previewTheme = state.styleThemes[style.id] ?? state.theme;
    const subtab = state.styleSubtabs[style.id] ?? "tokens";
    const card = h("article", { className: "style-showcase" });

    const themeSeg = h(
      "div",
      { className: "seg", attrs: { role: "group", "aria-label": `Тема витрины ${style.name}` } },
      h("button", {
        className: `seg__btn${previewTheme === "dark" ? " is-active" : ""}`,
        text: "Тёмная",
        attrs: { type: "button" },
        onClick: () => actions.onStyleThemeToggle(style.id, "dark"),
      }),
      h("button", {
        className: `seg__btn${previewTheme === "light" ? " is-active" : ""}`,
        text: "Светлая",
        attrs: { type: "button" },
        onClick: () => actions.onStyleThemeToggle(style.id, "light"),
      }),
    );

    const statusText =
      style.status === "stable" ? "Стабильный" : style.status === "draft" ? "Черновик" : "Пользовательский";

    card.appendChild(
      h(
        "div",
        { className: "style-showcase__head" },
        h(
          "div",
          null,
          h(
            "div",
            { className: "style-showcase__title-row" },
            h("h2", { className: "style-showcase__name", text: style.name }),
            h("span", { className: "tag-pill tag-pill--mono", text: style.id }),
            h("span", { className: "tag-pill tag-pill--accent", text: statusText }),
          ),
          h("p", { className: "style-showcase__tagline", text: style.tagline }),
        ),
        themeSeg,
      ),
    );

    card.appendChild(renderStyleScene(style, previewTheme, actions.notify));

    const subSeg = h(
      "div",
      { className: "seg", attrs: { role: "tablist", "aria-label": `Разделы стиля ${style.name}` } },
      h("button", {
        className: `seg__btn${subtab === "tokens" ? " is-active" : ""}`,
        text: "Токены",
        attrs: { type: "button", role: "tab", "aria-selected": String(subtab === "tokens") },
        onClick: () => actions.onStyleSubtabChange(style.id, "tokens"),
      }),
      h("button", {
        className: `seg__btn${subtab === "principles" ? " is-active" : ""}`,
        text: "Принципы и применимость",
        attrs: { type: "button", role: "tab", "aria-selected": String(subtab === "principles") },
        onClick: () => actions.onStyleSubtabChange(style.id, "principles"),
      }),
      h("button", {
        className: `seg__btn${subtab === "guide" ? " is-active" : ""}`,
        text: "Гайд и CSS",
        attrs: { type: "button", role: "tab", "aria-selected": String(subtab === "guide") },
        onClick: () => actions.onStyleSubtabChange(style.id, "guide"),
      }),
    );

    card.appendChild(subSeg);

    if (subtab === "tokens") {
      const swatches = h("div", { className: "swatch-grid" });
      const palette = style.palette[previewTheme];
      for (const [key, hex] of Object.entries(palette) as Array<[keyof StyleColorSet, string]>) {
        let copiedTimer: number | null = null;
        const hexEl = h("span", { className: "swatch-btn__hex", text: hex });
        const swatchBtn = h(
          "button",
          {
            className: "swatch-btn",
            attrs: { type: "button", "aria-label": `Копировать цвет ${key} ${hex}` },
            onClick: () => {
              actions.onCopyText(hex, `Скопирован цвет ${hex}`);
              swatchBtn.classList.add("is-copied");
              hexEl.textContent = "Скопировано";
              if (copiedTimer !== null) window.clearTimeout(copiedTimer);
              copiedTimer = window.setTimeout(() => {
                copiedTimer = null;
                swatchBtn.classList.remove("is-copied");
                hexEl.textContent = hex;
              }, 1200);
            },
          },
          h("span", { className: "swatch-btn__dot", style: { background: hex } }),
          h(
            "span",
            { className: "swatch-btn__meta" },
            h("span", { className: "swatch-btn__name", text: COLOR_TOKEN_LABELS[key] ?? key }),
            hexEl,
          ),
        );
        swatches.appendChild(swatchBtn);
      }

      const radiiBox = h("div", { className: "radii-pills" });
      for (const [rKey, rVal] of Object.entries(style.radii)) {
        radiiBox.appendChild(
          h(
            "div",
            { className: "radius-item" },
            h("span", { className: "radius-item__box", style: { borderRadius: rVal } }),
            h("span", { text: `${rKey}: ${rVal}` }),
          ),
        );
      }

      const motionList = h("ul", { className: "plain-list" });
      const motionPhilLi = h("li");
      appendInlineMarkdown(motionPhilLi, style.motion.philosophy);
      motionList.appendChild(motionPhilLi);
      for (const [k, v] of Object.entries(style.motion.curves)) {
        motionList.appendChild(h("li", { text: `${k}: ${v}` }));
      }
      if (Object.keys(style.motion.durations).length > 0) {
        const durLine = Object.entries(style.motion.durations)
          .map(([k, v]) => `${k} ${v}`)
          .join(" · ");
        motionList.appendChild(h("li", { text: `Длительности: ${durLine}` }));
      }

      const typoNotesEl = h("div", { className: "plain-list", style: { color: "var(--dim)", fontSize: "13px", paddingLeft: "0" } });
      appendInlineMarkdown(typoNotesEl, style.typography.notes);

      card.appendChild(swatches);
      card.appendChild(
        h(
          "div",
          { className: "tokens-subgrid" },
          h(
            "div",
            { className: "subpanel" },
            h("div", { className: "subpanel__title", text: "Шкала скруглений" }),
            radiiBox,
            h("div", { className: "subpanel__title", text: "Типографика", style: { marginTop: "8px" } }),
            typoNotesEl,
          ),
          h(
            "div",
            { className: "subpanel" },
            h("div", { className: "subpanel__title", text: "Движение и кривые" }),
            motionList,
          ),
        ),
      );
    } else if (subtab === "principles") {
      const prList = h("ul", { className: "plain-list" });
      for (const p of style.principles) {
        const li = h("li");
        appendInlineMarkdown(li, p);
        prList.appendChild(li);
      }

      const bestList = h("ul", { className: "plain-list" });
      for (const b of style.bestFor) {
        const li = h("li");
        appendInlineMarkdown(li, b);
        bestList.appendChild(li);
      }

      const avoidList = h("ul", { className: "plain-list" });
      for (const a of style.avoidFor) {
        const li = h("li");
        appendInlineMarkdown(li, a);
        avoidList.appendChild(li);
      }

      card.appendChild(
        h(
          "div",
          { className: "subpanel" },
          h("div", { className: "subpanel__title", text: "Ключевые принципы" }),
          prList,
        ),
      );
      card.appendChild(
        h(
          "div",
          { className: "tokens-subgrid" },
          h("div", { className: "subpanel" }, h("div", { className: "subpanel__title", text: "Когда выбирать" }), bestList),
          h(
            "div",
            { className: "subpanel" },
            h("div", { className: "subpanel__title", text: "Когда не подходит" }),
            avoidList.childNodes.length ? avoidList : h("div", { text: "Ограничений нет", style: { color: "var(--dim)" } }),
          ),
        ),
      );
    } else {
      const guideText = style.guide || "Гайд загружается…";
      const cssText = style.tokensCss || "CSS-токены загружаются…";
      card.appendChild(
        h(
          "div",
          { className: "subpanel" },
          renderMarkdown(guideText, (code) => actions.onCopyText(code, "Код скопирован")),
        ),
      );
      card.appendChild(
        h(
          "div",
          { className: "code-block" },
          h(
            "div",
            { className: "code-block__head" },
            h("span", { className: "code-block__lang", text: "tokens.css" }),
            h(
              "button",
              {
                className: "btn btn--surface btn--sm",
                attrs: { type: "button" },
                onClick: () => actions.onCopyText(cssText, "tokens.css скопирован"),
              },
              createIcon("copy", 14),
              "Копировать tokens.css",
            ),
          ),
          h("pre", null, h("code", { text: cssText })),
        ),
      );
    }

    list.appendChild(card);
  }

  wrap.appendChild(list);
  return wrap;
}

interface ParsedChecklistBlock {
  section: string;
  items: Array<{ index: number; text: string }>;
}

function parseChecklistBlocks(body: string): ParsedChecklistBlock[] {
  const blocks: ParsedChecklistBlock[] = [];
  let current: ParsedChecklistBlock = { section: "Пункты", items: [] };
  let itemIdx = 0;

  for (const line of body.replace(/\r\n/g, "\n").split("\n")) {
    const hMatch = line.match(/^#{1,4}\s+(.+)$/);
    if (hMatch) {
      if (current.items.length > 0) blocks.push(current);
      current = { section: hMatch[1].trim(), items: [] };
      continue;
    }
    const cMatch = line.match(/^\s*[-*]\s+\[[ xX]\]\s+(.+)$/);
    if (cMatch) {
      current.items.push({ index: itemIdx, text: cMatch[1].trim() });
      itemIdx += 1;
    }
  }
  if (current.items.length > 0) blocks.push(current);
  return blocks;
}

function renderChecklistsView(state: UiState, actions: AppActions): HTMLElement {
  const wrap = h("div", { className: "main-inner" });
  const heading = h("h1", { className: "section-title" });
  heading.append(document.createTextNode("Чеклисты и "), h("b", { text: "проверка" }));

  wrap.appendChild(
    h(
      "div",
      { className: "section-head" },
      h(
        "div",
        null,
        heading,
        h("p", {
          className: "section-lead",
          text: "Отмечай шаги перед запуском и проверяй фрагменты CSS, UI-кода, русских строк или сообщений коммита.",
        }),
      ),
    ),
  );

  const checklists = state.index.entries.filter((e) => e.kind === "checklist");
  const activeChecklist = checklists.find((c) => c.id === state.activeChecklistId) ?? checklists[0];

  const checklistPanel = h("section", { className: "panel-card" });
  if (activeChecklist) {
    const seg = h("div", { className: "chip-group" });
    for (const cl of checklists) {
      const raw = cl.title.replace(/^Чеклист\s+/i, "").trim();
      const label = raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : cl.title;
      seg.appendChild(
        h("button", {
          className: `chip${cl.id === activeChecklist.id ? " is-active" : ""}`,
          text: label,
          attrs: { type: "button" },
          onClick: () => actions.onSelectChecklist(cl.id),
        }),
      );
    }

    const blocks = parseChecklistBlocks(activeChecklist.body);
    const total = blocks.reduce((sum, b) => sum + b.items.length, 0);
    const checkedMap = state.checklistChecks[activeChecklist.id] ?? {};
    let done = 0;
    for (const b of blocks) {
      for (const it of b.items) {
        if (checkedMap[it.index]) done += 1;
      }
    }
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;

    checklistPanel.appendChild(seg);
    checklistPanel.appendChild(
      h(
        "div",
        { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" } },
        h("span", {
          className: "catalog-meta",
          text: `Отмечено ${done} из ${total} (${pct}%)`,
        }),
        h("button", {
          className: "btn btn--soft btn--sm",
          text: "Сбросить",
          attrs: { type: "button" },
          onClick: () => actions.onResetChecklist(activeChecklist.id),
        }),
      ),
    );
    checklistPanel.appendChild(
      h("div", { className: "progress-track" }, h("div", { className: "progress-fill", style: { width: `${pct}%` } })),
    );

    const listEl = h("div", { className: "checklist-items" });
    for (const block of blocks) {
      listEl.appendChild(h("div", { className: "checklist-section-title", text: block.section }));
      for (const item of block.items) {
        const isChecked = Boolean(checkedMap[item.index]);
        const textEl = h("span", { className: "check-item__text" });
        appendInlineMarkdown(textEl, item.text);
        const btn = h(
          "button",
          {
            className: `check-item${isChecked ? " is-checked" : ""}`,
            attrs: { type: "button", role: "checkbox", "aria-checked": String(isChecked) },
            onClick: () => actions.onToggleChecklistItem(activeChecklist.id, item.index),
          },
          h("span", { className: "check-box", attrs: { "aria-hidden": "true" } }, isChecked ? createIcon("check", 12) : null),
          textEl,
        );
        listEl.appendChild(btn);
      }
    }
    checklistPanel.appendChild(listEl);
  } else {
    checklistPanel.appendChild(h("div", { className: "empty-state__title", text: "Чеклисты не найдены" }));
  }

  const playgroundPanel = h("section", { className: "panel-card" });
  const pgTitle = h("h2", { className: "modal__title" });
  pgTitle.append(document.createTextNode("Живой "), h("b", { text: "чекер" }));

  const modeSeg = h(
    "div",
    { className: "seg" },
    h("button", {
      className: `seg__btn${state.playgroundMode === "code" ? " is-active" : ""}`,
      text: "Код / UI / Текст",
      attrs: { type: "button" },
      onClick: () => actions.onPlaygroundModeChange("code"),
    }),
    h("button", {
      className: `seg__btn${state.playgroundMode === "commit" ? " is-active" : ""}`,
      text: "Сообщение коммита",
      attrs: { type: "button" },
      onClick: () => actions.onPlaygroundModeChange("commit"),
    }),
  );

  const presetBadCss = [
    ".card {",
    "  border-radius: 16px;",
    "  border-left: 4px solid #ff5e6c;",
    "  padding: 10px;",
    "  scrollbar-width: thin;",
    "  animation: fade 200ms both;",
    "}",
  ].join("\n");

  const presetBadRu = [
    ["Операция", "выполнена", "успешно" + "!"].join(" "),
    ["Пожа" + "луйста,", "нажми" + "те", "зде" + "сь,", "чтобы"].join(" ") +
      " " +
      ["осу" + "ществить", "загрузку."].join(" "),
    ["Произо" + "шла", "ошибка" + "!"].join(" "),
  ].join("\n");

  const presetBadCommit = [
    "feat(ui): добавлена страница настроек",
    "",
    ["Co-Authored-By:", "Cla" + "ude", "<noreply@ant" + "hropic.com>"].join(" "),
  ].join("\n");

  const presetsRow = h(
    "div",
    { className: "chip-group" },
    h("button", {
      className: "chip",
      text: "Пример CSS с багами",
      attrs: { type: "button" },
      onClick: () => {
        actions.onPlaygroundTextChange(presetBadCss);
        actions.onPlaygroundExtChange(".css");
        actions.onPlaygroundModeChange("code");
      },
    }),
    h("button", {
      className: "chip",
      text: "Пример русского AI-слопа",
      attrs: { type: "button" },
      onClick: () => {
        actions.onPlaygroundTextChange(presetBadRu);
        actions.onPlaygroundExtChange(".txt");
        actions.onPlaygroundModeChange("code");
      },
    }),
    h("button", {
      className: "chip",
      text: "Пример коммита",
      attrs: { type: "button" },
      onClick: () => {
        actions.onPlaygroundTextChange(presetBadCommit);
        actions.onPlaygroundModeChange("commit");
      },
    }),
  );

  const extChips = h("div", { className: "chip-group" });
  if (state.playgroundMode === "code") {
    for (const ext of [".css", ".tsx", ".html", ".txt"]) {
      extChips.appendChild(
        h("button", {
          className: `chip${state.playgroundExt === ext ? " is-active" : ""}`,
          text: ext,
          attrs: { type: "button" },
          onClick: () => actions.onPlaygroundExtChange(ext),
        }),
      );
    }
  }

  const textarea = h("textarea", {
    className: "playground-textarea",
    attrs: {
      placeholder:
        state.playgroundMode === "commit"
          ? "Вставь сообщение коммита…"
          : "Вставь CSS, HTML, JSX или русский UI-текст…",
      "aria-label": "Фрагмент для проверки",
    },
  });
  textarea.value = state.playgroundText;
  textarea.addEventListener("input", () => actions.onPlaygroundTextChange(textarea.value));

  const runBtn = h(
    "button",
    {
      className: `btn btn--primary btn--fixed${state.playgroundRunning ? " is-busy" : ""}`,
      attrs: { type: "button" },
      onClick: actions.onRunCheck,
    },
    h("span", { className: "btn__state btn__state--idle", text: "Проверить" }),
    h(
      "span",
      { className: "btn__state btn__state--busy" },
      h("span", { className: "spinner", attrs: { "aria-hidden": "true" } }),
      "Проверяем",
    ),
  );
  if (state.playgroundRunning) runBtn.disabled = true;

  playgroundPanel.appendChild(
    h(
      "div",
      { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" } },
      pgTitle,
      modeSeg,
    ),
  );
  playgroundPanel.appendChild(presetsRow);
  if (extChips.childNodes.length) {
    playgroundPanel.appendChild(extChips);
  }
  playgroundPanel.appendChild(textarea);
  playgroundPanel.appendChild(
    h("div", { style: { display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" } }, runBtn),
  );

  if (state.playgroundNote) {
    playgroundPanel.appendChild(
      h("div", { className: "catalog-meta", text: state.playgroundNote }),
    );
  }

  if (state.playgroundResult) {
    const res = state.playgroundResult;
    if (res.issues.length === 0) {
      playgroundPanel.appendChild(
        h(
          "div",
          { className: "issue-card" },
          h(
            "div",
            { className: "issue-card__head" },
            h("span", { className: "severity-badge severity-badge--tip", text: "Замечаний нет" }),
          ),
          h("div", { className: "issue-card__hint", text: "Фрагмент чистый по всем правилам проверки" }),
        ),
      );
    } else {
      playgroundPanel.appendChild(
        h("div", {
          className: "catalog-meta",
          text: `Найдено ${plural(res.issues.length, "замечание", "замечания", "замечаний")} (${plural(res.summary.errors, "ошибка", "ошибки", "ошибок")}, ${plural(res.summary.warnings, "предупреждение", "предупреждения", "предупреждений")})`,
        }),
      );
      const issuesList = h("div", { className: "issues-list" });
      for (const issue of res.issues) {
        issuesList.appendChild(renderIssueCard(issue, actions));
      }
      playgroundPanel.appendChild(issuesList);
    }
  }

  wrap.appendChild(h("div", { className: "check-layout" }, checklistPanel, playgroundPanel));
  return wrap;
}

function renderIssueCard(issue: CheckIssue, actions: AppActions): HTMLElement {
  const sevClass =
    issue.severity === "error"
      ? "severity-badge--critical"
      : issue.severity === "warning"
        ? "severity-badge--high"
        : "severity-badge--medium";
  const sevText =
    issue.severity === "error" ? "Ошибка" : issue.severity === "warning" ? "Предупреждение" : "Заметка";

  return h(
    "div",
    { className: "issue-card" },
    h(
      "div",
      { className: "issue-card__head" },
      h("span", { className: `severity-badge ${sevClass}`, text: `${sevText} · строка ${issue.line}` }),
      h("button", {
        className: "chip chip--surface",
        text: issue.entryId,
        attrs: { type: "button" },
        onClick: () => actions.onOpenEntry(issue.entryId),
      }),
    ),
    h("div", { className: "issue-card__msg", text: issue.message }),
    issue.snippet ? h("pre", { className: "issue-card__snippet" }, h("code", { text: issue.snippet })) : null,
    h("div", { className: "issue-card__hint", text: issue.suggestion }),
  );
}

function renderProjectsView(state: UiState, actions: AppActions): HTMLElement {
  const wrap = h("div", { className: "main-inner" });
  const heading = h("h1", { className: "section-title" });
  heading.append(document.createTextNode("Реестр "), h("b", { text: "проектов" }));

  wrap.appendChild(
    h(
      "div",
      { className: "section-head" },
      h(
        "div",
        null,
        heading,
        h("p", {
          className: "section-lead",
          text: "Агент проверяет статус проекта перед правками и не трогает защищённый дизайн без спроса",
        }),
      ),
    ),
  );

  const localHint = state.localProjectsHint || "~/.kockers-craft/projects.local.json";
  const orgDesc = h("p", { className: "privacy-card__desc" });
  orgDesc.append(
    document.createTextNode("Хранятся в "),
    h("code", { text: "knowledge/projects.json" }),
    document.createTextNode(" и видны всей команде."),
  );

  const localDesc = h("p", { className: "privacy-card__desc" });
  localDesc.append(
    document.createTextNode("Хранятся в "),
    h("code", { text: localHint }),
    document.createTextNode(" — в Git не попадают и видны только тебе."),
  );

  const privacyBanner = h(
    "section",
    { className: "privacy-banner", attrs: { "aria-label": "Приватность хранения проектов" } },
    h(
      "div",
      { className: "privacy-card" },
      h(
        "div",
        { className: "privacy-card__head" },
        h("span", { className: "status-dot status-dot--accent", attrs: { "aria-hidden": "true" } }),
        h("span", { className: "privacy-card__title", text: "Общие (kockers-development)" }),
      ),
      orgDesc,
    ),
    h(
      "div",
      { className: "privacy-card" },
      h(
        "div",
        { className: "privacy-card__head" },
        h("span", { className: "status-dot status-dot--ok", attrs: { "aria-hidden": "true" } }),
        h("span", { className: "privacy-card__title", text: "Личные (только на этом ПК)" }),
      ),
      localDesc,
    ),
  );
  wrap.appendChild(privacyBanner);

  const filtered = state.projects.filter((project) => {
    if (state.projectScopeFilter !== "all" && project.scope !== state.projectScopeFilter) {
      return false;
    }
    if (state.projectModeFilter !== "all" && project.designMode !== state.projectModeFilter) {
      return false;
    }
    return true;
  });

  const canCreateProject = state.mode === "local" || state.writable;
  const canEditProject = (project: ProjectProfile): boolean => {
    if (state.mode === "standalone") return false;
    if (state.writable) return true;
    return state.mode === "local" && project.scope === "local";
  };

  const scopeChips = h("div", { className: "chip-group" });
  const scopeItems: Array<{ id: ProjectScopeFilter; label: string }> = [
    { id: "all", label: "Все" },
    { id: "org", label: "Общие" },
    { id: "local", label: "Личные" },
  ];
  for (const item of scopeItems) {
    scopeChips.appendChild(
      h("button", {
        className: `chip${state.projectScopeFilter === item.id ? " is-active" : ""}`,
        text: item.label,
        attrs: { type: "button" },
        onClick: () => actions.onProjectScopeFilter(item.id),
      }),
    );
  }

  const modeChips = h("div", { className: "chip-group" });
  const modeItems: Array<{ id: ProjectModeFilter; label: string }> = [
    { id: "all", label: "Все режимы" },
    { id: "preserve", label: PROJECT_MODE_SHORT_LABELS.preserve },
    { id: "audit-only", label: PROJECT_MODE_SHORT_LABELS["audit-only"] },
    { id: "adopt-style", label: PROJECT_MODE_SHORT_LABELS["adopt-style"] },
    { id: "extract-style", label: PROJECT_MODE_SHORT_LABELS["extract-style"] },
    { id: "redesign", label: PROJECT_MODE_SHORT_LABELS.redesign },
  ];
  for (const item of modeItems) {
    modeChips.appendChild(
      h("button", {
        className: `chip${state.projectModeFilter === item.id ? " is-active" : ""}`,
        text: item.label,
        attrs: { type: "button" },
        onClick: () => actions.onProjectModeFilter(item.id),
      }),
    );
  }

  const toolbarActions = h(
    "div",
    { className: "projects-toolbar__actions" },
    h("span", {
      className: "catalog-meta",
      text: `Показано ${plural(filtered.length, "проект", "проекта", "проектов")}`,
    }),
    canCreateProject
      ? h("button", {
          className: "btn btn--primary btn--sm",
          text: "+ Проект",
          attrs: { type: "button", id: "btn-new-project" },
          onClick: () => actions.onOpenProjectEditor(),
        })
      : null,
  );

  const toolbar = h(
    "section",
    { className: "toolbar-card" },
    h(
      "div",
      { className: "projects-toolbar__top" },
      h("div", { className: "filter-row" }, h("span", { className: "filter-row__label", text: "Видимость" }), scopeChips),
      toolbarActions,
    ),
    h("div", { className: "filter-row" }, h("span", { className: "filter-row__label", text: "Режим" }), modeChips),
  );
  wrap.appendChild(toolbar);

  if (state.projects.length === 0) {
    wrap.appendChild(
      h(
        "div",
        { className: "empty-state" },
        h("div", { className: "empty-state__title", text: "Проектов в реестре пока нет" }),
        h("div", {
          className: "empty-state__desc",
          text: "Добавь первый проект, чтобы агент знал его правила дизайна и не трогал готовый макет",
        }),
        canCreateProject
          ? h("button", {
              className: "btn btn--primary btn--sm",
              text: "+ Проект",
              attrs: { type: "button" },
              onClick: () => actions.onOpenProjectEditor(),
            })
          : null,
      ),
    );
    return wrap;
  }

  if (filtered.length === 0) {
    wrap.appendChild(
      h(
        "div",
        { className: "empty-state" },
        h("div", { className: "empty-state__title", text: "По этим фильтрам проектов нет" }),
        h("div", {
          className: "empty-state__desc",
          text: "Сбрось фильтр видимости или режима, чтобы снова увидеть весь список",
        }),
        h("button", {
          className: "btn btn--soft btn--sm",
          text: "Сбросить фильтры",
          attrs: { type: "button" },
          onClick: actions.onResetProjectFilters,
        }),
      ),
    );
    return wrap;
  }

  const showActionsCol = state.writable || filtered.some((p) => canEditProject(p));

  const theadRow = h(
    "tr",
    null,
    h("th", { text: "Проект", attrs: { scope: "col" } }),
    h("th", { text: "Видимость", attrs: { scope: "col" } }),
    h("th", { text: "Режим дизайна", attrs: { scope: "col" } }),
    h("th", { text: "Статус", attrs: { scope: "col" } }),
    h("th", { text: "Заметки агенту", attrs: { scope: "col" } }),
    showActionsCol
      ? h("th", { className: "projects-table__actions-col", text: "Действия", attrs: { scope: "col" } })
      : null,
  );

  const tbody = h("tbody");
  for (const project of filtered) {
    const dirName = project.match?.dirName?.trim();
    const includeDirName = Boolean(dirName && dirName.toLowerCase() !== project.name.trim().toLowerCase());
    const matchParts = [project.match?.repo, includeDirName ? dirName : undefined, project.match?.pathPrefix]
      .map((s) => s?.trim())
      .filter((s): s is string => Boolean(s));

    const projectCell = h(
      "td",
      null,
      h("div", { className: "project-cell__name", text: project.name }),
      matchParts.length > 0
        ? h("div", { className: "project-cell__match", text: matchParts.join(" · ") })
        : h("div", { className: "project-cell__match", text: project.id }),
    );
    const platforms = project.platforms ?? [];
    if (platforms.length > 0) {
      const platRow = h("div", { className: "project-cell__platforms" });
      for (const plat of platforms) {
        platRow.appendChild(h("span", { className: "tag-pill", text: PLATFORM_LABELS[plat] ?? plat }));
      }
      projectCell.appendChild(platRow);
    }

    const scopeCell = h(
      "td",
      { attrs: { "data-label": "Видимость" } },
      h(
        "span",
        { className: `scope-pill${project.scope === "local" ? " scope-pill--local" : ""}` },
        h("span", {
          className: `status-dot${project.scope === "local" ? " status-dot--ok" : ""}`,
          attrs: { "aria-hidden": "true" },
        }),
        PROJECT_SCOPE_LABELS[project.scope],
      ),
    );

    const dotClass = PROJECT_MODE_DOT_CLASS[project.designMode];
    const modePill = h(
      "span",
      { className: `mode-pill mode-pill--${project.designMode}` },
      h("span", {
        className: `status-dot${dotClass ? ` ${dotClass}` : ""}`,
        attrs: { "aria-hidden": "true" },
      }),
      PROJECT_MODE_LABELS[project.designMode],
    );
    const modeWrap = h("div", { className: "mode-cell" }, modePill);
    if (project.styleId) {
      const linkedStyle = state.index.styles.find((s) => s.id === project.styleId);
      const styleText = linkedStyle ? `${linkedStyle.name}` : project.styleId;
      modeWrap.appendChild(h("span", { className: "project-style-ref", text: styleText }));
    }
    const modeCell = h("td", { attrs: { "data-label": "Режим дизайна" } }, modeWrap);

    const statusDotClass = PROJECT_STATUS_DOT_CLASS[project.designStatus];
    const statusCell = h(
      "td",
      { attrs: { "data-label": "Статус" } },
      h(
        "span",
        { className: `status-pill status-pill--${project.designStatus}` },
        h("span", {
          className: `status-dot${statusDotClass ? ` ${statusDotClass}` : ""}`,
          attrs: { "aria-hidden": "true" },
        }),
        PROJECT_STATUS_LABELS[project.designStatus],
      ),
    );

    const notesWrap = h("div", { className: "project-notes" });
    if (project.notes) {
      notesWrap.appendChild(h("div", { className: "project-notes__text", text: project.notes }));
    }
    if (project.ignoreRules && project.ignoreRules.length > 0) {
      const ignoreRow = h("div", { className: "tags-row" });
      ignoreRow.appendChild(h("span", { className: "catalog-meta", text: "Без правил:" }));
      for (const ruleId of project.ignoreRules) {
        ignoreRow.appendChild(h("span", { className: "tag-pill tag-pill--mono", text: ruleId }));
      }
      notesWrap.appendChild(ignoreRow);
    }
    if (!project.notes && (!project.ignoreRules || project.ignoreRules.length === 0)) {
      notesWrap.appendChild(h("span", { className: "catalog-meta", text: "—" }));
    }
    const notesCell = h("td", { attrs: { "data-label": "Заметки агенту" } }, notesWrap);

    const tr = h("tr", null, projectCell, scopeCell, modeCell, statusCell, notesCell);

    if (showActionsCol) {
      const editable = canEditProject(project);
      const actionsCell = h("td", { attrs: { "data-label": "Действия" } });
      if (editable) {
        actionsCell.appendChild(
          h(
            "div",
            { className: "project-actions" },
            h(
              "button",
              {
                className: "btn btn--soft btn--sm",
                attrs: { type: "button", "aria-label": `Изменить ${project.name}` },
                onClick: () => actions.onOpenProjectEditor(project),
              },
              createIcon("edit", 14),
              "Изменить",
            ),
            h(
              "button",
              {
                className: "btn btn--danger-soft btn--sm",
                attrs: { type: "button", "aria-label": `Удалить ${project.name}` },
                onClick: () => actions.onOpenProjectDeleteConfirm(project),
              },
              createIcon("trash", 14),
              "Удалить",
            ),
          ),
        );
      } else {
        actionsCell.appendChild(
          h("div", { className: "project-actions" }, h("span", { className: "catalog-meta", text: "Только чтение" })),
        );
      }
      tr.appendChild(actionsCell);
    }

    tbody.appendChild(tr);
  }

  const tableCard = h(
    "section",
    { className: "projects-table-card" },
    h(
      "div",
      {
        className: "projects-table-wrap",
        attrs: { tabindex: "0", role: "region", "aria-label": "Таблица реестра проектов" },
      },
      h("table", { className: "projects-table" }, h("thead", null, theadRow), tbody),
    ),
  );
  wrap.appendChild(tableCard);
  return wrap;
}

export function renderMainView(
  root: HTMLElement,
  state: UiState,
  actions: AppActions,
): void {
  root.replaceChildren();
  if (state.tab === "catalog") {
    root.appendChild(renderCatalogView(state, actions));
  } else if (state.tab === "anti-patterns") {
    root.appendChild(renderAntiPatternsView(state, actions));
  } else if (state.tab === "styles") {
    root.appendChild(renderStylesView(state, actions));
  } else if (state.tab === "projects") {
    root.appendChild(renderProjectsView(state, actions));
  } else {
    root.appendChild(renderChecklistsView(state, actions));
  }
}

export function renderEntryDrawer(
  drawer: HTMLElement,
  entry: KnowledgeEntry,
  state: UiState,
  actions: AppActions,
): void {
  drawer.replaceChildren();

  const headerActions = h(
    "div",
    { className: "drawer__actions" },
    h(
      "button",
      {
        className: "btn btn--soft btn--sm",
        attrs: { type: "button" },
        onClick: () => actions.onCopyText(entry.id, `ID скопирован: ${entry.id}`),
      },
      createIcon("copy", 14),
      "Копировать ID",
    ),
  );

  if ((state.mode === "local" || state.mode === "mcp") && state.writable) {
    headerActions.appendChild(
      h(
        "button",
        {
          className: "btn btn--soft btn--sm",
          attrs: { type: "button" },
          onClick: () => actions.onOpenEntryEditor(entry),
        },
        createIcon("edit", 14),
        "Редактировать",
      ),
    );
  }

  if (state.mode === "local" && state.writable) {
    headerActions.appendChild(
      h(
        "button",
        {
          className: "btn btn--danger-soft btn--sm",
          attrs: { type: "button" },
          onClick: () => actions.onOpenDeleteConfirm(entry),
        },
        createIcon("trash", 14),
        "Удалить",
      ),
    );
  }

  const closeBtn = h(
    "button",
    {
      className: "btn btn--soft btn--sm btn--icon-sm",
      attrs: { type: "button", "aria-label": "Закрыть карточку" },
      onClick: actions.onCloseDrawer,
    },
    createIcon("close", 14),
  );

  const badges = h(
    "div",
    { className: "drawer__badges" },
    makeSeverityBadge(entry.severity),
    h("span", { className: "kind-pill", text: KIND_LABELS[entry.kind] }),
    h("span", { className: "tag-pill tag-pill--mono", text: entry.id }),
  );

  const head = h(
    "div",
    { className: "drawer__head" },
    h("div", { className: "drawer__top" }, badges, closeBtn),
    h("h2", { className: "drawer__title", attrs: { id: "drawer-title" }, text: entry.title }),
    headerActions,
  );

  const metaRow = h("div", { className: "tags-row" });
  metaRow.appendChild(h("span", { className: "tag-pill", text: DOMAIN_LABELS[entry.domain] }));
  for (const plat of entry.platforms) {
    metaRow.appendChild(h("span", { className: "tag-pill", text: PLATFORM_LABELS[plat] }));
  }
  if (entry.ruleId) {
    metaRow.appendChild(h("span", { className: "tag-pill tag-pill--mono", text: entry.ruleId }));
  }
  for (const tag of entry.tags) {
    metaRow.appendChild(h("span", { className: "tag-pill", text: `#${tag}` }));
  }

  const body = h("div", { className: "drawer__body" }, metaRow);
  body.appendChild(h("p", { className: "drawer__summary", text: entry.summary }));

  if (entry.demoId) {
    const demo = renderAntiPatternDemo(entry.demoId, actions.notify);
    if (demo) body.appendChild(demo);
  }

  if (entry.avoid || entry.instead) {
    body.appendChild(
      h(
        "div",
        { className: "demo-anti-notes" },
        h("div", { className: "demo-note-box" }, h("strong", { text: "Как не надо" }), entry.avoid || "—"),
        h("div", { className: "demo-note-box" }, h("strong", { text: "Как надо" }), entry.instead || "—"),
      ),
    );
  }

  body.appendChild(renderMarkdown(entry.body, (code) => actions.onCopyText(code, "Фрагмент кода скопирован")));
  body.appendChild(
    h("div", {
      className: "catalog-meta",
      text: `Файл: ${entry.filePath} · Обновлено: ${entry.updated}`,
    }),
  );

  drawer.append(head, body);
}

function makeModalHeader(titleLead: string, titleBold: string, onClose: () => void): HTMLElement {
  const titleEl = h("h2", { className: "modal__title", attrs: { id: "modal-title" } });
  titleEl.append(document.createTextNode(`${titleLead} `), h("b", { text: titleBold }));
  return h(
    "div",
    { className: "modal__head" },
    titleEl,
    h(
      "button",
      {
        className: "btn btn--soft btn--sm btn--icon-sm",
        attrs: { type: "button", "aria-label": "Закрыть окно" },
        onClick: onClose,
      },
      createIcon("close", 14),
    ),
  );
}

export function renderEntryEditorModal(
  modal: HTMLElement,
  existing: KnowledgeEntry | undefined,
  actions: AppActions,
): void {
  modal.replaceChildren();
  const isEdit = Boolean(existing);

  let selectedKind: EntryKind = existing?.kind ?? "rule";
  let selectedDomain: EntryDomain = existing?.domain ?? "ui-ux";
  let selectedSeverity: EntrySeverity = existing?.severity ?? "high";
  const selectedPlatforms = new Set<EntryPlatform>(existing?.platforms ?? ["windows-tauri"]);

  const bannerErr = h("div", { className: "form-banner-error", attrs: { hidden: "" } });

  const idInput = h("input", {
    className: "field__input",
    attrs: {
      type: "text",
      placeholder: "desktop-tauri/my-rule",
      value: existing?.id ?? "",
      ...(isEdit ? { readonly: "" } : {}),
    },
  });
  const idErr = h("div", { className: "field__error" });

  const titleInput = h("input", {
    className: "field__input",
    attrs: {
      type: "text",
      placeholder: "Например: Запрет боковой рамки карточки",
      value: existing?.title ?? "",
    },
  });
  const titleErr = h("div", { className: "field__error" });

  const tagsInput = h("input", {
    className: "field__input",
    attrs: {
      type: "text",
      placeholder: "ui-ux, focus, desktop",
      value: existing?.tags.join(", ") ?? "",
    },
  });
  const tagsErr = h("div", { className: "field__error" });

  const summaryInput = h("textarea", {
    className: "field__textarea",
    attrs: { placeholder: "1–2 коротких предложения для поисковой выдачи" },
    style: { minHeight: "76px" },
  });
  summaryInput.value = existing?.summary ?? "";
  const summaryErr = h("div", { className: "field__error" });

  const avoidInput = h("textarea", {
    className: "field__textarea",
    attrs: { rows: "2" },
    style: { minHeight: "68px" },
  });
  avoidInput.value = existing?.avoid ?? "";
  const insteadInput = h("textarea", {
    className: "field__textarea",
    attrs: { rows: "2" },
    style: { minHeight: "68px" },
  });
  insteadInput.value = existing?.instead ?? "";

  const bodyInput = h("textarea", {
    className: "field__textarea",
    attrs: { placeholder: "## Суть\n\nКороткое объяснение и решение…" },
    style: { minHeight: "152px", fontFamily: "var(--font-mono)", fontSize: "12px" },
  });
  bodyInput.value = existing?.body ?? "";
  const bodyErr = h("div", { className: "field__error" });

  const platErr = h("div", { className: "field__error" });

  const makeSingleChips = <T extends string>(
    items: Array<{ id: T; label: string }>,
    getVal: () => T,
    setVal: (v: T) => void,
  ) => {
    const group = h("div", { className: "chip-group" });
    const render = () => {
      for (const ch of Array.from(group.children) as HTMLElement[]) {
        ch.classList.toggle("is-active", ch.dataset.val === getVal());
      }
    };
    for (const it of items) {
      const btn = h("button", {
        className: `chip${getVal() === it.id ? " is-active" : ""}`,
        text: it.label,
        attrs: { type: "button", "data-val": it.id },
        onClick: () => {
          setVal(it.id);
          render();
        },
      });
      group.appendChild(btn);
    }
    return group;
  };

  const platGroup = h("div", { className: "chip-group" });
  const platOptions: EntryPlatform[] = ["all", "windows-tauri", "android-compose", "web", "browser-ext", "desktop"];
  for (const p of platOptions) {
    const btn = h("button", {
      className: `chip${selectedPlatforms.has(p) ? " is-active" : ""}`,
      text: PLATFORM_LABELS[p],
      attrs: { type: "button" },
      onClick: () => {
        if (selectedPlatforms.has(p)) selectedPlatforms.delete(p);
        else selectedPlatforms.add(p);
        btn.classList.toggle("is-active", selectedPlatforms.has(p));
        platErr.textContent = "";
      },
    });
    platGroup.appendChild(btn);
  }

  const clearFieldErr = (input: HTMLElement, errEl: HTMLElement) => {
    input.addEventListener("input", () => {
      input.classList.remove("is-error");
      errEl.textContent = "";
      bannerErr.hidden = true;
    });
  };
  clearFieldErr(idInput, idErr);
  clearFieldErr(titleInput, titleErr);
  clearFieldErr(tagsInput, tagsErr);
  clearFieldErr(summaryInput, summaryErr);
  clearFieldErr(bodyInput, bodyErr);

  const formBody = h(
    "div",
    { className: "modal__body" },
    bannerErr,
    h(
      "div",
      { className: "form-grid" },
      h("div", { className: "field" }, h("label", { className: "field__label", text: "ID записи" }), idInput, idErr),
      h("div", { className: "field" }, h("label", { className: "field__label", text: "Теги через запятую" }), tagsInput, tagsErr),
      h("div", { className: "field field--full" }, h("label", { className: "field__label", text: "Заголовок" }), titleInput, titleErr),
      h(
        "div",
        { className: "field field--full" },
        h("span", { className: "field__label", text: "Тип записи" }),
        makeSingleChips<EntryKind>(
          [
            { id: "rule", label: "Правило" },
            { id: "anti-pattern", label: "Анти-паттерн" },
            { id: "principle", label: "Принцип" },
            { id: "checklist", label: "Чеклист" },
            { id: "recipe", label: "Рецепт" },
          ],
          () => selectedKind,
          (v) => {
            selectedKind = v;
          },
        ),
      ),
      h(
        "div",
        { className: "field field--full" },
        h("span", { className: "field__label", text: "Домен" }),
        makeSingleChips<EntryDomain>(
          (Object.keys(DOMAIN_LABELS) as EntryDomain[]).map((d) => ({ id: d, label: DOMAIN_LABELS[d] })),
          () => selectedDomain,
          (v) => {
            selectedDomain = v;
          },
        ),
      ),
      h(
        "div",
        { className: "field field--full" },
        h("span", { className: "field__label", text: "Важность" }),
        makeSingleChips<EntrySeverity>(
          (Object.keys(SEVERITY_LABELS) as EntrySeverity[]).map((s) => ({ id: s, label: SEVERITY_LABELS[s] })),
          () => selectedSeverity,
          (v) => {
            selectedSeverity = v;
          },
        ),
      ),
      h("div", { className: "field field--full" }, h("span", { className: "field__label", text: "Платформы" }), platGroup, platErr),
      h("div", { className: "field field--full" }, h("label", { className: "field__label", text: "Краткое описание" }), summaryInput, summaryErr),
      h("div", { className: "field" }, h("label", { className: "field__label", text: "Как не надо (необязательно)" }), avoidInput),
      h("div", { className: "field" }, h("label", { className: "field__label", text: "Как надо (необязательно)" }), insteadInput),
      h("div", { className: "field field--full" }, h("label", { className: "field__label", text: "Текст карточки (Markdown)" }), bodyInput, bodyErr),
    ),
  );

  const saveBtn = h(
    "button",
    { className: "btn btn--primary btn--fixed", attrs: { type: "button" } },
    h("span", { className: "btn__state btn__state--idle", text: "Сохранить" }),
    h("span", { className: "btn__state btn__state--busy" }, h("span", { className: "spinner", attrs: { "aria-hidden": "true" } }), "Сохраняем"),
  );

  saveBtn.addEventListener("click", async () => {
    bannerErr.hidden = true;
    const idVal = idInput.value.trim();
    const titleVal = titleInput.value.trim();
    const tagsList = tagsInput.value
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const summaryVal = summaryInput.value.trim();
    const bodyVal = bodyInput.value.trim();

    let firstBad: HTMLElement | null = null;
    if (!/^[a-z0-9-]+(?:\/[a-z0-9-]+)?$/.test(idVal)) {
      idInput.classList.add("is-error");
      idErr.textContent = "Укажи ID вида group/name — строчные латинские буквы, цифры и дефис";
      firstBad = firstBad ?? idInput;
    }
    if (!titleVal) {
      titleInput.classList.add("is-error");
      titleErr.textContent = "Укажи заголовок карточки";
      firstBad = firstBad ?? titleInput;
    }
    if (tagsList.length === 0) {
      tagsInput.classList.add("is-error");
      tagsErr.textContent = "Добавь хотя бы один тег";
      firstBad = firstBad ?? tagsInput;
    }
    if (selectedPlatforms.size === 0) {
      platErr.textContent = "Выбери хотя бы одну платформу";
    }
    if (!summaryVal) {
      summaryInput.classList.add("is-error");
      summaryErr.textContent = "Напиши короткое описание карточки";
      firstBad = firstBad ?? summaryInput;
    }
    if (!bodyVal) {
      bodyInput.classList.add("is-error");
      bodyErr.textContent = "Заполни основной текст в Markdown";
      firstBad = firstBad ?? bodyInput;
    }

    if (firstBad || selectedPlatforms.size === 0) {
      firstBad?.focus();
      return;
    }

    saveBtn.classList.add("is-busy");
    saveBtn.disabled = true;
    const err = await actions.onSaveEntry({
      id: idVal,
      title: titleVal,
      kind: selectedKind,
      domain: selectedDomain,
      platforms: Array.from(selectedPlatforms),
      severity: selectedSeverity,
      tags: tagsList,
      summary: summaryVal,
      body: bodyVal,
      demoId: existing?.demoId,
      ruleId: existing?.ruleId,
      source: existing?.source,
      avoid: avoidInput.value.trim() || undefined,
      instead: insteadInput.value.trim() || undefined,
    });
    saveBtn.classList.remove("is-busy");
    saveBtn.disabled = false;

    if (err) {
      bannerErr.textContent = err;
      bannerErr.hidden = false;
    }
  });

  modal.append(
    makeModalHeader(isEdit ? "Редактировать" : "Новая", "запись", actions.onCloseModal),
    formBody,
    h(
      "div",
      { className: "modal__foot" },
      h("button", { className: "btn btn--soft", text: "Отмена", attrs: { type: "button" }, onClick: actions.onCloseModal }),
      saveBtn,
    ),
  );
}

export function renderDeleteConfirmModal(
  modal: HTMLElement,
  entry: KnowledgeEntry,
  actions: AppActions,
): void {
  modal.replaceChildren();
  const deleteBtn = h("button", {
    className: "btn btn--danger btn--fixed",
    attrs: { type: "button" },
  });
  deleteBtn.append(
    h("span", { className: "btn__state btn__state--idle", text: "Удалить" }),
    h("span", { className: "btn__state btn__state--busy" }, h("span", { className: "spinner", attrs: { "aria-hidden": "true" } }), "Удаляем"),
  );
  deleteBtn.addEventListener("click", async () => {
    deleteBtn.classList.add("is-busy");
    deleteBtn.disabled = true;
    await actions.onConfirmDeleteEntry(entry.id);
    deleteBtn.classList.remove("is-busy");
    deleteBtn.disabled = false;
  });

  modal.append(
    makeModalHeader("Удалить", `«${entry.title}»?`, actions.onCloseModal),
    h(
      "div",
      { className: "modal__body" },
      h("p", {
        text: `Удалим файл ${entry.filePath} с диска и сразу пересоберём индекс. Вернуть запись не получится.`,
      }),
    ),
    h(
      "div",
      { className: "modal__foot" },
      h("button", { className: "btn btn--soft", text: "Оставить", attrs: { type: "button" }, onClick: actions.onCloseModal }),
      deleteBtn,
    ),
  );
}

export function renderStyleCreatorModal(modal: HTMLElement, actions: AppActions): void {
  modal.replaceChildren();
  const bannerErr = h("div", { className: "form-banner-error", attrs: { hidden: "" } });

  const idInput = h("input", { className: "field__input", attrs: { type: "text", placeholder: "nordic-ink" } });
  const idErr = h("div", { className: "field__error" });
  const nameInput = h("input", { className: "field__input", attrs: { type: "text", placeholder: "Nordic Ink" } });
  const nameErr = h("div", { className: "field__error" });
  const taglineInput = h("input", {
    className: "field__input",
    attrs: { type: "text", placeholder: "Короткий девиз стиля в одной фразе" },
  });
  const taglineErr = h("div", { className: "field__error" });

  const darkGround = h("input", { className: "field__input", attrs: { type: "text", value: "#121316" } });
  const darkSurface = h("input", { className: "field__input", attrs: { type: "text", value: "#1b1d22" } });
  const darkRaised = h("input", { className: "field__input", attrs: { type: "text", value: "#252830" } });
  const darkAccent = h("input", { className: "field__input", attrs: { type: "text", value: "#52a8ff" } });
  const lightGround = h("input", { className: "field__input", attrs: { type: "text", value: "#f5f6f8" } });
  const lightSurface = h("input", { className: "field__input", attrs: { type: "text", value: "#ffffff" } });
  const lightRaised = h("input", { className: "field__input", attrs: { type: "text", value: "#ebedf2" } });
  const lightAccent = h("input", { className: "field__input", attrs: { type: "text", value: "#0b63c5" } });

  const radiusCard = h("input", { className: "field__input", attrs: { type: "text", value: "24px" } });
  const radiusControl = h("input", { className: "field__input", attrs: { type: "text", value: "999px" } });

  const bestForInput = h("textarea", {
    className: "field__textarea",
    style: { minHeight: "84px" },
  });
  bestForInput.value = "Рабочие панели и редакторы\nСправочники и десктоп-утилиты";

  const principlesInput = h("textarea", {
    className: "field__textarea",
    style: { minHeight: "84px" },
  });
  principlesInput.value = "Ступени тона вместо лишних рамок\nОдин контрастный акцент на экран";

  for (const [inp, err] of [
    [idInput, idErr],
    [nameInput, nameErr],
    [taglineInput, taglineErr],
  ] as const) {
    inp.addEventListener("input", () => {
      inp.classList.remove("is-error");
      err.textContent = "";
      bannerErr.hidden = true;
    });
  }

  const body = h(
    "div",
    { className: "modal__body" },
    bannerErr,
    h(
      "div",
      { className: "form-grid" },
      h("div", { className: "field" }, h("label", { className: "field__label", text: "ID стиля" }), idInput, idErr),
      h("div", { className: "field" }, h("label", { className: "field__label", text: "Название" }), nameInput, nameErr),
      h("div", { className: "field field--full" }, h("label", { className: "field__label", text: "Краткое описание" }), taglineInput, taglineErr),
      h("div", { className: "field" }, h("label", { className: "field__label", text: "Тёмная: фон окна" }), darkGround),
      h("div", { className: "field" }, h("label", { className: "field__label", text: "Светлая: фон окна" }), lightGround),
      h("div", { className: "field" }, h("label", { className: "field__label", text: "Тёмная: карточка" }), darkSurface),
      h("div", { className: "field" }, h("label", { className: "field__label", text: "Светлая: карточка" }), lightSurface),
      h("div", { className: "field" }, h("label", { className: "field__label", text: "Тёмная: карман" }), darkRaised),
      h("div", { className: "field" }, h("label", { className: "field__label", text: "Светлая: карман" }), lightRaised),
      h("div", { className: "field" }, h("label", { className: "field__label", text: "Тёмная: акцент" }), darkAccent),
      h("div", { className: "field" }, h("label", { className: "field__label", text: "Светлая: акцент" }), lightAccent),
      h("div", { className: "field" }, h("label", { className: "field__label", text: "Радиус карточки" }), radiusCard),
      h("div", { className: "field" }, h("label", { className: "field__label", text: "Радиус кнопок" }), radiusControl),
      h("div", { className: "field field--full" }, h("label", { className: "field__label", text: "Когда выбирать (по пункту на строку)" }), bestForInput),
      h("div", { className: "field field--full" }, h("label", { className: "field__label", text: "Принципы стиля (по пункту на строку)" }), principlesInput),
    ),
  );

  const saveBtn = h(
    "button",
    { className: "btn btn--primary btn--fixed", attrs: { type: "button" } },
    h("span", { className: "btn__state btn__state--idle", text: "Создать" }),
    h("span", { className: "btn__state btn__state--busy" }, h("span", { className: "spinner", attrs: { "aria-hidden": "true" } }), "Создаём"),
  );

  saveBtn.addEventListener("click", async () => {
    bannerErr.hidden = true;
    const idVal = idInput.value.trim();
    const nameVal = nameInput.value.trim();
    const tagVal = taglineInput.value.trim();
    let firstBad: HTMLElement | null = null;
    if (!/^[a-z0-9-]+$/.test(idVal)) {
      idInput.classList.add("is-error");
      idErr.textContent = "Только строчные латинские буквы, цифры и дефис";
      firstBad = firstBad ?? idInput;
    }
    if (!nameVal) {
      nameInput.classList.add("is-error");
      nameErr.textContent = "Укажи название стиля";
      firstBad = firstBad ?? nameInput;
    }
    if (!tagVal) {
      taglineInput.classList.add("is-error");
      taglineErr.textContent = "Напиши короткое описание стиля";
      firstBad = firstBad ?? taglineInput;
    }
    if (firstBad) {
      firstBad.focus();
      return;
    }

    const bestFor = bestForInput.value
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    const principles = principlesInput.value
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);

    saveBtn.classList.add("is-busy");
    saveBtn.disabled = true;
    const err = await actions.onSaveStyle({
      id: idVal,
      name: nameVal,
      tagline: tagVal,
      bestFor: bestFor.length ? bestFor : ["Интерфейсы инструментов и приложений"],
      avoidFor: [],
      principles: principles.length ? principles : ["Тональная глубина и высокий контраст"],
      dark: {
        ground: darkGround.value.trim() || "#121316",
        surface: darkSurface.value.trim() || "#1b1d22",
        raised: darkRaised.value.trim() || "#252830",
        fg: "#ececef",
        dim: "#a8a8af",
        accent: darkAccent.value.trim() || "#52a8ff",
        accentInk: "#121316",
        danger: "#ff8a80",
        ok: "#5fc98a",
        line: "#2e313a",
      },
      light: {
        ground: lightGround.value.trim() || "#f5f6f8",
        surface: lightSurface.value.trim() || "#ffffff",
        raised: lightRaised.value.trim() || "#ebedf2",
        fg: "#17171a",
        dim: "#56565e",
        accent: lightAccent.value.trim() || "#0b63c5",
        accentInk: "#ffffff",
        danger: "#b3261e",
        ok: "#1e7a45",
        line: "#d8dbe3",
      },
      radiiCard: radiusCard.value.trim() || "24px",
      radiiControl: radiusControl.value.trim() || "999px",
      motionPhilosophy: "Плавное сжатие и быстрая посадка без отскока.",
      displayFont: "Kockers, ui-sans-serif, system-ui, sans-serif",
      bodyFont: "Kockers, ui-sans-serif, system-ui, sans-serif",
      monoFont: "\"Cascadia Mono\", Consolas, monospace",
    });
    saveBtn.classList.remove("is-busy");
    saveBtn.disabled = false;

    if (err) {
      bannerErr.textContent = err;
      bannerErr.hidden = false;
    }
  });

  modal.append(
    makeModalHeader("Новый", "стиль", actions.onCloseModal),
    body,
    h(
      "div",
      { className: "modal__foot" },
      h("button", { className: "btn btn--soft", text: "Отмена", attrs: { type: "button" }, onClick: actions.onCloseModal }),
      saveBtn,
    ),
  );
}

export function renderGitModal(
  modal: HTMLElement,
  git: GitStatus,
  actions: AppActions,
): void {
  modal.replaceChildren();
  const bannerErr = h("div", { className: "form-banner-error", attrs: { hidden: "" } });

  const msgInput = h("input", {
    className: "field__input",
    attrs: {
      type: "text",
      placeholder: "feat(knowledge): добавлена новая карточка",
      value: "chore(knowledge): обновлена база знаний",
    },
  });
  const msgErr = h("div", { className: "field__error" });
  msgInput.addEventListener("input", () => {
    msgInput.classList.remove("is-error");
    msgErr.textContent = "";
    bannerErr.hidden = true;
  });

  const filesBox = h("div", { className: "git-files" });
  if (git.files.length === 0) {
    filesBox.appendChild(h("div", { className: "catalog-meta", text: "Изменённых файлов нет" }));
  } else {
    for (const f of git.files) {
      filesBox.appendChild(
        h(
          "div",
          { className: "git-file-row" },
          h("span", { className: "git-file-row__status", text: f.status }),
          h("span", { text: f.path }),
        ),
      );
    }
  }

  const commitBtn = h(
    "button",
    { className: "btn btn--primary btn--fixed", attrs: { type: "button" } },
    h("span", { className: "btn__state btn__state--idle", text: "Сохранить коммит" }),
    h("span", { className: "btn__state btn__state--busy" }, h("span", { className: "spinner", attrs: { "aria-hidden": "true" } }), "Коммитим"),
  );
  if (git.files.length === 0) {
    commitBtn.disabled = true;
  }

  commitBtn.addEventListener("click", async () => {
    bannerErr.hidden = true;
    const msg = msgInput.value.trim();
    if (!msg) {
      msgInput.classList.add("is-error");
      msgErr.textContent = "Напиши сообщение коммита";
      msgInput.focus();
      return;
    }
    commitBtn.classList.add("is-busy");
    commitBtn.disabled = true;
    const err = await actions.onCommitGit(msg);
    commitBtn.classList.remove("is-busy");
    commitBtn.disabled = false;
    if (err) {
      bannerErr.textContent = err;
      bannerErr.hidden = false;
    }
  });

  modal.append(
    makeModalHeader("Коммит в", `Git (${git.branch || "main"})`, actions.onCloseModal),
    h(
      "div",
      { className: "modal__body" },
      bannerErr,
      h("div", { className: "catalog-meta", text: `Изменения в рабочей копии (${plural(git.files.length, "файл", "файла", "файлов")})` }),
      filesBox,
      h(
        "div",
        { className: "field" },
        h("label", { className: "field__label", text: "Сообщение коммита (попадут knowledge/ и dist/index.json)" }),
        msgInput,
        msgErr,
      ),
    ),
    h(
      "div",
      { className: "modal__foot" },
      h("button", { className: "btn btn--soft", text: "Отмена", attrs: { type: "button" }, onClick: actions.onCloseModal }),
      commitBtn,
    ),
  );
}

function slugifyProjectId(raw: string): string {
  const map: Record<string, string> = {
    а: "a",
    б: "b",
    в: "v",
    г: "g",
    д: "d",
    е: "e",
    ё: "e",
    ж: "zh",
    з: "z",
    и: "i",
    й: "y",
    к: "k",
    л: "l",
    м: "m",
    н: "n",
    о: "o",
    п: "p",
    р: "r",
    с: "s",
    т: "t",
    у: "u",
    ф: "f",
    х: "h",
    ц: "ts",
    ч: "ch",
    ш: "sh",
    щ: "sch",
    ъ: "",
    ы: "y",
    ь: "",
    э: "e",
    ю: "yu",
    я: "ya",
  };
  let out = "";
  for (const ch of raw.toLowerCase()) {
    if (ch in map) {
      out += map[ch];
    } else if (/[a-z0-9]/.test(ch)) {
      out += ch;
    } else {
      out += "-";
    }
  }
  return out.replace(/-+/g, "-").replace(/^-|-$/g, "");
}

export function renderProjectEditorModal(
  modal: HTMLElement,
  existing: ProjectProfile | undefined,
  state: UiState,
  actions: AppActions,
): void {
  modal.replaceChildren();
  const isEdit = Boolean(existing);
  const canSaveOrg = state.writable || existing?.scope === "org";

  let selectedScope: ProjectScope = existing?.scope ?? "local";
  let selectedMode: ProjectDesignMode = existing?.designMode ?? "preserve";
  let selectedStatus: ProjectDesignStatus = existing?.designStatus ?? "approved";
  let selectedStyleId = existing?.styleId ?? "";
  const selectedPlatforms = new Set<EntryPlatform>(existing?.platforms ?? ["windows-tauri"]);
  let idManuallyEdited = isEdit;

  const bannerErr = h("div", { className: "form-banner-error", attrs: { hidden: "" } });
  const localHint = state.localProjectsHint || "~/.kockers-craft/projects.local.json";

  const scopeHint = h("div", { className: "field__hint" });
  const updateScopeHint = () => {
    if (selectedScope === "local") {
      scopeHint.textContent = `Сохранится в ${localHint} — не попадает в Git и виден только тебе.`;
    } else {
      scopeHint.textContent = "Сохранится в knowledge/projects.json и станет виден всей команде после коммита.";
    }
  };
  updateScopeHint();

  const idInput = h("input", {
    className: "field__input",
    attrs: {
      type: "text",
      placeholder: "booked",
      value: existing?.id ?? "",
      ...(isEdit ? { readonly: "" } : {}),
    },
  });
  const idErr = h("div", { className: "field__error" });

  const nameInput = h("input", {
    className: "field__input",
    attrs: {
      type: "text",
      placeholder: "Booked",
      value: existing?.name ?? "",
    },
  });
  const nameErr = h("div", { className: "field__error" });

  if (!isEdit) {
    idInput.addEventListener("input", () => {
      idManuallyEdited = idInput.value.trim().length > 0;
    });
    nameInput.addEventListener("input", () => {
      if (!idManuallyEdited) {
        idInput.value = slugifyProjectId(nameInput.value);
        idInput.classList.remove("is-error");
        idErr.textContent = "";
      }
    });
  }

  const modeHint = h("div", { className: "field__hint", text: PROJECT_MODE_HINTS[selectedMode] });

  const makeSingleChips = <T extends string>(
    items: Array<{ id: T; label: string }>,
    getVal: () => T,
    setVal: (v: T) => void,
    onChange?: () => void,
  ) => {
    const group = h("div", { className: "chip-group" });
    const sync = () => {
      for (const ch of Array.from(group.children) as HTMLElement[]) {
        ch.classList.toggle("is-active", ch.dataset.val === getVal());
      }
    };
    for (const it of items) {
      group.appendChild(
        h("button", {
          className: `chip${getVal() === it.id ? " is-active" : ""}`,
          text: it.label,
          attrs: { type: "button", "data-val": it.id },
          onClick: () => {
            setVal(it.id);
            sync();
            onChange?.();
          },
        }),
      );
    }
    return group;
  };

  const styleOptions: Array<{ id: string; label: string; dotColor?: string }> = [
    { id: "", label: "Свой уникальный" },
    ...state.index.styles.map((s) => ({
      id: s.id,
      label: s.name,
      dotColor: s.palette[state.theme].accent,
    })),
  ];
  if (selectedStyleId && !styleOptions.some((o) => o.id === selectedStyleId)) {
    styleOptions.push({ id: selectedStyleId, label: selectedStyleId });
  }

  const styleErr = h("div", { className: "field__error" });
  const styleTriggerVal = h("span", { className: "picker-trigger__val" });
  const styleTrigger = h(
    "button",
    {
      className: "picker-trigger",
      attrs: {
        type: "button",
        "aria-haspopup": "listbox",
        "aria-expanded": "false",
        "aria-label": "Выбрать стиль проекта",
      },
    },
    styleTriggerVal,
    createIcon("chevron", 14),
  );
  const styleMenu = h("div", {
    className: "picker-menu",
    attrs: { hidden: "", role: "listbox", "aria-label": "Стили дизайна" },
  });

  const syncStyleTrigger = () => {
    const current = styleOptions.find((o) => o.id === selectedStyleId) ?? styleOptions[0];
    styleTriggerVal.replaceChildren();
    if (current.dotColor) {
      styleTriggerVal.appendChild(
        h("span", {
          className: "status-dot",
          style: { background: current.dotColor },
          attrs: { "aria-hidden": "true" },
        }),
      );
    }
    styleTriggerVal.appendChild(document.createTextNode(current.label));
    if (current.id) {
      styleTriggerVal.appendChild(h("span", { className: "picker-option__id", text: current.id }));
    }
  };

  const closeStyleMenu = () => {
    styleMenu.hidden = true;
    styleTrigger.setAttribute("aria-expanded", "false");
  };

  styleTrigger.addEventListener("click", () => {
    const nextOpen = styleMenu.hidden;
    styleMenu.hidden = !nextOpen;
    styleTrigger.setAttribute("aria-expanded", String(nextOpen));
  });

  for (const opt of styleOptions) {
    const optBtn = h(
      "button",
      {
        className: `picker-option${opt.id === selectedStyleId ? " is-selected" : ""}`,
        attrs: {
          type: "button",
          role: "option",
          "aria-selected": String(opt.id === selectedStyleId),
          "data-style-id": opt.id,
        },
        onClick: () => {
          selectedStyleId = opt.id;
          styleErr.textContent = "";
          bannerErr.hidden = true;
          syncStyleTrigger();
          for (const child of Array.from(styleMenu.children) as HTMLElement[]) {
            const active = child.dataset.styleId === selectedStyleId;
            child.classList.toggle("is-selected", active);
            child.setAttribute("aria-selected", String(active));
          }
          closeStyleMenu();
          styleTrigger.focus();
        },
      },
      h(
        "span",
        { className: "picker-option__lead" },
        opt.dotColor
          ? h("span", {
              className: "status-dot",
              style: { background: opt.dotColor },
              attrs: { "aria-hidden": "true" },
            })
          : null,
        opt.label,
      ),
      opt.id ? h("span", { className: "picker-option__id", text: opt.id }) : null,
    );
    styleMenu.appendChild(optBtn);
  }
  syncStyleTrigger();

  const stylePickerWrap = h("div", { className: "picker-wrap" }, styleTrigger, styleMenu);

  const platErr = h("div", { className: "field__error" });
  const platGroup = h("div", { className: "chip-group" });
  const platOptions: EntryPlatform[] = ["all", "windows-tauri", "android-compose", "web", "browser-ext", "desktop"];
  for (const p of platOptions) {
    const btn = h("button", {
      className: `chip${selectedPlatforms.has(p) ? " is-active" : ""}`,
      text: PLATFORM_LABELS[p],
      attrs: { type: "button" },
      onClick: () => {
        if (selectedPlatforms.has(p)) selectedPlatforms.delete(p);
        else selectedPlatforms.add(p);
        btn.classList.toggle("is-active", selectedPlatforms.has(p));
        platErr.textContent = "";
      },
    });
    platGroup.appendChild(btn);
  }

  const repoInput = h("input", {
    className: "field__input",
    attrs: {
      type: "text",
      placeholder: "kockers-development/booked",
      value: existing?.match?.repo ?? "",
    },
  });
  const dirNameInput = h("input", {
    className: "field__input",
    attrs: {
      type: "text",
      placeholder: "Booked",
      value: existing?.match?.dirName ?? "",
    },
  });
  const pathPrefixInput = h("input", {
    className: "field__input",
    attrs: {
      type: "text",
      placeholder: "C:\\Projects\\Booked",
      value: existing?.scope === "local" ? (existing.match?.pathPrefix ?? "") : "",
    },
  });
  const pathPrefixField = h(
    "div",
    { className: "field field--full", attrs: selectedScope === "local" ? undefined : { hidden: "" } },
    h("label", { className: "field__label", text: "Локальный путь (pathPrefix)" }),
    pathPrefixInput,
  );
  const matchErr = h("div", { className: "field__error" });

  const ignoreRulesInput = h("input", {
    className: "field__input",
    attrs: {
      type: "text",
      placeholder: "spacing-grid, static-scale-one",
      value: existing?.ignoreRules?.join(", ") ?? "",
    },
  });

  const notesInput = h("textarea", {
    className: "field__textarea",
    attrs: { placeholder: "Что важно учесть агенту перед правками в этом проекте…" },
    style: { minHeight: "88px" },
  });
  notesInput.value = existing?.notes ?? "";

  const scopeLocalBtn = h("button", {
    className: `seg__btn${selectedScope === "local" ? " is-active" : ""}`,
    text: "Личный (ПК)",
    attrs: { type: "button" },
  });
  const scopeOrgBtn = h("button", {
    className: `seg__btn${selectedScope === "org" ? " is-active" : ""}`,
    text: "Общий (org)",
    attrs: { type: "button" },
  });
  if (!canSaveOrg) {
    scopeOrgBtn.disabled = true;
  }

  const syncScopeButtons = () => {
    scopeLocalBtn.classList.toggle("is-active", selectedScope === "local");
    scopeOrgBtn.classList.toggle("is-active", selectedScope === "org");
    updateScopeHint();
    if (selectedScope === "local") {
      pathPrefixField.hidden = false;
    } else {
      pathPrefixField.hidden = true;
      pathPrefixInput.value = "";
      pathPrefixInput.classList.remove("is-error");
    }
    matchErr.textContent = "";
    bannerErr.hidden = true;
  };

  scopeLocalBtn.addEventListener("click", () => {
    selectedScope = "local";
    syncScopeButtons();
  });
  scopeOrgBtn.addEventListener("click", () => {
    if (scopeOrgBtn.disabled) return;
    selectedScope = "org";
    syncScopeButtons();
  });

  const scopeSeg = h(
    "div",
    { className: "seg", attrs: { role: "group", "aria-label": "Видимость проекта" } },
    scopeLocalBtn,
    scopeOrgBtn,
  );

  const clearErr = (inp: HTMLElement, errEl: HTMLElement) => {
    inp.addEventListener("input", () => {
      inp.classList.remove("is-error");
      errEl.textContent = "";
      bannerErr.hidden = true;
    });
  };
  clearErr(idInput, idErr);
  clearErr(nameInput, nameErr);
  clearErr(repoInput, matchErr);
  clearErr(dirNameInput, matchErr);
  clearErr(pathPrefixInput, matchErr);

  const formBody = h(
    "div",
    { className: "modal__body" },
    bannerErr,
    h(
      "div",
      { className: "form-grid" },
      h(
        "div",
        { className: "field field--full" },
        h("span", { className: "field__label", text: "Видимость" }),
        scopeSeg,
        scopeHint,
      ),
      h("div", { className: "field" }, h("label", { className: "field__label", text: "ID проекта" }), idInput, idErr),
      h("div", { className: "field" }, h("label", { className: "field__label", text: "Название" }), nameInput, nameErr),
      h(
        "div",
        { className: "field field--full" },
        h("span", { className: "field__label", text: "Режим дизайна" }),
        makeSingleChips<ProjectDesignMode>(
          [
            { id: "preserve", label: PROJECT_MODE_SHORT_LABELS.preserve },
            { id: "audit-only", label: PROJECT_MODE_SHORT_LABELS["audit-only"] },
            { id: "adopt-style", label: PROJECT_MODE_SHORT_LABELS["adopt-style"] },
            { id: "extract-style", label: PROJECT_MODE_SHORT_LABELS["extract-style"] },
            { id: "redesign", label: PROJECT_MODE_SHORT_LABELS.redesign },
          ],
          () => selectedMode,
          (v) => {
            selectedMode = v;
          },
          () => {
            modeHint.textContent = PROJECT_MODE_HINTS[selectedMode];
            styleErr.textContent = "";
          },
        ),
        modeHint,
      ),
      h(
        "div",
        { className: "field field--full" },
        h("span", { className: "field__label", text: "Статус дизайна" }),
        makeSingleChips<ProjectDesignStatus>(
          [
            { id: "approved", label: PROJECT_STATUS_LABELS.approved },
            { id: "in-progress", label: PROJECT_STATUS_LABELS["in-progress"] },
            { id: "needs-cleanup", label: PROJECT_STATUS_LABELS["needs-cleanup"] },
            { id: "frozen", label: PROJECT_STATUS_LABELS.frozen },
          ],
          () => selectedStatus,
          (v) => {
            selectedStatus = v;
          },
        ),
      ),
      h("div", { className: "field field--full" }, h("span", { className: "field__label", text: "Стиль" }), stylePickerWrap, styleErr),
      h("div", { className: "field field--full" }, h("span", { className: "field__label", text: "Платформы" }), platGroup, platErr),
      h("div", { className: "field" }, h("label", { className: "field__label", text: "Репозиторий (org/repo)" }), repoInput),
      h("div", { className: "field" }, h("label", { className: "field__label", text: "Имя папки" }), dirNameInput),
      pathPrefixField,
      h("div", { className: "field field--full" }, matchErr),
      h(
        "div",
        { className: "field field--full" },
        h("label", { className: "field__label", text: "Отключённые правила чекера (через запятую)" }),
        ignoreRulesInput,
      ),
      h(
        "div",
        { className: "field field--full" },
        h("label", { className: "field__label", text: "Заметки для агента" }),
        notesInput,
      ),
    ),
  );

  formBody.addEventListener("pointerdown", (e) => {
    if (!styleMenu.hidden && !stylePickerWrap.contains(e.target as Node)) {
      closeStyleMenu();
    }
  });

  const saveBtn = h(
    "button",
    { className: "btn btn--primary btn--fixed", attrs: { type: "button" } },
    h("span", { className: "btn__state btn__state--idle", text: "Сохранить" }),
    h("span", { className: "btn__state btn__state--busy" }, h("span", { className: "spinner", attrs: { "aria-hidden": "true" } }), "Сохраняем"),
  );

  saveBtn.addEventListener("click", async () => {
    bannerErr.hidden = true;
    const idVal = idInput.value.trim();
    const nameVal = nameInput.value.trim();
    const repoVal = repoInput.value.trim();
    const dirNameVal = dirNameInput.value.trim();
    const pathPrefixVal = selectedScope === "local" ? pathPrefixInput.value.trim() : "";

    let firstBad: HTMLElement | null = null;
    if (!/^[a-z0-9-]+$/.test(idVal)) {
      idInput.classList.add("is-error");
      idErr.textContent = "Только строчные латинские буквы, цифры и дефис";
      firstBad = firstBad ?? idInput;
    }
    if (!nameVal) {
      nameInput.classList.add("is-error");
      nameErr.textContent = "Укажи название проекта";
      firstBad = firstBad ?? nameInput;
    }
    if (selectedMode === "adopt-style" && !selectedStyleId) {
      styleErr.textContent = "Выбери стиль из базы для режима «По стилю»";
      firstBad = firstBad ?? styleTrigger;
    }
    if (selectedPlatforms.size === 0) {
      platErr.textContent = "Выбери хотя бы одну платформу";
    }
    if (!repoVal && !dirNameVal && !pathPrefixVal) {
      matchErr.textContent = "Укажи репозиторий, имя папки или путь для сопоставления";
      repoInput.classList.add("is-error");
      firstBad = firstBad ?? repoInput;
    }

    if (firstBad || selectedPlatforms.size === 0) {
      firstBad?.focus();
      return;
    }

    const match: ProjectProfile["match"] = {};
    if (repoVal) match.repo = repoVal;
    if (dirNameVal) match.dirName = dirNameVal;
    if (selectedScope === "local" && pathPrefixVal) match.pathPrefix = pathPrefixVal;

    const ignoreRules = ignoreRulesInput.value
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const payload: ProjectFormValues = {
      id: idVal,
      name: nameVal,
      scope: selectedScope,
      designMode: selectedMode,
      designStatus: selectedStatus,
      ...(selectedStyleId ? { styleId: selectedStyleId } : {}),
      platforms: Array.from(selectedPlatforms),
      match,
      ...(ignoreRules.length > 0 ? { ignoreRules } : {}),
      ...(notesInput.value.trim() ? { notes: notesInput.value.trim() } : {}),
    };

    saveBtn.classList.add("is-busy");
    saveBtn.disabled = true;
    const err = await actions.onSaveProject(payload, existing);
    saveBtn.classList.remove("is-busy");
    saveBtn.disabled = false;

    if (err) {
      bannerErr.textContent = err;
      bannerErr.hidden = false;
    }
  });

  modal.append(
    makeModalHeader(isEdit ? "Редактировать" : "Новый", "проект", actions.onCloseModal),
    formBody,
    h(
      "div",
      { className: "modal__foot" },
      h("button", { className: "btn btn--soft", text: "Отмена", attrs: { type: "button" }, onClick: actions.onCloseModal }),
      saveBtn,
    ),
  );
}

export function renderProjectDeleteConfirmModal(
  modal: HTMLElement,
  project: ProjectProfile,
  state: UiState,
  actions: AppActions,
): void {
  modal.replaceChildren();
  const localHint = state.localProjectsHint || "~/.kockers-craft/projects.local.json";

  const deleteBtn = h("button", {
    className: "btn btn--danger btn--fixed",
    attrs: { type: "button" },
  });
  deleteBtn.append(
    h("span", { className: "btn__state btn__state--idle", text: "Удалить" }),
    h("span", { className: "btn__state btn__state--busy" }, h("span", { className: "spinner", attrs: { "aria-hidden": "true" } }), "Удаляем"),
  );
  deleteBtn.addEventListener("click", async () => {
    deleteBtn.classList.add("is-busy");
    deleteBtn.disabled = true;
    await actions.onConfirmDeleteProject(project);
    deleteBtn.classList.remove("is-busy");
    deleteBtn.disabled = false;
  });

  const descText =
    project.scope === "local"
      ? `Удалим проект «${project.name}» из локального реестра (${localHint}). Вернуть можно только повторным добавлением.`
      : `Удалим проект «${project.name}» из общего реестра (knowledge/projects.json). После коммита изменение увидят все.`;

  modal.append(
    makeModalHeader("Удалить", `«${project.name}»?`, actions.onCloseModal),
    h("div", { className: "modal__body" }, h("p", { text: descText })),
    h(
      "div",
      { className: "modal__foot" },
      h("button", { className: "btn btn--soft", text: "Оставить", attrs: { type: "button" }, onClick: actions.onCloseModal }),
      deleteBtn,
    ),
  );
}
