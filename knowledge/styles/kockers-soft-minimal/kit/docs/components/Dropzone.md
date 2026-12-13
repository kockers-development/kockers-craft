# Dropzone

Загрузчик файла — карман `raised`, `radius-20`, без пунктирной рамки. Перетаскивание подсвечивает его кольцом `ring-field`.

**Разметка.** `<label class="t-dropzone">` → `<span class="circ"><i data-icon="image"></i></span>`, `<b>Перетащи фото сюда</b>`, `<span>или нажми, чтобы выбрать · JPG, PNG до 10 МБ</span>`, `<input type="file" accept="image/*">`. Подключение: `Kockers.dropzone(zone, { onFiles })`.

- С превью — класс `has`: отступ 8, фото `radius-12` (20 − 8), `object-fit: cover`, круглая кнопка удаления в углу.
- Ошибка — класс `err` и текст ошибки под зоной в `t-field-msg err`.
- Нельзя: пунктирная рамка, двойные рамки, нативная кнопка «Выберите файл».
