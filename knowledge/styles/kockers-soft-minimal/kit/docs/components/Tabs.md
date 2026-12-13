# Tabs

Вкладки — тот же сегмент `t-seg`, но с ролями вкладок. Отдельного стиля вкладок нет.

**Разметка.** `<div class="t-seg" role="tablist">` → `<button type="button" role="tab" aria-selected="true" aria-controls="p1">Обзор</button>`; панель — `<div role="tabpanel" id="p1">`. Подключение: `Kockers.tabs(list, { onChange })`.

- Клавиатура: `ArrowLeft` / `ArrowRight`, `Home` / `End`; фокус ходит только по выбранной вкладке.
- Выбранная — `cosmic`, 700, `sh-press`; остальные — `dim`.
- Сегмент без панелей (фильтр, переключатель вида) — `aria-pressed` вместо `role="tab"`.
- Нельзя: подчёркнутые вкладки, вкладки разной высоты, перенос подписи.
