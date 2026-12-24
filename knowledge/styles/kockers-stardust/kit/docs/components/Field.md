# Поле ввода

Мягкий прямоугольник `radius-20` высотой 44 на `raised`, внутри кармана — на `surface`.

```html
<label class="t-field-wrap">
  <span class="t-field-label">Название альбома</span>
  <span class="t-field"><input placeholder="Например, Залив"></span>
</label>
```

- Многострочное — `t-field area` с `<textarea>`: тот же радиус, высота от 96.
- Подпись живёт над полем, в плейсхолдере — пример без «Введи…».
- Фокус — кольцо `ring-field` цвета `fg`, своего outline у поля нет.
- Ошибка — класс `err`, `aria-invalid="true"` и `t-field-msg err` под полем с причиной и выходом.
- Кнопка-иконка в конце поля — `t-btn ib s32`, правый отступ сам становится `space-6`.
- Поле тихое: точек в нём и вокруг него нет.
