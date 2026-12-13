---
id: recipes/custom-select-and-filters
title: Панель фильтров — сегмент, свой список и поиск без нативных пикеров
kind: recipe
domain: ui-ux
platforms: [web, desktop, windows-tauri, browser-ext]
severity: high
tags: [recipe, filters, toolbar, select, segment, search, kockers-soft-minimal]
summary: "Тулбар .t-toolbar над списком: поиск .t-field первым, сегмент .t-seg для 2–5 взаимоисключающих видов, .t-select для длинных списков и сортировки; всё высотой 44/40, без нативных select."
updated: 2026-12-13
---

## Каркас

```html
<div class="t-toolbar">
  <label class="t-field"><i data-icon="search"></i><input type="search" placeholder="Найти желание" aria-label="Поиск"></label>
  <div class="t-seg" role="tablist" aria-label="Статус">
    <button type="button" role="tab" aria-selected="true"><span class="lbl" data-text="Все">Все</span></button>
    <button type="button" role="tab" aria-selected="false"><span class="lbl" data-text="Хочу">Хочу</span></button>
  </div>
  <span class="sp"></span>
  <div class="t-select" data-k-select>…сниппет select: сортировка…</div>
</div>
<script>
  document.querySelectorAll("[data-k-select]").forEach((el) => Kockers.select(el));
  document.querySelectorAll(".t-toolbar .t-seg").forEach((el) => Kockers.tabs(el));
</script>
```

React: `craft component add select tabs field` → `<Segment>`, `<Select>`, `<Field>` внутри `<div className="t-toolbar">`.

## Правила

- Порядок: поиск → вид (сегмент) → разделитель `.sp` → сортировка и прочие списки справа.
- Сегмент — для 2–5 коротких вариантов, видимых сразу; больше или длинные подписи — `.t-select`.
- Ширина сегмента не меняется при переключении: подписи в `.lbl` с `data-text` (React и `Kockers.tabs` делают это сами).
- Поиск фильтрует на лету с задержкой 150–250 мс; пустой результат — `.t-empty` с «Сбросить фильтры».
- Активные фильтры видны: чипы с крестиком `.t-chip.x` под тулбаром, если их больше одного.
- На узком экране тулбар переносится по строкам, поиск занимает первую строку целиком.

## Нельзя

- Нативный `<select>` и системные пикеры дат — см. `anti-patterns/native-scrollbar-and-pickers`.
- Кнопка «Применить» для фильтров, которые можно применить сразу.
- Фильтры в боковой колонке при 2–3 параметрах.
- Поле поиска шире половины тулбара и висящее отдельной строкой.
