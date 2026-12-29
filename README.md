<div align="center">
  <img src="assets/logo.svg" width="84" height="84" alt="Kockers Craft" />
  <h1>Kockers Craft</h1>
  <p>Справочник инженерных практик, принципов дизайна, стилей, анти-паттернов против AI-slop, правил русского текста и защиты дизайна проектов — для AI-агентов и разработчиков, с MCP-сервером, CLI, хуком проверки и GUI-дашбордом.</p>

  <p>
    <img src="https://img.shields.io/badge/Antigravity-MCP%20App-3d8bff?style=flat-square" alt="Antigravity MCP App" />
    <img src="https://img.shields.io/badge/Node.js-22.4%2B-5fc98a?style=flat-square" alt="Node.js 22.4+" />
    <img src="https://img.shields.io/badge/license-MIT-a8a8af?style=flat-square" alt="MIT License" />
  </p>
  <img src="assets/screenshot.png" width="900" alt="Дашборд Kockers Craft: полка стилей с обложками" />
</div>

---

Работает локально без `node_modules` в установленном плагине и экономит контекст агента: собирает компактный бриф под платформу и задачу, ищет по базе через BM25 и открывает единый бандл `dist/app.html` в браузере или внутри Antigravity как MCP App.

## Разделы базы знаний

- **`knowledge/principles/`** — базовые принципы дизайна, иерархии, сетки `4px/8px`, контраста, типографики, движения и предсказуемых состояний загрузки и ошибок.
- **`knowledge/anti-patterns/`** — анти-паттерны против AI-slop и ошибок вёрстки с парами «Как не надо / Как надо» и наглядными примерами в дашборде.
- **`knowledge/platforms/`** — практики по платформам:
  - `desktop-tauri/` — Windows 11, Tauri 2, Rust, WebView2, прокрутка 165 FPS и чеклист «Не бесит»;
  - `android-compose/` — Kotlin, Jetpack Compose, зоны нажатия 48dp, M3E, WorkManager;
  - `web-fullstack/` — React, CSS, Tailwind 4, SQLite, Cloudflare;
  - `browser-extensions/` — MV3, хранение данных, изоляция стилей;
  - `ru-text/` — русский текст интерфейса, типографика, ошибки и пустые состояния;
  - `engineering-qa/` — проверка через CDP, автотесты без подгонки, гигиена Git и релизов.
