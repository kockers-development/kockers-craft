# Checkbox

Флажок 20 и радио 16 — выбор нескольких или одного варианта в списке; вся строка нажимается.

**Разметка.** `<label class="t-choice"><input type="checkbox"><span class="t-ck"><i data-icon="check"></i></span>Подпись</label>`, для радио — `type="radio"` и `<span class="t-rd">`. Поле настоящее, поэтому форма и клавиатура работают сами. Прежняя запись `<button class="t-choice" role="checkbox|radio" aria-checked>` тоже поддерживается. React: `<Checkbox>`, `<Radio>`.

- Флажок вкл — заливка `--mark` и галка `--mark-ink`, галка рисуется от короткого конца; выкл — кольцо 1,5 `dim`, `radius-6`.
- Радио вкл — кольцо толщиной 5, цвет `--mark`. С `Kockers.quiet()` оба серые.
- Для мгновенно применяемой настройки — тумблер, не флажок.
- В карточках с действиями справа (кнопка 32/40 px) держи `.t-ck` и заголовок в одном `align-items: center` ряду, а не снаружи с фиксированным `margin-top` (`craft audit` → `dom-choice-align`).
