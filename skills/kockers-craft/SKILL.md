---
name: kockers-craft
description: >-
  Единый справочник инженерных практик, принципов дизайна, стилей, анти-паттернов против AI-slop
  и правил русского текста (MCP, CLI craft, чекер и GUI-дашборд). Используй при старте новой
  задачи, проектировании UI, редизайне, проверке кода и текстов или по команде /kockers-craft.
---

# Kockers Craft

Есть MCP-сервер `kockers-craft` — вызывай его инструменты. Нет MCP — та же команда в терминале: `craft <команда>` (или `node <плагин>/dist/cli.mjs`). Не читай `knowledge/` целиком.

## Шаг 1. Старт

```sh
craft brief --platform web --task new-app --cwd .
```

MCP: `craft_brief({ platforms, taskType, cwd })`. `taskType`: `new-app`, `redesign`, `feature`, `bugfix`, `audit`, `copy`. Из брифа возьми режим проекта, стиль, рецепты экранов и порядок работы.

Режим проекта решает, что можно менять:
- `preserve` или статус `frozen` — дизайн не трогать: только баги, производительность, тексты.
- `audit-only` — только найти и убрать анти-паттерны, визуальный язык сохранить.
- `adopt-style` — стиль `styleId` проекта обязателен, проверки строгие.
- `new-app`, `redesign` без стиля — покажи пользователю стили из брифа и дождись выбора.
- Проекта нет в реестре и задача не `new-app` — спроси режим и сохрани: `craft projects set --id my-app --name "My App" --scope local --mode preserve --status approved --path "<папка проекта>"`.

Если в брифе есть блок «Иконка папки проекта» — до начала работы один раз предложи сгенерировать её (скилл `folder-icon`). Отказ запиши: `craft projects set --id <id> --folder-icon declined` — тогда бриф больше не напомнит.

## Шаг 2. Кирпичи до вёрстки — СТОП

Для `new-app` и `adopt-style` сначала kit, потом экран:

```sh
craft init --style kockers-soft-minimal --stack react   # или --stack html
craft component add select dialog card --style kockers-soft-minimal --stack react   # тот же стек, что в init
craft get recipes/app-shell-sidebar
```

HTML без сборки: `component add` кладёт сниппеты в `kockers/components/*.html` — копируй разметку оттуда, поведение даёт `kockers.js` (подключение печатает `init`), справка по компоненту — `craft_kit({ action: "get", stack: "html", name })`.

Android (Kotlin + Compose): `--stack android-compose --package <пакет приложения>.ui.kockers` в обеих командах; оберни экран в `KockersTheme { }` и собирай из `KButton`, `KCard`, `KField`, `KChip`, `KDialog`, `KEmptyState`.

MCP: `craft_kit({ action: "init" | "add" | "get", ... })`, `craft_get({ ids })`.

Запрещено писать с нуля кнопки, поля, селекты, чипы, карточки, диалоги и скроллбары, если они есть в kit. Нативные `<select>`, `input[type=date|time]` и `title=` на кнопках — нельзя. Экран собирай по рецепту из брифа: каркас, сетка и отступы оттуда.

Нужен точечный ответ — `craft search "<вопрос>"` / `craft_search`, затем `craft get <id>`.

## Шаг 3. Проверка перед сдачей — СТОП

```sh
craft check <изменённые файлы> --style kockers-soft-minimal
craft audit http://127.0.0.1:5173/ --style kockers-soft-minimal --out .tmp/audit
```

MCP: `craft_check({ files, styleId })`, `craft_audit({ url, styleId })`. Стиль подставь из брифа: без него аудит меряет страницу по Kockers Soft Minimal. Аудит гоняет 1440 и 390 px в тёмной и светлой темах и кладёт скриншоты. Пустая стартовая страница — не всё: прогони аудит ещё раз с данными и открытыми окнами — `--seed data.js` (скрипт заполняет хранилище, страница перезагружается) и `--click "#add | .card:first-child .edit"` (клики по очереди, каждое состояние проверяется, скролл во время перехода ловится). MCP: `seed`, `clicks`.

- Ошибка — исправь по селектору и подсказке, прогони обе проверки снова.
- Цель — 0 ошибок в обеих. Максимум 3 круга; после третьего остановись и покажи пользователю оставшийся список.
- Сообщение коммита тоже проверь: `craft check --commit-msg "..."` (без упоминаний AI).

## Шаг 4. Отчёт

Приложи итог `craft check` и `craft audit` (ошибки, предупреждения, пути к скриншотам) и честно перечисли, что не проверено.

## Пополнение базы

Нашлось важное решение или повторяющийся баг — предложи сохранить карточку: `craft add` / `craft_add_entry`, без секретов и локальных путей. Каталог, стили, компоненты и реестр проектов — в дашборде: `craft ui` или `open_kockers_craft`.
