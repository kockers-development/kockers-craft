# Архитектура: Kockers Craft v1

## 1. Общая структура репозитория

```text
Kockers Craft/
├── assets/
│   └── logo.svg                 # Знак проекта (Slate + Coral угольник с искрой)
├── knowledge/                   # Единственный источник правды (читаемый Markdown + JSON)
│   ├── principles/              # Базовые принципы дизайна, UX и движения
│   ├── anti-patterns/           # Анти-паттерны против AI-slop и типовых багов (с demoId)
│   ├── platforms/
│   │   ├── desktop-tauri/       # Windows, Tauri 2, Rust, WebView2, 165 FPS, /besit
│   │   ├── android-compose/     # Kotlin, Jetpack Compose, touch targets, M3E
│   │   ├── web-fullstack/       # React, CSS, Tailwind 4, SQLite, Cloudflare
│   │   ├── browser-extensions/  # Firefox/Chrome MV3, storage, изоляция стилей
│   │   ├── ru-text/             # Живой русский язык интерфейса, ошибок и доков
│   │   └── engineering-qa/      # CDP-проверка, честные тесты, гигиена репозитория
│   ├── checklists/              # Сводные чеклисты старта и сдачи по платформам
│   └── styles/                  # Библиотека подстилей дизайна
│       ├── kockers-soft-minimal/  # style.json, GUIDE.md, tokens.json, tokens.css
│       └── material-3-expressive/ # style.json, GUIDE.md, tokens.json, tokens.css
├── src/
│   ├── core/
│   │   ├── types.ts             # Строгие типы записей, стилей, результатов поиска и чекера
│   │   ├── frontmatter.ts       # Лёгкий парсер/сериализатор YAML frontmatter без тяжёлых deps
│   │   ├── loader.ts            # Загрузка и валидация knowledge/ + проверка на утечку секретов
│   │   ├── search.ts            # BM25-поиск с весами по title/tags/summary/body и фасетами
│   │   ├── brief.ts             # Сборка компактного брифа под платформу и тип задачи
│   │   ├── writer.ts            # Безопасная запись/обновление карточек и стилей в knowledge/
│   │   └── checker.ts           # Единый анализатор кода и текста (M3/UI + Anti-Slop + WebView2 + ru-text)
│   ├── server.ts                # MCP-сервер + MCP App (ui://kockers-craft/app.html)
│   ├── cli.ts                   # CLI `craft` (search, brief, style, check, add, validate, ui, sync-adapters)
│   ├── ui-server.ts             # Локальный HTTP-сервер (127.0.0.1) с REST API и Git Sync для `craft ui`
│   └── hook.ts                  # Мягкий PreInvocation-хук (UI-код, анти-паттерны, ru-text, коммиты)
├── ui/
│   ├── index.html               # Шаблон с плейсхолдерами INLINE_STYLES / INLINE_SCRIPT
│   ├── styles.css               # Стили дашборда (Kockers Soft Minimal, 2 темы, 0 боковых border)
│   ├── main.ts                  # Точка входа (адаптер MCP App <-> локальный HTTP API)
│   ├── demos.ts                 # Живые интерактивные before/after превью анти-паттернов и стилей
│   └── render.ts                # Отрисовка каталога, галереи анти-паттернов, стилей, чеклистов, редактора
├── skills/
│   └── kockers-craft/
│       └── SKILL.md             # Универсальный кросс-агентный скилл
├── scripts/
│   ├── build.mjs                # Валидация + сборка dist/{index.json,server.mjs,cli.mjs,hook.mjs,app.html}
│   ├── install.ps1              # Установка плагина и CLI на Windows
│   └── install.sh               # Установка на macOS / Linux
├── tests/                       # Юнит- и интеграционные тесты (node:test + tsx)
├── dist/                        # Самодостаточные бандлы (коммитятся для zero-deps поставки)
├── plugin.json                  # Манифест плагина Antigravity
├── mcp_config.json              # Конфиг MCP-сервера `${PLUGIN_ROOT}/dist/server.mjs`
├── hooks.json                   # Конфиг мягкого PreInvocation-хука
└── package.json
```

## 2. Схема данных `knowledge/`

### Карточка знания (`*.md`)
Frontmatter:
- `id`: уникальный слаг `<группа>/<имя>` (например, `desktop-tauri/scroll-165fps-compositing`, `anti-patterns/side-border-on-rounded-card`)
- `title`: понятный заголовок на русском
- `kind`: `principle` | `anti-pattern` | `rule` | `checklist` | `recipe`
- `domain`: `design` | `ui-ux` | `performance` | `architecture` | `copy` | `qa` | `platform`
- `platforms`: массив из `all` | `windows-tauri` | `android-compose` | `web` | `browser-ext` | `desktop`
- `severity`: `critical` | `high` | `medium` | `tip`
- `tags`: массив тегов для поиска
- `summary`: 1–2 предложения (отдаётся агенту в поисковой выдаче и брифе без загрузки полного тела)
- `demoId` (опционально): идентификатор живого before/after превью для карточек анти-паттернов в GUI
- `ruleId` (опционально): связь с автоматической проверкой в `checker.ts`
- `source` (опционально): источник/проект и дата (без приватных данных)
- `updated`: дата `YYYY-MM-DD`

