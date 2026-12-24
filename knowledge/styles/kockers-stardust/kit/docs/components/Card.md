# Карточка

Главный блок экрана: `surface`, `radius-28`, отступ `space-24`, без тени.

```html
<div class="t-grid">
  <section class="t-card">
    <h3>Копия готова</h3>
    <p>180 снимков уже в облаке</p>
    <div class="ft"><button type="button" class="t-btn p">Открыть архив</button></div>
  </section>
</div>
```

- Внутри — карман `t-pocket` (`raised`, `radius-20`) или плитка `t-tile` (`raised`, `radius-16`).
- В кармане поле и вторичная кнопка сами берут `surface`.
- Между карточками `space-8`; разделяет тон, а не рамка или тень.
- Главная кнопка — `t-btn p` цвета `accent`, одна на карточку.
- Цветных полос и свечения нет; в спокойной карточке нет и точек.
