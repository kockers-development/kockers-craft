(() => {
  const $ = (s, el = document) => el.querySelector(s), all = (s, el = document) => [...el.querySelectorAll(s)];
  const root = document.documentElement;
  const el = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const icon = (name, fill) => `<i class="m3-i" data-i="${name}"${fill ? " data-fill" : ""}></i>`;
  const swap = (btn, name, label) => { $(".m3-i", btn).dataset.i = name; btn.setAttribute("aria-label", label); };
  const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const plural = (n, one, few, many) => { const a = n % 100, b = n % 10; return a > 10 && a < 20 ? many : b === 1 ? one : b > 1 && b < 5 ? few : many; };

  const mark = (name) => all("#theme button").forEach((b) => b.setAttribute("aria-pressed", b.value === name));
  const theme = (name) => { mark(name); if (root.dataset.theme !== name) Kockers.theme(name); };
  mark(root.dataset.theme);
  $("#theme").addEventListener("pick", (e) => theme(e.detail.value));
  addEventListener("message", (e) => { if (e.origin === location.origin && e.data?.type === "craft:theme") theme(e.data.theme === "dark" ? "dark" : "light"); });

  const SEEDS = [["", "#9278e8", "Фиолетовый", "cookie-9"], ["#0b57d0", "#0b57d0", "Синий", "clover-4"], ["#00696e", "#00696e", "Бирюзовый", "cookie-4"], ["#386a20", "#386a20", "Зелёный", "flower"], ["#f9ab00", "#f9ab00", "Жёлтый", "sunny"], ["#c2410c", "#c2410c", "Оранжевый", "soft-burst"], ["#b5196b", "#b5196b", "Розовый", "heart"]];
  const seeds = $("#seeds");
  seeds.innerHTML = SEEDS.map(([value, paint, name, shape], i) => `<button type="button" value="${value}" data-morph aria-pressed="${!i}" aria-label="${name}" style="--shape: var(--shape-${shape})"><span class="m3-shape" style="--bg: ${paint}"></span></button>`).join("") + `<label class="own" data-tip="Свой цвет">${icon("colorize")}<span class="m3-sr">Свой цвет</span><input type="color" value="#7a5cff"></label>`;
  seeds.addEventListener("pick", (e) => Kockers.color(e.detail.value));
  $("input", seeds).addEventListener("change", (e) => { all("button", seeds).forEach((b) => b.setAttribute("aria-pressed", "false")); Kockers.color(e.target.value); });

  const SHAPES = "circle square slanted arch fan arrow semi-circle oval pill triangle diamond clam-shell pentagon gem sunny very-sunny cookie-4 cookie-6 cookie-7 cookie-9 cookie-12 ghostish clover-4 clover-8 burst soft-burst boom soft-boom flower puffy puffy-diamond pixel-circle pixel-triangle bun heart".split(" ");
  const TOUR = "cookie-9 clover-4 sunny pentagon flower cookie-4 soft-burst puffy gem cookie-12".split(" ");
  const big = $("#morph"), shape = $(".m3-shape", big); let turn = 0;
  const pose = (name) => { shape.dataset.shape = name; $("#morph-name").textContent = name; };
  pose(TOUR[0]);
  big.addEventListener("click", () => { turn += 1; pose(TOUR[turn % TOUR.length]); shape.style.rotate = `${turn * 72}deg`; });

  $("#corners").innerHTML = [["0", "none"], ["4", "4"], ["8", "8"], ["12", "12"], ["16", "16"], ["20", "20"], ["28", "28"], ["32", "32"], ["48", "48"], ["Капсула", "full"]].map(([t, r]) => `<div style="--c: ${r === "full" ? "calc(var(--box) / 2)" : `var(--radius-${r})`}"><span></span><b class="m3-label-l">${t}</b></div>`).join("");
  const grid = $("#shapes");
  grid.innerHTML = SHAPES.map((n) => `<button type="button" value="${n}" data-morph aria-label="Скопировать ${n}"><span class="m3-shape" data-shape="${n}"></span><span class="m3-label-m">${n}</span></button>`).join("");
  grid.addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    try { await navigator.clipboard.writeText(`var(--shape-${b.value})`); Kockers.snack(`Скопировано: var(--shape-${b.value})`); } catch { Kockers.snack(`Скопируй вручную: var(--shape-${b.value})`); }
  });

  const race = $("#race"); let side = false;
  $("#run").addEventListener("click", () => { side = !side; race.toggleAttribute("data-far", side); });
  $("#pace").addEventListener("pick", (e) => { const v = e.detail.value; race.style.setProperty("--move", `var(--dur-spatial${v}) var(--ease-spatial${v})`); race.style.setProperty("--dye", `var(--dur-effects${v}) var(--ease-effects${v})`); $(".lane code").textContent = `ease-spatial${v}`; all(".lane code")[1].textContent = `ease-effects${v}`; $("#run").click(); });

  $("#roles").innerHTML = [["primary", "on-primary", 2], ["primary-container", "on-primary-container", 2], ["secondary", "on-secondary"], ["secondary-container", "on-secondary-container"], ["tertiary", "on-tertiary"], ["tertiary-container", "on-tertiary-container"], ["error", "on-error"], ["error-container", "on-error-container"], ["surface-container-lowest", "on-surface"], ["surface-container-low", "on-surface"], ["surface-container", "on-surface"], ["surface-container-high", "on-surface"], ["surface-container-highest", "on-surface"], ["inverse-surface", "inverse-on-surface"]].map(([bg, ink, wide]) => `<div${wide ? ' class="big"' : ""} style="background: var(--m3-${bg}); color: var(--m3-${ink})"><b class="m3-label-l">${bg}</b></div>`).join("");

  const LINES = [["display-l", "Пять минут до финала"], ["display-m", "Рейс перенесли на вечер"], ["display-s", "Осталось 12 страниц"], ["headline-l", "Новые письма"], ["headline-m", "Маршрут на выходные"], ["headline-s", "Удалить альбом?"], ["title-l", "Быстрые настройки"], ["title-m", "Вера Орлова"], ["title-s", "Вложения"], ["body-l", "Встретимся у входа в 18:30, билеты у меня."], ["body-m", "Счёт за март готов, проверь сумму до пятницы."], ["body-s", "Обновлено 5 минут назад"], ["label-l", "Отправить"], ["label-m", "Входящие"], ["label-s", "Новое"]];
  $("#scale").innerHTML = LINES.map(([n, t]) => `<div><code>${n}</code><span class="m3-${n}">${t}</span></div>`).join("");
  $("#strong").addEventListener("change", (e) => all("#scale > div").forEach((d, i) => { $("span", d).className = `m3-${LINES[i][0]}${e.target.checked ? "-em" : ""}`; }));

  const load = $("#k-load"); load.addEventListener("input", () => { $("#k-ring").setAttribute("value", load.value / 100); $("#k-line").setAttribute("value", load.value / 100); });
  document.addEventListener("input", (e) => { const out = e.target.matches(".m3-slider input") && $("output", e.target.parentElement); if (out) out.textContent = `${e.target.value} %`; });
  $("#k-snack").addEventListener("click", () => Kockers.snack("Письмо в архиве", { action: "Вернуть", run: () => Kockers.snack("Письмо снова во входящих") }));

  const ring = $("#timer kockers-progress"), go = $("#go"), digits = $("#clock"); let whole = 300, left = 200, until = 0, beat = 0;
  const show = () => { digits.textContent = clock(Math.ceil(left)).padStart(5, "0"); ring.setAttribute("value", (left / whole).toFixed(4)); };
  const run = (yes) => {
    clearInterval(beat); go.toggleAttribute("data-on", yes); swap(go, yes ? "pause" : "play_arrow", yes ? "Пауза" : "Запустить"); $("#timer").toggleAttribute("data-on", yes); ring.toggleAttribute("paused", !yes);
    if (yes) { until = performance.now() + left * 1000; beat = setInterval(() => { left = Math.max(0, (until - performance.now()) / 1000); show(); if (!left) { run(false); left = whole; Kockers.snack("Время вышло"); setTimeout(show, 1200); } }, 250); }
  };
  go.addEventListener("click", () => run(!go.hasAttribute("data-on")));
  $("#again").addEventListener("click", () => { left = whole = 300; until = performance.now() + left * 1000; show(); });
  $("#more").addEventListener("click", () => { left += 60; whole = Math.max(whole, left); until += 60000; show(); });
  show();

  const SONGS = [["Дальний свет", 224, "cookie-12"], ["Снег в апреле", 187, "clover-8"], ["Последний этаж", 251, "sunny"]], player = $("#player"), play = $("#play"), bar = $("kockers-progress", player), disc = $(".art .m3-shape", player); let song = 0, at = 76, spin = 0;
  const tell = () => { const [name, long] = SONGS[song]; $(".song b").textContent = name; $("#now").textContent = clock(at); $(".times span").textContent = clock(long); bar.setAttribute("value", (at / long).toFixed(4)); };
  const sing = (yes) => { clearInterval(spin); play.toggleAttribute("data-on", yes); swap(play, yes ? "pause" : "play_arrow", yes ? "Пауза" : "Слушать"); player.toggleAttribute("data-on", yes); bar.toggleAttribute("paused", !yes); disc.dataset.shape = yes ? SONGS[song][2] : "square"; if (yes) spin = setInterval(() => { at += 0.5; if (at >= SONGS[song][1]) step(1); tell(); }, 500); };
  const step = (n) => { song = (song + n + SONGS.length) % SONGS.length; at = 0; tell(); sing(play.hasAttribute("data-on")); };
  play.addEventListener("click", () => sing(!play.hasAttribute("data-on")));
  $(".m3-group", player).addEventListener("click", (e) => { const b = e.target.closest("button[value='-1'], button[value='1']"); if (b) step(+b.value); });
  tell(); sing(false);

  const MAIL = [
    { id: 1, from: "Вера Орлова", face: "cookie-9", tone: "tertiary", subject: "Билеты на субботу", time: "10:42", fresh: true, file: "bilety-2.pdf", text: ["Привет! Взяла два билета на 18:30, ряд пятый, посередине.", "Встретимся у входа в шесть? Если опоздаешь, твой билет во вложении."] },
    { id: 2, from: "Илья Громов", face: "clover-4", tone: "primary", subject: "Макеты приложения", time: "9:15", fresh: true, text: ["Собрал второй вариант: главная кнопка внизу, список сверху.", "Посмотри до обеда, потом отдам в работу. Больше всего сомневаюсь в экране оплаты."] },
    { id: 3, from: "Дом на Садовой", face: "pentagon", tone: "secondary", subject: "Счёт за апрель", time: "Вчера", file: "schet-04.pdf", text: ["Счёт за апрель готов: 6 480 ₽. Оплатить нужно до 10 мая.", "Показания горячей воды приняты, спасибо."] },
    { id: 4, from: "Мария Лис", face: "sunny", tone: "primary", subject: "Поход в мае", time: "Вчера", star: true, text: ["Нас уже шестеро. Маршрут на 24 километра, две ночёвки.", "Палатки есть у меня и у Кости, нужен ещё котелок. Возьмёшь?"] },
    { id: 5, from: "Библиотека", face: "arch", tone: "tertiary", subject: "Книга ждёт тебя", time: "Пн", text: ["«Код» Чарльза Петцольда вернули, книга отложена на твоё имя.", "Забрать можно до пятницы с 10:00 до 20:00."] },
    { id: 6, from: "Костя Мельник", face: "cookie-4", tone: "secondary", subject: "Фото с дачи", time: "Вс", file: "dacha.zip", text: ["Выбрал сорок лучших, остальные лежат в общей папке.", "Кадр с радугой просто напрашивается на стену."] }
  ];
  const BOXES = [["inbox", "Входящие", "inbox"], ["star", "Избранное", "star"], ["send", "Исходящие", "sent"], ["archive", "Архив", "archive"]];
  const mail = $("#mail"), list = $("#letters"), read = $("#read"), find = $("#find"), TONES = { primary: ["primary", "on-primary"], secondary: ["secondary", "on-secondary"], tertiary: ["tertiary", "on-tertiary"] };
  let box = "inbox", only = "all", open = 1; MAIL.forEach((m) => { m.box = "inbox"; });
  $("#boxes").innerHTML = `<button type="button" class="m3-fab" id="write" aria-label="Написать">${icon("edit")}</button>` + BOXES.map(([i, name, id]) => `<button type="button" value="${id}">${icon(i)}<span>${name}</span></button>`).join("");
  const face = (m, size = 40) => `<span class="m3-shape" data-shape="${m.face}" style="--size: ${size}px; --bg: var(--m3-${TONES[m.tone][0]}); --ink: var(--m3-${TONES[m.tone][1]})" aria-hidden="true">${m.from[0]}</span>`;
  const seen = () => MAIL.filter((m) => (box === "star" ? m.star && m.box !== "gone" : m.box === box) && (only !== "new" || m.fresh) && (only !== "file" || m.file) && `${m.from} ${m.subject}`.toLowerCase().includes(find.value.trim().toLowerCase()));
  const row = (m) => { const li = el(`<li><button type="button" class="m3-item" value="${m.id}">${face(m)}<span class="m3-text"><b></b><span></span></span><time></time></button></li>`); $("b", li).textContent = m.from; $(".m3-text > span", li).textContent = m.subject; $("time", li).textContent = m.time; return li; };
  const paint = () => {
    const now = seen(), keep = new Map(all("li", list).map((li) => [+li.firstChild.value, li])), was = new Map([...keep].map(([id, li]) => [id, li.offsetTop]));
    keep.forEach((li, id) => { if (!now.some((m) => m.id === id)) li.remove(); });
    now.forEach((m, i) => { const li = keep.get(m.id) ?? row(m), b = li.firstChild; b.toggleAttribute("data-new", !!m.fresh); m.id === open ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current"); if (list.children[i] !== li) list.insertBefore(li, list.children[i] ?? null); });
    if (was.size && !matchMedia("(prefers-reduced-motion: reduce)").matches) for (const li of list.children) { const old = was.get(+li.firstChild.value), dy = old - li.offsetTop; if (dy || old === undefined) li.animate(old === undefined ? { opacity: [0, 1], scale: [0.94, 1] } : { translate: [`0 ${dy}px`, "0 0"] }, { duration: 420, easing: "cubic-bezier(.2, 1.1, .3, 1)" }); }
    $("#none").hidden = !!now.length; $("#none b").textContent = find.value || only !== "all" ? "Ничего не нашлось" : "Писем нет"; $("#clear").hidden = !(find.value || only !== "all");
    const fresh = MAIL.filter((m) => m.fresh && m.box === "inbox").length;
    all("#boxes [value]").forEach((b) => { b.value === box ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"); }); const inbox = $("#boxes [value=inbox]"); $(".m3-badge", inbox)?.remove(); if (fresh) inbox.append(el(`<span class="m3-badge">${fresh}</span>`)); inbox.setAttribute("aria-label", fresh ? `Входящие, ${fresh} ${plural(fresh, "новое", "новых", "новых")}` : "Входящие");
  };
  const show2 = (m) => {
    read.replaceChildren(); if (!m) { read.append(el(`<div class="m3-empty"><span class="m3-shape" data-shape="cookie-9">${icon("mail")}</span><b>Письмо не выбрано</b></div>`)); return; }
    const out = m.box === "sent";
    read.append(...[`<header><button type="button" class="m3-btn icon text back" aria-label="К списку">${icon("arrow_back")}</button><h2 class="m3-headline-s-em"></h2></header>`, `<div class="who">${face(m, 48)}<div class="m3-text"><b class="m3-title-m"></b><span></span></div><button type="button" class="m3-btn icon text" data-star data-toggle aria-pressed="${!!m.star}" data-tip="В избранное" aria-label="В избранное">${icon("star")}</button></div>`, '<div class="letter m3-body-l"></div>'].map(el));
    $("h2", read).textContent = m.subject; $(".who b", read).textContent = m.from; $(".who .m3-text span", read).textContent = `${out ? "Отправлено" : "Тебе"}, ${m.time.toLowerCase()}`; m.text.forEach((t) => { const p = document.createElement("p"); p.textContent = t; $(".letter", read).append(p); });
    if (m.file) { const f = el(`<button type="button" class="m3-item file"><i class="m3-i" data-i="attach_file"></i><span class="m3-text"><b></b><span>${m.got ? "Скачано" : "2,4 МБ"}</span></span><i class="m3-i" data-i="${m.got ? "check" : "download"}"></i></button>`); $("b", f).textContent = m.file; f.addEventListener("click", () => grab(m, f)); read.append(f); }
    read.append(el(`<div class="foot"><div class="m3-split"><button type="button" class="m3-btn m" data-do="reply">${icon("reply")}Ответить</button><button type="button" class="m3-btn icon m" popovertarget="reply-menu" aria-haspopup="menu" aria-expanded="false" aria-label="Другие ответы">${icon("keyboard_arrow_down")}</button></div><div class="m3-menu" id="reply-menu" popover role="menu"><button type="button" role="menuitem" value="ok">${icon("thumb_up")}Договорились</button><button type="button" role="menuitem" value="later">${icon("schedule")}Отвечу вечером</button><button type="button" role="menuitem" value="no">${icon("thumb_down")}Не получится</button></div><div class="m3-toolbar vibrant" role="toolbar" aria-label="Действия с письмом"><button type="button" class="m3-btn icon text" data-do="archive" data-tip="${m.box === "archive" ? "Вернуть" : "В архив"}" aria-label="${m.box === "archive" ? "Вернуть из архива" : "В архив"}">${icon(m.box === "archive" ? "inbox" : "archive")}</button><button type="button" class="m3-btn icon text" data-do="gone" data-tip="Удалить" aria-label="Удалить">${icon("delete")}</button><button type="button" class="m3-btn icon text" data-do="fresh" data-tip="Пометить новым" aria-label="Пометить новым">${icon("mark_email_unread")}</button></div></div>`));
  };
  const letter = () => MAIL.find((m) => m.id === open);
  const pick = (id, go = true) => { open = id; const m = letter(); if (m && go) { m.fresh = false; mail.dataset.view = "letter"; } paint(); show2(m); if (go) read.focus({ preventScroll: true }); };
  const grab = (m, f) => { if (m.got || f.dataset.busy !== undefined) return; f.dataset.busy = ""; const sub = $(".m3-text > span", f), line = el('<kockers-progress value="0" label="Скачиваем"></kockers-progress>'); sub.replaceWith(line); let v = 0; const t = setInterval(() => { v = Math.min(1, v + 0.07 + Math.random() * 0.1); line.setAttribute("value", v); if (v < 1) return; clearInterval(t); m.got = true; setTimeout(() => { delete f.dataset.busy; line.replaceWith(sub); sub.textContent = "Скачано"; f.lastElementChild.dataset.i = "check"; }, 500); }, 160); };
  const leave = (m, to, text) => { const was = m.box, back = open, now = seen(), i = now.indexOf(m); m.box = to; const next = seen()[Math.min(i, seen().length - 1)]; open = next?.id ?? 0; mail.dataset.view = "list"; paint(); show2(letter()); Kockers.snack(text, { action: "Вернуть", run: () => { m.box = was; open = back; paint(); show2(letter()); } }); };
  const reply = (text = "") => {
    const m = letter(), foot = $(".foot", read); $(".answer", read)?.remove();
    const f = el(`<form class="answer"><label class="m3-field"><textarea placeholder=" " rows="2" required></textarea><span class="m3-label">Ответ</span></label><div class="m3-actions"><button type="button" class="m3-btn text">Отмена</button><button class="m3-btn">${icon("send", true)}Отправить</button></div></form>`), area = $("textarea", f); area.value = text; foot.hidden = true; foot.before(f); area.focus(); f.scrollIntoView({ block: "nearest" });
    $("button", f).addEventListener("click", () => { f.remove(); foot.hidden = false; });
    f.addEventListener("submit", (e) => { e.preventDefault(); const body = area.value.trim(); if (!body) { area.focus(); return; } const sent = { ...m, id: Date.now(), box: "sent", fresh: false, star: false, file: undefined, time: "Сейчас", text: [body] }; MAIL.unshift(sent); f.remove(); foot.hidden = false; Kockers.snack("Ответ отправлен", { action: "Отменить", run: () => { MAIL.splice(MAIL.indexOf(sent), 1); if (!seen().includes(m)) { box = m.box; if (!seen().includes(m)) $("#clear").click(); } open = m.id; mail.dataset.view = "letter"; paint(); show2(m); reply(body); } }); paint(); });
  };
  list.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) pick(+b.value); });
  $("#boxes").addEventListener("click", (e) => { const b = e.target.closest("button[value]"); if (b?.value) { box = b.value; mail.dataset.view = "list"; open = seen()[0]?.id ?? 0; paint(); show2(letter()); } });
  $("#only").addEventListener("pick", (e) => { only = e.detail.value; paint(); }); find.addEventListener("input", paint);
  $("#clear").addEventListener("click", () => { find.value = ""; only = "all"; all("#only button").forEach((b) => b.setAttribute("aria-pressed", b.value === "all")); paint(); find.focus(); });
  read.addEventListener("pick", (e) => { if (e.target.id === "reply-menu") reply({ ok: "Договорились", later: "Отвечу вечером.", no: "К сожалению, не получится." }[e.detail.value]); else if (e.target.matches("[data-star]")) { letter().star = e.detail.on; if (box === "star") paint(); } });
  read.addEventListener("click", (e) => {
    const b = e.target.closest("button"), m = letter(); if (!b) return; if (b.matches(".back")) { mail.dataset.view = "list"; list.querySelector("[aria-current]")?.focus(); return; }
    if (b.dataset.do === "reply") reply(); if (b.dataset.do === "archive") leave(m, m.box === "archive" ? "inbox" : "archive", m.box === "archive" ? "Письмо во входящих" : "Письмо в архиве"); if (b.dataset.do === "gone") leave(m, "gone", "Письмо удалено"); if (b.dataset.do === "fresh") { m.fresh = true; mail.dataset.view = "list"; paint(); Kockers.snack("Письмо снова новое"); }
  });
  $("#write").addEventListener("click", () => $("#w-dialog").showModal());
  $("#w-dialog form").addEventListener("submit", (e) => { e.preventDefault(); const f = e.target, to = f.to.value.trim(); if (!to) { f.to.value = ""; f.to.reportValidity(); return; } MAIL.unshift({ id: Date.now(), from: to, face: "cookie-6", tone: "primary", subject: f.subject.value.trim() || "Без темы", time: "Сейчас", box: "sent", text: [f.body.value.trim() || "Без текста"] }); f.reset(); $("#w-dialog").close(); paint(); Kockers.snack("Письмо отправлено"); });
  let came = false;
  $("#sync").addEventListener("click", () => { const p = $("#pull"); if (p.hasAttribute("data-on")) return; p.setAttribute("data-on", ""); p.setAttribute("aria-label", "Проверяем почту"); setTimeout(() => { p.removeAttribute("data-on"); p.removeAttribute("aria-label"); if (came) { Kockers.snack("Новых писем нет"); return; } came = true; MAIL.unshift({ id: 7, from: "Аня Белова", face: "flower", tone: "tertiary", subject: "Рецепт того пирога", time: "Сейчас", fresh: true, box: "inbox", text: ["Держи: три яблока, стакан муки, два яйца и щепотка корицы.", "Печь 40 минут при 180 градусах. Корицу не жалей."] }); paint(); }, 1900); });
  paint(); show2(letter());
})();
