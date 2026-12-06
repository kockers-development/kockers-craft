---
id: desktop-tauri/scroll-165fps-compositing
title: Прокрутка на 165 FPS в Tauri и WebView2: композитинг и виртуализация
kind: rule
domain: performance
platforms: [windows-tauri, desktop, web]
severity: critical
tags: [fps-165, compositing, will-change, virtualization, webview2, resize-observer, contain, backwards]
summary: "Аппаратная прокрутка длинных сеток в WebView2 на частоте 165 Гц требует промоушена скроллера в GPU-слой, отказа от fill-mode: both и статичного scale(1), contain: layout style и виртуализации рядов с компенсацией scrollTop."
ruleId: static-scale-one
updated: 2026-12-06
---

## Суть

Даже мощный ПК даёт рваные 5–60 FPS в окне Tauri/WebView2 на мониторе 165 Гц, если прокрутка упирается в главный поток или композитор пересобирает сотни слоёв. Быстрая прокрутка строится на пяти обязательных правилах:

1. **`will-change: scroll-position` на контейнере прокрутки** — явно переводит скроллируемую область в аппаратный GPU Composited Scroller. Колесо и тачпад крутят контент на потоке композитора даже при занятом JS.
2. **`animation-fill-mode: backwards` вместо `both` / `forwards`** — входные анимации с `both` навсегда оставляют активный `ActiveTransformAnimation` на карточке, провоцируя взрыв числа композиторных слоёв (layer explosion).
3. **Никакого статического `transform: scale(1)` в покое** — например, на десятках мелких иконок рейтинга или кнопок внутри каждой карточки. Статичный `scale(1)` заранее создаёт отдельный слой на каждую иконку (сотни слоёв на экран); задавай трансформацию только на `:hover` / `:active`.
4. **`contain: layout style` на карточке** — изолирует перерасчёт макета и стилей внутри одной карточки. Не добавляй `contain: paint`, иначе обрежешь внешнюю обводку фокуса `:focus-visible` или выходящие за границы состояния.
5. **Виртуализация рядов с `ResizeObserver` и компенсацией `scrollTop`** — при числе карточек выше порога (например, `> 48`) монтируются только видимые строки плюс буфер `overscan` (~750 px).

## Решение

### Слой стилей для скроллера и карточек

```css
.scroll-view {
  overflow-y: auto;
  scrollbar-gutter: stable;
  will-change: scroll-position;
}

.grid-enter {
  animation: grid-in 180ms cubic-bezier(0.2, 0, 0, 1) backwards;
}

.media-card {
  background: var(--raised);
  overflow: hidden;
  contain: layout style;
}

.icon-btn {
  transition: transform 120ms cubic-bezier(0.2, 0, 0, 1);
}
.icon-btn:hover {
  transform: scale(1.15);
}
```

### Виртуализация сетки без прыжков на дробном DPI

- **Ширина через `el.clientWidth`:** используй целочисленную ширину `clientWidth` в обработчике `ResizeObserver` (не мутируй `ref` во время рендера, иначе сломается `React.StrictMode` и собьются замеры при ресайзе), с порогом `Math.abs(prevWidth - nextWidth) > 2` — это защищает от бесконечных осцилляций на масштабировании Windows `125%` / `150%`.
- **Позиция списка `listOffsetTop` без искажения от `transform`:** считай смещение списка до скроллера циклом по `offsetTop` через `offsetParent`, а не через `getBoundingClientRect()`, иначе входная анимация `translateY(4px)` собьёт диапазон видимых строк на старте.
- **Удержание выбранной карточки `pinnedId`:** при возврате со страницы детализации (или при удержании фокуса) включай строку с `pinnedId` в рендер, а сначала восстанавливай габариты контейнера, затем применяй сохранённый `pendingScrollTop` и только потом пересчитывай видимый диапазон.
- **Компенсация прокрутки вверх (`applyRowMeasurements`):** если `ResizeObserver` зафиксировал уточнение высоты строки, чей `offset < viewTop` (находится выше текущей видимой области), накапливай разницу `delta` и сдвигай `scrollEl.scrollTop += adjust` в `requestAnimationFrame`, чтобы экран не дёргался при быстрой прокрутке снизу вверх.

## Проверка

- Сними профиль прокрутки на **release-сборке** через CDP (`requestAnimationFrame` интервалы, layer borders и FPS-счётчик) — в dev-сборке `StrictMode` и отладчики искажают картину.
- Погоняй длинную ленту (200+ карточек с обложками) вверх и вниз колесом: интервалы кадров держатся у ~6 ms (165 Гц), строки не наезжают друг на друга и скролл не прыгает при догрузке высот.
- Проверь `craft_check` (`static-scale-one` и `scroll-animation-both`), чтобы в CSS не просочились `transform: scale(1)` в покое и `both`.
