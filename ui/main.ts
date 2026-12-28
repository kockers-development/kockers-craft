import type {
  KnowledgeEntry,
  KnowledgeIndex,
  ProjectProfile,
  StyleDefinition,
} from "../src/core/types.js";
import { FALLBACK_INDEX, type ToastKind, createIcon, h } from "./demos.js";
import { kitComponentCount } from "./components-view.js";
import { mountVolume } from "./styles-view.js";
import {
  type AppActions,
  type EntryFormValues,
  type GitStatus,
  type ProjectFormValues,
  type StyleFormValues,
  type TabId,
  type UiState,
  renderDeleteConfirmModal,
  renderEntryDrawer,
  renderEntryEditorModal,
  renderGitModal,
  renderMainView,
  renderProjectDeleteConfirmModal,
  renderProjectEditorModal,
  renderSearchPaletteModal,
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

const elAppShell = document.getElementById("app-shell") as HTMLElement;
const elTopbar = document.querySelector(".topbar") as HTMLElement;
const elEnvBadge = document.getElementById("env-badge") as HTMLButtonElement;
const elBtnOpenSearch = document.getElementById("btn-open-search") as HTMLButtonElement | null;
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
const elCountProjects = document.getElementById("count-projects") as HTMLElement;
const elCountComponents = document.getElementById("count-components") as HTMLElement;
const elMainScroll = document.getElementById("main-scroll") as HTMLElement;
const elMainContent = document.getElementById("main-content") as HTMLElement;
const elVolume = document.getElementById("volume") as HTMLElement;
const elDrawerScrim = document.getElementById("drawer-scrim") as HTMLElement;
const elEntryDrawer = document.getElementById("entry-drawer") as HTMLElement;
const elModalScrim = document.getElementById("modal-scrim") as HTMLElement;
const elModalPanel = document.getElementById("modal-panel") as HTMLElement;
const elToastHost = document.getElementById("toast-host") as HTMLElement;
const elNavTooltip = document.getElementById("nav-tooltip") as HTMLElement;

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
  openStyleId: null,
  styleViews: {},
  styleThemes: {},
  styleSubtabs: {},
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
const canRoute = window.parent === window;
let syncVolume: ((style: StyleDefinition) => void) | null = null;
let volumeMorph: ViewTransition | null = null;
let themeSwitchSeq = 0;
let lastPillTab: TabId | null = null;
let tabsPillPositioned = false;
let animateTabEntrance = false;
let lastScrollTop = -1;
let navTooltipWarm = false;
let hoveredTooltipEl: HTMLElement | null = null;
let navTooltipShowTimer: number | null = null;
let navTooltipHideTimer: number | null = null;
let navTooltipCoolTimer: number | null = null;
let navTooltipDoneTimer: number | null = null;
let activeTooltipEl: HTMLElement | null = null;
let lastTouchAt = 0;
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
  elThemeIcon.replaceChildren(createIcon(theme === "dark" ? "moon" : "sun", undefined, "ui-icon--optical"));
  elThemeLabel.textContent = theme === "dark" ? "Тёмная" : "Светлая";
  measureTopbarActionLabels();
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

function measureTopbarActionLabels(): void {
  for (const btn of Array.from(document.querySelectorAll<HTMLElement>(".topbar-action"))) {
    const label = btn.querySelector<HTMLElement>(".topbar-btn__label");
    if (!label) continue;
    const width = label.scrollWidth;
    if (width > 0) {
      btn.style.setProperty("--lbl-w", `${Math.ceil(width)}px`);
    }
  }
}

function syncHeaderScroll(force = false): void {
  const y = elMainScroll.scrollTop;
  if (!force && y === lastScrollTop) return;
  lastScrollTop = y;
  const scrollP = Math.min(1, Math.max(0, y / 68));
  const blurP = Math.min(1, Math.max(0, y / 48));
  elAppShell.style.setProperty("--scroll-p", scrollP.toFixed(4));
  elAppShell.style.setProperty("--blur-p", blurP.toFixed(4));
  elAppShell.dataset.scrollState = y > 0.5 ? "scrolled" : "top";
}

function isNavIconOnly(): boolean {
  const label = elMainTabs.querySelector<HTMLElement>(".nav-tab__label");
  if (!label) return false;
  return getComputedStyle(label).display === "none";
}

function clearNavTooltipTimers(): void {
  if (navTooltipShowTimer !== null) {
    window.clearTimeout(navTooltipShowTimer);
    navTooltipShowTimer = null;
  }
  if (navTooltipHideTimer !== null) {
    window.clearTimeout(navTooltipHideTimer);
    navTooltipHideTimer = null;
  }
  if (navTooltipCoolTimer !== null) {
    window.clearTimeout(navTooltipCoolTimer);
    navTooltipCoolTimer = null;
  }
  if (navTooltipDoneTimer !== null) {
    window.clearTimeout(navTooltipDoneTimer);
    navTooltipDoneTimer = null;
  }
}

function isTooltipEligible(el: HTMLElement): boolean {
  if (el === elEnvBadge) return true;
  if (el.classList.contains("nav-tab")) return isNavIconOnly();
  return false;
}

function positionTooltip(triggerEl: HTMLElement): void {
  const labelText =
    triggerEl.dataset.tooltip ||
    triggerEl.querySelector<HTMLElement>(".nav-tab__label-txt")?.textContent?.trim() ||
    "";
  const metaText =
    triggerEl.dataset.tooltipMeta ??
    triggerEl.querySelector<HTMLElement>(".nav-tab__count")?.textContent?.trim() ??
    "";
  const nodes: Array<Node | string> = [document.createTextNode(labelText)];
  if (metaText) {
    nodes.push(h("span", { className: "kc-tooltip__count", text: metaText }));
  }
  elNavTooltip.replaceChildren(...nodes);
  elNavTooltip.hidden = false;
  const tabRect = triggerEl.getBoundingClientRect();
  const tipW = elNavTooltip.offsetWidth;
  const rawX = tabRect.left + tabRect.width / 2 - tipW / 2;
  const maxX = Math.max(12, window.innerWidth - tipW - 12);
  const tipX = Math.round(Math.min(maxX, Math.max(12, rawX)));
  const tipY = Math.round(tabRect.bottom + 8);
  elNavTooltip.style.setProperty("--tip-x", `${tipX}px`);
  elNavTooltip.style.setProperty("--tip-y", `${tipY}px`);
}

function showNavTooltip(triggerEl: HTMLElement): void {
  if (!isTooltipEligible(triggerEl)) return;
  if (navTooltipDoneTimer !== null) {
    window.clearTimeout(navTooltipDoneTimer);
    navTooltipDoneTimer = null;
  }
  const wasHidden = elNavTooltip.hidden || !elNavTooltip.classList.contains("is-visible");
  if (activeTooltipEl && activeTooltipEl !== triggerEl) {
    activeTooltipEl.removeAttribute("aria-describedby");
  }
  activeTooltipEl = triggerEl;
  triggerEl.setAttribute("aria-describedby", "nav-tooltip");
  positionTooltip(triggerEl);
  if (wasHidden && !prefersReducedMotion()) {
    elNavTooltip.classList.remove("is-visible");
    void elNavTooltip.offsetWidth;
  }
  elNavTooltip.classList.add("is-visible");
}

function hideNavTooltip(immediate = false): void {
  if (navTooltipShowTimer !== null) {
    window.clearTimeout(navTooltipShowTimer);
    navTooltipShowTimer = null;
  }
  if (navTooltipHideTimer !== null) {
    window.clearTimeout(navTooltipHideTimer);
    navTooltipHideTimer = null;
  }
  if (activeTooltipEl) {
    activeTooltipEl.removeAttribute("aria-describedby");
    activeTooltipEl = null;
  }
  elNavTooltip.classList.remove("is-visible");
  if (navTooltipDoneTimer !== null) {
    window.clearTimeout(navTooltipDoneTimer);
    navTooltipDoneTimer = null;
  }
  if (immediate || prefersReducedMotion()) {
    elNavTooltip.hidden = true;
    return;
  }
  navTooltipDoneTimer = window.setTimeout(() => {
    navTooltipDoneTimer = null;
    if (!elNavTooltip.classList.contains("is-visible")) {
      elNavTooltip.hidden = true;
    }
  }, 160);
}

function resetNavTooltipState(): void {
  clearNavTooltipTimers();
  navTooltipWarm = false;
  hoveredTooltipEl = null;
  hideNavTooltip(true);
}

function syncTabsPill(instant = false, withFlash = false): void {
  const active = elMainTabs.querySelector<HTMLElement>(".nav-tab.is-active");
  if (!active) return;
  const left = active.offsetLeft;
  const width = active.offsetWidth;
  if (width === 0) return;
  const shouldBeInstant = !tabsPillPositioned || instant || prefersReducedMotion();
  if (shouldBeInstant) {
    elMainTabsPill.classList.add("is-instant");
  }
  elMainTabsPill.style.width = `${width}px`;
  elMainTabsPill.style.transform = `translateX(${left}px)`;
  elMainTabsPill.classList.add("is-ready");
  if (withFlash && !prefersReducedMotion()) {
    elMainTabsPill.replaceChildren(h("span", { className: "nav-tabs__pill-glow" }));
  } else if (prefersReducedMotion()) {
    elMainTabsPill.replaceChildren();
  }
  if (shouldBeInstant) {
    void elMainTabsPill.offsetWidth;
    elMainTabsPill.classList.remove("is-instant");
    tabsPillPositioned = true;
  }
}

function syncHeader(): void {
  const ver = state.index.version ? `v${state.index.version}` : "";
  const envTitle =
    state.mode === "local"
      ? "Локальный сервер"
      : state.mode === "mcp"
        ? "MCP App"
        : "Автономный просмотр";
  const envMeta = state.mode === "standalone" ? "" : ver;
  elEnvBadge.dataset.envMode = state.mode;
  elEnvBadge.dataset.tooltip = envTitle;
  elEnvBadge.dataset.tooltipMeta = envMeta;
  elEnvBadge.setAttribute("aria-label", envMeta ? `${envTitle} ${envMeta}` : envTitle);

  elBtnNewEntry.hidden = !((state.mode === "local" || state.mode === "mcp") && state.writable);
  const showGit = state.mode === "local" && state.gitStatus.isGitRepo;
  elBtnGit.hidden = !showGit;
  if (showGit) {
    const dirtyCount = state.gitStatus.files.length;
    elGitDot.className = `status-dot ${dirtyCount > 0 ? "status-dot--warn" : "status-dot--ok"}`;
    elGitLabel.textContent = dirtyCount > 0 ? `Git · ${dirtyCount}` : "Git";
  }

  const antiCount = state.index.entries.filter((e) => e.kind === "anti-pattern" || Boolean(e.demoId)).length;
  elCountCatalog.textContent = String(state.index.entries.length);
  elCountAnti.textContent = String(antiCount);
  elCountStyles.textContent = String(state.index.styles.length);
  elCountProjects.textContent = String(state.projects.length);
  elCountComponents.textContent = String(kitComponentCount());

  for (const btn of Array.from(elMainTabs.querySelectorAll<HTMLButtonElement>(".nav-tab"))) {
    const active = btn.dataset.tab === state.tab;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", String(active));
  }

  const tabChanged = lastPillTab !== null && lastPillTab !== state.tab;
  const instantPill = lastPillTab === null || lastPillTab === state.tab;
  lastPillTab = state.tab;
  measureTopbarActionLabels();
  syncTabsPill(instantPill, tabChanged);

  if (activeTooltipEl && !elNavTooltip.hidden && isTooltipEligible(activeTooltipEl)) {
    positionTooltip(activeTooltipEl);
  }
}

function renderAll(): void {
  syncHeader();
  renderMainView(elMainContent, state, actions);
  syncHeaderScroll(true);
  if (animateTabEntrance && !prefersReducedMotion()) {
    elMainContent.firstElementChild?.classList.add("is-tab-entering");
  }
  refreshVolume();
  if (state.openEntryId) {
    const entry = state.index.entries.find((e) => e.id === state.openEntryId);
    if (entry) {
      renderEntryDrawer(elEntryDrawer, entry, state, actions);
    } else {
      closeDrawer();
    }
  }
}

function writeHash(hash: string, push = false): void {
  if (!canRoute) return;
  const url = hash || `${window.location.pathname}${window.location.search}`;
  if (!push) {
    window.history.replaceState(null, "", url);
    return;
  }
  window.history.pushState(null, "", url);
  window.history.replaceState({ volumeAt: window.history.length }, "");
}

function morphVolume(styleId: string, opening: boolean, animate: boolean, update: () => void): void {
  if (!animate || prefersReducedMotion() || typeof document.startViewTransition !== "function") {
    update();
    return;
  }
  const markSource = (on: boolean): void => {
    for (const el of Array.from(elMainContent.querySelectorAll(".cover"))) {
      el.classList.toggle("is-source", on && (el as HTMLElement).dataset.styleId === styleId);
    }
  };
  markSource(opening);
  const morph = document.startViewTransition(() => {
    markSource(!opening);
    update();
  });
  volumeMorph = morph;
  morph.ready.catch(() => {});
  void morph.finished.finally(() => {
    if (volumeMorph === morph) markSource(false);
  });
}

function showVolume(id: string, options: { push: boolean; animate: boolean }): void {
  const style = state.index.styles.find((s) => s.id === id);
  if (!style) {
    writeHash("#styles");
    notify(`Стиль «${id}» не найден`, "error");
    return;
  }
  if (options.push) writeHash(`#styles/${id}`, true);
  state.openStyleId = id;
  morphVolume(id, true, options.animate, () => {
    elAppShell.inert = true;
    elVolume.hidden = false;
    syncVolume = mountVolume(elVolume, style, state, actions, volumeMorph?.finished ?? Promise.resolve());
    elVolume.focus({ preventScroll: true });
  });
}

function hideVolume(): void {
  const id = state.openStyleId;
  if (!id) return;
  state.openStyleId = null;
  morphVolume(id, false, true, () => {
    syncVolume = null;
    elVolume.hidden = true;
    elVolume.replaceChildren();
    elAppShell.inert = false;
    elMainContent.querySelector<HTMLElement>(`.cover[data-style-id="${id}"]`)?.focus();
  });
}

function closeVolume(): void {
  const entry = window.history.state as { volumeAt?: number } | null;
  const cameFromShelf = canRoute && entry?.volumeAt === window.history.length;
  hideVolume();
  if (cameFromShelf) {
    window.history.back();
  } else {
    writeHash("#styles");
  }
}

function refreshVolume(): void {
  if (!state.openStyleId) return;
  const style = state.index.styles.find((s) => s.id === state.openStyleId);
  if (style && state.tab === "styles") {
    syncVolume?.(style);
  } else {
    hideVolume();
  }
}

function readStylesRoute(): string | null {
  const match = canRoute ? /^#styles(?:\/(.*))?$/.exec(window.location.hash) : null;
  return match ? (match[1] ?? "") : null;
}

function applyRoute(animate: boolean): void {
  const id = readStylesRoute();
  if (id === null) {
    hideVolume();
    return;
  }
  selectTab("styles");
  if (id === (state.openStyleId ?? "")) return;
  hideVolume();
  if (id) showVolume(id, { push: false, animate });
}

function selectTab(nextTab: TabId): void {
  if (nextTab === state.tab) return;
  state.tab = nextTab;
  elMainScroll.scrollTop = 0;
  syncHeaderScroll();
  animateTabEntrance = true;
  renderAll();
  animateTabEntrance = false;
  const activeTabBtn = elMainTabs.querySelector<HTMLElement>(`.nav-tab[data-tab="${nextTab}"]`);
  for (const btn of Array.from(elMainTabs.querySelectorAll<HTMLElement>(".nav-tab"))) {
    btn.classList.remove("just-activated");
  }
  if (activeTabBtn && !prefersReducedMotion()) {
    void activeTabBtn.offsetWidth;
    activeTabBtn.classList.add("just-activated");
  }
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

function openModal(renderFn: () => void, focusSelector = "input, textarea, button"): void {
  elModalPanel.classList.remove("modal--palette");
  renderFn();
  openOverlay(elModalScrim);
  const firstInput = elModalPanel.querySelector<HTMLElement>(focusSelector);
  firstInput?.focus();
}

function openSearchPalette(): void {
  openModal(() => renderSearchPaletteModal(elModalPanel, state, actions), "#palette-search-input");
  const input = document.getElementById("palette-search-input") as HTMLInputElement | null;
  if (input && input.value) {
    input.select();
  }
}

function closeModal(): void {
  closeOverlay(elModalScrim, 180, () => {
    elModalPanel.classList.remove("modal--palette");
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

const actions: AppActions = {
  onSearchChange: (query) => {
    state.searchQuery = query;
    renderMainView(elMainContent, state, actions);
    syncHeaderScroll();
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
  onOpenSearchPalette: () => {
    openSearchPalette();
  },
  onOpenEntryFromPalette: (id) => {
    closeModal();
    openDrawer(id);
  },
  onApplyPaletteSearch: (query) => {
    state.searchQuery = query;
    state.kindFilter = "all";
    state.platformFilter = "all";
    closeModal();
    if (state.tab !== "catalog") {
      selectTab("catalog");
      writeHash("");
    } else {
      renderMainView(elMainContent, state, actions);
    }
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
  onOpenStyle: (styleId) => showVolume(styleId, { push: true, animate: true }),
  onCloseStyle: closeVolume,
  onStyleViewChange: (styleId, view) => {
    state.styleViews[styleId] = view;
    refreshVolume();
  },
  onStyleThemeToggle: (styleId, theme) => {
    state.styleThemes[styleId] = theme;
    refreshVolume();
  },
  onStyleSubtabChange: (styleId, subtab) => {
    state.styleSubtabs[styleId] = subtab;
    refreshVolume();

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
      if (t === "catalog" || t === "anti-patterns" || t === "styles" || t === "components" || t === "projects") {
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
          if (t === "catalog" || t === "anti-patterns" || t === "styles" || t === "components" || t === "projects") {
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
        appInfo: { name: "Kockers Craft", version: "2.6.0" },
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

function isEditableEventTarget(e: Event): boolean {
  const path = typeof e.composedPath === "function" ? e.composedPath() : [];
  for (const node of path) {
    if (!(node instanceof HTMLElement)) continue;
    const tag = node.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || node.isContentEditable) {
      return true;
    }
  }
  const active = document.activeElement as HTMLElement | null;
  if (active) {
    const tag = active.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || active.isContentEditable) {
      return true;
    }
  }
  return false;
}

function wireGlobalEvents(): void {
  window.addEventListener(
    "keydown",
    (e) => {
      if (NAV_KEYS.has(e.key)) {
        document.documentElement.dataset.keys = "";
      }

      if (e.key === "Escape") {
        if (!elNavTooltip.hidden || navTooltipShowTimer !== null) {
          resetNavTooltipState();
        }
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
        if (state.openStyleId) {
          e.preventDefault();
          closeVolume();
          return;
        }
        const focusTrigger = document.querySelector<HTMLButtonElement>(
          '#catalog-focus-trigger[aria-expanded="true"]',
        );
        if (focusTrigger) {
          e.preventDefault();
          const focusMenu = document.getElementById("catalog-focus-menu");
          if (focusMenu) focusMenu.hidden = true;
          focusTrigger.setAttribute("aria-expanded", "false");
          focusTrigger.focus();
          return;
        }
      }

      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey && !state.openStyleId) {
        if (!isEditableEventTarget(e) && !isOverlayActive(elModalScrim) && !isOverlayActive(elDrawerScrim)) {
          e.preventDefault();
          openSearchPalette();
        }
      }
    },
    true,
  );

  window.addEventListener(
    "pointerdown",
    (e) => {
      delete document.documentElement.dataset.keys;
      if (!elNavTooltip.hidden) {
        hideNavTooltip(true);
      }
      const focusMenu = document.getElementById("catalog-focus-menu");
      if (focusMenu && !focusMenu.hidden) {
        const target = e.target instanceof Element ? e.target : null;
        if (!target || !target.closest(".catalog-focus-wrap")) {
          focusMenu.hidden = true;
          const focusTrigger = document.getElementById("catalog-focus-trigger");
          focusTrigger?.setAttribute("aria-expanded", "false");
        }
      }
    },
    true,
  );

  guardScrim(elDrawerScrim, closeDrawer);
  guardScrim(elModalScrim, closeModal);

  elBtnOpenSearch?.addEventListener("click", () => {
    openSearchPalette();
  });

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
    writeHash(nextTab === "styles" ? "#styles" : "");
  });

  window.addEventListener("popstate", () => applyRoute(true));

  const getTooltipTrigger = (target: EventTarget | null): HTMLElement | null => {
    const el = target instanceof Element ? target : null;
    if (!el) return null;
    const trigger = el.closest<HTMLElement>(".nav-tab, #env-badge");
    if (!trigger || !elTopbar.contains(trigger)) return null;
    return trigger;
  };

  const handleTooltipEnter = (triggerEl: HTMLElement) => {
    if (Date.now() - lastTouchAt < 700) return;
    if (!isTooltipEligible(triggerEl)) return;
    if (
      hoveredTooltipEl === triggerEl &&
      (navTooltipShowTimer !== null || (!elNavTooltip.hidden && activeTooltipEl === triggerEl))
    ) {
      return;
    }
    hoveredTooltipEl = triggerEl;
    if (navTooltipShowTimer !== null) {
      window.clearTimeout(navTooltipShowTimer);
      navTooltipShowTimer = null;
    }
    if (navTooltipHideTimer !== null) {
      window.clearTimeout(navTooltipHideTimer);
      navTooltipHideTimer = null;
    }
    if (navTooltipCoolTimer !== null) {
      window.clearTimeout(navTooltipCoolTimer);
      navTooltipCoolTimer = null;
    }
    const isNavTab = triggerEl.classList.contains("nav-tab");
    if (isNavTab && navTooltipWarm) {
      showNavTooltip(triggerEl);
      return;
    }
    const delayMs = isNavTab ? 320 : 200;
    navTooltipShowTimer = window.setTimeout(() => {
      navTooltipShowTimer = null;
      if (hoveredTooltipEl !== triggerEl || !isTooltipEligible(triggerEl)) return;
      if (isNavTab) {
        navTooltipWarm = true;
      }
      showNavTooltip(triggerEl);
    }, delayMs);
  };

  const handleTooltipLeave = () => {
    if (Date.now() - lastTouchAt < 700) return;
    hoveredTooltipEl = null;
    if (navTooltipShowTimer !== null) {
      window.clearTimeout(navTooltipShowTimer);
      navTooltipShowTimer = null;
    }
    if (navTooltipHideTimer === null && (!elNavTooltip.hidden || activeTooltipEl !== null)) {
      navTooltipHideTimer = window.setTimeout(() => {
        navTooltipHideTimer = null;
        if (hoveredTooltipEl === null) {
          hideNavTooltip(false);
        }
      }, 100);
    }
    if (navTooltipCoolTimer !== null) {
      window.clearTimeout(navTooltipCoolTimer);
    }
    navTooltipCoolTimer = window.setTimeout(() => {
      navTooltipCoolTimer = null;
      if (hoveredTooltipEl === null) {
        navTooltipWarm = false;
      }
    }, 360);
  };

  window.addEventListener(
    "touchstart",
    () => {
      lastTouchAt = Date.now();
    },
    { passive: true },
  );

  elTopbar.addEventListener("mouseover", (e) => {
    const triggerEl = getTooltipTrigger(e.target);
    if (!triggerEl) return;
    handleTooltipEnter(triggerEl);
  });

  elTopbar.addEventListener("mouseout", (e) => {
    const leavingEl = getTooltipTrigger(e.target);
    if (!leavingEl) return;
    const enteringEl = getTooltipTrigger(e.relatedTarget);
    if (enteringEl === leavingEl) return;
    if (enteringEl && isTooltipEligible(enteringEl)) return;
    handleTooltipLeave();
  });

  elTopbar.addEventListener("mouseleave", () => {
    handleTooltipLeave();
  });

  elTopbar.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") {
      lastTouchAt = Date.now();
    }
    hideNavTooltip(true);
  });

  elTopbar.addEventListener("focusin", (e) => {
    const triggerEl = getTooltipTrigger(e.target);
    if (!triggerEl) return;
    if (!document.documentElement.hasAttribute("data-keys") || !isTooltipEligible(triggerEl)) return;
    if (navTooltipShowTimer !== null) {
      window.clearTimeout(navTooltipShowTimer);
      navTooltipShowTimer = null;
    }
    if (navTooltipHideTimer !== null) {
      window.clearTimeout(navTooltipHideTimer);
      navTooltipHideTimer = null;
    }
    showNavTooltip(triggerEl);
  });

  elTopbar.addEventListener("focusout", (e) => {
    const nextTrigger = getTooltipTrigger(e.relatedTarget);
    if (!nextTrigger) {
      hideNavTooltip(true);
    }
  });

  elMainScroll.addEventListener(
    "scroll",
    () => {
      syncHeaderScroll();
      if (!elNavTooltip.hidden || navTooltipShowTimer !== null) {
        hideNavTooltip(true);
      }
    },
    { passive: true },
  );

  let pillResizeRaf = 0;
  const schedulePillSync = () => {
    if (pillResizeRaf) cancelAnimationFrame(pillResizeRaf);
    pillResizeRaf = requestAnimationFrame(() => {
      pillResizeRaf = 0;
      measureTopbarActionLabels();
      syncTabsPill(true);
      if (activeTooltipEl && !isTooltipEligible(activeTooltipEl)) {
        resetNavTooltipState();
      } else if (!isNavIconOnly() && hoveredTooltipEl?.classList.contains("nav-tab")) {
        resetNavTooltipState();
      } else if (activeTooltipEl && !elNavTooltip.hidden) {
        positionTooltip(activeTooltipEl);
      }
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
      measureTopbarActionLabels();
      syncTabsPill(true);
    });
  }
}

async function bootstrap(): Promise<void> {
  applyTheme(state.theme, false);
  setupMcpMessageListener();
  wireGlobalEvents();
  if (readStylesRoute() !== null) state.tab = "styles";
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
      applyRoute(false);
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
    applyRoute(false);
  }
}

void bootstrap();
