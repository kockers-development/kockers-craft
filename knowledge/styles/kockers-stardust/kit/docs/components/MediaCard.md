# Карточка со снимком

`t-card media`: отступ 8, обложка `radius-20`, под ней название и действие.

```html
<article class="t-card media">
  <div class="ph"><img src="bay.jpg" alt=""></div>
  <div class="bd"><h3>Залив</h3><p>Август, вечерняя съёмка</p><div class="chips"><span class="t-chip ac">Новый</span></div></div>
  <div class="ft"><b class="num">48 снимков</b><button type="button" class="t-btn s32">Открыть</button></div>
</article>
```

- Обложка 4:3 с `object-fit: cover`; карточки стоят в `t-grid`.
- Название и описание — не больше двух строк.
- Тон из снимка по желанию: `Kockers.photoTint(card, img)` или `tint` у `MediaCard` в React.
- Выбор показывай чипом или кнопкой, а не заливкой карточки акцентом.
- Удаление снимка: `Kockers.dust.scatter(el)` и тост с «Вернуть».
