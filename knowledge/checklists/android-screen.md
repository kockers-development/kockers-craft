---
id: checklists/android-screen
title: Чеклист экрана и анимаций на Android (Jetpack Compose)
kind: checklist
domain: platform
platforms: [android-compose]
severity: high
tags: [checklist, android, compose, m3e, touch-targets, baseline-profile]
summary: "Проверка Compose-экрана перед релизом: зоны касания 48×48 dp, LineHeightStyle в пилюлях, системные отступы insets, плавность в release с Baseline Profile и корректная настройка WorkManager."
updated: 2026-12-06
---

## Разметка, касания и типографика

- [ ] Каждый интерактивный элемент имеет зону нажатия не менее `48 × 48 dp` (с зазором от `8 dp` между соседями).
- [ ] Пилюли и чипы используют общий компонент с `Box(contentAlignment = Alignment.Center)` и `LineHeightStyle(Center, Trim.Both)` + `includeFontPadding = false`.
- [ ] Учтены `WindowInsets.systemBars` / `navigationBars` и `ime`; тосты и нижние кнопки не залезают под жестовую полосу Android.
- [ ] Нет действий, спрятанных за наведением (`hover`); все действия доступны по нажатию или из явного меню; подписи `Kbd` на тач-экране скрыты.

## Поверхности, движение и производительность

- [ ] Модификатор масштаба при нажатии стоит в цепочке `Modifier` **до** `clip` и `background`.
- [ ] Под `NavHost` и `AnimatedContent` задан цвет фона темы, а `key(id)` в списках вынесен за пределы условных веток `if/else`.
- [ ] Полупрозрачные панели и оверлеи поверх ярких карточек имеют плотность ≥ 70 % без кислотного `saturate`, а внутренние плитки на тёмном фоне непрозрачны.
- [ ] Плавность прокрутки и входов замерена на **release-сборке** с актуальным Baseline Profile (не на `debuggable`).
- [ ] Периодические и уникальные задачи `WorkManager` ставят политику `REPLACE` там, где не нужна очередь старых попыток, и не копятся в статусе `BLOCKED`.
