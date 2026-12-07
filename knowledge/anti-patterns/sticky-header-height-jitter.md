---
id: anti-patterns/sticky-header-height-jitter
title: Sticky-шапка, меняющая высоту внутри скролл-потока
kind: anti-pattern
domain: ui-ux
platforms: [web, windows-tauri]
severity: critical
tags: [header, sticky, scroll, jitter, layout-shift, hysteresis]
summary: "Сжатие sticky-шапки, лежащей внутри потока скролл-контейнера, уменьшает высоту документа, откатывает scrollTop назад и запускает бесконечную тряску экрана. Шапка обязана лежать вне скролл-потока с постоянным padding-top у контента и гистерезисом порога."
updated: 2026-12-07
avoid: "Вешать position: sticky на шапку внутри прокручиваемого блока и менять её высоту или число строк по одному порогу scrollTop > 24."
instead: "Выносить шапку в position: absolute/fixed поверх скролл-контейнера с постоянным padding-top у контента и использовать гистерезис входа/выхода (например y > 44 и y < 14)."
---

## Как не надо

```css
.scroll-area {
  overflow-y: auto;
}

.header {
  position: sticky;
  top: 0;
  padding: 20px;
}

.scroll-area.is-scrolled .header {
  padding: 8px;
}
```

```ts
scrollArea.addEventListener("scroll", () => {
  scrollArea.classList.toggle("is-scrolled", scrollArea.scrollTop > 24);
});
```

## Как надо

```css
.app-shell {
  position: relative;
  height: 100vh;
  overflow: hidden;
}

.header-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 10px;
  z-index: 25;
  pointer-events: none;
}

.scroll-area {
  height: 100%;
  overflow-y: auto;
  scrollbar-gutter: stable both-edges;
  padding-top: 80px;
}
```

```ts
let isScrolled = false;
scrollArea.addEventListener(
  "scroll",
  () => {
    const y = scrollArea.scrollTop;
    if (!isScrolled && y > 44) isScrolled = true;
    else if (isScrolled && y < 14) isScrolled = false;
    shell.classList.toggle("is-scrolled", isScrolled);
  },
  { passive: true },
);
```

## Почему

Когда `position: sticky` находится в нормальном потоке документа и при `scrollTop > 24` шапка сжимается на `30–40 px`, общая высота контента тут же падает на те же `30–40 px`. Браузер клампит `scrollTop` вниз — значение снова становится меньше порога `24`, шапка разворачивается обратно, высота снова растёт, и страница начинает дико дёргаться на каждом движении колеса мыши.

Вынос шапки в оверлей с неизменным `padding-top` у скролл-контейнера полностью разрывает петлю обратной связи, а гистерезис (`> 44 px` на вход, `< 14 px` на выход) страхует от дрожания около границы.
