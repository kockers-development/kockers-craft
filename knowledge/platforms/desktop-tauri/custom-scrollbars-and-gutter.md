---
id: desktop-tauri/custom-scrollbars-and-gutter
title: Кастомные скроллбары с отступом и защита от скачков ширины
kind: rule
domain: ui-ux
platforms: [windows-tauri, desktop, web]
severity: high
tags: [scrollbar, scroll-inset, scrollbar-gutter, overflow, webview2]
summary: "Глобальный кастомный ::-webkit-scrollbar без scrollbar-width, отступ дорожки --scroll-inset внутри скруглённых блоков, стабильный жёлоб scrollbar-gutter: stable both-edges и запрет ложного переполнения."
updated: 2026-12-06
---

## Суть

В WebView2 и десктопных окнах на Windows четыре дефекта прокрутки повторяются чаще всего:

1. Стоковая серая полоса Windows вылезает в новых модалках или возвращается из-за CSS-свойства `scrollbar-width`.
2. Бегунок наезжает на скруглённые углы карточек и штор.
3. Появление или исчезновение скроллбара смещает страницу на 10 px вбок.
4. Запасной `padding-bottom: 96px` «на всякий случай» порождает скроллбар там, где весь контент свободно влезает на экран.

## Решение

- **Глобальный скроллбар под `@media (pointer: fine)`** (на сенсорных экранах оставляй нативные накладные полосы, чтобы не воровать ширину штор):

```css
:root {
  --scroll-inset: 24px;
}

@media (pointer: fine) {
  ::-webkit-scrollbar {
    width: 10px;
    height: 10px;
  }
  ::-webkit-scrollbar-track {
    background: transparent;
    margin-block: var(--scroll-inset);
    margin-inline: var(--scroll-inset);
  }
  ::-webkit-scrollbar-thumb {
    background: var(--hover-strong);
    border: 2px solid transparent;
    border-radius: 999px;
    background-clip: padding-box;
  }
  ::-webkit-scrollbar-corner {
    background: transparent;
  }
}
```

- **Отступ дорожки в скруглённых контейнерах:** на прямоугольных окнах обнуляй `--scroll-inset: 0`, а вложенную область прокрутки сдвигай от края, чтобы бегунок не выходил за дугу радиуса `20–28 px`. Не назначай стили скроллбара точечно по классам страниц — новые диалоги и `textarea` будут выпадать со стоковыми полосами.
- **Одна прокрутка в модалке:** в диалоге не должно быть двух вложенных прокруток; ограничивай высоту многострочного поля формулой вроде `clamp(96px, calc(100vh - 400px), 420px)`.
- **Без ложного скроллбара и прыжков ширины:** ставь `scrollbar-gutter: stable both-edges` прокручиваемым страницам и центрированным шторкам, а большой нижний отступ добавляй только там, где реально висит плавающая кнопка.
- **Кольцо выделения в скролл-списке:** у списка с `overflow` делай запас `padding` не меньше `outline-offset + outline-width` (например, `4px`) с компенсирующим отрицательным `margin`, чтобы фокус крайних строк не срезался.

## Проверка

- Проверь прокрутку в живом окне WebView2 (в headless Chrome полосы часто накладываются поверх контента шириной `0`).
- На типичном коротком содержимом карточки убедись, что `el.scrollHeight === el.clientHeight`.
- Сравни `el.clientWidth` при коротком и длинном списке: ширина не меняется ни на пиксель.
