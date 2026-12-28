---
id: recipes/data-table-view
title: Таблица данных — сортировка, числа, пустое состояние и прокрутка
kind: recipe
domain: ui-ux
platforms: [web, desktop, windows-tauri, browser-ext]
severity: high
tags: [recipe, table, sort, tabular-nums, empty-state, scrollbox, kockers-soft-minimal]
summary: "Таблица .t-table внутри .t-scrollbox: липкая шапка, сортировка кнопкой в th с aria-sort, числа справа и tabular-nums, длинный текст обрезается .trunc, пустое состояние .t-empty вместо пустой таблицы."
updated: 2026-12-28
---

## Каркас

```html
<div class="t-scrollbox" style="max-height: 480px">
  <div class="t-scroll">
    <table class="t-table">
      <thead><tr>
        <th>Название</th>
        <th class="num" aria-sort="descending"><button type="button">Цена<i data-icon="chevron"></i></button></th>
      </tr></thead>
      <tbody>
        <tr><td class="trunc">Наушники с шумоподавлением</td><td class="num">24 900 ₽</td></tr>
      </tbody>
    </table>
  </div>
</div>
```

React: `craft component add table` → `<Table columns rows rowKey sort onSort empty maxHeight />`.

## Правила

- Таблица всегда в `.t-scrollbox`, высота ограничена; шапка липкая на `cosmic`.
- Сортировка — кнопка внутри `th`, состояние в `aria-sort`, шеврон только у активной колонки.
- Запись, которая без человека не сдвинется, — `<tr data-wait>`: слово состояния `.t-state` жирное, кнопка в `<td class="t-act">` с `data-wait` цветная. Такие строки сверху, цвет получают первые три.
- Числа и суммы — колонка `num`: по правому краю, `tabular-nums`, единицы в каждой ячейке.
- Длинный текст — `.trunc` с многоточием в одну строку; полный текст — в деталях строки.
- Выбранная строка — `aria-selected="true"`; клик по строке открывает детали (шторку), а не переходит.
- Пусто — `.t-empty` с причиной и действием; ничего не найдено — с «Сбросить фильтры».
- Больше ~200 строк — виртуализация или пагинация.

## Нельзя

- Зебра, рамки ячеек и вертикальные разделители.
- Числа по левому краю и пропорциональные цифры в колонке сумм.
- Пустая таблица с одной шапкой вместо пустого состояния.
- Горизонтальная прокрутка всей страницы из-за широкой таблицы.
