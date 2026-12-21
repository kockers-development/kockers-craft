---
id: anti-patterns/mouse-click-focus-ring
title: Навязчивое кольцо :focus-visible после клика мышью
kind: anti-pattern
domain: ui-ux
platforms: [desktop, windows-tauri, web, browser-ext]
severity: critical
tags: [focus-visible, keyboard, data-keys, accessibility, focus-ring, space, slider, media-editor]
summary: "Если после клика или перетаскивания мышью нажать Пробел или Shift либо вызвать ref.focus(), браузер зажигает рамку фокуса — прячь кольцо без глобального режима клавиатуры data-keys."
demoId: focus-ring
updated: 2026-12-18
avoid: "Полагаться на стандартный :focus-visible или делать ref.blur() по pointerup для отдельных кнопок."
instead: "Включать атрибут data-keys на <html> по навигационным клавишам (Tab, стрелки, Home/End, PageUp/PageDown) и снимать его по pointerdown, гася фокус без data-keys."
---

## Как не надо

```css
button:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
```

```ts
button.addEventListener("pointerup", () => button.blur());
```

## Как надо

```ts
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

window.addEventListener(
  "keydown",
  (e) => {
    if (NAV_KEYS.has(e.key)) document.documentElement.dataset.keys = "";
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
```

```css
:root:not([data-keys]) *:focus-visible {
  outline: none !important;
  --tw-ring-shadow: 0 0 #0000 !important;
  --tw-ring-offset-shadow: 0 0 #0000 !important;
}
```

В плеерах и редакторах волны Пробел — горячая клавиша, а не навигация, поэтому в `NAV_KEYS` его нет. Если кнопку нажали мышью, Пробел должен управлять воспроизведением, а не повторно нажимать её. Если до неё дошли через `Tab`, Пробел нажимает кнопку как обычно:

```ts
const keyboardMode = "keys" in document.documentElement.dataset;
if (e.code === "Space" && !(keyboardMode && target.closest("button"))) {
  e.preventDefault();
  togglePlayback();
}
```

Пробел в текстовых полях не перехватывай.

## Почему

В Chromium и WebView2 после клика по кнопке или ползунку элемент остаётся активным: стоит нажать `Shift`, `Ctrl` или любую служебную клавишу — тут же загорается яркая рамка `:focus-visible`. То же самое происходит при программном `ref.focus()` во время открытия модалки или экрана. Локальный `blur()` ломает доступность и не покрывает программный фокус, а `data-keys` в корне приложения решает проблему раз и навсегда для всех элементов (включая тени Tailwind `ring`).

## Как проверить

- Перетащи мышью ручку отрезка или ползунок громкости и нажми Пробел — воспроизведение переключается, рамки вокруг ручки нет.
- Кликни по любой кнопке или ползунку мышью, затем нажми `Shift` или `Alt` — вокруг элемента не должно появляться обводки.
- Открой экран с программным переводом фокуса в поле или на кнопку — обводки нет, но при нажатии `Tab` или стрелок она появляется чётко и ярко.
