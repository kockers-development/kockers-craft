ru-text: ты

# Kockers Craft

Единый справочник инженерных практик, принципов дизайна, подстилей, анти-паттернов против AI-slop и правил русского текста организации `kockers-development`.

## Архитектура

- `knowledge/` — единственный источник правды (Markdown-карточки с YAML frontmatter, стили в `knowledge/styles/`, рецепты экранов в `knowledge/recipes/` и общий реестр проектов организации в `knowledge/projects.json`).
- `knowledge/styles/<id>/` — `style.json`, `GUIDE.md`, `tokens.json` и `kit/`: копируемые компоненты с `registry.json`. Стеки `html`, `react` и `android-compose` есть не у каждого стиля, сверяйся с `registry.json`.
- В `style.json` поля `law`, `boundary`, `signature` и `coverTone` описывают идею стиля, `status: "draft"` помечает черновик: снимает его только владелец. Рядом лежат `cover.webp` (обложка тома 1200×1500) и `book/` — живая книга стиля, `craft ui` отдаёт её по адресу `/books/<id>/`, а кит внутри неё — по `/books/<id>/kit/`.
- `src/` — ядро на TypeScript (парсер и валидатор базы, BM25-поиск, движок `craft_check`, DOM-аудитор `craft_audit`, установка китов, реестр проектов `projects.ts`, MCP-сервер + MCP App, CLI `craft`, локальный HTTP-сервер дашборда, PreInvocation-хук).
- `ui/` — фронтенд GUI-дашборда (собирается в самодостаточный `dist/app.html` для `craft ui` и MCP App).
- `dist/` — собранные самодостаточные бандлы (`server.mjs`, `cli.mjs`, `hook.mjs`, `app.html`, `index.json`), коммитятся в репозиторий, чтобы плагин работал без `node_modules` через `kockers-updater`.

## Команды

- `pnpm run build` — валидация `knowledge/`, сборка индекса, бандлов `server.mjs`, `cli.mjs`, `hook.mjs`, `app.html`.
- `pnpm run typecheck` — `tsc` по двум конфигам: `tsconfig.json` (ядро) и `tsconfig.kit.json` (React-киты).
- `pnpm test` — юнит- и интеграционные тесты (Node test runner + `tsx`).
- `pnpm run check` — `typecheck` → `build` → `test`.
- `pnpm run ui` — запуск локального GUI-дашборда с редактированием.
- `pnpm dev` — дашборд на `:4177` с оверлеем Agentation и сервером заметок на `:4747`; недостающие `dist/` и оверлей собирает сам.
- `node scripts/image-queue.mjs <папка images>` — очередь картинок на `:4190`: копирует промпт с эталоном, забирает скачанные кадры из «Загрузок» и сама раскладывает по именам из `PROMPTS.md`.
- `node dist/cli.mjs validate` — проверка базы; `check <файлы>` и `audit <url|file.html>` — чекер и аудит страницы.

## Правила

- Комментарии в коде не писать (кроме `TODO`).
- Новый стиль — брендбук с одним законом, порядок работы в `knowledge/checklists/new-style-brandbook.md`. Картинки и 3D разрешены любому стилю и проекту: агент пишет промпты в `images/PROMPTS.md`, пользователь генерирует и складывает файлы в папку стиля, точные сцены рендерятся в Blender.
- Никаких личных данных, секретов, IP и приватных путей в `knowledge/` — репозиторий публичный.
- Никаких упоминаний Claude, Anthropic или AI в коммитах и релизах.
- После изменений, которые должны дойти до пользователей через `kockers-updater`, поднимать версию в `package.json` и `plugin.json`, пересобирать `dist/`, пушить `main` и создавать GitHub Release `vX.Y.Z`.

## Словарь терминов и тон

- **Обращение:** на «ты», без рода от первого лица («вручную», не «сам»).
- **карточка** — запись в `knowledge/` (не «статья», «документ» или «топик»).
- **стиль** — оформление из `knowledge/styles/` (не смешивай в интерфейсе с «темой» или «подстилем»).
- **чеклист** — слитно, без дефиса (не «чек-лист»).
- **анти-паттерн** — через дефис (не «антипаттерн»).
- **живой чекер** — проверка кода, текстов и коммитов во вкладке проверок и через `craft_check` (не «Playground-чекер»).

## Комментарии Agentation (локальный GUI)

- Сборка dev-оверлея (вне `dist/`, лежит в `.tmp/`): `node scripts/build.mjs agentation`.
- Быстрый запуск всего вместе — `pnpm dev`. По отдельности: `node dist/cli.mjs ui --port 4177 --agentation` + сервер синхронизации `node node_modules/agentation-mcp/dist/cli.js server --port 4747`.
- Когда пользователь пишет «посмотри комментарии / заметки agentation»:
  1. Прочитай все необработанные комментарии: `node scripts/agentation-notes.mjs list`.
  2. По каждому комментарию внеси исправление, пересобери `dist/app.html` (`node scripts/build.mjs ui`), перезапусти `http://127.0.0.1:4177` и проверь результат.
  3. После отработки закрой и очисти отработанный комментарий: `node scripts/agentation-notes.mjs resolve <id> "Кратко, что исправлено" --delete` (или удали все закрытые через `node scripts/agentation-notes.mjs clear-resolved`).
