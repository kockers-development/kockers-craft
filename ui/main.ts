import type {
  CheckIssue,
  CheckResult,
  KnowledgeEntry,
  KnowledgeIndex,
  ProjectProfile,
  StyleDefinition,
} from "../src/core/types.js";
import { FALLBACK_INDEX, type ToastKind, createIcon, h } from "./demos.js";
import {
  type AppActions,
  type EntryFormValues,
  type GitStatus,
  type ProjectFormValues,
  type StyleFormValues,
  type TabId,
  type UiState,
  renderCatalogResults,
  renderDeleteConfirmModal,
  renderEntryDrawer,
  renderEntryEditorModal,
  renderGitModal,
  renderMainView,
  renderProjectDeleteConfirmModal,
  renderProjectEditorModal,
  renderStyleCreatorModal,
} from "./render.js";

interface JsonRpcMessage {
  jsonrpc?: string;
  id?: string | number;
  method?: string;
  params?: Record<string, unknown>;
  result?: unknown;
  error?: { code?: number; message?: string };
}

interface PendingRpc {
  resolve: (value: unknown) => void;
  reject: (reason: Error) => void;
  timer: number;
}

const STORAGE_THEME_KEY = "kc:theme";
const STORAGE_CHECKLIST_PREFIX = "kc:checklist:";
const NAV_KEYS = new Set([
  "Tab",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Home",
  "End",
  "PageUp",
  "PageDown",
]);

const elEnvBadge = document.getElementById("env-badge") as HTMLElement;
const elBtnNewEntry = document.getElementById("btn-new-entry") as HTMLButtonElement;
const elBtnGit = document.getElementById("btn-git") as HTMLButtonElement;
const elGitDot = document.getElementById("git-dot") as HTMLElement;
const elGitLabel = document.getElementById("git-label") as HTMLElement;
const elBtnTheme = document.getElementById("btn-theme") as HTMLButtonElement;
const elThemeIcon = document.getElementById("theme-icon") as HTMLElement;
const elThemeLabel = document.getElementById("theme-label") as HTMLElement;
const elMainTabs = document.getElementById("main-tabs") as HTMLElement;
const elMainTabsPill = document.getElementById("main-tabs-pill") as HTMLElement;
const elCountCatalog = document.getElementById("count-catalog") as HTMLElement;
const elCountAnti = document.getElementById("count-anti-patterns") as HTMLElement;
const elCountStyles = document.getElementById("count-styles") as HTMLElement;
const elCountChecklists = document.getElementById("count-checklists") as HTMLElement;
const elCountProjects = document.getElementById("count-projects") as HTMLElement;
const elMainScroll = document.getElementById("main-scroll") as HTMLElement;
const elMainContent = document.getElementById("main-content") as HTMLElement;
const elDrawerScrim = document.getElementById("drawer-scrim") as HTMLElement;
const elEntryDrawer = document.getElementById("entry-drawer") as HTMLElement;
const elModalScrim = document.getElementById("modal-scrim") as HTMLElement;
const elModalPanel = document.getElementById("modal-panel") as HTMLElement;
const elToastHost = document.getElementById("toast-host") as HTMLElement;

function safeStorageGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
  }
}

function loadInitialTheme(): "dark" | "light" {
  const saved = safeStorageGet(STORAGE_THEME_KEY);
  if (saved === "dark" || saved === "light") return saved;
  return "dark";
}

function loadSavedChecklists(entries: KnowledgeEntry[]): Record<string, Record<number, boolean>> {
  const map: Record<string, Record<number, boolean>> = {};
  for (const e of entries) {
    if (e.kind !== "checklist") continue;
    const raw = safeStorageGet(`${STORAGE_CHECKLIST_PREFIX}${e.id}`);
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as Record<number, boolean>;
      if (parsed && typeof parsed === "object") map[e.id] = parsed;
    } catch {
    }
  }
  return map;
}

const state: UiState = {
  mode: "standalone",
  writable: false,
  theme: loadInitialTheme(),
  tab: "catalog",
  index: FALLBACK_INDEX,
  searchQuery: "",
  kindFilter: "all",
  platformFilter: "all",
  openEntryId: null,
  styleThemes: {},
  styleSubtabs: {},
  activeChecklistId: FALLBACK_INDEX.entries.find((e) => e.kind === "checklist")?.id ?? "",
  checklistChecks: loadSavedChecklists(FALLBACK_INDEX.entries),
  playgroundMode: "code",
  playgroundExt: ".css",
  playgroundText: "",
  playgroundRunning: false,
  playgroundResult: null,
  playgroundNote: null,
  gitStatus: { isGitRepo: false, branch: "", files: [], clean: true },
  projects: FALLBACK_INDEX.projects ?? [],
  localProjectsHint: "~/.kockers-craft/projects.local.json",
  projectScopeFilter: "all",
  projectModeFilter: "all",
};

let rpcNextId = 1;
const pendingRpc = new Map<string | number, PendingRpc>();
let mcpConnected = false;
let receivedToolResult = false;
const fetchedEntryIds = new Set<string>();
const fetchedStyleIds = new Set<string>();
let themeSwitchSeq = 0;
let lastPillTab: TabId | null = null;
let tabsPillPositioned = false;
let animateTabEntrance = false;
const overlayState = new WeakMap<HTMLElement, { token: number; timer: number | null }>();

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function getOverlaySlot(scrim: HTMLElement): { token: number; timer: number | null } {
  let slot = overlayState.get(scrim);
  if (!slot) {
    slot = { token: 0, timer: null };
    overlayState.set(scrim, slot);
  }
  return slot;
}

function isOverlayActive(scrim: HTMLElement): boolean {
  return !scrim.hidden && !scrim.classList.contains("is-closing");
}

function openOverlay(scrim: HTMLElement): void {
  const slot = getOverlaySlot(scrim);
  slot.token += 1;
  if (slot.timer !== null) {
    window.clearTimeout(slot.timer);
    slot.timer = null;
  }
  scrim.classList.remove("is-closing");
  scrim.hidden = false;
  if (prefersReducedMotion()) {
    scrim.classList.add("is-open");
    return;
  }
  scrim.classList.remove("is-open");
  void scrim.offsetWidth;
  scrim.classList.add("is-open");
}

