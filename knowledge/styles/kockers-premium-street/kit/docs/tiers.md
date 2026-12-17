# Темы рангов (`[data-tier]`)

Стиль включает 7 адаптивных тем рангов в светлом (`data-theme="light"`) и тёмном (`data-theme="dark"`) режимах. Все значения сгенерированы из `tokens.json` в `kit/tokens.css`.

## Как переключать

- На всей странице: `Kockers.tier.set("gold")` или `document.documentElement.dataset.tier = "gold"`.
- По числовой оценке (шкала 1–25): `Kockers.tier.set(Kockers.tier.fromScore(23.5))` → `"diamond"`.
- Локально на одной карточке: `<article class="t-card deck" data-tier="diamond">...</article>`.

## Шкала рангов

| Идентификатор | Ранг | Диапазон | Light акцент | Dark акцент |
| :--- | :--- | :--- | :--- | :--- |
| `unrated` | Без оценки | — | `#32E05B` | `#3DF066` |
| `dirt` | T-06 Dirt | `1.00–5.99` | `#B89574` | `#C4A07E` |
| `bronze` | T-05 Bronze | `6.00–10.99` | `#D9945E` | `#E09B64` |
| `silver` | T-04 Silver | `11.00–15.49` | `#A8BDD6` | `#A8BDD6` |
| `gold` | T-03 Gold | `15.50–19.49` | `#F0C63D` | `#F0C63D` |
| `platinum` | T-02 Platinum | `19.50–22.99` | `#7EB0EA` | `#7EB0EA` |
| `diamond` | T-01 Diamond | `23.00–25.00` | `#5AEAE2` | `#5AEAE2` |
