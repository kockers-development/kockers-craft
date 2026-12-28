import type { AppActions, UiState } from "./render.js";
import { createIcon, h } from "./demos.js";

interface KitTierInfo {
  id: string;
  name: string;
  range?: string;
}

interface KitGallery {
  style: string;
  title: string;
  css: string;
  js: string;
  scene: string;
  tiers: KitTierInfo[];
  stack: "react" | "html";
  components: { name: string; title: string; html: string; usage: string }[];
}

declare const __KOCKERS_KITS__: KitGallery[] | undefined;

const kits: KitGallery[] = typeof __KOCKERS_KITS__ === "undefined" ? [] : __KOCKERS_KITS__;
let selectedStyle = kits[0]?.style ?? "";
let selectedTier = kits[0]?.tiers[0]?.id ?? "";

const OVERLAY_EXTRAS: Record<string, { needs: RegExp; before?: string; after?: string }> = {
  dialog: {
    needs: /editDialog/,
    before: '<button type="button" class="t-btn p" onclick="editDialog.open()">Открыть диалог</button>',
    after: "<script>editDialog.open();</script>",
  },
  sheet: {
    needs: /details-sheet/,
    before: '<button type="button" class="t-btn p" onclick="Kockers.show(document.getElementById(\'details-sheet\'), \'sheet\')">Открыть шторку</button>',
  },
  toast: {
    needs: /^<script>Kockers\.toast|t-toast/,
    before:
      '<button type="button" class="t-btn p" onclick="Kockers.toast(\'Изменения сохранены\', { action: \'Вернуть\' })">Показать тост</button>',
  },
};

export function kitComponentCount(): number {
  return new Set(kits.flatMap((k) => k.components.map((c) => c.name))).size;
}

function getActiveKit(): KitGallery | null {
  if (!kits.length) return null;
  return kits.find((k) => k.style === selectedStyle) ?? kits[0];
}

function frameDoc(
  gallery: KitGallery,
  name: string,
  html: string,
  theme: "dark" | "light",
  tier: string,
): string {
  const known = OVERLAY_EXTRAS[name];
  const extra = known?.needs.test(html) ? known : null;
  const tierAttr = tier ? ` data-tier="${tier}"` : "";
  return [
    `<!doctype html><html lang="ru" data-theme="${theme}"${tierAttr}><head><meta charset="utf-8">`,
    `<style>${gallery.css}\nhtml{min-height:100%;background:var(--ground)}\nbody{margin:0;padding:20px;display:flex;flex-wrap:wrap;align-items:flex-start;gap:12px;min-height:100%}</style>`,
    `<script>${gallery.js}</script></head><body>`,
    extra?.before ?? "",
    html,
    extra?.after ?? "",
    "<script>Kockers.mountIcons?.();Kockers.tips?.();Kockers.mine?.();Kockers.quiet?.();Kockers.hand?.();</script></body></html>",
  ].join("\n");
}

export function renderKitScene(styleId: string, theme: "dark" | "light"): HTMLElement | null {
  const gallery = kits.find((k) => k.style === styleId);
  if (!gallery?.scene) return null;
  const frame = h("iframe", { className: "kit-frame kit-frame--scene", attrs: { title: `Пример: ${gallery.title}` } }) as HTMLIFrameElement;
  frame.srcdoc = frameDoc(gallery, "scene", gallery.scene, theme, "");
  frame.addEventListener("load", () => fitFrame(frame, "scene"));
  return frame;
}

const MENU_ROOM: Record<string, number> = { select: 220 };

