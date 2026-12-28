---
id: recipes/settings-and-accordion
title: Экран настроек — строки с тумблерами, группы и аккордеон
kind: recipe
domain: ui-ux
platforms: [web, desktop, windows-tauri, browser-ext]
severity: medium
tags: [recipe, settings, toggle, setrow, accordion, faq, kockers-soft-minimal]
summary: "Настройки — группы .t-pocket со строками .t-setrow (название, описание в 1–2 строки, тумблер .t-tg справа), применяются сразу; редкие и справочные блоки — .t-accordion на <details name>."
updated: 2026-12-28
---

## Каркас

```html
<section class="t-pocket" aria-labelledby="notify-h">
  <h2 id="notify-h" class="t-field-label">Уведомления</h2>
  <div class="t-setrow">
    <span class="tx"><b>Напоминания</b><span>За неделю до дня рождения</span></span>
    <button type="button" class="t-tg" role="switch" aria-checked="true" aria-label="Напоминания"></button>
  </div>
</section>
<div class="t-accordion">
  <details name="faq" open><summary>Как поделиться списком<i data-icon="chevron"></i></summary><div class="body">Нажми «Поделиться».</div></details>
</div>
<script>Kockers.toggles(document, { onChange: (el, on) => save(el, on) });</script>
```

React: `craft component add toggle accordion` → `<SettingRow label description checked onChange />`, `<Accordion items />`.

## Правила

- Тумблер применяет настройку сразу; ошибка сохранения откатывает тумблер и показывает под строкой `.t-note` с «Повторить».
- Настройка включена, но не работает — та же строка `.t-note` с `data-wait` и кнопкой, которая чинит: «Windows заглушила программу», «Включить».
- Исправные тумблеры серые: `Kockers.quiet()` один раз на страницу.
- Описание строки — что изменится, максимум 2 строки, лучше одна.
- Группа — `.t-pocket` с подписью; внутри поля и кнопки сами берут `cosmic`.
- Недоступная настройка — `disabled` на тумблере и причина в описании.
- Аккордеон — для справки и редких настроек; один открытый пункт за раз (`name` у `details`).
- Опасные действия (удалить аккаунт) — отдельная группа внизу с кнопкой `.t-btn.d` и диалогом.

## Нельзя

- Кнопка «Сохранить» внизу экрана тумблеров.
- Тумблер для действия, которое требует подтверждения.
- Подпись слева в одной колонке, тумблер далеко справа в другой без строки.
- Вложенные аккордеоны и аккордеон из одного пункта.
