---
id: checklists/new-tauri-app
title: Чеклист запуска нового десктопного приложения на Tauri 2
kind: checklist
domain: platform
platforms: [windows-tauri, desktop]
severity: critical
tags: [checklist, tauri-2, webview2, desktop, fps-165, starter]
summary: "Что заложить в каркас десктопного приложения с первого коммита: режим data-keys, запрет выделения интерфейса, кастомный скроллбар, Mouse4/5, guardScrim, единые тосты, 165 FPS композитинг и async-команды Rust."
updated: 2026-12-06
---

## Дизайн и каркас в `main.tsx` и базовом CSS

- [ ] Подключены токены тёмной и светлой темы (контраст текста ≥ 4,5:1) с поддержкой `prefers-color-scheme`.
- [ ] Включён глобальный режим клавиатуры `data-keys` на `<html>` только для навигационных клавиш (`Tab`, стрелки, `Home`/`End`, `PageUp`/`PageDown`); без `data-keys` фокус гасится глобально.
- [ ] В базовых стилях (`@layer base` при Tailwind 4) запрещён `user-select` на кнопках, вкладках, пунктах меню, чипах и `:placeholder-shown`; в утилитах выделяется только `.selectable` и поля ввода.
- [ ] Задан глобальный кастомный `::-webkit-scrollbar` 10 px с отступом `--scroll-inset` для скруглённых блоков и без `scrollbar-width` / `scrollbar-color` (чтобы не сломать WebView2).
- [ ] Всем прокручиваемым страницам и шторкам задан `scrollbar-gutter: stable both-edges`.
- [ ] В каркас сразу встроены свои `Select`, `DateField`, `TimeField` порталом и колпачок `Kbd`; в коде нет системных `<select>`, `type="date|time"` и `title="..."`.

## Взаимодействие, слои и навигация

- [ ] Кнопки получили `white-space: nowrap; flex-shrink: 0` и глобальное тактильное нажатие `scale` в `transition`; карточки с текстом и растянутыми ссылками вдавливаются целиком через `data-pressed` или `:has()`.
- [ ] Настроена единая история переходов для `Mouse4`/`Mouse5` (`e.button === 3|4` с `preventDefault`), `Alt+←/→` и `Esc`, а скролл сбрасывается только при смене верхнего раздела.
- [ ] Подключена защита подложки `guardScrim`, единый хост тостов над маршрутами и общая пара анимаций входа/выхода (выход короче входа).

## Производительность 165 FPS и Rust / Tauri 2

- [ ] Контейнерам прокрутки задан `will-change: scroll-position`, входным анимациям — `backwards` (никогда `both`/`forwards`), карточкам — `contain: layout style`, без статичного `transform: scale(1)`.
- [ ] Длинные сетки виртуализированы по рядам с `ResizeObserver` по `clientWidth` и компенсацией `scrollTop` при прокрутке вверх.
- [ ] Все тяжёлые команды Rust объявлены `#[tauri::command(async)]`, права в `capabilities` включают `core:window:allow-destroy` при `onCloseRequested`, иконка трея грузится из PNG нужного DPI.
- [ ] Для каждого кэша на диске заложены TTL, атомарная запись и фоновая уборка осиротевших файлов при запуске.
