# Таблица

Строки 40 с зазором 2 и колонками на `surface`.

```html
<table class="t-table">
  <thead><tr><th aria-sort="ascending"><button type="button">Альбом<i data-icon="chevron"></i></button></th><th class="num">Снимков</th></tr></thead>
  <tbody><tr aria-selected="true"><td class="trunc">Залив</td><td class="num">48</td></tr></tbody>
</table>
```

- Числа — `num`, второстепенное — `dim`, длинный текст — `trunc`.
- Углы строки `radius-12`, наведение `hover`, выбранная — `hover-strong` и 700.
- Шапка липкая на фоне `surface`, поэтому ставь таблицу в карточку или `t-scrollbox`.
- Порядок строк меняет твой код: разметка только показывает `aria-sort`.
- Пустой список — `t-empty` вместо таблицы. Зебры, сетки и точек в строках нет.