function fitFrame(frame: HTMLIFrameElement, name: string): void {
  const doc = frame.contentDocument;
  if (!doc || !doc.body) return;
  const measure = (): void => {
    const prev = frame.style.height;
    frame.style.height = "0px";
    const bodyH = doc.body.scrollHeight + 8;
    const room = doc.querySelector("dialog, [popover]") ? 240 : (MENU_ROOM[name] ?? 0);
    const next = `${Math.min(Math.max(doc.documentElement.scrollHeight, bodyH, room, 96), name === "scene" ? 1200 : 560)}px`;
    if (next !== prev) frame.style.height = next;
    else frame.style.height = prev;
  };
  measure();
  doc.fonts?.ready.then(() => requestAnimationFrame(measure)).catch(() => {});
  if (typeof ResizeObserver !== "undefined") {
    let raf = 0;
    const ro = new ResizeObserver(() => {
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    });
    ro.observe(doc.body);
  }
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
  const lead = h("p", {
    className: "section-lead",
    text: "Живые компоненты kit и готовые каркасы экранов. Копируй команду — агент получит исходник, а не придумает свой.",
  });
  wrap.appendChild(
    h("div", { className: "section-head" }, h("div", null, heading, lead)),
  );

  if (!kits.length) {
    wrap.appendChild(h("p", { className: "section-lead", text: "Kit не встроен в эту сборку дашборда." }));
    return wrap;
  }

  const kitHost = h("div", { className: "kit-host" });

  const renderKitSection = (): void => {
    kitHost.replaceChildren();
    const gallery = getActiveKit();
    if (!gallery) return;

    if (gallery.tiers.length) {
      if (!gallery.tiers.some((t) => t.id === selectedTier)) {
        selectedTier = gallery.tiers[0].id;
      }
    } else {
      selectedTier = "";
    }

    lead.textContent = `Живые компоненты kit стиля ${gallery.title} и готовые каркасы экранов. Копируй команду — агент получит исходник, а не придумает свой.`;

    const frames: Array<{ frame: HTMLIFrameElement; comp: KitGallery["components"][number] }> = [];

    if (kits.length > 1 || gallery.tiers.length > 0) {
      const toolbar = h("div", { className: "kit-toolbar" });

      if (kits.length > 1) {
        const seg = h("div", {
          className: "seg",
          attrs: { role: "tablist", "aria-label": "Выбор стиля kit" },
        });
        for (const item of kits) {
          const active = item.style === gallery.style;
          seg.appendChild(
            h("button", {
              className: `seg__btn${active ? " is-active" : ""}`,
              text: item.title,
              attrs: {
                type: "button",
                role: "tab",
                "aria-selected": String(active),
              },
              onClick: () => {
                if (selectedStyle === item.style) return;
                selectedStyle = item.style;
                selectedTier = item.tiers[0]?.id ?? "";
                renderKitSection();
              },
            }),
          );
        }
        toolbar.appendChild(seg);
      }

      if (gallery.tiers.length > 0) {
        const tierBar = h("div", {
          className: "kit-tiers",
          attrs: { role: "radiogroup", "aria-label": "Ранг темы компонентов" },
        });
        for (const tier of gallery.tiers) {
          const active = tier.id === selectedTier;
          const shortName = tier.name.replace(/\s*\([^)]*\)$/, "");
          tierBar.appendChild(
            h("button", {
              className: `chip${active ? " is-active" : ""}`,
              text: shortName,
              attrs: {
                type: "button",
                role: "radio",
                "aria-checked": String(active),
                "data-tier-id": tier.id,
              },
              onClick: () => {
                if (selectedTier === tier.id) return;
                selectedTier = tier.id;
                for (const btn of Array.from(tierBar.children) as HTMLElement[]) {
                  const on = btn.dataset.tierId === selectedTier;
                  btn.classList.toggle("is-active", on);
                  btn.setAttribute("aria-checked", String(on));
                }
                for (const { frame, comp } of frames) {
                  const docEl = frame.contentDocument?.documentElement;
                  if (docEl && frame.contentDocument?.body?.childElementCount) {
                    docEl.setAttribute("data-tier", selectedTier);
                  } else {
                    frame.srcdoc = frameDoc(gallery, comp.name, comp.html, state.theme, selectedTier);
                  }
                }
              },
            }),
          );
        }
        toolbar.appendChild(tierBar);
      }

      kitHost.appendChild(toolbar);
    }

    kitHost.appendChild(commandRow(`craft init --style ${gallery.style} --stack ${gallery.stack}`, actions));

    const grid = h("div", { className: "kit-grid" });
    for (const comp of gallery.components) {
      const overlay = comp.name in OVERLAY_EXTRAS;
      const frame = h("iframe", {
        className: `kit-frame${overlay ? " kit-frame--overlay" : ""}`,
        attrs: { title: `Превью: ${comp.title}`, loading: "lazy" },
      }) as HTMLIFrameElement;
      frame.srcdoc = frameDoc(gallery, comp.name, comp.html, state.theme, selectedTier);
      if (!overlay) {
        frame.addEventListener("load", () => {
          if (selectedTier) {
            frame.contentDocument?.documentElement.setAttribute("data-tier", selectedTier);
          }
          fitFrame(frame, comp.name);
        });
      } else {
        frame.addEventListener("load", () => {
          if (selectedTier) {
            frame.contentDocument?.documentElement.setAttribute("data-tier", selectedTier);
          }
        });
      }
      frames.push({ frame, comp });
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
          commandRow(`craft component add ${comp.name} --style ${gallery.style}`, actions),
        ),
      );
    }
    kitHost.appendChild(grid);
  };

  renderKitSection();
  wrap.appendChild(kitHost);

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
