---
id: recipes/app-shell-sidebar
title: Каркас приложения — шапка, сайдбар и общая верхняя ось
kind: recipe
domain: design
platforms: [web, desktop, windows-tauri]
severity: high
tags: [recipe, layout, app-shell, sidebar, titlebar, search, kockers-soft-minimal]
summary: "Шапка 48 на всю ширину, сайдбар 240 и контент начинаются на одной верхней оси; поиск живёт в шапке или в тулбаре контента, а не висит отдельным полем."
updated: 2026-12-28
---

## Каркас

```html
<div class="t-shell">
  <header class="t-titlebar">
    <img class="mark" src="kockers/brand/mark.svg" alt="">
    <span class="name">Название</span>
    <span class="sp"></span>
    <button type="button" class="t-btn ib g" aria-label="Поиск" data-tip="Поиск" data-kbd="Ctrl K"><i data-icon="search"></i></button>
  </header>
  <nav aria-label="Разделы">
    <div class="t-list">
      <a class="t-row" href="#" aria-current="page"><i data-icon="inbox"></i><span>Все</span><em>12</em></a>
      <a class="t-row" href="#"><i data-icon="tag"></i><span>Подарки</span><em>4</em></a>
    </div>
  </nav>
  <main>
    <h1>Все желания</h1>
    <div class="t-toolbar">…фильтры, см. recipes/custom-select-and-filters…</div>
    <div class="t-grid">…</div>
  </main>
</div>
```

React: `<Button>`, `<IconButton>` и `<Tooltip>` из `craft component add button`; строки навигации — классы `t-list` / `t-row`.

## Правила

- Верхняя ось: первая строка сайдбара и заголовок `h1` стоят на одной высоте — у `nav` и `main` одинаковый верхний отступ 8, его задаёт `.t-shell`.
- Заголовок экрана — один `h1` 28/700 с отступом 16 слева, как у текста строк сайдбара.
- Поля шапки повторяют поля контента: на десктопе 24 с обеих сторон, на телефоне 16 с обеих сторон, заголовок — вровень с краем контролов.
- Поиск — иконка в шапке с хоткеем или поле первым в `.t-toolbar` над контентом.
- Узкий экран (< 768): сайдбар скрыт, разделы открываются шторкой из кнопки в шапке.
- Текущий раздел — `aria-current="page"` на строке, а не цвет текста.
- Рядом с `h1` — сколько дел ждёт: `<span class="t-state" data-wait>5 заказов ждут тебя</span>`. Дел нет — «Всё в порядке» без `data-wait`.
- Подпись строки — в `<span>`: длинное название обрезается многоточием в одну строку, счётчик `em` не сжимается.

## Нельзя

- Поле поиска отдельной строкой между шапкой и контентом без тулбара.
- Сайдбар и контент с разными верхними отступами — ось «ломается».
- Сайдбар на отдельной поверхности с рамкой: он лежит на `ground`, как шапка.
- Логотип-заглушка вместо знака — см. `recipes/brand-header-no-slop-logo`.