function closeOverlay(scrim: HTMLElement, durationMs: number, onClosed?: () => void): void {
  const slot = getOverlaySlot(scrim);
  slot.token += 1;
  const myToken = slot.token;
  if (slot.timer !== null) {
    window.clearTimeout(slot.timer);
    slot.timer = null;
  }
  scrim.classList.remove("is-open");
  if (prefersReducedMotion() || scrim.hidden) {
    scrim.classList.remove("is-closing");
    scrim.hidden = true;
    onClosed?.();
    return;
  }
  scrim.classList.add("is-closing");
  slot.timer = window.setTimeout(() => {
    if (slot.token !== myToken) return;
    slot.timer = null;
    scrim.classList.remove("is-closing");
    scrim.hidden = true;
    onClosed?.();
  }, durationMs);
}

function applyTheme(theme: "dark" | "light", persist = false, disableTransitions = false): void {
  const root = document.documentElement;
  let seq = 0;
  if (disableTransitions) {
    themeSwitchSeq += 1;
    seq = themeSwitchSeq;
    root.classList.add("is-theme-switching");
  }
  state.theme = theme;
  root.setAttribute("data-theme", theme);
  root.style.colorScheme = theme;
  elThemeIcon.replaceChildren(createIcon(theme === "dark" ? "moon" : "sun", 14));
  elThemeLabel.textContent = theme === "dark" ? "Тёмная" : "Светлая";
  if (persist) {
    safeStorageSet(STORAGE_THEME_KEY, theme);
  }
  if (disableTransitions) {
    void getComputedStyle(root).opacity;
    requestAnimationFrame(() => {
      if (themeSwitchSeq === seq) {
        root.classList.remove("is-theme-switching");
      }
    });
  }
}

function notify(message: string, kind: ToastKind = "info"): void {
  const activeToasts = Array.from(elToastHost.children).filter(
    (el) => !el.classList.contains("is-leaving"),
  );
  while (activeToasts.length >= 3) {
    const oldest = activeToasts.shift();
    oldest?.remove();
  }
  const toast = h("div", {
    className: `toast${kind === "error" ? " toast--error" : ""}`,
    attrs: { role: kind === "error" ? "alert" : "status" },
  });
  if (kind === "ok") {
    toast.appendChild(h("span", { className: "status-dot status-dot--ok", attrs: { "aria-hidden": "true" } }));
  } else if (kind === "info") {
    toast.appendChild(h("span", { className: "status-dot status-dot--accent", attrs: { "aria-hidden": "true" } }));
  }
  toast.appendChild(document.createTextNode(message));
  elToastHost.appendChild(toast);
  window.setTimeout(() => {
    if (!toast.isConnected) return;
    if (prefersReducedMotion()) {
      toast.remove();
      return;
    }
    toast.classList.add("is-leaving");
    window.setTimeout(() => {
      toast.remove();
    }, 190);
  }, 4500);
}

async function copyText(text: string, label: string): Promise<void> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      notify(label, "ok");
      return;
    }
  } catch {
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    if (ok) {
      notify(label, "ok");
      return;
    }
  } catch {
  }
  notify("Не удалось скопировать в буфер обмена", "error");
}

function syncTabsPill(instant = false): void {
  const active = elMainTabs.querySelector<HTMLElement>(".nav-tab.is-active");
  if (!active) return;
  const navRect = elMainTabs.getBoundingClientRect();
  const tabRect = active.getBoundingClientRect();
  const w = tabRect.width;
  const h = tabRect.height;
  if (w === 0 || h === 0) return;
  const x = tabRect.left - navRect.left + elMainTabs.scrollLeft;
  const y = tabRect.top - navRect.top + elMainTabs.scrollTop;
  const shouldBeInstant = !tabsPillPositioned || instant || prefersReducedMotion();
  if (shouldBeInstant) {
    elMainTabsPill.classList.add("is-instant");
  }
  elMainTabsPill.style.width = `${w}px`;
  elMainTabsPill.style.height = `${h}px`;
  elMainTabsPill.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  elMainTabsPill.classList.add("is-ready");
  if (!instant && elMainTabs.scrollWidth > elMainTabs.clientWidth) {
    active.scrollIntoView({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      inline: "nearest",
      block: "nearest",
    });
  }
  if (shouldBeInstant) {
    void elMainTabsPill.offsetWidth;
    elMainTabsPill.classList.remove("is-instant");
    tabsPillPositioned = true;
  }
}

function syncHeader(): void {
  const ver = state.index.version ? `v${state.index.version}` : "";
  if (state.mode === "local") {
    elEnvBadge.textContent = `Локальный сервер ${ver}`.trim();
  } else if (state.mode === "mcp") {
    elEnvBadge.textContent = `MCP App ${ver}`.trim();
  } else {
    elEnvBadge.textContent = "Автономный просмотр";
  }

  elBtnNewEntry.hidden = !((state.mode === "local" || state.mode === "mcp") && state.writable);
  const showGit = state.mode === "local" && state.gitStatus.isGitRepo;
  elBtnGit.hidden = !showGit;
  if (showGit) {
    const dirtyCount = state.gitStatus.files.length;
    elGitDot.className = `status-dot ${dirtyCount > 0 ? "status-dot--warn" : "status-dot--ok"}`;
    elGitLabel.textContent = dirtyCount > 0 ? `Git · ${dirtyCount}` : "Git";
  }

  const antiCount = state.index.entries.filter((e) => e.kind === "anti-pattern" || Boolean(e.demoId)).length;
  const clCount = state.index.entries.filter((e) => e.kind === "checklist").length;
  elCountCatalog.textContent = String(state.index.entries.length);
  elCountAnti.textContent = String(antiCount);
  elCountStyles.textContent = String(state.index.styles.length);
  elCountChecklists.textContent = String(clCount);
  elCountProjects.textContent = String(state.projects.length);

  for (const btn of Array.from(elMainTabs.querySelectorAll<HTMLButtonElement>(".nav-tab"))) {
    const active = btn.dataset.tab === state.tab;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", String(active));
  }

  const instantPill = lastPillTab === null || lastPillTab === state.tab;
  lastPillTab = state.tab;
  syncTabsPill(instantPill);
}

