---
id: recipes/phone-section-screen
title: Экран раздела на телефоне — заголовок, поиск, лента фильтров, вкладки и листы
kind: recipe
domain: ui-ux
platforms: [web]
severity: high
tags: [recipe, mobile, phone, filters, tabs, sheet, page-header, kockers-premium-street]
summary: "До 640 px: заголовок 28 px с подписью-счётчиком и круглыми действиями 44 px, поиск 48 px, все фильтры одной лентой пилюль 44 px, вкладки — плитки не больше четырёх в ряду, окна — лист снизу."
updated: 2026-12-21
---

## Каркас

Разметка для стиля `kockers-premium-street`. Классы `card-poster`, `input-street` и `btn-street` — из набора стиля, остальные заведи в проекте по правилам ниже:

```html
<header class="page-start">
  <div>
    <h1>Каталог</h1>
    <p>2 / 11</p>
  </div>
  <button type="button" class="btn-street" aria-label="Ещё">⋯</button>
  <a href="/create" class="btn-street" aria-label="Добавить">+</a>
</header>

<section class="card-poster section-flush">
  <label class="input-street"><input type="search" aria-label="Поиск по каталогу"></label>
  <div class="filter-strip">
    <button type="button" class="input-street is-set" aria-haspopup="listbox">Золото</button>
    <button type="button" class="input-street" aria-haspopup="listbox">Сначала новые</button>
    <button type="button" class="input-street" aria-haspopup="dialog">Ещё фильтры · 2</button>
  </div>
  <article class="card-poster">…</article>
</section>

<div class="sheet-overlay">
  <div class="sheet" role="dialog" aria-modal="true" aria-label="Ещё фильтры">
    <h2>Ещё фильтры</h2>
    <div class="sheet-actions">
      <button type="button" class="btn-street">Показать 11 объектов</button>
      <button type="button" class="sheet-cancel">Сбросить фильтры</button>
    </div>
  </div>
</div>
```

## Правила

- Один `h1` 28 px/800 на экран, под ним подпись 14 px с живым счётчиком. Действия — круглые кнопки 44 px справа, главное — акцентная «+». Хлебных крошек и второй карточки-шапки на телефоне нет.
- Поиск — 48 px на всю ширину. Все фильтры — одна строка `filter-strip`: пилюли 44 px одного вида, без переноса, лента листается вбок и затухает у края, выбранный фильтр с `is-set` залит акцентом.
- Сегмент из двух-трёх вариантов — это вкладки над поиском или ещё один выбор в ленте, а не широкая капсула рядом с пилюлями.
- Вкладки разделов — плитки: не больше четырёх в ряду, при пяти и больше два ряда, подписи короткие.
- Любое окно — лист снизу: закрывается сдвигом вниз, Escape, нажатием на подложку и жестом «Назад», фокус возвращается на кнопку, которая его открыла. Кнопки внизу — `sheet-actions`, отмена текстом — `sheet-cancel`.
- Нажатие от 44 px, текст от 12 px, поля страницы `pl-3 pr-3.5`, отступ карточки `p-4`, раздел с карточками внутри — `section-flush`.
- Всё `fixed` у нижнего края ставь на `bottom-(--mobile-nav)`: высоту меню знает только эта переменная.

## Нельзя

- Ставить в один ряд сегмент, выбор и счётчик разной высоты или раскладывать фильтры в три строки (`anti-patterns/ragged-filter-rows`).
- Класть счётчик «2 / 11» в ленту фильтров: он в подписи под заголовком.
- Пять и больше плиток вкладок в один ряд.
- Отдельный оверлей для каждого окна вместо общего листа, центрированное окно на телефоне, кнопку «Отмена» рядом с главной в одну строку.
- Новую разметку оценки, реакций и меню «⋯» на каждой странице: у каждого — один общий компонент.
- Иконки из сторонних наборов и эмодзи: только набор проекта.
