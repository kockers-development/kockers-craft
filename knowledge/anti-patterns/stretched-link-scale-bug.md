---
id: anti-patterns/stretched-link-scale-bug
title: Конфликт растянутой ссылки ::after и глобального :active { scale }
kind: anti-pattern
domain: ui-ux
platforms: [desktop, windows-tauri, web]
severity: high
tags: [stretched-link, scale, pointer-events, active, list-row]
summary: "Если на кнопке с ::after { inset: 0 } срабатывает :active { scale: 0.98 }, элемент создаёт новый containing block — псевдоэлемент сжимается до заголовка, и клик по пустой части строки промахивается."
updated: 2026-12-06
avoid: "Навешивать scale или transform на кнопку/ссылку, внутри которой лежит растянутый псевдоэлемент ::after на всю строку."
instead: "Отключать scale на самой ссылке (active:scale-none), убирать transform у всех её предков до строки и вдавливать всю строку целиком через :has() или data-pressed."
---

## Как не надо

```css
a, button {
  transition: scale 120ms ease;
}
a:active, button:active {
  scale: 0.98;
}
.row-title-link::after {
  content: "";
  position: absolute;
  inset: 0;
}
```

## Как надо

```css
.row-container {
  position: relative;
  transition: background-color 180ms cubic-bezier(0.2, 0, 0, 1), scale 120ms cubic-bezier(0.2, 0, 0, 1);
}

.row-container:has([data-row-link]:active) {
  scale: 0.99;
}

.stretched-link {
  position: static;
}
.stretched-link:active {
  scale: none;
}
.stretched-link::after {
  content: "";
  position: absolute;
  inset: 0;
}
```

## Почему

По спецификации CSS любое значение `transform` или `scale !== none` превращает элемент в `containing block` для абсолютно позиционированных потомков. В момент `pointerdown` по пустой части строки или по числу справа кнопка сжимается, её `::after` мгновенно схлопывается с размеров всей строки до размеров короткого текста заголовка, курсор оказывается за пределами кнопки, и `click` уходит в никуда — карточка открывается только при попадании точно в буквы заголовка. Плюс на обычных широких ссылках сжатие к центру сдвигает выровненный по левому краю текст вбок.

## Как проверить

- Кликни по любой строке списка или карточке мимо заголовка — по числу справа, по свободному полю или краю строки. Панель должна открываться с первого раза.
- Убедись в инспекторе, что `pointerdown` и `pointerup` приходят на одну и ту же кнопку/ссылку, а текст при зажатии не съезжает вправо.
