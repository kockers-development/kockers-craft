# Table

Таблица — тот же список строк-капсул 40 с зазором 2, но с колонками. Ставится на `cosmic` (карточка или `t-scrollbox`).

**Разметка.** `<table class="t-table">` с `<thead>` и `<tbody>`. Числа — `class="num"` (вправо, `tabular-nums`), второстепенное — `class="dim"`, длинный текст — `class="trunc"` (многоточие). Сортировка — `<th aria-sort="ascending"><button type="button">Цена<i data-icon="chevron"></i></button></th>`.

- Шапка липкая (`z-sticky`) на фоне `cosmic`; при прокрутке строки под ней не просвечивают.
- Наведение — `hover`, выбранная строка — `aria-selected="true"`: `hover-strong` и 700.
- Пустая таблица — `t-empty` вместо строк.
- Нельзя: сетка рамок, зебра, строки разной высоты.
