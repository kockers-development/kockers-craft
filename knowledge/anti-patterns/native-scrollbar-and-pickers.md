---
id: anti-patterns/native-scrollbar-and-pickers
title: Системный скроллбар из-за scrollbar-width и стоковые пикеры
kind: anti-pattern
domain: platform
platforms: [windows-tauri, desktop, web]
severity: critical
tags: [scrollbar, scrollbar-width, select, date-picker, webview2]
summary: "Свойство scrollbar-width отключает кастомный ::-webkit-scrollbar в Chromium 121+ и WebView2, а нативные <select> и <input type=\"date|time\"> показывают чужеродные серые окна Windows."
demoId: native-controls
ruleId: no-scrollbar-width
updated: 2026-12-06
avoid: "Писать scrollbar-width / scrollbar-color рядом с ::-webkit-scrollbar и оставлять нативные <select>, <input type=\"date\"> и <input type=\"time\"> в интерфейсе."
instead: "Задавать глобальный ::-webkit-scrollbar без scrollbar-width (завернув фолбэк в @supports not selector(::-webkit-scrollbar)) и использовать свои компоненты Select, DateField и TimeField."
---

## Как не надо

```css
.scroll-area {
  scrollbar-width: thin;
  scrollbar-color: var(--hover-strong) transparent;
}

.scroll-area::-webkit-scrollbar {
  width: 10px;
}
```

```html
<select name="priority"><option>Обычный</option></select>
<input type="date" />
```

## Как надо

```css
::-webkit-scrollbar {
  width: 10px;
  height: 10px;
}
::-webkit-scrollbar-track {
  background: transparent;
  margin-block: var(--scroll-inset, 24px);
}
::-webkit-scrollbar-thumb {
  background: var(--hover-strong);
  border: 2px solid transparent;
  border-radius: 999px;
  background-clip: padding-box;
}
@supports not selector(::-webkit-scrollbar) {
  * {
    scrollbar-width: thin;
    scrollbar-color: var(--hover-strong) transparent;
  }
}
```

## Почему

Начиная с Chromium 121 и в актуальных версиях WebView2 стандартизированное правило `scrollbar-width` или `scrollbar-color` имеет приоритет и полностью отключает стили `::-webkit-scrollbar`. В результате в приложении на Windows появляется стандартная серая полоса системы. Нативные `<select>`, `type="date"` и `type="time"` работают так же: их выпадающие меню рисует ОС в своих цветах и шрифтах, что мгновенно ломает цельность дизайна (особенно в тёмной теме).

## Как проверить

- Проверь проект поиском и через `craft_check` (`no-scrollbar-width`): в стилях не должно быть `scrollbar-width` вне `@supports not selector(::-webkit-scrollbar)`, а в JSX/HTML не должно быть стоковых `<select>` и `type="date|time"`.
- Открой прокручиваемый список и форму именно в живом WebView2 на Windows (а не только в headless Chrome, где скроллбары часто поверх контента с шириной 0).
