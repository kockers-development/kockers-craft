# Скроллбар

Свой тонкий скроллбар внутри скруглённого блока.

```html
<div class="t-scrollbox" style="max-height: 360px">
  <div class="t-scroll">Список копий</div>
</div>
```

- `t-scrollbox` — `surface`, `radius-28`, поле `space-4`; прокручивается только `t-scroll`.
- Высоту задаёшь на `t-scrollbox`.
- Ширина `size-scrollbar`, бегунок `hover-strong`, дорожка прозрачная и отступает на `--scroll-inset`.
- Не ставь `overflow: auto` на саму карточку: бегунок ляжет на скругление.
