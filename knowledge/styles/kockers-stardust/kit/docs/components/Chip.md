# Чип

Капсула 28: метка, статус или снимаемый фильтр.

```html
<span class="t-chip">Август <b>48</b></span>
<span class="t-chip ac">Новый</span>
<span class="t-chip x">Залив<button type="button" aria-label="Убрать фильтр «Залив»"><i data-icon="x" data-size="12"></i></button></span>
```

- Обычный чип — `raised` и `dim`, число внутри `<b>` — `fg`.
- `ac` — акцентный статус на `--accent-soft` с текстом `--accent-text`; не заменяй его чистым `--accent`.
- Один акцентный чип на строку или карточку.
- Мелкий чип 22 — `s22`.
- Цвета `dust-*` в чипы не переноси: они только для графиков из точек.
