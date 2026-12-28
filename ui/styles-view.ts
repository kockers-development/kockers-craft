import type { StyleColorSet, StyleDefinition } from "../src/core/types.js";
import { renderKitScene } from "./components-view.js";
import { createIcon, h, renderStyleScene } from "./demos.js";
import {
  type AppActions,
  type StyleSubtab,
  type StyleView,
  type UiState,
  COLOR_TOKEN_LABELS,
  appendInlineMarkdown,
  renderMarkdown,
} from "./render.js";

const MAX_COVERS_IN_ROW = 5;

const VIEW_LABELS: Array<[StyleView, string]> = [
  ["book", "Книга"],
  ["reference", "Справочник"],
];

const SUBTAB_LABELS: Array<[StyleSubtab, string]> = [
  ["tokens", "Токены"],
  ["principles", "Принципы и применимость"],
  ["guide", "Гайд и CSS"],
];

function firstSentence(text: string): string {
  return text.split(/(?<=[.!?])\s+/)[0];
}

function bindSpaces(text: string): string {
  return text.replace(/ (?=[—–\d])/g, "\u00a0");
}

function coverImage(style: StyleDefinition, state: UiState): HTMLImageElement | null {
  if (state.mode !== "local" || !style.cover) return null;
  return h("img", {
    className: "cover-img",
    attrs: { src: `/styles/${style.id}/cover.webp`, alt: "", draggable: "false" },
  });
}

function paintCover(el: HTMLElement, style: StyleDefinition): void {
  const colors = style.palette[style.coverTone ?? "dark"];
  for (const key of ["ground", "fg", "dim", "accent", "line"] as const) {
    el.style.setProperty(`--cover-${key}`, colors[key]);
  }
}

function renderCover(style: StyleDefinition, state: UiState, actions: AppActions): HTMLElement {
  const image = coverImage(style, state);
  const cover = h(
    "a",
    {
      className: `cover${image ? "" : " cover--plain"}`,
      attrs: { href: `#styles/${style.id}`, "data-style-id": style.id, draggable: "false" },
      onClick: (e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        actions.onOpenStyle(style.id);
      },
    },
    image,
    style.status === "draft" ? h("span", { className: "cover__badge", text: "Черновик" }) : null,
    h(
      "span",
      { className: "cover__text" },
      h("span", { className: "cover__name", text: bindSpaces(style.name) }),
      h(
        "span",
        { className: "cover__more" },
        h(
          "span",
          { className: "cover__more-inner" },
          h("span", { className: "cover__law", text: bindSpaces(style.law ?? firstSentence(style.tagline)) }),
          h("span", { className: "btn btn--sm cover__open", text: "Открыть", attrs: { "aria-hidden": "true" } }),
        ),
      ),
    ),
  );
  paintCover(cover, style);
  return cover;
}

export function renderStylesView(state: UiState, actions: AppActions): HTMLElement {
  const wrap = h(
    "div",
    { className: "main-inner" },
    h(
      "div",
      { className: "section-head" },
      h("h1", { className: "section-title", text: "Стили" }),
      state.mode === "local" && state.writable
        ? h(
            "button",
            { className: "btn btn--soft btn--sm", attrs: { type: "button" }, onClick: actions.onOpenStyleCreator },
            createIcon("plus", 14),
            "Новый стиль",
          )
        : null,
    ),
  );

  const { styles } = state.index;
  const inRow = Math.ceil(styles.length / Math.ceil(styles.length / MAX_COVERS_IN_ROW));
  const shelf = h("div", { className: "shelf" });
  for (let i = 0; i < styles.length; i += inRow) {
    const row = h("ul", { className: "shelf__row" });
    const rowStyles = styles.slice(i, i + inRow);
    row.style.setProperty("--n", String(rowStyles.length));
    for (const style of rowStyles) {
      row.appendChild(h("li", { className: "shelf__item" }, renderCover(style, state, actions)));
    }
    shelf.appendChild(row);
  }
  wrap.appendChild(shelf);
  return wrap;
}

