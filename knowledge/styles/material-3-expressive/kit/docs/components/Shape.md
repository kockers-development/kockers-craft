# Shape

35 фигур Material. Любая плавно переходит в любую: поменяй `data-shape`, остальное сделает CSS.

**Разметка.** `<span class="m3-shape" data-shape="cookie-9">` с буквой, иконкой или без ничего. Размер — `--size`, цвета — `--bg` и `--ink`. На `<img>` работает так же. Для своего элемента: `clip-path: var(--shape-cookie-9)`.

- Фигура стоит там, где элемент на экране один или где она отличает людей: аватар, загрузка, пустое место, обложка.
- `clip-path` срезает тень и рамку фокуса: нажимаемым делай родителя.
- Фигура меняется от действия: нажали, выбрали, загрузилось. Сама по себе она стоит.
- Имена: circle, square, slanted, arch, fan, arrow, semi-circle, oval, pill, triangle, diamond, clam-shell, pentagon, gem, sunny, very-sunny, cookie-4, cookie-6, cookie-7, cookie-9, cookie-12, ghostish, clover-4, clover-8, burst, soft-burst, boom, soft-boom, flower, puffy, puffy-diamond, pixel-circle, pixel-triangle, bun, heart.
- Нельзя: фигуры россыпью для украшения, текст внутри фигуры длиннее двух букв.