function renderAll(): void {
  syncHeader();
  renderMainView(elMainContent, state, actions);
  if (animateTabEntrance && !prefersReducedMotion()) {
    elMainContent.firstElementChild?.classList.add("is-tab-entering");
  }
  if (state.openEntryId) {
    const entry = state.index.entries.find((e) => e.id === state.openEntryId);
    if (entry) {
      renderEntryDrawer(elEntryDrawer, entry, state, actions);
    } else {
      closeDrawer();
    }
  }
  ensureActiveChecklistLoaded();
}

function selectTab(nextTab: TabId): void {
  if (nextTab === state.tab) return;
  state.tab = nextTab;
  elMainScroll.scrollTop = 0;
  animateTabEntrance = true;
  renderAll();
  animateTabEntrance = false;
  const activeTabBtn = elMainTabs.querySelector<HTMLElement>(`.nav-tab[data-tab="${nextTab}"]`);
  activeTabBtn?.scrollIntoView({ block: "nearest", inline: "nearest" });
}

function ensureActiveChecklistLoaded(): void {
  if (state.mode !== "mcp" || !mcpConnected || state.tab !== "checklists") return;
  const checklists = state.index.entries.filter((e) => e.kind === "checklist");
  const active = checklists.find((c) => c.id === state.activeChecklistId) ?? checklists[0];
  if (!active || active.body.trim() || fetchedEntryIds.has(active.id)) return;

  const id = active.id;
  fetchedEntryIds.add(id);
  void callMcpTool("craft_get", { id }).then((structured) => {
    const entries = structured?.entries as KnowledgeEntry[] | undefined;
    if (entries && entries[0]) {
      const idx = state.index.entries.findIndex((e) => e.id === id);
      if (idx !== -1) {
        state.index.entries[idx] = entries[0];
        if (state.tab === "checklists") {
          renderAll();
        }
      }
    } else {
      fetchedEntryIds.delete(id);
    }
  });
}

function openDrawer(id: string): void {
  const entry = state.index.entries.find((e) => e.id === id);
  if (!entry) {
    notify(`Карточка «${id}» не найдена`, "error");
    return;
  }
  const wasOpen = isOverlayActive(elDrawerScrim);
  state.openEntryId = id;
  renderEntryDrawer(elEntryDrawer, entry, state, actions);
  if (!wasOpen) {
    openOverlay(elDrawerScrim);
    elEntryDrawer.querySelector<HTMLElement>(".btn--icon-sm")?.focus();
  }

  if (state.mode === "mcp" && mcpConnected && !entry.body.trim() && !fetchedEntryIds.has(id)) {
    fetchedEntryIds.add(id);
    void callMcpTool("craft_get", { id }).then((structured) => {
      const entries = structured?.entries as KnowledgeEntry[] | undefined;
      if (entries && entries[0]) {
        const idx = state.index.entries.findIndex((e) => e.id === id);
        if (idx !== -1) {
          state.index.entries[idx] = entries[0];
          if (state.openEntryId === id) {
            renderEntryDrawer(elEntryDrawer, entries[0], state, actions);
          }
        }
      } else {
        fetchedEntryIds.delete(id);
      }
    });
  }
}

function closeDrawer(): void {
  state.openEntryId = null;
  closeOverlay(elDrawerScrim, 230);
}

function openModal(renderFn: () => void): void {
  renderFn();
  openOverlay(elModalScrim);
  const firstInput = elModalPanel.querySelector<HTMLElement>("input, textarea, button");
  firstInput?.focus();
}

function closeModal(): void {
  closeOverlay(elModalScrim, 180, () => {
    elModalPanel.replaceChildren();
  });
}

function guardScrim(scrim: HTMLElement, onClose: () => void): void {
  let downOnScrim = false;
  scrim.addEventListener("pointerdown", (e) => {
    downOnScrim = e.target === scrim;
  });
  scrim.addEventListener("pointerup", (e) => {
    if (downOnScrim && e.target === scrim && isOverlayActive(scrim)) {
      onClose();
    }
    downOnScrim = false;
  });
}

