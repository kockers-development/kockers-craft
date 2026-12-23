import type {
  KnowledgeIndex,
  ProjectProfile,
  StyleColorSet,
  StyleDefinition,
} from "../src/core/types.js";

export type ToastKind = "ok" | "error" | "info";
export type NotifyFn = (message: string, kind?: ToastKind) => void;

const SVG_NS = "http://www.w3.org/2000/svg";

export type IconName =
  | "search"
  | "close"
  | "sun"
  | "moon"
  | "check"
  | "copy"
  | "edit"
  | "trash"
  | "chevron"
  | "git"
  | "plus"
  | "spark"
  | "play"
  | "sliders";

const ICON_PATHS: Record<IconName, string[]> = {
  search: ["M7.5 13a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11Z", "m11.5 11.5 3 3"],
  close: ["m3.5 3.5 9 9", "m12.5 3.5-9 9"],
  sun: [
    "M8 4.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4Z",
    "M8 1.5v1.3",
    "M8 13.2v1.3",
    "M1.5 8h1.3",
    "M13.2 8h1.3",
    "m3.4 3.4 1.1 1.1",
    "m11.5 11.5 1.1 1.1",
    "m3.4 12.6 1.1-1.1",
    "m11.5 4.5 1.1-1.1",
  ],
  moon: ["M13.6 10.2A6.2 6.2 0 0 1 5.8 2.4a6 6 0 1 0 7.8 7.8Z"],
  check: ["m3 8.5 3.2 3.2L13 4.8"],
  copy: ["M5.5 5.5h7v8h-7Z", "M3.5 10.5v-7h7"],
  edit: ["m10.8 2.8 2.4 2.4-7 7-2.7.5.5-2.7 6.8-7.2Z"],
  trash: ["M3 4.5h10", "M6 4.5V3h4v1.5", "M4.5 4.5l.7 8.5h5.6l.7-8.5"],
  chevron: ["m4 6 4 4 4-4"],
  git: [
    "M5 3.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Z",
    "M5 9.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Z",
    "M11 4.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Z",
    "M5 6.5v3",
    "M11 7.5c0 2-2 2.5-6 3",
  ],
  plus: ["M8 2.5v11", "M2.5 8h11"],
  spark: ["M8 2 9.4 6.6 14 8l-4.6 1.4L8 14l-1.4-4.6L2 8l4.6-1.4Z"],
  play: ["M5 3.5 12.5 8 5 12.5Z"],
  sliders: ["M3 5h10", "M3 11h10", "M6 3.5v3", "M10 9.5v3"],
};

export function createIcon(name: IconName, size?: number, extraClass = ""): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("class", extraClass ? `ui-icon ${extraClass}` : "ui-icon");
  if (size !== undefined) {
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
  }
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.8");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  for (const d of ICON_PATHS[name]) {
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", d);
    svg.appendChild(path);
  }
  return svg;
}

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: {
    className?: string;
    text?: string;
    attrs?: Record<string, string>;
    style?: Partial<CSSStyleDeclaration>;
    onClick?: (e: MouseEvent) => void;
  } | null = null,
  ...children: Array<Node | string | null | undefined>
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (props) {
    if (props.className) node.className = props.className;
    if (props.text !== undefined) node.textContent = props.text;
    if (props.attrs) {
      for (const [k, v] of Object.entries(props.attrs)) {
        node.setAttribute(k, v);
      }
    }
    if (props.style) {
      Object.assign(node.style, props.style);
    }
    if (props.onClick) {
      const handler = props.onClick;
      node.addEventListener("click", (e) => handler(e as MouseEvent));
    }
  }
  for (const child of children) {
    if (child === null || child === undefined) continue;
    node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
  }
  return node;
}

function makePairShell(
  badNodes: Node[],
  goodNodes: Node[],
  notes?: { avoid?: string; instead?: string },
): HTMLElement {
  const badPane = h(
    "div",
    { className: "demo-pane" },
    h(
      "div",
      { className: "demo-pane__label demo-pane__label--bad" },
      h("span", { className: "status-dot status-dot--danger", attrs: { "aria-hidden": "true" } }),
      "Ошибка",
    ),
    h("div", { className: "demo-pane__stage" }, ...badNodes),
    notes?.avoid ? h("p", { className: "demo-pane__rule", text: notes.avoid }) : null,
  );

  const goodPane = h(
    "div",
    { className: "demo-pane" },
    h(
      "div",
      { className: "demo-pane__label demo-pane__label--good" },
      h("span", { className: "status-dot status-dot--ok", attrs: { "aria-hidden": "true" } }),
      "Решение",
    ),
    h("div", { className: "demo-pane__stage" }, ...goodNodes),
    notes?.instead ? h("p", { className: "demo-pane__rule", text: notes.instead }) : null,
  );

  return h("div", { className: "demo-pair" }, badPane, goodPane);
}

export function renderTextComparePair(avoid?: string, instead?: string): HTMLElement {
  const badPane = h(
    "div",
    { className: "demo-pane demo-pane--text-only" },
    h(
      "div",
      { className: "demo-pane__label demo-pane__label--bad" },
      h("span", { className: "status-dot status-dot--danger", attrs: { "aria-hidden": "true" } }),
      "Ошибка",
    ),
    h("p", { className: "demo-pane__rule", text: avoid || "—" }),
  );

  const goodPane = h(
    "div",
    { className: "demo-pane demo-pane--text-only" },
    h(
      "div",
      { className: "demo-pane__label demo-pane__label--good" },
      h("span", { className: "status-dot status-dot--ok", attrs: { "aria-hidden": "true" } }),
      "Решение",
    ),
    h("p", { className: "demo-pane__rule", text: instead || "—" }),
  );

  return h("div", { className: "demo-pair demo-pair--text-only" }, badPane, goodPane);
}

