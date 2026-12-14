# Select

Выпадающий список вместо нативного `<select>`: капсула поля 44 на `raised` и меню `t-menu` под ней. Системное окно ОС не появляется.

**Разметка.** `<div class="t-select">` → `<button type="button" class="t-field"><span class="val ph">Выбери</span><i data-icon="chevron"></i></button>` и `<div class="t-menu" role="listbox" hidden>` с пунктами `<button type="button" role="option" data-value="a">Текст</button>`. Выбранный пункт — `aria-selected="true"`, недоступный — `aria-disabled="true"`. Подключение: `Kockers.select(box, { onChange })`. Для формы положи внутрь `<input type="hidden" name="...">`: выбор пишется в него (с событием `change`), стартовое значение берётся из него, `form.reset()` возвращает выбор к стартовому, `api.set("")` или `api.clear()` сбрасывает к плейсхолдеру.

- Клавиатура: `ArrowDown` / `ArrowUp` открывают и двигают выделение, `Home` / `End`, `Enter` и `Space` выбирают, `Escape` закрывает, `Tab` закрывает и уводит фокус.
- Меню на ширину поля, до 280 в высоту со своим скроллбаром. Если снизу нет места, открывается вверх (`t-select up`).
- Выбранный пункт — 700 и галочка справа. Плейсхолдер — `dim` 400.
- В диалоге `Escape` сначала закрывает список, а не диалог.
- Нельзя: нативный `<select>`, `input[type=date|time]`, синяя подсветка ОС.