function renderSegment<T extends string>(
  label: string,
  items: Array<[T, string]>,
  onPick: (value: T) => void,
): { el: HTMLElement; set: (value: T) => void } {
  const buttons = items.map(([value, text]) =>
    h("button", { className: "seg__btn", text, attrs: { type: "button" }, onClick: () => onPick(value) }),
  );
  return {
    el: h("div", { className: "seg", attrs: { role: "group", "aria-label": label } }, ...buttons),
    set: (value) => {
      items.forEach(([item], i) => {
        buttons[i].classList.toggle("is-active", item === value);
        buttons[i].setAttribute("aria-pressed", String(item === value));
      });
    },
  };
}

function renderPlainList(items: string[]): HTMLElement {
  const list = h("ul", { className: "plain-list" });
  for (const item of items) {
    const li = h("li");
    appendInlineMarkdown(li, item);
    list.appendChild(li);
  }
  return list;
}

function renderSubpanel(title: string, ...children: Node[]): HTMLElement {
  return h("div", { className: "subpanel" }, h("div", { className: "subpanel__title", text: title }), ...children);
}

function renderSwatch(key: keyof StyleColorSet, hex: string, actions: AppActions): HTMLElement {
  let copiedTimer: number | null = null;
  const hexEl = h("span", { className: "swatch-btn__hex", text: hex });
  const swatch = h(
    "button",
    {
      className: "swatch-btn",
      attrs: { type: "button", "aria-label": `Копировать цвет ${key} ${hex}` },
      onClick: () => {
        actions.onCopyText(hex, `Скопирован цвет ${hex}`);
        swatch.classList.add("is-copied");
        hexEl.textContent = "Скопировано";
        if (copiedTimer !== null) window.clearTimeout(copiedTimer);
        copiedTimer = window.setTimeout(() => {
          copiedTimer = null;
          swatch.classList.remove("is-copied");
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
  return swatch;
}

function renderTokens(style: StyleDefinition, theme: "dark" | "light", actions: AppActions): HTMLElement[] {
  const swatches = h("div", { className: "swatch-grid" });
  for (const [key, hex] of Object.entries(style.palette[theme]) as Array<[keyof StyleColorSet, string]>) {
    swatches.appendChild(renderSwatch(key, hex, actions));
  }

  const radii = h("div", { className: "radii-pills" });
  for (const [name, value] of Object.entries(style.radii)) {
    radii.appendChild(
      h(
        "div",
        { className: "radius-item" },
        h("span", { className: "radius-item__box", style: { borderRadius: value } }),
        h(
          "div",
          { className: "radius-item__meta" },
          h("span", { className: "radius-item__name", text: name }),
          h("span", { className: "radius-item__val", text: value }),
        ),
      ),
    );
  }

  const typography = h("p", { className: "volume__note" });
  appendInlineMarkdown(typography, style.typography.notes);

  const durations = Object.entries(style.motion.durations).map(([k, v]) => `${k} ${v}`);
  const motion = renderPlainList([
    style.motion.philosophy,
    ...Object.entries(style.motion.curves).map(([k, v]) => `${k}: ${v}`),
    ...(durations.length ? [`Длительности: ${durations.join(" · ")}`] : []),
  ]);

  return [
    swatches,
    h(
      "div",
      { className: "tokens-subgrid" },
      renderSubpanel(
        "Шкала скруглений",
        radii,
        h("div", { className: "subpanel__title", text: "Типографика" }),
        typography,
      ),
      renderSubpanel("Движение и кривые", motion),
    ),
  ];
}

function renderPrinciples(style: StyleDefinition): HTMLElement[] {
  return [
    renderSubpanel("Ключевые принципы", renderPlainList(style.principles)),
    h(
      "div",
      { className: "tokens-subgrid" },
      renderSubpanel("Когда выбирать", renderPlainList(style.bestFor)),
      renderSubpanel(
        "Когда не подходит",
        style.avoidFor.length
          ? renderPlainList(style.avoidFor)
          : h("p", { className: "volume__note", text: "Ограничений нет" }),
      ),
    ),
  ];
}

function renderGuide(style: StyleDefinition, actions: AppActions): HTMLElement[] {
  const css = style.tokensCss || "CSS-токены загружаются…";
  return [
    h(
      "div",
      { className: "subpanel" },
      renderMarkdown(style.guide || "Гайд загружается…", (code) => actions.onCopyText(code, "Код скопирован")),
    ),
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
            onClick: () => actions.onCopyText(css, "tokens.css скопирован"),
          },
          createIcon("copy", 14),
          "Копировать tokens.css",
        ),
      ),
      h("pre", null, h("code", { text: css })),
    ),
  ];
}

function closeOnEscape(frame: HTMLIFrameElement, actions: AppActions): void {
  frame.contentWindow?.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || e.defaultPrevented) return;
    if (frame.contentDocument?.querySelector("dialog[open], :popover-open")) return;
    actions.onCloseStyle();
  });
}

