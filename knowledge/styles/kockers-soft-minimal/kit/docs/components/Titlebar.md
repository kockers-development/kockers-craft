# Titlebar

Тайтлбар 48 без родной рамки окна: знак 16, название 14/700, круглые кнопки окна справа.

**Разметка.** `<header class="t-titlebar">` (зона перетаскивания `-webkit-app-region: drag`; в Tauri — `data-tauri-drag-region`): `<img class="mark">`, `<span class="name">`, `<span class="sp">`, `<div class="t-win">` с кнопками `minus`, `square` (14), `close`.

- Кнопки окна — круги `size-sm` 32, иконки stroke 1,25, наведение `raised`.
- «Закрыть» при наведении — `--danger-soft` (danger 15 %) и `danger`.
- Знак в тайтлбаре — mark-small продукта.
