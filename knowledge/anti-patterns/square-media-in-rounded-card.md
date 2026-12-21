---
id: anti-patterns/square-media-in-rounded-card
title: Прямые углы у картинки внутри скруглённой карточки
kind: anti-pattern
domain: design
platforms: [all]
severity: medium
tags: [media, cover, image, card, border-radius, kockers-premium-street]
summary: "Обложка или фото с прямыми или почти прямыми углами внутри скруглённой карточки выглядит вырезанной из другого интерфейса — скругляй вложенную картинку вслед за блоком."
updated: 2026-12-21
avoid: "Картинка или рамка-паспарту с углами в несколько пикселей внутри карточки с радиусом 24 px."
instead: "Обёртка картинки со скруглением из шкалы стиля и overflow: hidden; рамка-паспарту скругляется вместе с картинкой."
---

## Как не надо

```html
<article class="card-poster rounded-[24px] p-4">
  <img class="rounded-[4px] border-4 border-white" src="cover.jpg" alt="">
</article>
```

## Как надо

```html
<article class="card-poster rounded-[24px] p-4">
  <div class="overflow-hidden rounded-[20px] border-2 border-[var(--kr-outline)]">
    <img class="block h-full w-full object-cover" src="cover.jpg" alt="">
  </div>
</article>
```

## Почему

Скругление — часть формы стиля: пилюли у контролов, 20–28 px у блоков. Прямой угол картинки внутри мягкого блока ломает этот ритм. Особенно заметно на заглушках и обложках с ярким краем.

## Как проверить

- Пройди все карточки с обложками на телефоне и компьютере, с заглушками и настоящими картинками, в светлой и тёмной теме.
- У вложенной картинки и у её рамки нет углов меньше, чем у блоков стиля.