function renderReference(
  style: StyleDefinition,
  state: UiState,
  actions: AppActions,
): { el: HTMLElement; sync: (style: StyleDefinition, theme: "dark" | "light") => void } {
  const image = coverImage(style, state);
  const cover = h(
    "header",
    { className: `volume__cover${image ? "" : " cover--plain"}` },
    image,
    h(
      "div",
      { className: "volume__cover-text" },
      h(
        "div",
        { className: "volume__cover-inner" },
        h("p", { className: "volume__law", text: bindSpaces(style.law ?? style.tagline) }),
        style.boundary ? h("p", { className: "volume__boundary", text: bindSpaces(style.boundary) }) : null,
      ),
    ),
  );
  paintCover(cover, style);

  const statusText =
    style.status === "stable" ? "Стабильный" : style.status === "draft" ? "Черновик" : "Пользовательский";
  const sceneHost = h("div", { className: "volume__scene" });
  const panelHost = h("div", { className: "volume__panel" });
  const subtabs = renderSegment(`Разделы стиля ${style.name}`, SUBTAB_LABELS, (subtab) =>
    actions.onStyleSubtabChange(style.id, subtab),
  );

  const el = h(
    "div",
    { className: "volume__pane volume__pane--scroll" },
    cover,
    h(
      "div",
      { className: "main-inner volume__sheet" },
      h(
        "div",
        { className: "volume__meta" },
        style.law ? h("p", { className: "volume__tagline", text: style.tagline }) : null,
        h(
          "div",
          { className: "volume__pills" },
          h("span", { className: "tag-pill tag-pill--mono", text: style.id }),
          h("span", { className: "tag-pill tag-pill--accent", text: statusText }),
        ),
      ),
      sceneHost,
      subtabs.el,
      panelHost,
    ),
  );

  let shownTheme = "";
  let shownPanel = "";
  let shownStyle: StyleDefinition | null = null;
  return {
    el,
    sync: (nextStyle, theme) => {
      if (theme !== shownTheme) {
        const scene = renderKitScene(nextStyle.id, theme) ?? renderStyleScene(nextStyle, theme, actions.notify);
        sceneHost.style.minHeight = `${sceneHost.offsetHeight}px`;
        sceneHost.replaceChildren(scene);
        if (scene instanceof HTMLIFrameElement) {
          scene.addEventListener("load", () => {
            closeOnEscape(scene, actions);
            window.setTimeout(() => sceneHost.style.removeProperty("min-height"), 300);
          });
        } else {
          sceneHost.style.removeProperty("min-height");
        }
      }
      const subtab = state.styleSubtabs[nextStyle.id] ?? "tokens";
      subtabs.set(subtab);
      if (theme !== shownTheme || subtab !== shownPanel || nextStyle !== shownStyle) {
        panelHost.replaceChildren(
          ...(subtab === "tokens"
            ? renderTokens(nextStyle, theme, actions)
            : subtab === "principles"
              ? renderPrinciples(nextStyle)
              : renderGuide(nextStyle, actions)),
        );
      }
      shownTheme = theme;
      shownPanel = subtab;
      shownStyle = nextStyle;
    },
  };
}

const BOOK_WAIT_MS = 1500;

