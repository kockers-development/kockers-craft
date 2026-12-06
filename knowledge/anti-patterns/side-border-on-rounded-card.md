---
id: anti-patterns/side-border-on-rounded-card
title: Односторонний цветной border на скруглённой карточке
kind: anti-pattern
domain: design
platforms: [all]
severity: critical
tags: [border-left, border-radius, card, anti-slop, status]
summary: "Цветная полоса border-left или border-right на скруглённом блоке выгибается в некрасивые «скобки» на углах — вместо неё используй тональную поверхность и внутренний маркер."
demoId: side-border
ruleId: no-side-border-radius
updated: 2026-12-06
avoid: "Односторонний border-left, border-right, боковой inset-shadow или боковой псевдоэлемент на карточках с border-radius."
instead: "Чистая тональная заливка или полная тонкая рамка по периметру плюс внутренний ведущий бейдж, иконка или точка внутри padding."
---

## Как не надо

```css
.notice-card {
  border-radius: 16px;
  background: var(--surface);
  border-left: 4px solid var(--accent);
}
```

## Как надо

```css
.notice-card {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 16px 20px;
  border-radius: 20px;
  background: var(--raised);
}

.notice-card__dot {
  width: 8px;
  height: 8px;
  margin-top: 6px;
  border-radius: 50%;
  background: var(--accent);
  flex: none;
}
```

## Почему

Когда на скруглённой коробке оставляют только левую или правую границу, браузер рисует срез дуги сходящейся на нет полосой. Сверху и снизу торчат острые рога или «скобки», которые сразу ломают чистоту геометрии и считываются как дешёвый шаблон дашборда.

## Как проверить

- Найди в CSS и стилях компонентов все `border-left`, `border-right`, `border-inline-start`, асимметричные `inset` тени или узкие полоски `::before` рядом с `border-radius`.
- Прогони `craft_check` — правило `no-side-border-radius` подсветит такие места автоматически.
