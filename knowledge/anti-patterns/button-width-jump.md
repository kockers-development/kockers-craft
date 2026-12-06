---
id: anti-patterns/button-width-jump
title: Скачок ширины кнопки и перенос подписи в две строки
kind: anti-pattern
domain: ui-ux
platforms: [all]
severity: high
tags: [buttons, layout-shift, loading, nowrap, grid]
summary: "Кнопка не должна расширяться, сжиматься при переключении в «Сохраняю…» / «Готово» или переносить текст в две строки — состояния укладываются в одну ячейку grid, а подпись держит white-space: nowrap."
demoId: button-jump
updated: 2026-12-06
avoid: "Менять текст кнопки условным рендером, ломая ширину, или позволять подписи кнопки-капсулы переноситься на вторую строку."
instead: "Помещать все состояния кнопки в одну ячейку CSS Grid (grid-area: 1 / 1) с переключением opacity и задавать white-space: nowrap; flex-shrink: 0."
---

## Как не надо

```css
.btn {
  display: inline-flex;
  align-items: center;
  padding: 0 16px;
}
```

```tsx
<button onClick={save}>{saving ? "Сохраняю…" : "Сохранить"}</button>
```

## Как надо

```css
.btn {
  display: inline-grid;
  place-items: center;
  height: 40px;
  padding: 0 16px;
  white-space: nowrap;
  flex-shrink: 0;
}

.btn > span {
  grid-area: 1 / 1;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  opacity: 0;
  transition: opacity 200ms cubic-bezier(0.2, 0, 0, 1);
}

.btn[data-state="idle"] > .s-idle,
.btn[data-state="busy"] > .s-busy {
  opacity: 1;
}
```

## Почему

Когда ширина кнопки меняется от «Проверить» к «Проверяю…» или «Готово», весь ряд кнопок или соседняя подпись дёргается на несколько пикселей. Если в макете или на узком окне забыт `white-space: nowrap`, капсула раздувается в высоту и текст падает в две строки. Оба эффекта ощущаются как сырой, «хрупкий» интерфейс.

## Как проверить

- Прокликай все кнопки с загрузкой и изменением подписи: проверь через DevTools, что `rect.width` и `rect.height` остаются прежними в каждом состоянии.
- Сожми окно до минимальной поддерживаемой ширины и проверь, что ни одна кнопка не перенесла слова на вторую строку и текст кнопки без значка стоит ровно по центру.
