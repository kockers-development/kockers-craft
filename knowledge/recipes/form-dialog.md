---
id: recipes/form-dialog
title: Диалог-форма редактирования — две колонки и один ряд кнопок
kind: recipe
domain: design
platforms: [web, desktop, windows-tauri, browser-ext]
severity: critical
tags: [recipe, dialog, form, select, dropzone, buttons, kockers-soft-minimal]
summary: "Модальное окно .t-dlg.wide: поля .t-field в сетке .form на две колонки, свой .t-select вместо нативного, аккуратный .t-dropzone и строго один ряд кнопок 40 — опасная слева, «Отмена» и главная справа."
updated: 2026-12-28
---

## Каркас

```html
<div class="t-scrim" id="edit" hidden>
  <div class="t-dlg wide" role="dialog" aria-modal="true" aria-labelledby="edit-title">
    <h2 id="edit-title">Редактировать желание</h2>
    <div class="form">
      <label class="t-field-wrap"><span class="t-field-label">Название</span><span class="t-field"><input></span></label>
      <label class="t-field-wrap"><span class="t-field-label">Цена</span><span class="t-field"><input inputmode="numeric"></span></label>
      <div class="t-field-wrap">…статус: сниппет select…</div>
      <div class="t-field-wrap">…фото: сниппет dropzone…</div>
    </div>
    <div class="btns">
      <button type="button" class="t-btn d">Удалить</button>
      <button type="button" class="t-btn" data-close>Отмена</button>
      <button type="button" class="t-btn">Сохранить</button>
    </div>
  </div>
</div>
```

React: `craft component add dialog field select dropzone button` → `<Dialog wide title actions={…}><DialogForm>…</DialogForm></Dialog>`.

## Правила

- Ширина `wide` (640) для формы из 3+ полей, иначе обычный диалог 440 в одну колонку.
- `.form` сама раскладывает поля в две колонки и сворачивает в одну на узком экране.
- Кнопки — один ряд высотой 40: опасная (`d`) прижата влево, «Отмена» и «Сохранить» — вправо, «Сохранить» последняя.
- «Сохранить» серая, пока сохранять нечего. Появилась правка — поставь на кнопку `data-wait`, и она загорится. Сохранилось — сними.
- `Escape` сначала закрывает раскрытый список, потом диалог; `Enter` в поле — главное действие.
- Удаление из формы закрывает диалог и показывает тост с «Вернуть», а не второй диалог подтверждения.
- Ошибка поля — `.t-field.err` и текст под полем; кнопку «Сохранить» не блокировать молча.

## Нельзя

- Нативный `<select>`, `<input type="date">` и системный файловый инпут на виду.
- Кнопки в два ряда, кнопки на всю ширину и кнопки разной высоты.
- Огромная зона загрузки на полдиалога: `.t-dropzone` по высоте как два поля.
- Заголовок диалога с точкой и подзаголовок, повторяющий заголовок.