function renderBook(
  style: StyleDefinition,
  state: UiState,
  actions: AppActions,
  theme: "dark" | "light",
  settled: Promise<unknown>,
): { el: HTMLElement; setTheme: (theme: "dark" | "light") => void } {
  const frame = h("iframe", { className: "volume__book", attrs: { title: `Книга стиля ${style.name}` } });
  const el = h("div", { className: "volume__pane" }, coverImage(style, state));
  paintCover(el, style);
  let current = theme;
  let asked = theme;
  const send = (): void =>
    frame.contentWindow?.postMessage({ type: "craft:theme", theme: current }, window.location.origin);
  frame.addEventListener("load", () => {
    closeOnEscape(frame, actions);
    if (current !== asked) send();
    const ready = (frame.contentWindow as (Window & { bookReady?: Promise<void> }) | null)?.bookReady;
    void Promise.race([ready, new Promise((done) => window.setTimeout(done, BOOK_WAIT_MS))]).then(() => el.classList.add("is-loaded"));
  });
  const open = (): void => {
    if (!el.isConnected) return;
    asked = current;
    frame.src = `/books/${style.id}/?theme=${asked}`;
    el.append(frame);
  };
  void settled.then(open, open);
  return {
    el,
    setTheme: (next) => {
      if (next === current) return;
      current = next;
      send();
    },
  };
}

export function mountVolume(
  host: HTMLElement,
  style: StyleDefinition,
  state: UiState,
  actions: AppActions,
  settled: Promise<unknown>,
): (style: StyleDefinition) => void {
  const hasBook = state.mode === "local" && Boolean(style.book);
  const views = renderSegment("Вид стиля", VIEW_LABELS, (view) => actions.onStyleViewChange(style.id, view));
  const themeIcon = h("span", { attrs: { "aria-hidden": "true" } });
  const themeLabel = h("span", { className: "volume__btn-label" });
  const themeButton = h(
    "button",
    {
      className: "btn btn--soft btn--sm volume__theme",
      attrs: { type: "button", "aria-label": "Переключить тему стиля" },
      onClick: () => actions.onStyleThemeToggle(style.id, host.dataset.theme === "dark" ? "light" : "dark"),
    },
    themeIcon,
    themeLabel,
  );
  const body = h("div", { className: "volume__body" });
  host.replaceChildren(
    h(
      "div",
      { className: `volume__bar${hasBook ? " has-views" : ""}` },
      h(
        "div",
        { className: "volume__lead" },
        h(
          "button",
          {
            className: "btn btn--soft btn--sm volume__back",
            attrs: { type: "button", "aria-label": "Назад к стилям" },
            onClick: actions.onCloseStyle,
          },
          createIcon("chevron", 14),
          h("span", { className: "volume__btn-label", text: "Стили" }),
        ),
        h("h1", { className: "volume__name", text: style.name, attrs: { id: "volume-name" } }),
      ),
      hasBook ? views.el : h("span"),
      themeButton,
    ),
    body,
  );

  let book: ReturnType<typeof renderBook> | null = null;
  let reference: ReturnType<typeof renderReference> | null = null;

  const sync = (nextStyle: StyleDefinition): void => {
    const theme = state.styleThemes[style.id] ?? state.theme;
    const view = hasBook ? (state.styleViews[style.id] ?? "book") : "reference";
    host.dataset.theme = theme;
    themeIcon.replaceChildren(createIcon(theme === "dark" ? "moon" : "sun", 14));
    themeLabel.textContent = theme === "dark" ? "Тёмная" : "Светлая";
    views.set(view);

    if (view === "book" && !book) {
      book = renderBook(nextStyle, state, actions, theme, settled);
      body.appendChild(book.el);
    }
    if (view === "reference" && !reference) {
      reference = renderReference(nextStyle, state, actions);
      body.appendChild(reference.el);
    }
    if (book) {
      book.setTheme(theme);
      book.el.classList.toggle("is-away", view !== "book");
    }
    if (reference) {
      reference.el.hidden = view !== "reference";
      if (view === "reference") reference.sync(nextStyle, theme);
    }
  };
  sync(style);
  return sync;
}
