# Шторка

Боковой лист `surface` `radius-28` для деталей и настроек, шириной до 420.

```html
<aside class="t-sheet" role="dialog" aria-label="О снимке" hidden>
  <div class="hd"><h2>О снимке</h2><button type="button" class="t-btn g ib" aria-label="Закрыть"><i data-icon="x"></i></button></div>
  <p>Залив, 14 августа, 19:42</p>
</aside>
```

- Открывай `Kockers.show(sheet, "sheet")`, закрывай `Kockers.hide(sheet, "sheet")`.
- В HTML кнопку закрытия, `Escape` и возврат фокуса добавляешь сам; в React это делает `Sheet`.
- Уже 600 px лист выезжает снизу и занимает всю ширину.
- Для вопроса «да или нет» бери диалог.
