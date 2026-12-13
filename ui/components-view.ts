import type { AppActions, UiState } from "./render.js";
import { createIcon, h } from "./demos.js";

interface KitGallery {
  style: string;
  css: string;
  js: string;
  components: { name: string; title: string; html: string; usage: string }[];
}

declare const __KOCKERS_KIT__: KitGallery | undefined;

const kit: KitGallery | null = typeof __KOCKERS_KIT__ === "undefined" ? null : __KOCKERS_KIT__;

const OVERLAY_EXTRAS: Record<string, { before?: string; after?: string }> = {
  dialog: {
    before: '<button type="button" class="t-btn p" onclick="editDialog.open()">Открыть диалог</button>',
    after: "<script>editDialog.open();</script>",
  },
  sheet: {
    before: '<button type="button" class="t-btn p" onclick="Kockers.show(document.getElementById(\'details-sheet\'), \'sheet\')">Открыть шторку</button>',
  },
  toast: {
    before:
      '<button type="button" class="t-btn p" onclick="Kockers.toast(\'Желание удалено\', { action: \'Вернуть\' })">Показать тост</button>',
  },
};

export function kitComponentCount(): number {
  return kit?.components.length ?? 0;
}

function frameDoc(gallery: KitGallery, name: string, html: string, theme: "dark" | "light"): string {
  const extra = OVERLAY_EXTRAS[name] ?? {};
  return [
    `<!doctype html><html lang="ru" data-theme="${theme}"><head><meta charset="utf-8">`,
    `<style>${gallery.css}\nbody{margin:0;padding:20px;display:flex;flex-wrap:wrap;align-items:flex-start;gap:12px;min-height:0}</style>`,
    `<script>${gallery.js}</script></head><body>`,
    extra.before ?? "",
    html,
    extra.after ?? "",
    "<script>Kockers.mountIcons();Kockers.tips();</script></body></html>",
  ].join("\n");
}

const MENU_ROOM: Record<string, number> = { select: 200 };

function fitFrame(frame: HTMLIFrameElement, name: string): void {
  const doc = frame.contentDocument;
  if (!doc) return;
  const height = Math.max(doc.documentElement.scrollHeight, MENU_ROOM[name] ?? 0);
  frame.style.height = `${Math.min(height, 560)}px`;
}

function commandRow(command: string, actions: AppActions): HTMLElement {
  return h(
    "div",
    { className: "kit-cmd" },
    h("code", { text: command }),
    h(
      "button",
      {
        className: "btn btn--icon-sm",
        attrs: { type: "button", "aria-label": "Скопировать команду" },
        onClick: () => actions.onCopyText(command, "Команда скопирована"),
      },
      createIcon("copy", 16),
    ),
  );
}

export function renderComponentsView(state: UiState, actions: AppActions): HTMLElement {
  const wrap = h("div", { className: "main-inner" });
  const heading = h("h1", { className: "section-title" });
  heading.append(document.createTextNode("Компоненты "), h("b", { text: "и рецепты" }));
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
          text: "Живые компоненты kit стиля Kockers Soft Minimal и готовые каркасы экранов. Копируй команду — агент получит исходник, а не придумает свой.",
        }),
      ),
    ),
  );

  if (!kit) {
    wrap.appendChild(h("p", { className: "section-lead", text: "Kit не встроен в эту сборку дашборда." }));
    return wrap;
  }

  wrap.appendChild(commandRow(`craft init --style ${kit.style} --stack react`, actions));

  const grid = h("div", { className: "kit-grid" });
  for (const comp of kit.components) {
    const overlay = comp.name in OVERLAY_EXTRAS;
    const frame = h("iframe", {
      className: `kit-frame${overlay ? " kit-frame--overlay" : ""}`,
      attrs: { title: `Превью: ${comp.title}`, loading: "lazy" },
    }) as HTMLIFrameElement;
    frame.srcdoc = frameDoc(kit, comp.name, comp.html, state.theme);
    if (!overlay) frame.addEventListener("load", () => fitFrame(frame, comp.name));
    grid.appendChild(
      h(
        "article",
        { className: "kit-card" },
        h(
          "div",
          { className: "kit-card__head" },
          h("h2", { className: "kit-card__title", text: comp.title }),
          h("span", { className: "tag-pill tag-pill--mono", text: comp.name }),
        ),
        frame,
        commandRow(`craft component add ${comp.name} --style ${kit.style}`, actions),
      ),
    );
  }
  wrap.appendChild(grid);

  const recipes = state.index.entries.filter((e) => e.kind === "recipe");
  if (recipes.length) {
    wrap.appendChild(h("h2", { className: "kit-subtitle", text: "Рецепты экранов" }));
    const list = h("div", { className: "kit-recipes" });
    for (const recipe of recipes) {
      list.appendChild(
        h(
          "button",
          { className: "kit-recipe", attrs: { type: "button" }, onClick: () => actions.onOpenEntry(recipe.id) },
          h("span", { className: "kit-recipe__title", text: recipe.title }),
          h("span", { className: "kit-recipe__summary", text: recipe.summary }),
        ),
      );
    }
    wrap.appendChild(list);
  }
  return wrap;
}