export function renderAntiPatternDemo(
  demoId: string,
  notify: NotifyFn,
  notes?: { avoid?: string; instead?: string },
): HTMLElement | null {
  switch (demoId) {
    case "side-border": {
      const badCard = h(
        "div",
        {
          className: "demo-sample-card",
          style: {
            borderLeft: "4px solid var(--accent)",
          },
        },
        h(
          "div",
          { className: "demo-sample-card__content" },
          h("div", { className: "demo-sample-card__title", text: "Индекс обновлён" }),
          h("div", { className: "demo-sample-card__sub", text: "Цветная полоса выгибается в «скобки» на углах." }),
        ),
      );

      const goodCard = h(
        "div",
        { className: "demo-sample-card" },
        h("span", {
          className: "status-dot status-dot--accent",
          style: { marginTop: "4px" },
          attrs: { "aria-hidden": "true" },
        }),
        h(
          "div",
          { className: "demo-sample-card__content" },
          h("div", { className: "demo-sample-card__title", text: "Индекс обновлён" }),
          h("div", { className: "demo-sample-card__sub", text: "Тональная заливка и внутренняя точка внутри отступа." }),
        ),
      );

      return makePairShell([badCard], [goodCard], notes);
    }

    case "dark-gold": {
      const badCard = h(
        "div",
        {
          className: "demo-sample-card",
          style: {
            background: "#0a0f1e",
            color: "#f5e6b3",
            border: "1px solid #d4af37",
            flexDirection: "column",
            gap: "8px",
          },
        },
        h("div", { className: "demo-sample-card__title", text: "AI-Ассистент Про", style: { color: "#f6c945" } }),
        h("div", {
          className: "demo-sample-card__sub",
          text: "Тёмно-синий + золото, шаблонный вид.",
          style: { color: "#b6bfd6" },
        }),
      );

      const goodCard = h(
        "div",
        { className: "demo-sample-card", style: { flexDirection: "column", gap: "8px" } },
        h(
          "div",
          { style: { display: "flex", alignItems: "center", gap: "8px" } },
          h("span", { className: "status-dot status-dot--accent" }),
          h("span", { className: "demo-sample-card__title", text: "Сборка брифа" }),
        ),
        h("div", {
          className: "demo-sample-card__sub",
          text: "Холодный графит, одна искра акцента и ясное действие.",
        }),
      );

      return makePairShell([badCard], [goodCard], notes);
    }

    case "kicker-gradient": {
      const kicker = h("div", {
        text: "01 · ОСНОВНОЙ РАЗДЕЛ",
        style: {
          fontSize: "11px",
          fontWeight: "700",
          letterSpacing: "0.1em",
          color: "var(--dim)",
        },
      });
      const gradHeading = h("div", {
        text: "Быстрая витрина",
        style: {
          fontSize: "20px",
          fontWeight: "700",
          backgroundImage: "linear-gradient(90deg, #ff5e6c, #7c6cff)",
          color: "transparent",
          webkitBackgroundClip: "text",
        },
      });
      const badWrap = h("div", { style: { display: "flex", flexDirection: "column", gap: "4px" } }, kicker, gradHeading);

      const goodHeading = h("div", {
        text: "Свет и иерархия",
        style: {
          fontSize: "22px",
          lineHeight: "1.1",
          fontWeight: "700",
          letterSpacing: "-0.02em",
        },
      });
      const goodSub = h("div", {
        className: "demo-sample-card__sub",
        text: "Цельный контрастный цвет без кикера и перелива",
      });

      return makePairShell([badWrap], [h("div", { style: { display: "flex", flexDirection: "column", gap: "8px" } }, goodHeading, goodSub)], notes);
    }

    case "lazy-cards": {
      const badGrid = h("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" } });
      for (const label of ["Модуль А", "Модуль Б"]) {
        badGrid.appendChild(
          h(
            "div",
            {
              style: {
                padding: "8px",
                borderRadius: "12px",
                background: "var(--surface)",
                border: "1px solid var(--line)",
                boxShadow: "4px 4px 0 var(--hover-strong)",
                fontSize: "12px",
              },
            },
            h("div", { text: label, style: { fontWeight: "700" } }),
            h("div", { text: "2 строки заглушки", style: { color: "var(--dim)", fontSize: "11px" } }),
          ),
        );
      }

      const goodList = h(
        "div",
        { className: "demo-list" },
        h(
          "div",
          { className: "demo-list__row" },
          h("span", { text: "Запись отступов", style: { fontWeight: "700" } }),
          h("span", { className: "tag-pill", text: "4 px" }),
        ),
        h(
          "div",
          { className: "demo-list__row" },
          h("span", { text: "Контраст тем", style: { fontWeight: "700" } }),
          h("span", { className: "tag-pill", text: "4,5:1" }),
        ),
      );

      return makePairShell([badGrid], [goodList], notes);
    }

    case "hero-metric": {
      const badMetric = h(
        "div",
        { className: "demo-sample-card", style: { justifyContent: "space-between", alignItems: "center" } },
        h(
          "div",
          null,
          h("div", { text: "148", style: { fontSize: "28px", fontWeight: "700", lineHeight: "1" } }),
          h("div", { text: "+18 % за неделю", style: { color: "var(--ok)", fontSize: "11px", fontWeight: "700" } }),
        ),
        h("div", {
          text: "KPI",
          style: {
            width: "40px",
            height: "40px",
            borderRadius: "999px",
            border: "4px solid var(--accent)",
            display: "grid",
            placeItems: "center",
            fontSize: "11px",
            fontWeight: "700",
          },
        }),
      );

      const goodWork = h(
        "div",
        { className: "demo-list" },
        h(
          "div",
          { className: "demo-list__row" },
          h("span", { text: "button-width-jump", style: { fontWeight: "700" } }),
          h("span", { className: "tag-pill", text: "Критично" }),
        ),
        h(
          "div",
          { className: "demo-list__row" },
          h("span", { text: "Выбери карточку в списке", style: { color: "var(--dim)" } }),
          h("span", { className: "tag-pill", text: "48" }),
        ),
      );

      return makePairShell([badMetric], [goodWork], notes);
    }

    case "button-jump": {
      let badTimer: number | null = null;
      const badSaveBtn = h("button", {
        className: "btn btn--surface btn--sm",
        text: "Сохранить",
        attrs: { type: "button" },
        onClick: () => {
          if (badTimer !== null) window.clearTimeout(badTimer);
          badSaveBtn.textContent = "Сохранение изменений…";
          badSaveBtn.disabled = true;
          badTimer = window.setTimeout(() => {
            badSaveBtn.textContent = "Сохранить";
            badSaveBtn.disabled = false;
          }, 1100);
        },
      });
      const badRow = h(
        "div",
        { className: "demo-btn-row" },
        badSaveBtn,
        h("button", { className: "btn btn--surface btn--sm", text: "Отмена", attrs: { type: "button" } }),
      );
      const badHint = h("div", { className: "demo-sample-card__sub", text: "Нажми «Сохранить» — соседняя кнопка уедет." });

      let goodTimer: number | null = null;
      const goodSaveBtn = h(
        "button",
        {
          className: "btn btn--primary btn--sm btn--fixed",
          attrs: { type: "button" },
          onClick: () => {
            if (goodTimer !== null) window.clearTimeout(goodTimer);
            goodSaveBtn.classList.add("is-busy");
            goodSaveBtn.disabled = true;
            goodTimer = window.setTimeout(() => {
              goodSaveBtn.classList.remove("is-busy");
              goodSaveBtn.disabled = false;
              notify("Ширина кнопки осталась прежней", "ok");
            }, 1100);
          },
        },
        h("span", { className: "btn__state btn__state--idle", text: "Сохранить" }),
        h(
          "span",
          { className: "btn__state btn__state--busy" },
          h("span", { className: "spinner", attrs: { "aria-hidden": "true" } }),
          "Сохраняю",
        ),
      );
      const goodRow = h(
        "div",
        { className: "demo-btn-row" },
        goodSaveBtn,
        h("button", { className: "btn btn--surface btn--sm", text: "Отмена", attrs: { type: "button" } }),
      );
      const goodHint = h("div", { className: "demo-sample-card__sub", text: "Обе фазы в одной ячейке grid — ширина монолитна." });

      return makePairShell([badRow, badHint], [goodRow, goodHint], notes);
    }

    case "empty-shimmer": {
      const badBox = h(
        "div",
        { style: { display: "flex", flexDirection: "column", gap: "8px" } },
        h("div", { className: "demo-shimmer-row", style: { width: "90%" } }),
        h("div", { className: "demo-shimmer-row", style: { width: "65%" } }),
        h("div", { className: "demo-sample-card__sub", text: "Запроса нет, но шиммер крутится вечно." }),
      );

      const goodBox = h(
        "div",
        { className: "demo-sample-card", style: { flexDirection: "column", gap: "8px" } },
        h("div", { className: "demo-sample-card__title", text: "Карточек по фильтру нет" }),
        h("div", { className: "demo-sample-card__sub", text: "Сбрось фильтр или создай первую запись вручную." }),
      );

      return makePairShell([badBox], [goodBox], notes);
    }

    case "glass-icons": {
      const badIcons = h("div", { className: "demo-btn-row" });
      for (const name of ["spark", "sliders", "git"] as const) {
        badIcons.appendChild(
          h(
            "div",
            {
              style: {
                width: "28px",
                height: "28px",
                borderRadius: "8px",
                display: "grid",
                placeItems: "center",
                background: "linear-gradient(135deg, rgba(255,255,255,0.22), rgba(255,255,255,0.04))",
                border: "1px solid rgba(255,255,255,0.25)",
                color: "var(--dim)",
                fontSize: "12px",
              },
            },
            createIcon(name, 14),
          ),
        );
      }

      const goodIcons = h("div", { className: "demo-btn-row" });
      for (const name of ["spark", "sliders", "git"] as const) {
        goodIcons.appendChild(
          h(
            "div",
            {
              style: {
                width: "32px",
                height: "32px",
                borderRadius: "999px",
                display: "grid",
                placeItems: "center",
                background: "var(--surface)",
                color: "var(--fg)",
                fontSize: "14px",
              },
            },
            createIcon(name, 16),
          ),
        );
      }

      return makePairShell(
        [badIcons, h("div", { className: "demo-sample-card__sub", text: "Блики превращают мелкий значок в кашу." })],
        [goodIcons, h("div", { className: "demo-sample-card__sub", text: "Чёткий контур и ровная тональная подложка." })],
        notes,
      );
    }

    case "focus-ring": {
      const badBtn = h("button", {
        className: "btn btn--surface btn--sm demo-focus-bad",
        text: "Нажми мышью",
        attrs: { type: "button" },
        onClick: () => {
          badBtn.classList.add("is-faked-ring");
        },
      });
      const badHint = h("div", { className: "demo-sample-card__sub", text: "После клика вокруг кнопки висит рамка." });

      const goodState = h("div", { className: "demo-sample-card__sub", text: "Клик мышью чистый. Tab покажет кольцо." });
      const goodBtn = h("button", {
        className: "btn btn--surface btn--sm",
        text: "Нажми мышью",
        attrs: { type: "button" },
        onClick: () => {
          goodState.textContent = "Клик мышью — фокус скрыт, клавиатура чиста.";
        },
      });
      const keyProbe = h("button", {
        className: "btn btn--surface btn--sm",
        text: "Режим Tab",
        attrs: { type: "button" },
        onClick: () => {
          document.documentElement.dataset.keys = "";
          goodBtn.focus();
          goodState.textContent = "Включён data-keys: кольцо видно.";
        },
      });

      return makePairShell([badBtn, badHint], [h("div", { className: "demo-btn-row" }, goodBtn, keyProbe), goodState], notes);
    }

    case "native-controls": {
      const badFakeSelect = h(
        "div",
        {
          style: {
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            height: "32px",
            paddingInline: "8px",
            background: "#e5e5e5",
            color: "#111111",
            border: "1px solid #8a8a8a",
            borderRadius: "4px",
            fontSize: "12px",
          },
        },
        h("span", { text: "Системный список ▾" }),
      );
      const badSub = h("div", { className: "demo-sample-card__sub", text: "Белый системный попап поверх тёмного окна." });

      let open = false;
      let current = "Kockers Soft Minimal";
      const labelEl = h("span", { text: current });
      const btn = h(
        "button",
        {
          className: "btn btn--surface btn--sm",
          attrs: { type: "button", "aria-expanded": "false" },
          style: { width: "100%", justifyContent: "space-between", gridAutoFlow: "column" },
          onClick: () => {
            open = !open;
            menu.hidden = !open;
            btn.setAttribute("aria-expanded", String(open));
          },
        },
        labelEl,
        createIcon("chevron", 14),
      );
      const menu = h("div", { className: "demo-picker-menu", attrs: { hidden: "" } });
      for (const opt of ["Kockers Soft Minimal", "Material 3 Expressive"]) {
        const optBtn = h("button", {
          className: `demo-picker-item${opt === current ? " is-selected" : ""}`,
          text: opt,
          attrs: { type: "button" },
          onClick: () => {
            current = opt;
            labelEl.textContent = opt;
            open = false;
            menu.hidden = true;
            btn.setAttribute("aria-expanded", "false");
            for (const item of Array.from(menu.children)) {
              item.classList.toggle("is-selected", item === optBtn);
            }
          },
        });
        menu.appendChild(optBtn);
      }

      return makePairShell(
        [badFakeSelect, badSub],
        [h("div", { className: "demo-picker-wrap" }, btn, menu)],
        notes,
      );
    }

    case "scroll-both": {
      const badCard = h("div", {
        className: "demo-sample-card",
        text: "Карточка с fill-mode: both — слой застрял",
        style: { opacity: "0.72", cursor: "pointer" },
      });
      const goodCard = h("button", {
        className: "demo-list__row",
        attrs: { type: "button" },
        style: { width: "100%", textAlign: "left" },
        onClick: () => notify("Вход через backwards освободил слой", "ok"),
      });
      goodCard.append(
        h("span", { text: "backwards: откликается сразу", style: { fontWeight: "700" } }),
        h("span", { className: "tag-pill", text: "165 FPS" }),
      );

      return makePairShell(
        [badCard, h("div", { className: "demo-sample-card__sub", text: "hover/scale тормозят на длинных списках." })],
        [goodCard, h("div", { className: "demo-sample-card__sub", text: "Мгновенный отклик и свободная память GPU." })],
        notes,
      );
    }

    case "silent-form": {
      const badInput = h("input", {
        className: "demo-field",
        attrs: { type: "text", placeholder: "Название записи", "aria-label": "Название записи (пример ошибки)" },
      });
      const badFooterErr = h("div", {
        style: { color: "var(--dim)", fontSize: "11px", minHeight: "16px" },
      });
      const badBtn = h("button", {
        className: "btn btn--surface btn--sm",
        text: "Сохранить",
        attrs: { type: "button" },
        onClick: () => {
          badFooterErr.textContent = badInput.value.trim() ? "" : "Заполни форму";
        },
      });

      const goodInput = h("input", {
        className: "demo-field",
        attrs: { type: "text", placeholder: "Название записи", "aria-label": "Название записи (правильный пример)" },
      });
      const goodErr = h("div", { className: "field-error-text" });
      const goodBtn = h("button", {
        className: "btn btn--primary btn--sm",
        text: "Сохранить",
        attrs: { type: "button" },
        onClick: () => {
          if (!goodInput.value.trim()) {
            goodInput.classList.add("is-error");
            goodErr.textContent = "Укажи название карточки";
            goodInput.focus();
            return;
          }
          goodInput.classList.remove("is-error");
          goodErr.textContent = "";
          notify("Запись сохранена", "ok");
        },
      });

      return makePairShell([badInput, badBtn, badFooterErr], [goodInput, goodErr, goodBtn], notes);
    }

    case "layout-shift": {
      const badBox = h("div", { className: "demo-scroll-box" });
      const goodBox = h("div", { className: "demo-scroll-box demo-scroll-box--stable" });
      let expanded = false;

      const makeRow = (index: number): HTMLElement =>
        h(
          "div",
          { className: "demo-scroll-row" },
          h("span", { className: "demo-scroll-row__label", text: `Запись ${index}` }),
          h("span", { className: "demo-scroll-row__badge", text: `#0${index}` }),
        );

      const fillBoxes = () => {
        const count = expanded ? 7 : 3;
        badBox.replaceChildren();
        goodBox.replaceChildren();
        for (let i = 1; i <= count; i += 1) {
          badBox.appendChild(makeRow(i));
          goodBox.appendChild(makeRow(i));
        }
      };
      fillBoxes();

      const toggleBtn = h("button", {
        className: "btn btn--soft btn--sm",
        text: "Добавить строк (3 → 7)",
        attrs: { type: "button" },
        onClick: () => {
          expanded = !expanded;
          toggleBtn.textContent = expanded ? "Убрать лишние (7 → 3)" : "Добавить строк (3 → 7)";
          fillBoxes();
        },
      });

      return h(
        "div",
        { style: { display: "flex", flexDirection: "column", gap: "12px" } },
        makePairShell([badBox], [goodBox], notes),
        h("div", { className: "demo-btn-row" }, toggleBtn),
      );
    }

    case "ru-copy": {
      const badPhrase1 = ["Операция", "выполнена", "успешно"].join(" ");
      const badPhrase2 = ["Вы уверены,", "что хотите", "удалить этот", "файл?"].join(" ");
      const badCard = h(
        "div",
        { className: "demo-sample-card", style: { flexDirection: "column", gap: "8px" } },
        h("div", { className: "demo-sample-card__title", text: badPhrase2 }),
        h("div", { className: "demo-sample-card__sub", text: badPhrase1 }),
        h(
          "div",
          { className: "demo-btn-row", style: { marginTop: "4px" } },
          h("span", { className: "tag-pill", text: "ОК" }),
          h("span", { className: "tag-pill", text: "Отмена" }),
        ),
      );

      const goodCard = h(
        "div",
        { className: "demo-sample-card", style: { flexDirection: "column", gap: "8px" } },
        h("div", { className: "demo-sample-card__title", text: "Удалить «Отступы 4 px»?" }),
        h("div", { className: "demo-sample-card__sub", text: "Файл исчезнет с диска, восстановить нельзя." }),
        h(
          "div",
          { className: "demo-btn-row", style: { marginTop: "4px" } },
          h("span", { className: "tag-pill", text: "Отмена" }),
          h("span", { className: "tag-pill tag-pill--accent", text: "Удалить" }),
        ),
      );

      return makePairShell([badCard], [goodCard], notes);
    }

    default:
      return null;
  }
}

