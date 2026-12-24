# Снимок

Плитка снимка, которую можно выбрать. Выбранный снимок превращается в растр: те же цвета, но точками.

```html
<div class="t-shots">
  <button type="button" class="t-shot" aria-pressed="true" aria-label="Закат, 14 августа">
    <img src="photo.jpg" alt=""><kockers-dust kind="raster"></kockers-dust>
    <span class="mark"><i data-icon="check" data-size="14"></i></span>
  </button>
</div>
```

- Выбор — `aria-pressed`, его переключает твой код. Точки сами читают состояние и цвета снимка.
- Галочка в углу обязательна: по одному растру выбор не всегда заметен.
- Снимок с чужого домена без CORS остаётся обычным и получает рамку цвета `accent`.
- Удаление: диалог с миниатюрами `.thumbs`, затем `Kockers.dust.scatter`, тост «Вернуть» и `Kockers.dust.gather`. Вся цепочка собрана в `html/shot.html`.
- Растр только для выбора. Для загрузки, наведения и украшения его не бери.
