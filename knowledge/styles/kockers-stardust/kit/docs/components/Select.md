# Выпадающий список

Замена нативному `<select>`: поле `radius-20` и меню `t-menu` под ним.

```html
<div class="t-select">
  <input type="hidden" name="album">
  <button type="button" class="t-field"><span class="val ph">Все альбомы</span><i data-icon="chevron"></i></button>
  <div class="t-menu" role="listbox" hidden>
    <button type="button" role="option" data-value="bay">Залив</button>
  </div>
</div>
```

- Подключение — `Kockers.select(box, { onChange })`; выбор пишется в скрытый `input`, `form.reset()` возвращает стартовый.
- Клавиши: стрелки, `Home`, `End`, `Enter`, `Space`, `Escape`, `Tab`.
- Меню по ширине поля, до 280 в высоту; если снизу тесно, открывается вверх.
- Выбранный пункт — `aria-selected="true"`: вес 700 и галочка. Недоступный — `aria-disabled="true"`.
- Подпись над списком — `t-field-label` в обёртке `t-field-wrap`.