function applyScenePalette(el: HTMLElement, colors: StyleColorSet, style: StyleDefinition): void {
  el.style.setProperty("--scene-ground", colors.ground);
  el.style.setProperty("--scene-surface", colors.surface);
  el.style.setProperty("--scene-raised", colors.raised);
  el.style.setProperty("--scene-fg", colors.fg);
  el.style.setProperty("--scene-dim", colors.dim);
  el.style.setProperty("--scene-accent", colors.accent);
  el.style.setProperty("--scene-accent-ink", colors.accentInk);
  el.style.setProperty("--scene-danger", colors.danger);
  el.style.setProperty("--scene-ok", colors.ok);
  el.style.setProperty("--scene-line", colors.line);
  el.style.setProperty("--scene-display-font", style.typography.displayFont);
  el.style.setProperty("--scene-body-font", style.typography.bodyFont);
}

let kpsSceneTier = "unrated";

export function renderStyleScene(
  style: StyleDefinition,
  theme: "dark" | "light",
  notify: NotifyFn,
): HTMLElement {
  const scene = h("div", { className: "style-scene" });
  const colors = style.palette[theme];
  applyScenePalette(scene, colors, style);

  if (style.id === "kockers-soft-minimal") {
    let activeMode = "Карточки";
    const seg = h("div", {
      className: "seg",
      style: { background: "var(--scene-raised)" },
    });
    const statusText = h("div", {
      text: "Слой: cosmic · Отклик: 120 ms",
      style: { color: "var(--scene-dim)", fontSize: "12px" },
    });

    for (const tabLabel of ["Карточки", "Стиль", "Правила"]) {
      const b = h("button", {
        className: `seg__btn${tabLabel === activeMode ? " is-active" : ""}`,
        text: tabLabel,
        attrs: { type: "button" },
        style:
          tabLabel === activeMode
            ? { background: "var(--scene-surface)", color: "var(--scene-fg)" }
            : { color: "var(--scene-dim)" },
        onClick: () => {
          activeMode = tabLabel;
          statusText.textContent = `Выбрано: ${tabLabel} · Кривая ease (0.2, 0, 0, 1)`;
          for (const btn of Array.from(seg.children) as HTMLElement[]) {
            const on = btn.textContent === activeMode;
            btn.classList.toggle("is-active", on);
            btn.style.background = on ? "var(--scene-surface)" : "transparent";
            btn.style.color = on ? "var(--scene-fg)" : "var(--scene-dim)";
          }
        },
      });
      seg.appendChild(b);
    }

    const heading = h("div", { className: "scene-ksm-title", text: "Свет и вес" });

    const leftCard = h(
      "div",
      { className: "scene-ksm-card" },
      heading,
      h("div", {
        text: "Тон в тон без лишних рамок: ground → cosmic → raised.",
        style: { color: "var(--scene-dim)", fontSize: "13px" },
      }),
      seg,
      statusText,
    );

    const input = h("input", {
      className: "scene-ksm-input",
      attrs: {
        type: "text",
        value: "Отступы кратны 4 px",
        "aria-label": "Пример поля в стиле Kockers Soft Minimal",
      },
    });
    const pocket = h(
      "div",
      { className: "scene-ksm-pocket" },
      h("div", {
        text: "Обратный шаг внутри кармана",
        style: { fontSize: "12px", fontWeight: "700", color: "var(--scene-fg)" },
      }),
      input,
      h(
        "div",
        { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" } },
        h(
          "div",
          { style: { display: "flex", alignItems: "center", gap: "4px" } },
          h("kbd", {
            className: "kbd",
            text: "Ctrl",
            style: { background: "var(--scene-surface)", color: "var(--scene-dim)", borderColor: "var(--scene-line)" },
          }),
          h("kbd", {
            className: "kbd",
            text: "K",
            style: { background: "var(--scene-surface)", color: "var(--scene-dim)", borderColor: "var(--scene-line)" },
          }),
        ),
        h(
          "div",
          { style: { display: "flex", gap: "8px" } },
          h("button", {
            className: "scene-ksm-btn-soft",
            text: "Сбросить",
            attrs: { type: "button" },
            onClick: () => {
              input.value = "Отступы кратны 4 px";
              notify("Поле сброшено", "info");
            },
          }),
          h("button", {
            className: "scene-ksm-btn-primary",
            text: "Применить",
            attrs: { type: "button" },
            onClick: () => notify(`Применено: ${input.value || "пусто"}`, "ok"),
          }),
        ),
      ),
    );

    scene.appendChild(h("div", { className: "scene-ksm-grid" }, leftCard, pocket));
    return scene;
  }

  if (style.id === "material-3-expressive") {
    const tertiaryBg = theme === "dark" ? "#703347" : "#ffd9e2";
    const tertiaryFg = theme === "dark" ? "#ffd9e2" : "#3a0719";
    scene.style.setProperty("--scene-tertiary-bg", tertiaryBg);
    scene.style.setProperty("--scene-tertiary-fg", tertiaryFg);

    const wrap = h("div", { className: "scene-m3-wrap" });

    const topHead = h(
      "div",
      { className: "scene-m3-top" },
      h(
        "div",
        null,
        h("div", { className: "scene-m3-headline", text: "Выразительная пружина M3E" }),
        h("div", {
          className: "scene-m3-body",
          text: "Spatial Spring с лёгким отскоком, асимметричные скругления и морфинг фигур.",
        }),
      ),
      h(
        "div",
        { className: "scene-m3-loader" },
        h("div", { className: "m3-morph-shape", attrs: { "aria-hidden": "true" } }),
        h("span", { text: "Loading Indicator", style: { fontSize: "12px", fontWeight: "700" } }),
      ),
    );

    let selectedPeriod = "Неделя";
    const btnGroup = h("div", {
      className: "scene-m3-group",
      attrs: { role: "radiogroup", "aria-label": "Период" },
    });
    for (const label of ["День", "Неделя", "Месяц"]) {
      const active = label === selectedPeriod;
      const b = h("button", {
        className: `scene-m3-group-btn${active ? " is-active" : ""}`,
        text: label,
        attrs: { type: "button", role: "radio", "aria-checked": String(active) },
        onClick: () => {
          selectedPeriod = label;
          for (const item of Array.from(btnGroup.children)) {
            const isSelected = item.textContent === selectedPeriod;
            item.classList.toggle("is-active", isSelected);
            item.setAttribute("aria-checked", String(isSelected));
          }
        },
      });
      btnGroup.appendChild(b);
    }

    let splitOpen = false;
    let splitAction = "Создать";
    const splitMain = h("button", {
      className: "scene-m3-split__main",
      text: splitAction,
      attrs: { type: "button" },
      onClick: () => notify(`M3E действие: ${splitAction}`, "ok"),
    });
    const splitMenu = h("div", {
      className: "demo-picker-menu",
      attrs: { hidden: "" },
      style: {
        background: "var(--scene-raised)",
        minWidth: "180px",
      },
    });
    const splitBox = h("div", { className: "scene-m3-split" });
    const splitToggle = h(
      "button",
      {
        className: "scene-m3-split__toggle",
        attrs: { type: "button", "aria-label": "Варианты действия", "aria-expanded": "false" },
        onClick: () => {
          splitOpen = !splitOpen;
          splitBox.classList.toggle("is-open", splitOpen);
          splitMenu.hidden = !splitOpen;
          splitToggle.setAttribute("aria-expanded", String(splitOpen));
        },
      },
      createIcon("chevron", 16),
    );
    splitBox.append(splitMain, splitToggle);

    for (const opt of ["Создать карточку", "Создать стиль", "Собрать бриф"]) {
      splitMenu.appendChild(
        h("button", {
          className: "demo-picker-item",
          text: opt,
          attrs: { type: "button" },
          style: { color: "var(--scene-fg)" },
          onClick: () => {
            splitAction = opt;
            splitMain.textContent = opt;
            splitOpen = false;
            splitBox.classList.remove("is-open");
            splitMenu.hidden = true;
            splitToggle.setAttribute("aria-expanded", "false");
          },
        }),
      );
    }

    const leftCard = h(
      "div",
      { className: "scene-m3-card" },
      h("div", { text: "Connected Button Group + Split Button", style: { fontSize: "13px", fontWeight: "700" } }),
      btnGroup,
      h("div", { className: "scene-m3-split-wrap" }, splitBox, splitMenu),
    );

    let activeTool = 0;
    const floatingBar = h("div", { className: "scene-m3-floating" });
    const toolIcons: IconName[] = ["edit", "spark", "sliders", "copy"];
    toolIcons.forEach((icon, idx) => {
      const tb = h(
        "button",
        {
          className: `scene-m3-tool-btn${idx === activeTool ? " is-active" : ""}`,
          attrs: { type: "button", "aria-label": `Инструмент ${idx + 1}` },
          onClick: () => {
            activeTool = idx;
            for (const [i, ch] of Array.from(floatingBar.children).entries()) {
              ch.classList.toggle("is-active", i === activeTool);
            }
          },
        },
        createIcon(icon, 16),
      );
      floatingBar.appendChild(tb);
    });

    const fab = h(
      "button",
      {
        className: "scene-m3-fab",
        attrs: { type: "button" },
        onClick: () => notify("FAB M3 Expressive нажата", "ok"),
      },
      createIcon("plus", 16),
      "Добавить",
    );

    const rightCard = h(
      "div",
      { className: "scene-m3-card", style: { justifyContent: "space-between" } },
      h("div", { text: "Floating Toolbar + Expressive FAB", style: { fontSize: "13px", fontWeight: "700" } }),
      h("div", { className: "scene-m3-toolbar-row" }, floatingBar, fab),
      h("div", {
        text: "Высокие зоны нажатия от 48 dp и разделение Spatial / Effects.",
        style: { fontSize: "12px", color: "var(--scene-dim)" },
      }),
    );

    wrap.append(topHead, h("div", { className: "scene-m3-grid" }, leftCard, rightCard));
    scene.appendChild(wrap);
    return scene;
  }

  if (style.id === "kockers-premium-street") {
    type TierTokenMap = Record<string, Record<"dark" | "light", string>>;
    type TierItem = { id: string; name: string; range?: string; tokens: TierTokenMap };
    const rawTiers = (style.tokensJson as { tiers?: { items?: TierItem[] } })?.tiers?.items ?? [];
    const tierScores: Record<string, { score: string; pct: number; label: string }> = {
      unrated: { score: "—", pct: 18, label: "Unrated" },
      dirt: { score: "4.2", pct: 28, label: "Dirt" },
      bronze: { score: "8.6", pct: 44, label: "Bronze" },
      silver: { score: "13.4", pct: 58, label: "Silver" },
      gold: { score: "17.8", pct: 74, label: "Gold" },
      platinum: { score: "21.5", pct: 88, label: "Platinum" },
      diamond: { score: "24.4", pct: 98, label: "Diamond" },
    };
    const outline = theme === "dark" ? "rgba(245, 248, 255, 0.28)" : "#0B1536";
    const shadow = theme === "dark" ? "#040818" : "#0B1536";
    scene.style.setProperty("--scene-outline", outline);
    scene.style.setProperty("--scene-shadow", shadow);

    let activeTierId = rawTiers.some((t) => t.id === kpsSceneTier) ? kpsSceneTier : (rawTiers[0]?.id ?? "unrated");
    const stickerBadge = h("span", { className: "scene-kps-sticker", text: "— · Unrated" });
    const barFill = h("div", { className: "scene-kps-bar__fill" });
    const tierCaption = h("div", {
      className: "scene-kps-caption",
      text: "Ранг: Unrated · Обводка 2 px + жёсткая тень",
    });

    const tierBar = h("div", {
      className: "scene-kps-tiers",
      attrs: { role: "radiogroup", "aria-label": "Ранг темы" },
    });

    const applyTier = (tierId: string): void => {
      activeTierId = tierId;
      kpsSceneTier = tierId;
      const item = rawTiers.find((t) => t.id === tierId);
      if (item?.tokens) {
        const map: Array<[string, string]> = [
          ["ground", "--scene-ground"],
          ["surface", "--scene-surface"],
          ["raised", "--scene-raised"],
          ["fg", "--scene-fg"],
          ["dim", "--scene-dim"],
          ["accent", "--scene-accent"],
          ["accent-ink", "--scene-accent-ink"],
        ];
        for (const [tokName, cssVar] of map) {
          const val = item.tokens[tokName]?.[theme];
          if (val) scene.style.setProperty(cssVar, val);
        }
      }
      const meta = tierScores[tierId] ?? { score: "17.8", pct: 70, label: item?.name ?? tierId };
      stickerBadge.textContent = `${meta.score} · ${meta.label}`;
      barFill.style.width = `${meta.pct}%`;
      tierCaption.textContent = `Ранг: ${item?.name ?? meta.label}${item?.range && item.range !== "—" ? ` (${item.range})` : ""} · 2 px обводка + жёсткая тень`;
      for (const ch of Array.from(tierBar.children) as HTMLElement[]) {
        const on = ch.dataset.tierId === tierId;
        ch.classList.toggle("is-active", on);
        ch.setAttribute("aria-checked", String(on));
      }
    };

    const tierList = rawTiers.length
      ? rawTiers.map((t) => ({ id: t.id, label: tierScores[t.id]?.label ?? t.name }))
      : Object.entries(tierScores).map(([id, v]) => ({ id, label: v.label }));

    for (const t of tierList) {
      const btn = h("button", {
        className: `scene-kps-tier-btn${t.id === activeTierId ? " is-active" : ""}`,
        text: t.label,
        attrs: { type: "button", role: "radio", "aria-checked": String(t.id === activeTierId), "data-tier-id": t.id },
        onClick: () => applyTier(t.id),
      });
      tierBar.appendChild(btn);
    }

    const posterCard = h(
      "div",
      { className: "scene-kps-card" },
      h(
        "div",
        { className: "scene-kps-card__top" },
        h("div", { className: "scene-kps-title", text: "Архив сезона" }),
        stickerBadge,
      ),
      h("div", {
        className: "scene-kps-desc",
        text: "Контрастный постерный каркас: все четыре стороны в тушевой обводке, пилюльные контролы и 7 тем рангов.",
      }),
      h("div", { className: "scene-kps-bar" }, barFill),
      tierCaption,
    );

    const input = h("input", {
      className: "scene-kps-input",
      attrs: {
        type: "text",
        value: "Оценка по 7 критериям",
        "aria-label": "Пример поля в стиле Kockers Premium Street",
      },
    });

    const rightPanel = h(
      "div",
      { className: "scene-kps-card" },
      h("div", { text: "Тактильные контролы", style: { fontSize: "13px", fontWeight: "700" } }),
      input,
      h(
        "div",
        { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "wrap", marginTop: "auto" } },
        h(
          "div",
          { style: { display: "flex", alignItems: "center", gap: "6px" } },
          h("kbd", { className: "scene-kps-kbd", text: "1" }),
          h("kbd", { className: "scene-kps-kbd", text: "7" }),
        ),
        h(
          "div",
          { style: { display: "flex", gap: "8px" } },
          h("button", {
            className: "scene-kps-btn-soft",
            text: "Сбросить",
            attrs: { type: "button" },
            onClick: () => {
              input.value = "Оценка по 7 критериям";
              applyTier("unrated");
              notify("Ранг и поле сброшены", "info");
            },
          }),
          h("button", {
            className: "scene-kps-btn-primary",
            text: "Оценить",
            attrs: { type: "button" },
            onClick: () => notify(`Оценка сохранена (${tierScores[activeTierId]?.label ?? activeTierId})`, "ok"),
          }),
        ),
      ),
    );

    applyTier(activeTierId);
    scene.appendChild(h("div", { className: "scene-kps-wrap" }, tierBar, h("div", { className: "scene-kps-grid" }, posterCard, rightPanel)));
    return scene;
  }

  let selectedOpt = "Обзор";
  const seg = h("div", { className: "seg", style: { background: "var(--scene-raised)" } });
  for (const label of ["Обзор", "Детали"]) {
    const b = h("button", {
      className: `seg__btn${label === selectedOpt ? " is-active" : ""}`,
      text: label,
      attrs: { type: "button" },
      onClick: () => {
        selectedOpt = label;
        for (const ch of Array.from(seg.children) as HTMLElement[]) {
          const active = ch.textContent === selectedOpt;
          ch.classList.toggle("is-active", active);
          ch.style.background = active ? "var(--scene-surface)" : "transparent";
          ch.style.color = active ? "var(--scene-fg)" : "var(--scene-dim)";
        }
      },
    });
    if (label === selectedOpt) {
      b.style.background = "var(--scene-surface)";
      b.style.color = "var(--scene-fg)";
    }
    seg.appendChild(b);
  }

  const cardRadius = style.radii.card || style.radii.large || Object.values(style.radii)[0] || "20px";
  const customCard = h(
    "div",
    {
      className: "scene-ksm-card",
      style: { borderRadius: cardRadius },
    },
    h("div", {
      text: style.name,
      style: { fontFamily: "var(--scene-display-font)", fontSize: "22px", fontWeight: "700" },
    }),
    h("div", {
      text: style.tagline,
      style: { color: "var(--scene-dim)", fontSize: "13px" },
    }),
    h(
      "div",
      { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" } },
      seg,
      h(
        "div",
        { style: { display: "flex", gap: "8px" } },
        h("button", {
          className: "scene-ksm-btn-soft",
          text: "Проверить",
          attrs: { type: "button" },
          onClick: () => notify(`Стиль «${style.name}» активен`, "info"),
        }),
        h("button", {
          className: "scene-ksm-btn-primary",
          text: "Выбрать",
          attrs: { type: "button" },
          onClick: () => notify(`Выбран стиль «${style.name}»`, "ok"),
        }),
      ),
    ),
  );
  scene.appendChild(customCard);
  return scene;
}

export const FALLBACK_INDEX: KnowledgeIndex = {
  version: "2.0.0",
  builtAt: "2026-12-06T00:00:00.000Z",
  counts: {
    total: 18,
    byKind: {
      principle: 2,
      "anti-pattern": 14,
      rule: 1,
      checklist: 1,
      recipe: 0,
    },
    byPlatform: { all: 18 },
    styles: 2,
    projects: 2,
  },
  entries: [
    {
      id: "principles/kockers-eight-principles",
      title: "Восемь принципов качества Kockers Craft",
      kind: "principle",
      domain: "design",
      platforms: ["all"],
      severity: "critical",
      tags: ["principles", "quality", "design"],
      summary: "Сводка опорных правил: честные состояния, тональная глубина, живой русский текст и проверка в живом окне.",
      body: "## Суть\n\n- Тон в тон вместо лишних рамок.\n- Живые состояния вместо заглушек.\n- Проверка результата глазами и автотестом.",
      filePath: "knowledge/principles/kockers-eight-principles.md",
      updated: "2026-12-06",
    },
    {
      id: "principles/contrast-and-surfaces",
      title: "Тональная иерархия поверхностей и честный контраст",
      kind: "principle",
      domain: "design",
      platforms: ["all"],
      severity: "critical",
      tags: ["contrast", "surfaces"],
      summary: "Зоны интерфейса разделяются ступенями тона и отступами, а текст держит контраст от 4,5:1 в обеих темах.",
      body: "## Решение\n\nТри ступени поверхности (`ground` → `surface` → `raised`) и обязательная подпись словом рядом со статусом.",
      filePath: "knowledge/principles/contrast-and-surfaces.md",
      updated: "2026-12-06",
    },
    {
      id: "anti-patterns/side-border-on-rounded-card",
      title: "Односторонний цветной border на скруглённой карточке",
      kind: "anti-pattern",
      domain: "design",
      platforms: ["all"],
      severity: "critical",
      tags: ["border-left", "border-radius"],
      summary: "Цветная полоса border-left или border-right на скруглённом блоке выгибается в некрасивые «скобки» на углах.",
      demoId: "side-border",
      ruleId: "no-side-border-radius",
      avoid: "Односторонний border-left, border-right или боковая тень на скруглённой карточке.",
      instead: "Тональная заливка и внутренняя точка или бейдж внутри отступа.",
      body: "## Как надо\n\nИспользуй внутреннюю точку или плашку статуса внутри padding.",
      filePath: "knowledge/anti-patterns/side-border-on-rounded-card.md",
      updated: "2026-12-06",
    },
    {
      id: "anti-patterns/dark-gold-ai-branding",
      title: "Шаблонный «нейросетевой» брендинг на тёмном фоне с золотом",
      kind: "anti-pattern",
      domain: "design",
      platforms: ["all"],
      severity: "high",
      tags: ["branding", "ai-slop"],
      summary: "Шаблонный тёмно-синий фон с золотой окантовкой выдаёт сгенерированный макет с первого взгляда.",
      demoId: "dark-gold",
      avoid: "Тёмно-синий фон с золотой рамкой и блестящими звёздочками.",
      instead: "Выверенный знак, нейтральная шкала графита и один осознанный акцент.",
      body: "## Почему\n\nНастоящий продукт строится характером типографики и тональной шкалой.",
      filePath: "knowledge/anti-patterns/dark-gold-ai-branding.md",
      updated: "2026-12-06",
    },
    {
      id: "anti-patterns/gradient-text-and-kicker",
      title: "Градиентный текст и kicker-подпись над заголовком",
      kind: "anti-pattern",
      domain: "design",
      platforms: ["all"],
      severity: "high",
      tags: ["typography", "gradient"],
      summary: "Капсовый kicker и background-clip: text ухудшают читаемость и выглядят шаблонно.",
      demoId: "kicker-gradient",
      ruleId: "no-gradient-text",
      avoid: "background-clip: text с transparent и капсовые ярлыки 01 над заголовком.",
      instead: "Контраст веса 300 + 700 на цельном контрастном цвете.",
      body: "## Как надо\n\nВыделяй ключевое слово весом `700` на фоне `300`.",
      filePath: "knowledge/anti-patterns/gradient-text-and-kicker.md",
      updated: "2026-12-06",
    },
    {
      id: "anti-patterns/lazy-identical-cards-bento",
      title: "Одинаковые карточки-близнецы, вложенные карты и жёсткие тени",
      kind: "anti-pattern",
      domain: "ui-ux",
      platforms: ["all"],
      severity: "high",
      tags: ["bento", "cards"],
      summary: "Ряды однотипных карточек и жёсткие тени без размытия перегружают экран шумом.",
      demoId: "lazy-cards",
      ruleId: "no-hard-offset-shadow",
      avoid: "Одинаковые плитки с рамками и тенью 4px 4px 0.",
      instead: "Живые списки, таблицы и разделение ступенями тона.",
      body: "## Как надо\n\nОтдавай контент плотными строками или сгруппированными блоками.",
      filePath: "knowledge/anti-patterns/lazy-identical-cards-bento.md",
      updated: "2026-12-06",
    },
    {
      id: "anti-patterns/hero-metric-slop",
      title: "Шаблонная витрина «огромная цифра + спарклайн + кольцо»",
      kind: "anti-pattern",
      domain: "ui-ux",
      platforms: ["all"],
      severity: "medium",
      tags: ["kpi", "dashboard"],
      summary: "Декоративные KPI-блоки с выдуманной динамикой занимают первый экран вместо рабочих объектов.",
      demoId: "hero-metric",
      avoid: "Огромная цифра и кольцо прогресса в шапке рабочего инструмента.",
      instead: "Живые объекты работы и компактные счётчики рядом с действием.",
      body: "## Как надо\n\nВыноси в начало списка реальные карточки или задачи.",
      filePath: "knowledge/anti-patterns/hero-metric-slop.md",
      updated: "2026-12-06",
    },
    {
      id: "anti-patterns/button-width-jump",
      title: "Скачок ширины кнопки и перенос подписи в две строки",
      kind: "anti-pattern",
      domain: "ui-ux",
      platforms: ["desktop", "windows-tauri", "web"],
      severity: "critical",
      tags: ["button", "layout"],
      summary: "Смена текста кнопки в загрузке двигает соседние элементы — держи все состояния в одной ячейке grid.",
      demoId: "button-jump",
      avoid: "Подменять текст кнопки условным рендером при загрузке.",
      instead: "Все состояния в grid-area: 1 / 1 + white-space: nowrap.",
      body: "## Как надо\n\nПереключай прозрачность слоёв внутри одной ячейки CSS Grid.",
      filePath: "knowledge/anti-patterns/button-width-jump.md",
      updated: "2026-12-06",
    },
    {
      id: "anti-patterns/empty-state-shimmer",
      title: "Силуэты строк и блик-шиммер в пустом состоянии",
      kind: "anti-pattern",
      domain: "ui-ux",
      platforms: ["all"],
      severity: "high",
      tags: ["empty-state", "skeleton"],
      summary: "Скелеты допустимы только при реальном ожидании дольше 300 мс, иначе нужен честный пустой экран.",
      demoId: "empty-shimmer",
      avoid: "Показывать бесконечный шиммер когда данных нет.",
      instead: "Прямой ответ, почему пусто и что можно нажать.",
      body: "## Как надо\n\nСразу пиши, откуда появятся данные.",
      filePath: "knowledge/anti-patterns/empty-state-shimmer.md",
      updated: "2026-12-06",
    },
    {
      id: "anti-patterns/glass-small-icons",
      title: "Мелкие стеклянные и полупрозрачные иконки статуса",
      kind: "anti-pattern",
      domain: "design",
      platforms: ["desktop", "windows-tauri", "web"],
      severity: "medium",
      tags: ["icons", "glass"],
      summary: "Мелкие стеклянные иконки 16–24 px превращаются в мутное пятно без чёткого силуэта.",
      demoId: "glass-icons",
      avoid: "Полупрозрачные подложки с бликами на иконках статуса.",
      instead: "Строгие линейные или сплошные значки с ровной яркостью.",
      body: "## Как надо\n\nРисуй ясные иконки с достаточным контрастом.",
      filePath: "knowledge/anti-patterns/glass-small-icons.md",
      updated: "2026-12-06",
    },
    {
      id: "anti-patterns/mouse-click-focus-ring",
      title: "Навязчивое кольцо :focus-visible после клика мышью",
      kind: "anti-pattern",
      domain: "ui-ux",
      platforms: ["desktop", "windows-tauri", "web"],
      severity: "critical",
      tags: ["focus-visible", "data-keys"],
      summary: "Управляй фокусом через data-keys на html: клавиатура включает кольцо, клик мышью снимает его.",
      demoId: "focus-ring",
      avoid: "Оставлять стандартный :focus-visible после клика или звать blur().",
      instead: "Включать data-keys по Tab/стрелкам и снимать по pointerdown.",
      body: "## Как надо\n\nГлобальный флаг data-keys на корне документа.",
      filePath: "knowledge/anti-patterns/mouse-click-focus-ring.md",
      updated: "2026-12-06",
    },
    {
      id: "anti-patterns/native-scrollbar-and-pickers",
      title: "Системный скроллбар из-за scrollbar-width и стоковые пикеры",
      kind: "anti-pattern",
      domain: "ui-ux",
      platforms: ["desktop", "windows-tauri", "web"],
      severity: "high",
      tags: ["scrollbar", "select"],
      summary: "scrollbar-width отключает ::-webkit-scrollbar в Chromium, а системный select выпадает белым списком.",
      demoId: "native-controls",
      ruleId: "no-scrollbar-width",
      avoid: "Писать scrollbar-width и ставить нативный <select>.",
      instead: "Собственный ::-webkit-scrollbar 10 px и кастомный контрол.",
      body: "## Как надо\n\nОформи полосу прокрутки через ::-webkit-scrollbar.",
      filePath: "knowledge/anti-patterns/native-scrollbar-and-pickers.md",
      updated: "2026-12-06",
    },
    {
      id: "anti-patterns/scroll-animation-both-explosion",
      title: "animation: ... both на карточках списка вызывает layer explosion при скролле",
      kind: "anti-pattern",
      domain: "performance",
      platforms: ["desktop", "windows-tauri", "web"],
      severity: "high",
      tags: ["animation", "performance"],
      summary: "both и forwards удерживают слои GPU в памяти после входа — используй backwards.",
      demoId: "scroll-both",
      ruleId: "scroll-animation-both",
      avoid: "animation-fill-mode: both или forwards на списках.",
      instead: "Одноразовый вход с backwards или чистый transition.",
      body: "## Как надо\n\nИспользуй backwards, чтобы не держать слои в памяти.",
      filePath: "knowledge/anti-patterns/scroll-animation-both-explosion.md",
      updated: "2026-12-06",
    },
    {
      id: "anti-patterns/no-feedback-toast-and-inline-error",
      title: "Молчаливые действия без тоста и серая ошибка внизу формы",
      kind: "anti-pattern",
      domain: "ui-ux",
      platforms: ["all"],
      severity: "critical",
      tags: ["toast", "validation"],
      summary: "Каждое действие даёт тост в оболочке, а ошибка подсвечивает конкретное поле и переводит туда фокус.",
      demoId: "silent-form",
      avoid: "Закрывать диалог молча и прятать ошибку серым текстом внизу.",
      instead: "Тост внизу по центру и ошибка под полем в цвете --danger.",
      body: "## Как надо\n\nПокажи ошибку там, где нужно исправить ввод.",
      filePath: "knowledge/anti-patterns/no-feedback-toast-and-inline-error.md",
      updated: "2026-12-06",
    },
    {
      id: "anti-patterns/scrollbar-layout-shift",
      title: "Сдвиг интерфейса вбок при появлении и исчезновении скроллбара",
      kind: "anti-pattern",
      domain: "ui-ux",
      platforms: ["desktop", "windows-tauri", "web"],
      severity: "high",
      tags: ["scrollbar-gutter", "layout"],
      summary: "Резервируй место под полосу прокрутки через scrollbar-gutter: stable, чтобы колонки не прыгали.",
      demoId: "layout-shift",
      avoid: "overflow-y: auto без scrollbar-gutter: stable.",
      instead: "Всегда задавай scrollbar-gutter: stable прокручиваемым блокам.",
      body: "## Как надо\n\nДобавь scrollbar-gutter: stable на основной скролл и шторки.",
      filePath: "knowledge/anti-patterns/scrollbar-layout-shift.md",
      updated: "2026-12-06",
    },
    {
      id: "anti-patterns/ai-slop-russian-copy",
      title: "Канцелярит, калька и шаблонные AI-фразы в русском интерфейсе",
      kind: "anti-pattern",
      domain: "copy",
      platforms: ["all"],
      severity: "critical",
      tags: ["ru-text", "copy"],
      summary: "Заменяй канцелярит и штампы прямыми глаголами, живым обращением на «ты» и точными последствиями.",
      demoId: "ru-copy",
      ruleId: "ru-slop-phrases",
      avoid: "Канцеляризмы, штампы подтверждения без последствий и восклицания.",
      instead: "Короткие факты, глагол на кнопке и спокойный человеческий тон.",
      body: "## Как надо\n\nПиши просто и по делу на «ты».",
      filePath: "knowledge/anti-patterns/ai-slop-russian-copy.md",
      updated: "2026-12-06",
    },
    {
      id: "desktop-tauri/tactile-press-and-pickers",
      title: "Тактильное нажатие, свои пикеры, колпачки Kbd и отказ от title",
      kind: "rule",
      domain: "ui-ux",
      platforms: ["windows-tauri", "desktop", "web"],
      severity: "high",
      tags: ["active-scale", "kbd"],
      summary: "Глобальное scale(0.96) в transition, свои выпадашки вместо select и отказ от системного title= на кнопках.",
      ruleId: "no-native-title-attr",
      body: "## Решение\n\nДобавляй `scale` в transition, делай собственные списки и `aria-label` вместо `title`.",
      filePath: "knowledge/platforms/desktop-tauri/tactile-press-and-pickers.md",
      updated: "2026-12-06",
    },
    {
      id: "checklists/ui-before-ship",
      title: "Чеклист проверки интерфейса перед показом и релизом",
      kind: "checklist",
      domain: "qa",
      platforms: ["all"],
      severity: "critical",
      tags: ["checklist", "ui-qa"],
      summary: "Сетка 4/8 px, отсутствие AI-slop, состояния контролов, живой русский язык и проверка в живом окне.",
      body: "## Композиция и сетка\n\n- [ ] Все отступы кратны 4 px (основной ритм 8 px).\n- [ ] Нет боковых цветных рамок border-left/right на скруглённых карточках.\n- [ ] Экран одинаково читается в тёмной и светлой теме.\n\n## Состояния и текст\n\n- [ ] Кнопки загрузки держат стабильную ширину.\n- [ ] Обращение на «ты», кавычки «ёлочки» и без лишних восклицаний.",
      filePath: "knowledge/checklists/ui-before-ship.md",
      updated: "2026-12-06",
    },
  ],
  styles: [
    {
      id: "kockers-soft-minimal",
      name: "Kockers Soft Minimal",
      tagline: "Спокойный тональный минимализм: три ступени графита, капсулы, двухвесовые заголовки и один яркий акцент.",
      status: "stable",
      author: "kockers-development",
      bestFor: [
        "Десктопные приложения на Tauri 2 и утилиты",
        "Менеджеры знаний и рабочие панели с плотной информацией",
      ],
      avoidFor: ["Эмоциональные промо-лендинги с активным морфингом"],
      palette: {
        dark: {
          ground: "#141416",
          surface: "#1c1c1f",
          raised: "#242427",
          fg: "#ececef",
          dim: "#a8a8af",
          accent: "#ff5e6c",
          accentInk: "#141416",
          danger: "#ff8a80",
          ok: "#5fc98a",
          line: "#2e2e33",
        },
        light: {
          ground: "#f4f4f6",
          surface: "#ffffff",
          raised: "#ebebee",
          fg: "#17171a",
          dim: "#56565e",
          accent: "#d93848",
          accentInk: "#ffffff",
          danger: "#b3261e",
          ok: "#1e7a45",
          line: "#dedee2",
        },
      },
      radii: {
        kbd: "6px",
        mini: "12px",
        tile: "16px",
        pocket: "20px",
        card: "28px",
        control: "999px",
      },
      motion: {
        philosophy: "Быстрая кривая с мягкой посадкой без отскока.",
        curves: {
          ease: "cubic-bezier(0.2, 0, 0, 1)",
          "ease-sheet": "cubic-bezier(0.32, 0.72, 0, 1)",
        },
        durations: {
          press: "120ms",
          hover: "200ms",
          in: "240ms",
          sheet: "440ms",
        },
      },
      typography: {
        displayFont: "Kockers, ui-sans-serif, system-ui, sans-serif",
        bodyFont: "Kockers, ui-sans-serif, system-ui, sans-serif",
        monoFont: "\"Cascadia Mono\", Consolas, monospace",
        notes: "Двухвесовые заголовки 300 + 700 без кикеров.",
      },
      principles: [
        "Три ступени глубины: ground → cosmic → raised",
        "Всё нажимаемое — капсула 999px",
        "Один яркий акцент на экран",
      ],
      previewPreset: "kockers-soft-minimal",
      guide: "# Kockers Soft Minimal\n\nТри ступени графита, капсульные кнопки и тактильное нажатие `scale(0.96)`.",
      tokensCss: ":root { --ground: #141416; --surface: #1c1c1f; --raised: #242427; }",
      tokensJson: {},
      dirPath: "knowledge/styles/kockers-soft-minimal",
    },
    {
      id: "material-3-expressive",
      name: "Material 3 Expressive",
      tagline: "Выразительный язык Google M3E: физика пружин Spatial/Effects, 10 ступеней скруглений и морфинг форм.",
      status: "stable",
      author: "Google Material Design",
      bestFor: [
        "Android-приложения на Jetpack Compose",
        "Веб-сервисы с выразительной типографикой и тактильным откликом",
      ],
      avoidFor: ["Строго монохромные утилиты с плотными таблицами"],
      palette: {
        dark: {
          ground: "#131218",
          surface: "#1f1d26",
          raised: "#2a2733",
          fg: "#e8e3ef",
          dim: "#cbc4d6",
          accent: "#cfbcff",
          accentInk: "#361e73",
          danger: "#ffb4ab",
          ok: "#7adc9a",
          line: "#494554",
        },
        light: {
          ground: "#faf8ff",
          surface: "#f0ecf7",
          raised: "#e7e1f0",
          fg: "#1c1b22",
          dim: "#494554",
          accent: "#654ea3",
          accentInk: "#ffffff",
          danger: "#b3261e",
          ok: "#1e7a45",
          line: "#cac4d4",
        },
      },
      radii: {
        "extra-small": "4px",
        small: "8px",
        medium: "12px",
        large: "16px",
        "extra-large": "28px",
        full: "9999px",
      },
      motion: {
        philosophy: "Spatial Springs с лёгким отскоком и Effects Springs с damping 1.0.",
        curves: {
          "fast-spatial": "cubic-bezier(0.42, 1.67, 0.21, 0.90)",
          "fast-effects": "cubic-bezier(0.31, 0.94, 0.34, 1.00)",
        },
        durations: {
          "fast-effects": "150ms",
          "fast-spatial": "350ms",
        },
      },
      typography: {
        displayFont: "\"Roboto Flex\", ui-sans-serif, system-ui, sans-serif",
        bodyFont: "\"Roboto Flex\", ui-sans-serif, system-ui, sans-serif",
        monoFont: "\"Roboto Mono\", monospace",
        notes: "30 стилей типографики (Baseline + Emphasized).",
      },
      principles: [
        "Разделение Spatial и Effects пружин",
        "Морфинг углов в Split Button и Button Groups",
        "Зоны касания от 48 dp",
      ],
      previewPreset: "material-3-expressive",
      guide: "# Material 3 Expressive\n\nФизика пружин, 10 ступеней скруглений и выразительные компоненты.",
      tokensCss: ":root { --m3-surface: #131218; --m3-primary: #cfbcff; }",
      tokensJson: {},
      dirPath: "knowledge/styles/material-3-expressive",
    },
  ],
  projects: [
    {
      id: "kockers-craft",
      name: "Kockers Craft",
      scope: "org",
      designMode: "adopt-style",
      designStatus: "approved",
      styleId: "kockers-soft-minimal",
      platforms: ["web", "desktop"],
      match: {
        repo: "kockers-development/kockers-craft",
        dirName: "Kockers Craft",
      },
      notes: "Эталонный дашборд в стиле Kockers Soft Minimal, обязательна проверка чекером.",
      updated: "2026-12-06",
    },
    {
      id: "station-map",
      name: "Station Map",
      scope: "local",
      designMode: "preserve",
      designStatus: "frozen",
      platforms: ["desktop", "web"],
      match: {
        dirName: "station-map",
        pathPrefix: "C:\\Projects\\station-map",
      },
      ignoreRules: ["static-scale-one"],
      notes: "Самостоятельный визуал карты станций — цвета и композицию не менять.",
      updated: "2026-12-06",
    },
  ] satisfies ProjectProfile[],
};
