# Акценты

Kockers — общий язык; каждый продукт подписывается одним своим акцентом. Им загорается только то, что ждёт человека (`law.md`). Акценты заметно отличаются друг от друга, по умолчанию акцента нет — инверсия `fg` / `ground`.

| Токен | Тёмная / ink | Светлая / ink |
|---|---|---|
| `acc-amber` | #ffa24c / #2b1300 | #b1550b / #ffffff |
| `acc-sand` | #bfa387 / #141416 | #816345 / #ffffff |
| `acc-cobalt` | #3d8bff / #141416 | #0062d6 / #ffffff |
| `acc-gold` | #f7b500 / #2e2400 | #8a6400 / #ffffff |

Старые имена `acc-echo`, `acc-markdown`, `acc-horizon`, `acc-buffer` работают как алиасы. В новом коде их не используй.

## Как продукт подключает акцент

```css
:root, [data-theme="dark"] { --accent: var(--acc-amber); --accent-ink: var(--acc-amber-ink); }
[data-theme="light"] { --accent: var(--acc-amber); --accent-ink: var(--acc-amber-ink); }
```

Ждущая кнопка (`data-wait`) берёт `--accent` сама. Акцента у продукта нет — она становится инверсией `fg`.

На прежних экранах с `t-btn p` главную кнопку красит акцентом `<html data-primary="accent">` (или вручную `--p-bg: var(--accent); --p-ink: var(--accent-ink);`).

## Контраст

Все пары держат 4,5:1 к `ground` и между акцентом и его ink в обеих темах. Свой цвет пересчитывай по OKLCH: тот же тон, светлота подобрана под 4,5:1, ink — по светлоте.