Тело Markdown:
- Для `anti-pattern`: секции `## Как не надо`, `## Как надо`, `## Почему`, `## Как проверить`.
- Для `rule` / `principle`: `## Суть`, `## Решение`, `## Проверка`.
- Для `checklist`: маркированный список `- [ ] …` по блокам.

### Подстиль дизайна (`knowledge/styles/<id>/`)
- `style.json`: `id`, `name`, `tagline`, `status`, `author`, `bestFor`, `avoidFor`, `palette` (dark/light ключевые токены), `radii`, `motion`, `typography`, `principles`, `previewPreset`.
- `GUIDE.md`: лаконичное, применимое агентом руководство по стилю (сетка, токены, состояния, компоненты, типографика, движение).
- `tokens.json` и `tokens.css`: машиночитаемые токены, готовые к подключению в проект.

## 3. Поиск и экономия контекста агентов

- Вместо скармливания десятков Markdown-файлов в промпт агент вызывает `craft_brief` (получает до ~2–3 KB структурированной выжимки под свою платформу и задачу) или `craft_search` (BM25 по `title × 4`, `tags × 3`, `summary × 2`, `body × 1`, поддерживает русскую и английскую токенизацию + префиксное совпадение корней).
- Полный текст конкретной карточки подтягивается точечно через `craft_get(ids)`.
- При старте нового проекта или редизайна `craft_brief` возвращает перечень подстилей дизайна и прямую инструкцию: предложить пользователю выбрать один из стилей или прислать референсы для разработки нового, соблюдая общие принципы и анти-паттерны.

## 4. Единый анализатор `craft_check` и мягкий хук

Объединяет в одном быстром модуле (работает без внешних зависимостей за <30 мс):
1. **UI / Layout / Anti-Slop (CSS/TSX/JSX/HTML/Vue/Svelte):**
   - кратность отступов сетке `4px/8px` (исключая `0–2px` оптические поправки, `var()`, `calc()`, `clamp()`);
   - запрет одностороннего цветного `border-left` / `border-right` рядом с `border-radius`;
   - `scrollbar-width` / `scrollbar-color` в десктоп/веб-стилях (ломают кастомный `::-webkit-scrollbar` в Chromium/WebView2);
   - системные `<select>`, `<input type="date">`, `<input type="time">` (кроме явно разрешённых);
   - `animation: ... both` / `animation-fill-mode: both|forwards` (предупреждение о возможном layer explosion на списках/сетках);
   - градиентный текст (`background-clip: text` + `transparent`), жёсткие тени `4px 4px 0`, `title="..."` на кнопках.
2. **Живой русский текст (`ru-text`):**
   - канцеляризмы и AI-слоп («осуществить», «данный функционал», «в рамках», «является», «нажмите здесь», «успешно выполнено!», «произошла ошибка!»);
   - типографика UI-строк (прямые кавычки вместо «ёлочек», лишние восклицательные знаки, «пожалуйста», «Вы уверены?» без последствий);
   - упоминания AI/Claude/Anthropic и `Co-Authored-By` в сообщениях коммитов.
3. **Мягкий режим хука (`dist/hook.mjs`):**
   - возвращает понятные подсказки с `id` карточек `Kockers Craft`, не блокируя работу жёстким отказом (кроме очевидных запретов вроде `Co-Authored-By` в коммите).

## 5. GUI-дашборд (единый `dist/app.html` для `craft ui` и MCP App)

- Определяет среду при запуске:
  - если открыт через `craft ui` (`http://127.0.0.1:<port>`) — использует REST API (`/api/data`, `/api/entries`, `/api/styles`, `/api/check`, `/api/git/status`, `/api/git/commit`) с полным CRUD-редактированием, пересборкой индекса на лету и локальным Git-коммитом;
  - если открыт как MCP App внутри Antigravity — использует `window.parent.postMessage` (JSON-RPC MCP App bridge) для вызова `craft_search`, `craft_styles`, `craft_check`, `craft_add_entry` и отображает встроенный дашборд.
- Визуально построен строго по **Kockers Soft Minimal** (тон в тон `ground → cosmic → raised`, мягкие скругления `28/20/pill`, без боковых цветных рамок, кастомный скроллбар, `scrollbar-gutter: stable`, тёмная и светлая тема, клавиша `/` для поиска, тактильный `:active { scale: 0.96/0.98 }`).
- Живые превью:
  - в разделе **Анти-паттерны**: интерактивные карточки «Плохо (AI-slop) vs Хорошо (Craft)» — пользователь глазами видит разницу (уродливый `border-left` на скруглённой карточке, прыгающая кнопка при загрузке, kicker + градиентный текст, тёмный+золото шаблон, системный контрол vs кастомный, `both` vs `backwards`);
  - в разделе **Стили дизайна**: интерактивные живые мини-сцены в каждом стиле (**Kockers Soft Minimal** и **Material 3 Expressive** со spring-анимацией, выразительными формами, split-button, floating toolbar, переключателем темы внутри превью и кликабельными токенами).
