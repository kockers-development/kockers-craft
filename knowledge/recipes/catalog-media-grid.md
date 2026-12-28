---
id: recipes/catalog-media-grid
title: Каталог — сетка карточек с фото одинаковой высоты
kind: recipe
domain: design
platforms: [web, desktop, windows-tauri, browser-ext]
severity: high
tags: [recipe, cards, grid, media, catalog, kockers-soft-minimal]
summary: "Сетка .t-grid (auto-fill, minmax 260, stretch) из .t-card.media: фото 4:3, заголовок и описание по 2 строки, статус серым чипом .t-chip, футер с ценой и действием прижат к низу."
updated: 2026-12-28
---

## Каркас

```html
<div class="t-grid">
  <article class="t-card media">
    <div class="ph"><img src="photo.jpg" alt="" loading="lazy"></div>
    <div class="bd">
      <h3>Наушники с шумоподавлением</h3>
      <p>Короткое описание, длиннее двух строк обрежется многоточием.</p>
      <div class="chips"><span class="t-chip">Куплено</span></div>
    </div>
    <div class="ft"><b class="num">24 900 ₽</b><button type="button" class="t-btn s32">Изменить</button></div>
  </article>
</div>
```

React: `craft component add card chip button` → `<CardGrid><MediaCard image title description chips footer /></CardGrid>`.

## Правила

- Сетка только `.t-grid`: `repeat(auto-fill, minmax(260px, 1fr))`, `align-items: stretch`, зазор 8.
- Высоты карточек в ряду равны, футер прижат к низу (`margin-top: auto` уже в `.ft`).
- Отступы текста и футера от края карточки одинаковые — 24 (8 карточки + 16 внутри).
- Фото — `object-fit: cover` в рамке 4:3 с радиусом 20; нет фото — та же рамка на `raised` со значком `image`.
- Цвет карточки — нейтральный или тон из фото (`Kockers.photoTint(card, img)`, React — `<MediaCard tint>`). Выбранную карточку отмечает чип или кнопка на фото, а не заливка акцентом: янтарь на тёмном превращается в грязно-коричневый.
- Статус — один серый `.t-chip`: «Куплено» и «Новинка» никого не ждут, цвет сюда приносят фотографии. `.t-chip.ac` и `data-wait` — только у того, что сорвётся сегодня: «Бронь до вечера».
- Цена и числа — `tabular-nums` (класс `num`).
- Пустой каталог — `.t-empty` с действием «Добавить», а не пустая сетка.

## Нельзя

- Карточки разной высоты из-за длинного заголовка или отсутствующего описания.
- Тень, рамка или цветная полоса слева на карточке.
- Бенто-сетка из одинаковых карточек ради «динамики» — см. `anti-patterns/lazy-identical-cards-bento`.
- Кнопка-ссылка на всю карточку со `scale` при нажатии — см. `anti-patterns/stretched-link-scale-bug`.