function updateIndex(nextIndex: KnowledgeIndex, nextProjects?: ProjectProfile[]): void {
  state.index = nextIndex;
  if (Array.isArray(nextProjects)) {
    state.projects = nextProjects;
  }
  const savedCl = loadSavedChecklists(nextIndex.entries);
  state.checklistChecks = { ...savedCl, ...state.checklistChecks };
  if (!nextIndex.entries.some((e) => e.id === state.activeChecklistId && e.kind === "checklist")) {
    state.activeChecklistId = nextIndex.entries.find((e) => e.kind === "checklist")?.id ?? "";
  }
  renderAll();
}

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const data = (await res.json()) as Record<string, unknown>;
  if (!res.ok) {
    const msg = typeof data.error === "string" ? data.error : `Ошибка сервера (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

async function refreshGitStatus(): Promise<void> {
  if (state.mode !== "local") return;
  try {
    state.gitStatus = await apiJson<GitStatus>("/api/git/status");
    syncHeader();
  } catch {
  }
}

function sendMcpRequest(method: string, params: Record<string, unknown>, timeoutMs = 4500): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const id = rpcNextId;
    rpcNextId += 1;
    const timer = window.setTimeout(() => {
      pendingRpc.delete(id);
      reject(new Error(`Таймаут запроса ${method}`));
    }, timeoutMs);
    pendingRpc.set(id, { resolve, reject, timer });
    window.parent.postMessage({ jsonrpc: "2.0", id, method, params }, "*");
  });
}

function sendMcpNotification(method: string, params: Record<string, unknown>): void {
  window.parent.postMessage({ jsonrpc: "2.0", method, params }, "*");
}

async function callMcpTool(
  name: string,
  args: Record<string, unknown>,
  onError?: (message: string) => void,
): Promise<Record<string, unknown> | undefined> {
  try {
    const res = (await sendMcpRequest("tools/call", { name, arguments: args })) as {
      structuredContent?: Record<string, unknown>;
      isError?: boolean;
      content?: Array<{ text?: string }>;
    };
    if (res?.isError) {
      const errText = res.content?.[0]?.text || `Ошибка инструмента ${name}`;
      if (onError) onError(errText);
      else notify(errText, "error");
      return undefined;
    }
    return res?.structuredContent;
  } catch (err) {
    if (onError) {
      onError(err instanceof Error ? err.message : `Ошибка инструмента ${name}`);
    }
    return undefined;
  }
}

function runOfflineFallbackCheck(mode: "code" | "commit", content: string, filePath: string): CheckResult {
  const issues: CheckIssue[] = [];
  const lines = content.split(/\r?\n/);

  if (mode === "commit") {
    lines.forEach((line, idx) => {
      if (/co-authored-by:\s*[^\n]*(claude|anthropic|copilot|\bai\b)/i.test(line) || /\b(?:claude|anthropic)\b/i.test(line)) {
        issues.push({
          ruleId: "no-ai-attribution",
          entryId: "engineering-qa/git-and-release-hygiene",
          severity: "error",
          category: "git",
          file: "COMMIT_MSG",
          line: idx + 1,
          snippet: line.trim(),
          message: "Убери упоминания AI-ассистентов из сообщения коммита",
          suggestion: "Оставь в сообщении только суть изменения",
        });
      }
    });
    return {
      filesChecked: 1,
      issues,
      summary: {
        errors: issues.filter((i) => i.severity === "error").length,
        warnings: issues.filter((i) => i.severity === "warning").length,
        infos: 0,
      },
    };
  }

  const isCss = filePath.endsWith(".css");
  lines.forEach((line, idx) => {
    const ln = idx + 1;
    if (isCss || filePath.endsWith(".html") || filePath.endsWith(".tsx")) {
      if (/\bborder-(?:left|right)\s*:\s*[1-9]/i.test(line)) {
        issues.push({
          ruleId: "no-side-border-radius",
          entryId: "anti-patterns/side-border-on-rounded-card",
          severity: "error",
          category: "anti-slop",
          file: filePath,
          line: ln,
          snippet: line.trim(),
          message: "Односторонний border-left/right рядом со скруглением образует скобки",
          suggestion: "Замени тональной заливкой и внутренней точкой",
        });
      }
      if (/\bscrollbar-(?:width|color)\s*:/i.test(line)) {
        issues.push({
          ruleId: "no-scrollbar-width",
          entryId: "anti-patterns/native-scrollbar-and-pickers",
          severity: "warning",
          category: "anti-slop",
          file: filePath,
          line: ln,
          snippet: line.trim(),
          message: "scrollbar-width отключает кастомный ::-webkit-scrollbar",
          suggestion: "Оставь только ::-webkit-scrollbar и scrollbar-gutter: stable",
        });
      }
      if (/\banimation(?:-fill-mode)?\s*:[^;\n]*\b(both|forwards)\b/i.test(line)) {
        issues.push({
          ruleId: "scroll-animation-both",
          entryId: "anti-patterns/scroll-animation-both-explosion",
          severity: "warning",
          category: "performance",
          file: filePath,
          line: ln,
          snippet: line.trim(),
          message: "animation-fill-mode: both/forwards держит слои GPU в памяти",
          suggestion: "Используй backwards для одноразового входа",
        });
      }
    }
    if (/[А-Яа-яЁё]!\s*$/.test(line.trim())) {
      issues.push({
        ruleId: "ru-exclamation",
        entryId: "anti-patterns/ai-slop-russian-copy",
        severity: "warning",
        category: "ru-text",
        file: filePath,
        line: ln,
        snippet: line.trim(),
        message: "Лишний восклицательный знак в интерфейсной строке",
        suggestion: "Пиши спокойным информативным тоном без восклицания",
      });
    }
  });

  return {
    filesChecked: 1,
    issues,
    summary: {
      errors: issues.filter((i) => i.severity === "error").length,
      warnings: issues.filter((i) => i.severity === "warning").length,
      infos: issues.filter((i) => i.severity === "info").length,
    },
  };
}

const actions: AppActions = {
  onSearchChange: (query) => {
    state.searchQuery = query;
    if (state.tab === "catalog") {
      renderCatalogResults(elMainContent, state, actions);
    } else {
      renderMainView(elMainContent, state, actions);
    }
  },
  onKindFilter: (kind) => {
    state.kindFilter = kind;
    renderAll();
  },
  onPlatformFilter: (platform) => {
    state.platformFilter = platform;
    renderAll();
  },
  onResetFilters: () => {
    state.searchQuery = "";
    state.kindFilter = "all";
    state.platformFilter = "all";
    renderAll();
  },
  onProjectScopeFilter: (scope) => {
    state.projectScopeFilter = scope;
    renderAll();
  },
  onProjectModeFilter: (mode) => {
    state.projectModeFilter = mode;
    renderAll();
  },
  onResetProjectFilters: () => {
    state.projectScopeFilter = "all";
    state.projectModeFilter = "all";
    renderAll();
  },
  onOpenEntry: openDrawer,
  onCloseDrawer: closeDrawer,
  onOpenEntryEditor: (entry) => {
    openModal(() => renderEntryEditorModal(elModalPanel, entry, actions));
  },
  onOpenDeleteConfirm: (entry) => {
    openModal(() => renderDeleteConfirmModal(elModalPanel, entry, actions));
  },
  onOpenProjectEditor: (project) => {
    openModal(() => renderProjectEditorModal(elModalPanel, project, state, actions));
  },
  onOpenProjectDeleteConfirm: (project) => {
    openModal(() => renderProjectDeleteConfirmModal(elModalPanel, project, state, actions));
  },
  onOpenStyleCreator: () => {
    openModal(() => renderStyleCreatorModal(elModalPanel, actions));
  },
  onCloseModal: closeModal,
  onStyleThemeToggle: (styleId, theme) => {
    state.styleThemes[styleId] = theme;
    renderAll();
  },
  onStyleSubtabChange: (styleId, subtab) => {
    state.styleSubtabs[styleId] = subtab;
    renderAll();

    if (subtab === "guide" && state.mode === "mcp" && mcpConnected && !fetchedStyleIds.has(styleId)) {
      const existing = state.index.styles.find((s) => s.id === styleId);
      if (existing && (!existing.guide || !existing.tokensCss)) {
        fetchedStyleIds.add(styleId);
        void callMcpTool("craft_styles", { styleId }).then((structured) => {
          const fullStyle = structured?.style as StyleDefinition | undefined;
          if (fullStyle) {
            const idx = state.index.styles.findIndex((s) => s.id === styleId);
            if (idx !== -1) {
              state.index.styles[idx] = fullStyle;
              renderAll();
            }
          } else {
            fetchedStyleIds.delete(styleId);
          }
        });
      }
    }
  },
  onSelectChecklist: (id) => {
    state.activeChecklistId = id;
    renderAll();
  },
  onToggleChecklistItem: (checklistId, idx) => {
    const prev = state.checklistChecks[checklistId] ?? {};
    const next = { ...prev, [idx]: !prev[idx] };
    state.checklistChecks[checklistId] = next;
    safeStorageSet(`${STORAGE_CHECKLIST_PREFIX}${checklistId}`, JSON.stringify(next));
    renderAll();
  },
  onResetChecklist: (checklistId) => {
    state.checklistChecks[checklistId] = {};
    safeStorageSet(`${STORAGE_CHECKLIST_PREFIX}${checklistId}`, "{}");
    renderAll();
    notify("Отметки чеклиста сброшены", "info");
  },
  onPlaygroundModeChange: (mode) => {
    state.playgroundMode = mode;
    state.playgroundResult = null;
    state.playgroundNote = null;
    renderAll();
  },
  onPlaygroundExtChange: (ext) => {
    state.playgroundExt = ext;
    renderAll();
  },
  onPlaygroundTextChange: (text) => {
    state.playgroundText = text;
  },
  onRunCheck: async () => {
    const text = state.playgroundText;
    if (!text.trim()) {
      notify("Вставь код, текст или сообщение коммита для проверки", "error");
      return;
    }
    state.playgroundRunning = true;
    state.playgroundNote = null;
    renderAll();

    try {
      const payload =
        state.playgroundMode === "commit"
          ? { commitMessage: text }
          : { content: text, filePath: `snippet${state.playgroundExt}` };

      if (state.mode === "local") {
        state.playgroundResult = await apiJson<CheckResult>("/api/check", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      } else if (state.mode === "mcp" && mcpConnected) {
        const res = await callMcpTool("craft_check", payload);
        if (res && "issues" in res) {
          state.playgroundResult = res as unknown as CheckResult;
        } else {
          state.playgroundResult = runOfflineFallbackCheck(
            state.playgroundMode,
            text,
            `snippet${state.playgroundExt}`,
          );
          state.playgroundNote = "Выполнена базовая клиентская проверка.";
        }
      } else {
        state.playgroundResult = runOfflineFallbackCheck(
          state.playgroundMode,
          text,
          `snippet${state.playgroundExt}`,
        );
        state.playgroundNote = "Автономный режим: показана базовая проверка правил (для полной запусти craft ui).";
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : "Не удалось выполнить проверку", "error");
    } finally {
      state.playgroundRunning = false;
      renderAll();
    }
  },
  onCopyText: (text, label) => {
    void copyText(text, label);
  },
  onSaveEntry: async (values: EntryFormValues) => {
    try {
      if (state.mode === "mcp") {
        if (!mcpConnected) {
          return "Нет подключения к MCP-серверу";
        }
        if (!state.writable) {
          return "Редактирование недоступно в режиме только для чтения";
        }
        const mcpArgs: Record<string, unknown> = {
          id: values.id,
          title: values.title,
          kind: values.kind,
          domain: values.domain,
          platforms: values.platforms,
          severity: values.severity,
          tags: values.tags,
          summary: values.summary,
          body: values.body,
        };
        if (values.demoId !== undefined) mcpArgs.demoId = values.demoId;
        if (values.ruleId !== undefined) mcpArgs.ruleId = values.ruleId;
        if (values.source !== undefined) mcpArgs.source = values.source;
        if (values.avoid !== undefined) mcpArgs.avoid = values.avoid;
        if (values.instead !== undefined) mcpArgs.instead = values.instead;

        let mcpErr: string | null = null;
        const structured = await callMcpTool("craft_add_entry", mcpArgs, (msg) => {
          mcpErr = msg;
        });
        const savedEntry = structured?.entry as KnowledgeEntry | undefined;
        if (!savedEntry) {
          return mcpErr ?? "Не удалось сохранить запись";
        }

        const nextEntries = [...state.index.entries];
        const existingIdx = nextEntries.findIndex((e) => e.id === savedEntry.id);
        if (existingIdx !== -1) {
          nextEntries[existingIdx] = savedEntry;
        } else {
          nextEntries.unshift(savedEntry);
        }
        const nextCounts = (structured?.counts as KnowledgeIndex["counts"] | undefined) ?? {
          ...state.index.counts,
          total: nextEntries.length,
          byKind: {
            principle: nextEntries.filter((e) => e.kind === "principle").length,
            "anti-pattern": nextEntries.filter((e) => e.kind === "anti-pattern").length,
            rule: nextEntries.filter((e) => e.kind === "rule").length,
            checklist: nextEntries.filter((e) => e.kind === "checklist").length,
            recipe: nextEntries.filter((e) => e.kind === "recipe").length,
          },
        };
        fetchedEntryIds.add(savedEntry.id);
        closeModal();
        updateIndex({
          ...state.index,
          entries: nextEntries,
          counts: nextCounts,
        });
        if (state.openEntryId === savedEntry.id) {
          renderEntryDrawer(elEntryDrawer, savedEntry, state, actions);
        }
        notify("Запись сохранена", "ok");
        return null;
      }

      const res = await apiJson<{ ok: boolean; entry: KnowledgeEntry; index: KnowledgeIndex }>("/api/entries", {
        method: "POST",
        body: JSON.stringify(values),
      });
      closeModal();
      updateIndex(res.index);
      if (state.openEntryId === res.entry.id) {
        renderEntryDrawer(elEntryDrawer, res.entry, state, actions);
      }
      void refreshGitStatus();
      notify("Запись сохранена", "ok");
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : "Не удалось сохранить запись";
    }
  },
  onConfirmDeleteEntry: async (id: string) => {
    try {
      const res = await apiJson<{ ok: boolean; index: KnowledgeIndex }>(
        `/api/entries?id=${encodeURIComponent(id)}`,
        { method: "DELETE" },
      );
      closeModal();
      if (state.openEntryId === id) {
        closeDrawer();
      }
      updateIndex(res.index);
      void refreshGitStatus();
      notify("Запись удалена", "ok");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Не удалось удалить запись", "error");
    }
  },
  onSaveProject: async (values: ProjectFormValues, previous?: ProjectProfile) => {
    try {
      if (state.mode === "mcp") {
        if (!mcpConnected) {
          return "Нет подключения к MCP-серверу";
        }
        if (!state.writable && values.scope === "org") {
          return "Редактирование общих проектов недоступно в режиме только для чтения";
        }
        let mcpErr: string | null = null;
        let structured = await callMcpTool(
          "craft_projects",
          { action: "set", ...values },
          (msg) => {
            mcpErr = msg;
          },
        );
        if (!structured || structured.ok === false) {
          return mcpErr ?? "Не удалось сохранить проект";
        }

        if (previous && previous.scope !== values.scope) {
          const list = structured.projects as ProjectProfile[] | undefined;
          const stillHasOld = !list || list.some((p) => p.id === previous.id && p.scope === previous.scope);
          if (stillHasOld) {
            const removed = await callMcpTool(
              "craft_projects",
              { action: "remove", id: previous.id, scope: previous.scope },
              () => {},
            );
            if (removed && Array.isArray(removed.projects)) {
              structured = removed;
            }
          }
        }

        let nextProjects = structured.projects as ProjectProfile[] | undefined;
        if (!Array.isArray(nextProjects)) {
          const savedProject = (structured.project as ProjectProfile | undefined) ?? {
            ...values,
            updated: new Date().toISOString().slice(0, 10),
          };
          const filteredPrev = state.projects.filter(
            (p) =>
              !(p.id === savedProject.id && p.scope === savedProject.scope) &&
              !(previous && p.id === previous.id && p.scope === previous.scope),
          );
          nextProjects = [...filteredPrev, savedProject];
        }

        closeModal();
        if (structured.index && typeof structured.index === "object") {
          updateIndex(structured.index as KnowledgeIndex, nextProjects);
        } else {
          state.projects = nextProjects;
          renderAll();
        }
        notify("Проект сохранён", "ok");
        return null;
      }

      let res = await apiJson<{
        ok: boolean;
        project?: ProjectProfile;
        projects?: ProjectProfile[];
        index?: KnowledgeIndex;
      }>("/api/projects", {
        method: "POST",
        body: JSON.stringify(values),
      });

      if (previous && previous.scope !== values.scope) {
        const stillHasOld =
          !Array.isArray(res.projects) ||
          res.projects.some((p) => p.id === previous.id && p.scope === previous.scope);
        if (stillHasOld) {
          res = await apiJson<{
            ok: boolean;
            projects?: ProjectProfile[];
            index?: KnowledgeIndex;
          }>(
            `/api/projects?id=${encodeURIComponent(previous.id)}&scope=${encodeURIComponent(previous.scope)}`,
            { method: "DELETE" },
          );
        }
      }

      let nextProjects = res.projects;
      if (!Array.isArray(nextProjects)) {
        const savedProject = res.project ?? {
          ...values,
          updated: new Date().toISOString().slice(0, 10),
        };
        const filteredPrev = state.projects.filter(
          (p) =>
            !(p.id === savedProject.id && p.scope === savedProject.scope) &&
            !(previous && p.id === previous.id && p.scope === previous.scope),
        );
        nextProjects = [...filteredPrev, savedProject];
      }

      closeModal();
      if (res.index) {
        updateIndex(res.index, nextProjects);
      } else {
        state.projects = nextProjects;
        renderAll();
      }
      void refreshGitStatus();
      notify("Проект сохранён", "ok");
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : "Не удалось сохранить проект";
    }
  },
  onConfirmDeleteProject: async (project: ProjectProfile) => {
    try {
      if (state.mode === "mcp") {
        if (!mcpConnected) {
          notify("Нет подключения к MCP-серверу", "error");
          return;
        }
        const structured = await callMcpTool("craft_projects", {
          action: "remove",
          id: project.id,
          scope: project.scope,
        });
        if (!structured || structured.ok === false) {
          return;
        }
        const nextProjects = Array.isArray(structured.projects)
          ? (structured.projects as ProjectProfile[])
          : state.projects.filter((p) => !(p.id === project.id && p.scope === project.scope));
        closeModal();
        if (structured.index && typeof structured.index === "object") {
          updateIndex(structured.index as KnowledgeIndex, nextProjects);
        } else {
          state.projects = nextProjects;
          renderAll();
        }
        notify("Проект удалён", "ok");
        return;
      }

      const res = await apiJson<{
        ok: boolean;
        projects?: ProjectProfile[];
        index?: KnowledgeIndex;
      }>(
        `/api/projects?id=${encodeURIComponent(project.id)}&scope=${encodeURIComponent(project.scope)}`,
        { method: "DELETE" },
      );
      const nextProjects = Array.isArray(res.projects)
        ? res.projects
        : state.projects.filter((p) => !(p.id === project.id && p.scope === project.scope));
      closeModal();
      if (res.index) {
        updateIndex(res.index, nextProjects);
      } else {
        state.projects = nextProjects;
        renderAll();
      }
      void refreshGitStatus();
      notify("Проект удалён", "ok");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Не удалось удалить проект", "error");
    }
  },
  onSaveStyle: async (values: StyleFormValues) => {
    try {
      const res = await apiJson<{ ok: boolean; style: StyleDefinition; index: KnowledgeIndex }>("/api/styles", {
        method: "POST",
        body: JSON.stringify({
          id: values.id,
          name: values.name,
          tagline: values.tagline,
          status: "custom",
          author: "kockers-development",
          bestFor: values.bestFor,
          avoidFor: values.avoidFor,
          palette: {
            dark: values.dark,
            light: values.light,
          },
          radii: {
            card: values.radiiCard,
            control: values.radiiControl,
          },
          motion: {
            philosophy: values.motionPhilosophy,
            curves: { ease: "cubic-bezier(0.2, 0, 0, 1)" },
            durations: { press: "120ms", hover: "200ms" },
          },
          typography: {
            displayFont: values.displayFont,
            bodyFont: values.bodyFont,
            monoFont: values.monoFont,
            notes: "Пользовательский стиль.",
          },
          principles: values.principles,
          previewPreset: values.id,
        }),
      });
      closeModal();
      updateIndex(res.index);
      void refreshGitStatus();
      notify(`Стиль «${res.style.name}» сохранён`, "ok");
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : "Не удалось сохранить стиль";
    }
  },
  onCommitGit: async (message: string) => {
    try {
      const res = await apiJson<{ ok: boolean; commit: string; git: GitStatus }>("/api/git/commit", {
        method: "POST",
        body: JSON.stringify({ message }),
      });
      state.gitStatus = res.git;
      closeModal();
      syncHeader();
      notify(`Коммит ${res.commit} создан`, "ok");
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : "Не удалось создать коммит";
    }
  },
  notify,
};

function handleToolPayload(structured: Record<string, unknown> | undefined): void {
  if (!structured || typeof structured !== "object") return;
  if (Array.isArray(structured.entries) && Array.isArray(structured.styles)) {
    receivedToolResult = true;
    state.mode = "mcp";
    if (typeof structured.writable === "boolean") {
      state.writable = structured.writable;
    }
    if (typeof structured.localProjectsHint === "string" && structured.localProjectsHint.trim()) {
      state.localProjectsHint = structured.localProjectsHint.trim();
    }
    if (typeof structured.initialTab === "string") {
      const t = structured.initialTab as TabId;
      if (
        t === "catalog" ||
        t === "anti-patterns" ||
        t === "styles" ||
        t === "checklists" ||
        t === "projects"
      ) {
        state.tab = t;
      }
    }
    if (typeof structured.initialQuery === "string") {
      state.searchQuery = structured.initialQuery;
    }
    const idxPayload = structured as unknown as KnowledgeIndex;
    const projects = Array.isArray(structured.projects)
      ? (structured.projects as ProjectProfile[])
      : Array.isArray(idxPayload.projects)
        ? idxPayload.projects
        : undefined;
    updateIndex(idxPayload, projects);
  }
}

function setupMcpMessageListener(): void {
  window.addEventListener("message", (event: MessageEvent) => {
    const data = event.data as JsonRpcMessage | null;
    if (!data || typeof data !== "object" || data.jsonrpc !== "2.0") return;

    if (data.id !== undefined && !data.method) {
      const pending = pendingRpc.get(data.id);
      if (!pending) return;
      pendingRpc.delete(data.id);
      window.clearTimeout(pending.timer);
      if (data.error) {
        pending.reject(new Error(data.error.message || "Ошибка RPC"));
      } else {
        pending.resolve(data.result);
      }
      return;
    }

    if (data.id !== undefined && data.method) {
      if (data.method === "ping" || data.method === "ui/resource-teardown") {
        window.parent.postMessage({ jsonrpc: "2.0", id: data.id, result: {} }, "*");
      }
      return;
    }

    if (data.method === "ui/notifications/tool-input") {
      const args = data.params?.arguments as Record<string, unknown> | undefined;
      if (args) {
        if (typeof args.tab === "string") {
          const t = args.tab as TabId;
          if (
            t === "catalog" ||
            t === "anti-patterns" ||
            t === "styles" ||
            t === "checklists" ||
            t === "projects"
          ) {
            state.tab = t;
          }
        }
        if (typeof args.query === "string") {
          state.searchQuery = args.query;
        }
        renderAll();
      }
      return;
    }

    if (data.method === "ui/notifications/tool-result") {
      handleToolPayload(data.params?.structuredContent as Record<string, unknown> | undefined);
      return;
    }

    if (data.method === "ui/notifications/host-context-changed") {
      const ctx = data.params as { styles?: { variables?: Record<string, string> } } | undefined;
      const hostFont = ctx?.styles?.variables?.["--font-sans"];
      if (typeof hostFont === "string" && hostFont.trim()) {
        document.documentElement.style.setProperty("--font-sans", hostFont);
      }
    }
  });
}

async function connectMcpApp(): Promise<boolean> {
  if (window.parent === window) return false;
  try {
    const initRes = (await sendMcpRequest(
      "ui/initialize",
      {
        appInfo: { name: "Kockers Craft", version: "1.1.0" },
        appCapabilities: {},
        protocolVersion: "2026-01-26",
      },
      2200,
    )) as {
      writable?: boolean;
      hostContext?: {
        writable?: boolean;
        styles?: { variables?: Record<string, string> };
      };
    };

    mcpConnected = true;
    state.mode = "mcp";
    if (typeof initRes?.writable === "boolean") {
      state.writable = initRes.writable;
    } else if (typeof initRes?.hostContext?.writable === "boolean") {
      state.writable = initRes.hostContext.writable;
    }
    sendMcpNotification("ui/notifications/initialized", {});
    syncHeader();
    ensureActiveChecklistLoaded();

    const hostFont = initRes?.hostContext?.styles?.variables?.["--font-sans"];
    if (typeof hostFont === "string" && hostFont.trim()) {
      document.documentElement.style.setProperty("--font-sans", hostFont);
    }

    if (typeof ResizeObserver !== "undefined") {
      let scheduled = false;
      const sendSize = () => {
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(() => {
          scheduled = false;
          sendMcpNotification("ui/notifications/size-changed", {
            width: Math.ceil(window.innerWidth),
            height: Math.ceil(document.documentElement.scrollHeight),
          });
        });
      };
      const ro = new ResizeObserver(sendSize);
      ro.observe(document.documentElement);
    }

    window.setTimeout(async () => {
      if (receivedToolResult) return;
      const [searchRes, stylesRes, projectsRes] = await Promise.all([
        callMcpTool("craft_search", { limit: 100 }),
        callMcpTool("craft_styles", {}),
        callMcpTool("craft_projects", { action: "list" }, () => {}),
      ]);
      if (receivedToolResult) return;
      if (typeof searchRes?.writable === "boolean") {
        state.writable = searchRes.writable;
      }
      if (
        typeof projectsRes?.localProjectsHint === "string" &&
        projectsRes.localProjectsHint.trim()
      ) {
        state.localProjectsHint = projectsRes.localProjectsHint.trim();
      }
      const loadedProjects = Array.isArray(projectsRes?.projects)
        ? (projectsRes.projects as ProjectProfile[])
        : undefined;
      const hits = (searchRes?.hits as Array<{ entry: KnowledgeEntry }> | undefined) ?? [];
      const styles = (stylesRes?.styles as StyleDefinition[] | undefined) ?? state.index.styles;
      if (hits.length > 0) {
        const entries = hits.map((hItem) => ({
          ...hItem.entry,
          body: hItem.entry.body ?? "",
          filePath: hItem.entry.filePath ?? `knowledge/${hItem.entry.id}.md`,
        }));
        const nextIndex: KnowledgeIndex = {
          version: state.index.version,
          builtAt: new Date().toISOString(),
          counts: {
            total: entries.length,
            byKind: {
              principle: entries.filter((e) => e.kind === "principle").length,
              "anti-pattern": entries.filter((e) => e.kind === "anti-pattern").length,
              rule: entries.filter((e) => e.kind === "rule").length,
              checklist: entries.filter((e) => e.kind === "checklist").length,
              recipe: entries.filter((e) => e.kind === "recipe").length,
            },
            byPlatform: {},
            styles: styles.length,
            ...(loadedProjects ? { projects: loadedProjects.length } : {}),
          },
          entries,
          styles,
        };
        updateIndex(nextIndex, loadedProjects);
      } else if (loadedProjects) {
        state.projects = loadedProjects;
        renderAll();
      } else {
        syncHeader();
      }
    }, 280);

    return true;
  } catch {
    return false;
  }
}

function wireGlobalEvents(): void {
  window.addEventListener(
    "keydown",
    (e) => {
      if (NAV_KEYS.has(e.key)) {
        document.documentElement.dataset.keys = "";
      }

      if (e.key === "Escape") {
        if (isOverlayActive(elModalScrim)) {
          e.preventDefault();
          const openTrigger = elModalPanel.querySelector<HTMLButtonElement>(
            '.picker-trigger[aria-expanded="true"]',
          );
          if (openTrigger) {
            const menu = openTrigger.parentElement?.querySelector<HTMLElement>(".picker-menu");
            if (menu) menu.hidden = true;
            openTrigger.setAttribute("aria-expanded", "false");
            openTrigger.focus();
            return;
          }
          closeModal();
          return;
        }
        if (isOverlayActive(elDrawerScrim)) {
          e.preventDefault();
          closeDrawer();
          return;
        }
      }

      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const active = document.activeElement as HTMLElement | null;
        const isTyping =
          active &&
          (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.isContentEditable);
        if (!isTyping && !isOverlayActive(elModalScrim) && !isOverlayActive(elDrawerScrim)) {
          e.preventDefault();
          selectTab("catalog");
          const searchEl = document.getElementById("catalog-search") as HTMLInputElement | null;
          searchEl?.focus();
        }
      }
    },
    true,
  );

  window.addEventListener(
    "pointerdown",
    () => {
      delete document.documentElement.dataset.keys;
    },
    true,
  );

  guardScrim(elDrawerScrim, closeDrawer);
  guardScrim(elModalScrim, closeModal);

  elBtnTheme.addEventListener("click", () => {
    applyTheme(state.theme === "dark" ? "light" : "dark", true, true);
  });

  elBtnNewEntry.addEventListener("click", () => {
    actions.onOpenEntryEditor();
  });

  elBtnGit.addEventListener("click", () => {
    void refreshGitStatus().then(() => {
      openModal(() => renderGitModal(elModalPanel, state.gitStatus, actions));
    });
  });

  elMainTabs.addEventListener("click", (e) => {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>(".nav-tab");
    if (!btn) return;
    const nextTab = btn.dataset.tab as TabId | undefined;
    if (!nextTab || nextTab === state.tab) return;
    selectTab(nextTab);
  });

  let pillResizeRaf = 0;
  const schedulePillSync = () => {
    if (pillResizeRaf) cancelAnimationFrame(pillResizeRaf);
    pillResizeRaf = requestAnimationFrame(() => {
      pillResizeRaf = 0;
      syncTabsPill(true);
    });
  };

  window.addEventListener("resize", schedulePillSync, { passive: true });

  if (typeof ResizeObserver !== "undefined") {
    const tabsObserver = new ResizeObserver(schedulePillSync);
    tabsObserver.observe(elMainTabs);
    for (const tabBtn of Array.from(elMainTabs.querySelectorAll<HTMLElement>(".nav-tab"))) {
      tabsObserver.observe(tabBtn);
    }
  }

  if (document.fonts && document.fonts.ready) {
    void document.fonts.ready.then(() => {
      syncTabsPill(true);
    });
  }
}

async function bootstrap(): Promise<void> {
  applyTheme(state.theme, false);
  setupMcpMessageListener();
  wireGlobalEvents();
  renderAll();

  const isHttp = window.location.protocol === "http:" || window.location.protocol === "https:";
  if (isHttp) {
    try {
      const data = await apiJson<Record<string, unknown>>("/api/data");
      state.mode = "local";
      state.writable = Boolean(data.writable);
      if (typeof data.localProjectsHint === "string" && data.localProjectsHint.trim()) {
        state.localProjectsHint = data.localProjectsHint.trim();
      }
      const rawIndex =
        data.index && typeof data.index === "object"
          ? (data.index as KnowledgeIndex)
          : (data as unknown as KnowledgeIndex);
      const projects = Array.isArray(data.projects)
        ? (data.projects as ProjectProfile[])
        : Array.isArray(rawIndex.projects)
          ? rawIndex.projects
          : [];
      updateIndex(rawIndex, projects);
      await refreshGitStatus();
      return;
    } catch {
    }
  }

  const connected = await connectMcpApp();
  if (!connected) {
    state.mode = "standalone";
    state.writable = false;
    renderAll();
  }
}

void bootstrap();
