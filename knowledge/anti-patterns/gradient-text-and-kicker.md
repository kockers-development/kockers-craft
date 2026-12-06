---
id: anti-patterns/gradient-text-and-kicker
title: Градиентный текст и kicker-подпись над заголовком
kind: anti-pattern
domain: design
platforms: [all]
severity: high
tags: [typography, gradient-text, kicker, eyebrow, anti-slop]
summary: "Радужный или переливающийся текст через background-clip: text и мелкая надпись капсом над заголовком засоряют иерархию — выделяй смысл весом, размером и ясной формулировкой самого заголовка."
demoId: kicker-gradient
ruleId: no-gradient-text
updated: 2026-12-06
avoid: "Вешать background-clip: text с color: transparent и добавлять над заголовком капсовый kicker/eyebrow-ярлык или порядковые номера 01 / 02 / 03."
instead: "Держать акцент контрастом веса и масштаба (например, светлый 300 + жирный 700 на ключевом слове) и позволять заголовку говорить самостоятельно."
---

## Как не надо

```html
<span class="kicker">НОВЫЕ ВОЗМОЖНОСТИ</span>
<h1 class="hero-gradient">Управляй задачами быстрее</h1>
```

```css
.hero-gradient {
  background: linear-gradient(90deg, #60a5fa, #c084fc);
  -webkit-background-clip: text;
  color: transparent;
}
```

## Как надо

```html
<h1 class="screen-title">Управляй задачами <b>быстрее</b></h1>
```

```css
.screen-title {
  margin: 0;
  font-size: 42px;
  font-weight: 300;
  line-height: 1.06;
  letter-spacing: -0.02em;
  text-wrap: balance;
  color: var(--fg);
}

.screen-title b {
  font-weight: 700;
}
```

## Почему

Мелкий серый или цветной капс над заголовком («01 · ОБЗОР», «РЕШЕНИЯ ДЛЯ БИЗНЕСА») почти никогда не несёт новой информации — он лишь добавляет визуальный шум перед главным сообщением. Градиент на тексте снижает читаемость на мелких дисплеях, ломает антиалиасинг в WebView и выдаёт шаблонный приём ради «праздничности».

## Как проверить

- Удали все строки капсом над заголовками и проверь, потерялся ли хоть один смысл на экране — если не потерялся, строкам там не место.
- Проверь CSS через `craft_check` (`no-gradient-text`) на наличие `background-clip: text` в сочетании с `transparent`.