- **`knowledge/checklists/`** — сводные чеклисты старта и сдачи по платформам.
- **`knowledge/styles/`** — стили дизайна с `style.json`, `GUIDE.md`, `tokens.json` и набором компонентов. Список — в разделе «[Стили](#стили)».
- **`knowledge/projects.json`** — общий реестр проектов организации `kockers-development` с режимами защиты и применения дизайна.

## Стили

У каждого стиля есть закон — одна фраза, из которой выводятся цвет, форма и движение, — и граница, за которой он не действует. Обложка и книга с живыми экранами открываются в дашборде: `craft ui` → «Стили».

| Стиль | Закон | Стеки набора |
|---|---|---|
| `kockers-decant` | Прибавить можно, только убавив | HTML, React |
| `kockers-lacuna` | Всё, что нажимается, сидит в гнезде | HTML |
| `kockers-premium-street` | Общее напечатано, твоё наклеено | HTML, React |
| `kockers-soft-minimal` | Громко только то, что ждёт тебя | HTML, React, Compose |
| `material-3-expressive` | Форма отвечает на действие | HTML, Compose |

## Установка

### Antigravity CLI

```bash
agy plugin install https://github.com/kockers-development/kockers-craft
```

### Windows (PowerShell)

```powershell
irm https://raw.githubusercontent.com/kockers-development/kockers-craft/main/scripts/install.ps1 | iex
```

### macOS и Linux

```sh
curl -fsSL https://raw.githubusercontent.com/kockers-development/kockers-craft/main/scripts/install.sh | sh
```

Установщик требует Node.js 22.4+ и сам запускает `craft setup --apply`: кладёт команду `craft` в `~/.local/bin` (на Windows добавляет папку в `PATH` пользователя), копирует скилл `kockers-craft` и прописывает MCP-сервер найденным агентам. После установки перезапусти агентов.

Скрипты для Windows, macOS и Linux ставят последний релиз, а не текущее состояние `main` (из `main` скачивается только сам скрипт установки). Какую версию берёт `agy plugin install`, решает Antigravity. Повторный запуск обновляет плагин до свежего релиза и сохраняет твои карточки. Если обновить папку на месте нельзя, прежняя целиком переезжает в `~/.kockers-craft/backup/`: свои карточки перенеси оттуда вручную.

## Удаление

1. Удали папку плагина `~/.gemini/config/plugins/kockers-craft`. Если ставишь через Antigravity CLI — `agy plugin uninstall kockers-craft`.
2. Удали команду `craft`: файлы `craft` и `craft.cmd` в `~/.local/bin`. Саму папку оставь в `PATH`, если в ней лежат другие программы.
3. Удали скилл — папку `kockers-craft` в `~/.agents/skills/`, `~/.claude/skills/`, `~/.config/opencode/skills/` и `~/.kimi-code/skills/`.
4. Убери сервер `kockers-craft` из конфигов агентов:
   - Claude Code — `claude mcp remove --scope user kockers-craft`;
   - OpenCode, Cursor и Kimi — ключ `kockers-craft` в файлах из таблицы ниже;
   - Codex — секция `[mcp_servers.kockers-craft]` в `~/.codex/config.toml`.
5. В `~/.kockers-craft` лежат личные проекты, настройки и копии прежних установок. Удаляй папку, только если они не нужны.
6. Рядом с конфигами агентов могли остаться копии `*.kockers.bak`: удали их, если они не нужны.

## Подключение к разным агентам

```sh
craft setup          # план: что будет записано
craft setup --apply  # записать
```

| Агент | Что делает `craft setup --apply` |
|---|---|
| Antigravity | плагин в `~/.gemini/config/plugins/kockers-craft`, скилл в `~/.agents/skills/` |
| OpenCode | сервер в `mcp` файла `~/.config/opencode/opencode.json`, скилл в `~/.config/opencode/skills/` |
| Claude Code | скилл в `~/.claude/skills/`; сервер — печатает команду `claude mcp add --scope user kockers-craft -- node <путь>/dist/server.mjs` |
| Cursor | сервер в `mcpServers` файла `~/.cursor/mcp.json`, если папка агента есть |
| Kimi Code | скилл в `~/.kimi-code/skills` и сервер в `mcpServers` файла `~/.kimi-code/mcp.json`; для старого Kimi CLI — `~/.kimi/mcp.json` |
| Codex | секция `[mcp_servers.kockers-craft]` в `~/.codex/config.toml`, если папка есть |

Чужие ключи в конфигах сохраняются, перед первой правкой рядом кладётся копия `*.kockers.bak`. Файл, который не разбирается как JSON (например, с комментариями), не трогается — команда попросит добавить сервер вручную. `craft setup` и `craft init` печатают вставку из 5 строк для `AGENTS.md` или `CLAUDE.md` проекта.

## Реестр проектов и защита своего дизайна

Чтобы агент не переписывал существующий визуальный язык проектов, реестр разделён на три слоя:

1. **Общие проекты организации (`knowledge/projects.json`, `scope: "org"`)** — хранятся в Git-репозитории `kockers-development/kockers-craft`. Валидатор запрещает в этом файле локальные пути `pathPrefix`, личные данные и секреты. Стартовые проекты: `kockers-craft`, `kockers-updater` и [`kockers-ratings`](https://github.com/kockers-development/kockers-ratings-showcase).
2. **Личные проекты (`~/.kockers-craft/projects.local.json`, `scope: "local"`)** — хранятся только на компьютере разработчика, никогда не попадают в Git и не пересобирают `dist/index.json`. Папку можно переопределить через переменную среды `KOCKERS_CRAFT_LOCAL_DIR`.
3. **Маркер проекта (`.kockers-craft.json`)** — файл в корне проекта с наивысшим приоритетом при определении режима.

Режимы дизайна (`designMode`):
- `preserve` — дизайн защищён: палитра, типографика и скругления не меняются без прямого запроса пользователя; хук пропускает стилевые и layout-замечания, оставляя производительность и `ru-text`.
- `audit-only` — дизайн-код проекта сохраняется, предлагаются точечные исправления анти-паттернов и оптимизация производительности.
- `extract-style` — у проекта свой стиль, который стоит вынести в общую базу `knowledge/styles/`.
- `adopt-style` — проект использует привязанный стиль `styleId` из базы (`kockers-soft-minimal` и др.).
- `redesign` — дизайн открыт к переработке и выбору стиля.

Статусы (`designStatus`): `approved`, `in-progress`, `needs-cleanup`, `frozen` (замороженный статус защищает дизайн наравне с `preserve`). Для незарегистрированных существующих проектов `craft_brief` напоминает сначала согласовать режим с пользователем и сохранить его через `craft_projects` или `craft projects`.

## MCP-инструменты

| Инструмент | Что делает |
|---|---|
| `craft_brief` | Собирает компактный бриф (до 4000 символов) под `platforms`, `taskType`, стиль и текущий проект (`project` или `cwd`): карточку стиля, порядок работы, рецепты экранов; узкие темы — через `topics` |
| `craft_projects` | Управляет общими и личными проектами (`list`, `resolve`, `set`, `remove`) и определяет режим дизайна по `cwd` или `filePath` |
| `craft_search` | Ищет по базе через BM25 с поддержкой русской и английской морфологии (`ё → е`) и фильтрами `kind`, `domain`, `platform`, `severity`, `tag` |
| `craft_get` | Возвращает полное содержимое одной или нескольких карточек по `id` |
| `craft_styles` | Показывает список стилей дизайна или полный `GUIDE.md` и токены выбранного `styleId` |
| `craft_check` | Проверяет код, русские строки и сообщения коммитов: сетку `4px/8px`, боковые `border-left/right`, `scrollbar-width`, нативные пикеры, градиентный текст, `animation: both`, `ru-text` и маркеры AI. С `styleId` или в проекте `adopt-style` — строгий режим: рамки на скруглённых блоках, поля не-капсулы, тонкие начертания контролов, нативные пикеры и отсутствие кастомного скроллбара становятся ошибками |
| `craft_kit` | Готовый набор стиля: список компонентов (`list`), код компонента (`get`), копирование токенов, CSS, JS и шрифтов в проект (`init`) и компонентов React или HTML с зависимостями (`add`); для Android — тема и компоненты Jetpack Compose (`stack: android-compose`) |
| `craft_audit` | Открывает страницу в системном Edge или Chrome на 1440 и 390 px в тёмной и светлой теме и проверяет живой DOM: переполнение, нативные контролы, скроллбар, шрифт, размеры кнопок, полей и чипов, карточки, радиусы, консоль, картинки и контраст; возвращает селекторы и скриншоты. Мерки берёт из токенов стиля `styleId` (в CLI — `--style` или стиль проекта `adopt-style`), без стиля меряет по Kockers Soft Minimal |
| `craft_add_entry` | Добавляет или обновляет карточку в `knowledge/`, проверяет секреты. `dist/index.json` пересобирают `pnpm run build` и коммит из дашборда |
| `open_kockers_craft` | Открывает встроенный MCP App дашборда (`ui://kockers-craft/app.html`) |

## CLI `craft`

```sh
craft brief --platform windows-tauri --task feature --cwd .
craft projects list
craft projects resolve --cwd .
craft projects set --id my-app --name "My App" --scope local --mode preserve --status approved --path "D:\Projects\MyApp"
craft search "прокрутка 165" --platform windows-tauri
craft get anti-patterns/side-border-on-rounded-card
craft style list
craft style show kockers-soft-minimal
craft init --style kockers-soft-minimal --stack react --accent amber
craft component add select dialog card --style kockers-soft-minimal
craft init --style material-3-expressive --stack android-compose --package com.example.app.ui.kockers
craft component add button field dialog --style material-3-expressive --stack android-compose --package com.example.app.ui.kockers
craft check src/styles.css src/App.tsx --commit-msg "feat(ui): обновил шапку"
craft check src --style kockers-soft-minimal
craft audit http://localhost:5173 --style kockers-soft-minimal --out .audit
craft add --id desktop-tauri/my-rule --title "..." --kind rule --domain platform --platforms windows-tauri --severity high --summary "..."
craft validate
craft ui --port 4177
```

## GUI-дашборд и хук проверки

- **`craft ui`** запускает локальный сервер `http://127.0.0.1:4177` с быстрым поиском по клавише `/`, галереей примеров анти-паттернов, интерактивными сценами стилей, вкладкой реестра проектов, созданием карточек, живым чекером и отправкой изменений `knowledge/` в Git.
- **`dist/hook.mjs`** работает как `PreInvocation`-хук: при правках UI-файлов и русских строк подсказывает проблемные места со ссылками на карточки, учитывает `designMode` и `ignoreRules` проекта из реестра.

### Запрет упоминаний AI в коммитах

По умолчанию выключен. Чтобы хук и дашборд не пропускали коммиты с `Co-Authored-By` и другими упоминаниями AI, создай файл `~/.kockers-craft/settings.json`:

```json
{ "blockAiAttribution": true }
```

`craft check --commit-msg` и `craft_check` находят такие упоминания при любой настройке.

В репозитории, где в настройках Git заданы свои фильтры (`filter.*`), хук пропускает проверку `git diff`: фильтр запускал бы команды из чужого проекта.

## Структура репозитория

```text
Kockers Craft/
├── assets/          # Логотип, снимок экрана и шрифт Kockers Sans
├── knowledge/       # База знаний (Markdown + YAML frontmatter + styles/ + projects.json)
├── src/
│   ├── core/        # types, frontmatter, loader, projects, search, brief, writer, checker
│   ├── server.ts    # MCP-сервер + MCP App
│   ├── ui-server.ts # Локальный HTTP-сервер (127.0.0.1)
│   ├── cli.ts       # Универсальный CLI craft
│   └── hook.ts      # Мягкий PreInvocation-хук
├── ui/              # Исходники единого GUI-дашборда
├── skills/          # Кросс-агентный скилл SKILL.md
├── scripts/         # build.mjs, install.ps1, install.sh
└── dist/            # Собранные самодостаточные бандлы и index.json
```

## Разработка и проверка

```sh
pnpm install
pnpm run typecheck
pnpm run build
pnpm test
pnpm run validate
pnpm run check
```

## Безопасность

Подробности — в [SECURITY.md](./SECURITY.md). В базу знаний запрещено добавлять токены, пароли, приватные ключи и локальные пути — валидатор блокирует такие файлы при сборке и записи.

## Лицензия

[MIT](LICENSE). Лицензии встроенных библиотек, иконок и шрифтов — в [THIRD_PARTY_LICENSES](THIRD_PARTY_LICENSES).
