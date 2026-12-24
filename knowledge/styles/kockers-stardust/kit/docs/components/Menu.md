# Меню

Список действий `surface` `radius-20`, пункты 36 с радиусом 16.

```html
<div class="t-menu" role="menu">
  <button type="button" role="menuitem"><i data-icon="copy" data-size="14"></i>Копировать<span class="kb">Ctrl C</span></button>
  <hr>
  <button type="button" role="menuitem" class="dg"><i data-icon="trash" data-size="14"></i>Удалить снимок</button>
</div>
```

- Показ и скрытие — `Kockers.show(menu, "menu")` и `Kockers.hide(menu, "menu")`.
- Позицию, закрытие по клику мимо, `Escape` и стрелки пишешь сам.
- Опасный пункт — `dg`, последним под линией.
- Наведение — `hover-strong`, тень `ring` и `sh-pop`.
- Точек в меню нет.
