---
id: anti-patterns/scroll-animation-both-explosion
title: animation: ... both на карточках списка вызывает layer explosion при скролле
kind: anti-pattern
domain: performance
platforms: [windows-tauri, desktop, web]
severity: critical
tags: [animation, fill-mode, backwards, both, scroll, fps-165, layer-explosion]
summary: "Свойство animation-fill-mode: both или forwards на элементах списка навсегда удерживает ActiveTransformAnimation — сотни карточек не выходят из композитора и просаживают скролл со 165 до 5–60 FPS."
demoId: scroll-both
ruleId: scroll-animation-both
updated: 2026-12-06
avoid: "Ставить animation: enter ... both или forwards на карточки сетки, строки списка и элементы с последующими transition."
instead: "Использовать animation-fill-mode: backwards для одноразового входа — после завершения анимации браузер отпускает композиторный слой и не блокирует transition."
---

## Как не надо

```css
.card-enter {
  animation: card-in 180ms cubic-bezier(0.2, 0, 0, 1) both;
}

@keyframes card-in {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
}
```

## Как надо

```css
.card-enter {
  animation: card-in 180ms cubic-bezier(0.2, 0, 0, 1) backwards;
}

@keyframes card-in {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
}
```

## Почему

Когда анимация ключевых кадров заканчивается с `both` или `forwards`, движок Chromium/Blink продолжает удерживать анимационный эффект активным бесконечно (`ActiveTransformAnimation`). Если у тебя в сетке 200 карточек с картинками, каждая из них застрянет на отдельном GPU-слое (layer explosion) и одновременно начнёт перебивать CSS `transition` для тех же свойств (`opacity`, `transform`). С `backwards` анимация честно держит кадр `from` на время `animation-delay`, плавно доезжает до исходного состояния и сразу освобождает слой.

## Как проверить

- Проверь скролл в DevTools (слой Layers / Rendering → Layer borders) или через FPS-счётчик: на неподвижных карточках после завершения входа не должно висеть десятки лишних композиторных слоёв.
- Прогони `craft_check` (`scroll-animation-both`) — анализатор поймает `both` и `forwards` в CSS-анимациях появления.
