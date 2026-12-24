# Диалог

Окно `surface` `radius-28` шириной 440: вопрос, объект действия и кнопки.

```html
<dialog class="t-dlg" aria-labelledby="del-title">
  <h2 id="del-title">Удалить альбом «Залив»?</h2>
  <p>48 снимков исчезнут из архива</p>
  <div class="btns"><button type="button" class="t-btn" data-close>Отмена</button><button type="button" class="t-btn d">Удалить</button></div>
</dialog>
```

- `const d = Kockers.dialog(el, { onConfirm, onCancel }); d.open()`. Кнопкам обработчики назначаешь сам.
- `Escape` и клик по подложке отменяют; `beforeClose: () => false` бережёт несохранённое.
- Объект действия — карман `.obj`; форма — `t-dlg wide` (640) и `.form`.
- Главная кнопка последней; опасная рядом с ней, а в форме — прижата влево первой.
- Удаляешь снимки — покажи их миниатюрами: `.thumbs` с картинками 64 × 64, до пяти ячеек. Если снимков больше, последняя ячейка — `<span>+7</span>`. В React — `DialogThumbs`.
- Точек в диалоге нет.
