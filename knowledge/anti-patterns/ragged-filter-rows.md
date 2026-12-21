---
id: anti-patterns/ragged-filter-rows
title: Рваные ряды фильтров — разная высота, три строки и облако чипов
kind: anti-pattern
domain: design
platforms: [web, desktop, windows-tauri, browser-ext]
severity: high
tags: [filters, toolbar, chips, segment, mobile, phone, kockers-premium-street]
summary: "Сегмент, выбор и счётчик разной высоты в одной строке, фильтры в три ряда и облако чипов с рваными переносами — на телефоне собирай всё в одну ленту одинаковых пилюль."
updated: 2026-12-21
avoid: "Широкий сегмент, выбор пониже и пилюля-счётчик ещё ниже в одной строке; сегмент, поиск и сортировка тремя строками; чипы категорий, которые переносятся рядами разной длины."
instead: "Поиск отдельной строкой, под ним одна лента пилюль одной высоты, которая листается вбок; счётчик — в подписи под заголовком, сегмент — во вкладках или в выборе."
---

## Как не надо

```html
<div class="flex flex-wrap gap-2">
  <div class="seg h-[60px]">Все треки · Альбомы</div>
  <div class="select h-11">Сначала высокий балл</div>
  <span class="pill h-8">2 / 11</span>
</div>

<div class="seg">Жанры · Исполнители</div>
<input type="search">
<div class="select">Больше объектов</div>
```

## Как надо

```html
<input type="search" class="h-12 w-full">
<div class="filter-strip flex">
  <div class="select is-set">Только альбомы</div>
  <div class="select">Сначала высокий балл</div>
  <button type="button" class="select">Ещё фильтры · 2</button>
</div>
```

```css
.filter-strip {
  flex-wrap: nowrap;
  gap: 0.5rem;
  margin-inline: -0.75rem -0.875rem;
  padding: 2px 0.875rem 4px 0.75rem;
  overflow-x: auto;
  mask: linear-gradient(to right, #000 calc(100% - 1.5rem), transparent);
}

.filter-strip::-webkit-scrollbar {
  display: none;
}

@supports not selector(::-webkit-scrollbar) {
  .filter-strip {
    scrollbar-width: none;
  }
}

.filter-strip > * {
  flex: none;
  min-height: 44px;
}
```

## Почему

Глаз ищет одну линию: элементы разной высоты в одной строке читаются как ошибка вёрстки, а не как разные по смыслу контролы. Три ряда фильтров и облако чипов съедают треть экрана телефона до первого объекта. Лента держит фильтры в одну строку при любом их числе и показывает затуханием, что дальше есть ещё.

## Как проверить

- На ширине 360 px у всех элементов панели фильтров одинаковая высота, панель — одна строка под поиском.
- Лента листается пальцем, у правого края видно затухание, полосы прокрутки нет.
- Чипы-ссылки (категории, жанры) не переносятся рядами разной длины.
