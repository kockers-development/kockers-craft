---
id: android-compose/compose-pill-centering
title: Вертикальное центрирование текста в пилюлях и чипах Jetpack Compose
kind: rule
domain: ui-ux
platforms: [android-compose]
severity: high
tags: [compose, android, typography, line-height-style, pills, chips, optical-alignment]
summary: "Кастомный шрифт и встроенные font padding прижимают текст в чипе к верхнему краю — используй общий компонент с Box(contentAlignment = Alignment.Center) и LineHeightStyle(Center, Trim.Both)."
updated: 2026-12-06
---

## Суть

Когда в Jetpack Compose пилюля или чип собирается как голый `Text` с `heightIn(min = ...)` и вертикальными отступами, асимметричные метрики шрифта (или стандартный `includeFontPadding`) прижимают подпись вверх. Визуально центр заглавных букв оказывается заметно выше середины капсулы.

## Решение

- **Общий переиспользуемый компонент пилюли:** не собирай чипы по месту через `Text` + `padding`. Оборачивай подпись в `Box` с фиксированной или минимальной высотой и `contentAlignment = Alignment.Center`.
- **Жёсткая обрезка вертикальных полей шрифта:** задай в стиле текста:

```kotlin
val pillTextStyle = MaterialTheme.typography.labelMedium.copy(
    platformStyle = PlatformTextStyle(includeFontPadding = false),
    lineHeightStyle = LineHeightStyle(
        alignment = LineHeightStyle.Alignment.Center,
        trim = LineHeightStyle.Trim.Both,
    ),
)
```

- **Компоновка чипа с иконкой:** располагай иконку и `Text` внутри `Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp))`, вложенного в центрированный `Box` нужной высоты (например, `28.dp` или `32.dp`).
- **Масштаб нажатия перед фоном:** если на пилюлю или кнопку вешается модификатор тактильного сжатия (`graphicsLayer { scaleX = s; scaleY = s }`), ставь его в цепочке `Modifier` **до** `clip(...)` и `background(...)`, иначе сжимается только внутренний текст, а подложка остаётся неподвижной.

## Проверка

- Сними скриншот экрана и увеличь пилюлю: расстояние от верхней границы чипа до верха заглавных букв должно совпадать с расстоянием от базовой линии букв до нижнего края (допуск ≤ 1 dp).
- Нажми и удерживай чип — фон, граница и подпись сжимаются вместе как единое тело.
