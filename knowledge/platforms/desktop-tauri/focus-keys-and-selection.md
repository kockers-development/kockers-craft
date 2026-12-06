---
id: desktop-tauri/focus-keys-and-selection
title: Режим клавиатуры data-keys и запрет выделения интерфейса
kind: rule
domain: ui-ux
platforms: [windows-tauri, desktop, web]
severity: critical
tags: [focus-visible, data-keys, user-select, placeholder-shown, selectable]
summary: "Включай data-keys только по навигационным клавишам, запрещай user-select на хроме приложения и пустых полях с placeholder-shown, оставляя выделение только контенту и классу .selectable."
updated: 2026-12-06
---

## Суть

В десктопных окнах без глобальной гигиены фокуса и выделения две мелочи портят ощущение качества с первой минуты:

1. После клика мышью по кнопке или ползунку нажатие `Shift`/`Ctrl` или программный `ref.focus()` включает `:focus-visible` прямо посреди экрана.
2. Двойной клик по кнопке, вкладке, чипу или заголовку настройки выделяет подпись синим фоном, а `Ctrl+A` красит серые `placeholder` пустых полей ввода.

## Решение

### 1. Глобальный режим клавиатуры (`main.tsx`)

Добавь на старте приложения глобальный перехват в фазе захвата (`capture: true`):

- Нажатие `Tab`, `ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`, `Home`, `End`, `PageUp`, `PageDown` ставит `document.documentElement.dataset.keys = ""`. Служебные модификаторы (`Shift`, `Ctrl`, `Alt`) режим не включают.
- Любой `pointerdown` удаляет `data-keys`.
- В `@layer base` (если используется Tailwind 4) или корневых стилях пропиши:

```css
:root:not([data-keys]) *:focus-visible {
  outline: none !important;
  --tw-ring-shadow: 0 0 #0000 !important;
  --tw-ring-offset-shadow: 0 0 #0000 !important;
}
```

### 2. Выделение текста по ролям

- **В обычных приложениях с читаемым контентом:** запрещай выделение для всех элементов управления и навигационного хрома:

```css
:where(
  button, a[href], label, summary,
  [role="button"], [role="tab"], [role="radio"],
  [role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"],
  [role="option"], [role="switch"], [data-no-select]
) {
  user-select: none;
  -webkit-user-select: none;
}

:where(input, textarea):placeholder-shown {
  user-select: none;
  -webkit-user-select: none;
}
```

- **В компактных утилитах и окнах настроек** (трей-флайауты, панели без длинных текстов): запрети выделение на всём `body` (`user-select: none; cursor: default;`) и разрешай только в `:where(input, textarea, [contenteditable="true"], .selectable)`. Класс `.selectable` вешай точечно на пути файлов, HEX-коды и текст для копирования.
- Для выделенного текста в полях и контенте задавай фирменный `::selection { background: var(--accent); color: var(--accent-ink); }`.

## Проверка

- Кликни по любой кнопке, нажми `Shift` — рамки нет; нажми `Tab` — рамка появляется.
- Дважды кликни по вкладке, заголовку панели и пустому полю поиска с подсказкой — ничего лишнего не подсвечивается, а введённый текст выделяется как обычно.
