# Спецификация: Агентский интерфейс (`agent-interface`)

## Требования

### Требование: MCP-сервер и MCP App
Сервер `dist/server.mjs` запускается через `stdio` без `node_modules` и предоставляет инструменты:
- `craft_search` — полнотекстовый BM25-поиск с фильтрами `kind`, `domain`, `platform`, `severity`, `tag`, `limit`;
- `craft_get` — получение полного содержимого одной или нескольких карточек по `id`;
- `craft_brief` — компактная выжимка под `platforms` и `taskType` с обязательным блоком выбора подстиля дизайна для `new-app` / `redesign`;
- `craft_styles` — список доступных подстилей дизайна или подробный гайд + токены выбранного стиля;
- `craft_check` — проверка фрагмента кода/текста/файлов по правилам UI, Anti-Slop, WebView2 и `ru-text`;
- `craft_add_entry` — добавление или обновление карточки знания в `knowledge/` с пересборкой индекса;
- `open_kockers_craft` — открытие интерактивного MCP App (`ui://kockers-craft/app.html`).

#### Сценарий: Бриф при старте нового приложения
- **КОГДА** агент вызывает `craft_brief({ platforms: ["windows-tauri"], taskType: "new-app" })`
- **ТОГДА** ответ содержит компактный список критичных правил `windows-tauri`, ключевые анти-паттерны против AI-slop, принципы дизайна и каталог подстилей (`Kockers Soft Minimal`, `Material 3 Expressive`, либо разработка нового стиля по референсам).

### Требование: Универсальный CLI `craft`
CLI `dist/cli.mjs` поддерживает команды `search`, `get`, `brief`, `style`, `check`, `add`, `validate`, `ui`, `sync-adapters` с поддержкой `--json` для любого агента, не использующего MCP.

### Требование: Мягкий хук PreInvocation
Хук `dist/hook.mjs` проверяет изменяемые UI-файлы, русские UI-строки и сообщения коммитов. При обнаружении проблем возвращает лаконичную подсказку с `id` карточек `Kockers Craft`, не блокируя легитимную правку.

### Требование: Кросс-агентные адаптеры и совместимость с `kockers-updater`
Репозиторий содержит `plugin.json`, `mcp_config.json`, `hooks.json`, `skills/kockers-craft/SKILL.md`, `scripts/install.ps1` и `scripts/install.sh`, а собранные файлы лежат в `dist/`.
