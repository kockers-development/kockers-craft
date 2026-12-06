# Задачи реализации: Kockers Craft v1

## Фаза 1: Каркас проекта, парсер, валидатор и поиск
- [x] 1.1 Создать `package.json`, `tsconfig.json`, `plugin.json`, `mcp_config.json`, `hooks.json` и установить dev-зависимости (`esbuild`, `tsx`, `typescript`, `@modelcontextprotocol/sdk`, `@types/node`).
- [x] 1.2 Реализовать ядро `src/core/`: `types.ts`, `frontmatter.ts`, `loader.ts` (с санитайзером/проверкой секретов), `search.ts` (BM25 + фасеты), `brief.ts`, `writer.ts`.
- [x] 1.3 Реализовать единый анализатор `src/core/checker.ts` (UI/M3 + Anti-AI-Slop + WebView2/165FPS + `ru-text` + проверка коммитов).

## Фаза 2: Наполнение базы знаний (`knowledge/`)
- [x] 2.1 Наполнить `knowledge/principles/` (8 принципов Kockers, иерархия, контраст, типографика, движение, «глазами новичка», честные состояния).
- [x] 2.2 Наполнить `knowledge/anti-patterns/` (14+ карточек против AI-slop и частых багов с парами «Как не надо / Как надо» и `demoId`).
- [x] 2.3 Наполнить `knowledge/platforms/`:
  - `desktop-tauri/` (21 правило `/besit` сгруппированно + 165 FPS прокрутка/виртуализация + Tauri/Rust/WebView2 боевые находки);
  - `android-compose/` (Compose, 48dp, LineHeightStyle, скролл, поверхности, Baseline Profile, WorkManager);
  - `web-fullstack/` (Tailwind 4 `@layer base`, `text-box: trim-both`, `content-visibility`, SQLite, Cloudflare);
  - `browser-extensions/` (MV3, storage sharding/debounce, изоляция CSS, подпись Firefox);
  - `ru-text/` (правила живого русского, типографика, ошибки и пустые состояния);
  - `engineering-qa/` (живая проверка CDP, честные тесты, гигиена Git и кэшей).
- [x] 2.4 Наполнить `knowledge/checklists/` (сводные чеклисты запуска и сдачи по платформам).
- [x] 2.5 Наполнить `knowledge/styles/`:
  - `kockers-soft-minimal/` (`style.json`, `GUIDE.md`, `tokens.json`, `tokens.css` из `Kockers DS`);
  - `material-3-expressive/` (`style.json`, `GUIDE.md`, `tokens.json`, `tokens.css` по свежей спецификации Google M3E).

## Фаза 3: Агентский слой (MCP, CLI, хук, скиллы, скрипты установки)
- [x] 3.1 Реализовать `src/server.ts` (MCP-сервер + MCP App ресурс `ui://kockers-craft/app.html`).
- [x] 3.2 Реализовать `src/cli.ts` (`search`, `get`, `brief`, `style`, `check`, `add`, `validate`, `ui`, `sync-adapters`).
- [x] 3.3 Реализовать `src/ui-server.ts` (локальный HTTP-сервер `127.0.0.1` с REST API редактирования, пересборкой индекса и Git Sync).
- [x] 3.4 Реализовать `src/hook.ts` (мягкий PreInvocation-хук) и кросс-агентный `skills/kockers-craft/SKILL.md`.
- [x] 3.5 Написать `scripts/build.mjs`, `scripts/install.ps1`, `scripts/install.sh` и `README.md`.

## Фаза 4: GUI-дашборд (`ui/` → `dist/app.html`)
- [x] 4.1 Сверстать `ui/styles.css` и `ui/index.html` в стиле Kockers Soft Minimal (тёмная и светлая темы, адаптив, кастомный скроллбар, `data-keys`).
- [x] 4.2 Реализовать `ui/demos.ts` — живые интерактивные before/after превью анти-паттернов и живые мини-сцены подстилей (`Kockers Soft Minimal`, `Material 3 Expressive` со spring-физикой).
- [x] 4.3 Реализовать `ui/render.ts` и `ui/main.ts` — Каталог + поиск `/`, Галерея анти-паттернов, Галерея стилей + создание стиля, Чеклисты + Playground-чекер, Модальный/шторковый редактор записей и панель Git Sync.

## Фаза 5: Тесты, визуальная проверка, публикация и чистка рудиментов
- [x] 5.1 Написать автотесты (`tests/`): парсер, валидатор, BM25-поиск, бриф, чекер, writer, MCP-сервер, HTTP API.
- [x] 5.2 Прогнать `pnpm run check`, проверить локальный `craft ui` в браузере (1920×1080, обе темы, все вкладки, создание/редактирование карточки, 0 консольных ошибок) + ревью `adversary` и `ru-editor`.
- [x] 5.3 Закоммитить, запушить `kockers-development/kockers-craft`, выпустить релиз `v1.0.0` и подключить у владельца (`kockers-updater` / локальная установка).
- [ ] 5.4 После подтверждения владельца удалить старые рудименты (`material-guard`, `ru-text-guard`, дубли скиллов и `Kockers DS`).
