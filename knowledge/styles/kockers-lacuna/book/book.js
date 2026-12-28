const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const { sound, toast, ranges, icon: ic } = window.Kockers;
const safe = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`), ru = (n, d = 1) => n.toLocaleString("ru-RU", { maximumFractionDigits: d });
const size = (mb) => (mb >= 1000 ? `${ru(mb / 1000)} ГБ` : `${ru(mb, 0)} МБ`), left = (s) => (s > 90 ? `${Math.round(s / 60)} мин` : `${Math.max(1, Math.round(s))} с`);

const root = document.documentElement;
const theme = (t) => { root.dataset.theme = t; $(`#theme [value=${t}]`).checked = true; tones(); };
$("#theme").addEventListener("change", (e) => theme(e.target.value));
addEventListener("message", (e) => { if (e.data?.type === "craft:theme") theme(e.data.theme === "light" ? "light" : "dark"); });
$("#sound").checked = false; $("#sound").addEventListener("change", (e) => { sound.on = e.target.checked; sound.seat(); });

function tones() {
  const css = getComputedStyle(root), all = { ground: "Доска", slot: "Гнездо", wall: "Стенка гнезда", accent: "Клавиша, выбранное", raised: "Вторая клавиша", live: "Идёт сейчас", "danger-key": "Удаление и ошибка" };
  $("#tones").innerHTML = Object.entries(all).map(([k, t]) => `<div><i style="background:var(--${k})"></i><span>${t}</span><code>${css.getPropertyValue(`--${k}`).trim()}</code></div>`).join("");
}
theme(root.dataset.theme);

let id = 0, now = 1, view = "all", files = [
  { name: "Вебинар, 14 декабря.mp4", from: "video.example.com", mb: 1240, at: .64, st: "run", speed: 11 },
  { name: "Лекция 4. Маршрутизация.mp4", from: "video.example.com", mb: 840, at: .18, st: "run", speed: 7 },
  { name: "Подкаст, выпуск 112.mp3", from: "podcast.example.com", mb: 96, at: .41, st: "pause", speed: 5, kind: "sound" },
  { name: "Презентация проекта.mp4", from: "disk.example.com", mb: 310, at: 0, st: "fail", speed: 9 },
  { name: "Карелия, июль.mov", from: "disk.example.com", mb: 3400, at: 1, st: "done", when: "Сегодня, 11:20" },
  { name: "Настройка роутера.mp4", from: "video.example.com", mb: 128, at: 1, st: "done", when: "Вчера, 19:05" },
  { name: "Концерт, второй ряд.mp4", from: "video.example.com", mb: 760, at: 1, st: "done", when: "26 декабря" },
].map((f) => ({ id: ++id, q: "1080", subs: true, ...f }));
const kinds = { all: ["Все", () => true], run: ["Загружаются", (f) => f.st === "run" || f.st === "pause"], done: ["Готовые", (f) => f.st === "done"], fail: ["С ошибкой", (f) => f.st === "fail"] };
const acts = { run: ["pause", "Поставить на паузу"], pause: ["play", "Продолжить"], done: ["folder", "Показать в папке"], fail: ["again", "Повторить"] };
const note = (f) => (f.st === "run" ? `${ru(f.speed)} МБ/с, осталось ${left((f.mb * (1 - f.at)) / f.speed)}` : { pause: "Пауза", done: f.when, fail: "Ссылка больше не открывается" }[f.st]);
const shown = () => files.filter(kinds[view][1]), pick = () => shown().find((f) => f.id === now);

function nav() {
  const box = $("#filter"); if (!$("i", box)) box.insertAdjacentHTML("beforeend", Object.entries(kinds).map(([k, [t]]) => `<label><input type="radio" name="view" value="${k}" ${k === view ? "checked" : ""}><span>${t}</span><span></span></label>`).join("") + "<i></i>");
  $$("label", box).forEach((l) => { $("span:last-child", l).textContent = files.filter(kinds[$("input", l).value][1]).length || ""; });
}
function list() {
  if (!pick()) now = shown()[0]?.id;
  $("#files").innerHTML = shown().map((f) => `<li class="l-row file" data-id="${f.id}"><label class="l-hit"><input type="radio" name="file" ${f.id === now ? "checked" : ""}><span class="l-sr">${safe(f.name)}</span></label>${ic(f.kind === "sound" ? "sound" : "video")}<span class="l-text"><b>${safe(f.name)}</b><small class="${f.st === "fail" ? "bad" : ""}">${note(f)}</small></span><span class="prog">${f.st === "run" || f.st === "pause" ? `<span class="l-bar" role="progressbar" aria-label="Скачано" aria-valuenow="${Math.round(f.at * 100)}" ${f.st === "pause" ? "data-idle" : ""} style="--p:${f.at * 100}%"></span>` : ""}</span><small class="size">${size(f.mb)}</small><button class="l-btn icon small" type="button" aria-label="${acts[f.st][1]}: ${safe(f.name)}" data-tip="${acts[f.st][1]}">${ic(acts[f.st][0])}</button></li>`).join("") || `<li class="none">${view === "fail" ? "Ошибок нет" : view === "run" ? "Ничего не загружается" : "Файлов нет"}</li>`;
}
function info() {
  const f = pick(), box = $("#info"); if (!f) { box.innerHTML = ""; return; }
  box.innerHTML = `<h3>${safe(f.name)}</h3><dl><div><dt>Состояние</dt><dd class="st"></dd></div><div><dt>Размер</dt><dd>${size(f.mb)}</dd></div><div><dt>Откуда</dt><dd>${safe(f.from)}</dd></div></dl>${f.st === "done" ? "" : `${f.kind === "sound" ? "" : `<fieldset class="l-seg" style="--n:3"><legend>Качество</legend>${["720", "1080", "4K"].map((q) => `<label><input type="radio" name="q" value="${q}" ${q === f.q ? "checked" : ""}><span>${q}</span></label>`).join("")}<i></i></fieldset><label class="l-set"><span>Субтитры</span><span class="l-switch"><input type="checkbox" role="switch" name="subs" ${f.subs ? "checked" : ""}><i></i></span></label>`}<div><label class="l-set" for="cap"><span>Предел скорости</span><output id="cap-v"></output></label><span class="l-range"><input type="range" id="cap" min="1" max="21" value="${f.cap ?? 21}"></span></div>`}<div class="l-acts"><button class="l-btn" type="button" data-act>${{ run: "Пауза", pause: "Продолжить", done: "Открыть", fail: "Повторить" }[f.st]}</button><button class="l-btn" type="button" data-del>Удалить</button></div>`;
  ranges(box); state();
}
function state() {
  const f = pick(), box = $("#info"); if (!f) return;
  $(".st", box).textContent = { run: `Загружается, ${Math.floor(f.at * 100)} %`, pause: `Пауза, ${Math.floor(f.at * 100)} %`, done: "Готов", fail: "Ошибка" }[f.st];
  if ($("#cap-v", box)) $("#cap-v", box).textContent = (f.cap ?? 21) > 20 ? "Без предела" : `${f.cap} МБ/с`;
}
const draw = () => { nav(); list(); info(); };
function act(f) {
  if (f.st === "done") { toast(`${f.name} лежит в папке «Видео»`); return; }
  f.st = f.st === "run" ? "pause" : "run"; const back = document.activeElement?.closest(".file, #info")?.id === "info"; draw();
  $(back ? "#info [data-act]" : `[data-id="${f.id}"] .l-btn`)?.focus({ preventScroll: true });
}
function remove(f) {
  const at = files.indexOf(f); files = files.filter((x) => x !== f); draw(); $("#files input:checked")?.focus({ preventScroll: true });
  toast("Файл удалён", { action: "Вернуть", onAction: () => { files.splice(at, 0, f); now = f.id; draw(); } });
}
draw();

$("#filter").addEventListener("change", (e) => { view = e.target.value; list(); info(); });
$("#files").addEventListener("change", (e) => { now = +e.target.closest("li").dataset.id; info(); });
$("#files").addEventListener("click", (e) => { if (e.target.closest("button")) act(files.find((f) => f.id === +e.target.closest("li").dataset.id)); });
$("#info").addEventListener("click", (e) => { if (e.target.closest("[data-act]")) act(pick()); if (e.target.closest("[data-del]")) ask("drop", () => remove(pick())); });
$("#info").addEventListener("input", (e) => { const f = pick(); if (e.target.id === "cap") { f.cap = +e.target.value; f.speed = Math.min(f.top ??= f.speed, f.cap); state(); } if (e.target.name === "q") f.q = e.target.value; if (e.target.name === "subs") f.subs = e.target.checked; });
$("#add").addEventListener("submit", (e) => {
  e.preventDefault(); const box = $("#url"), url = URL.canParse(box.value.trim()) ? new URL(box.value.trim()) : null, ok = Boolean(url && /^https?:$/.test(url.protocol) && url.hostname.includes("."));
  box.setAttribute("aria-invalid", !ok); $("#url-e").hidden = ok; if (!ok) { box.focus(); return; }
  const kind = e.target.elements.kind.value, name = decodeURIComponent(url.pathname.split("/").filter(Boolean).at(-1) ?? url.hostname).replace(/\.\w{2,4}$/, "");
  files.unshift({ id: ++id, name: `${name}.${kind === "sound" ? "mp3" : "mp4"}`, from: url.hostname, mb: kind === "sound" ? 64 : 420, at: 0, st: "run", speed: 9, kind, q: "1080", subs: true });
  now = id; view = "all"; $("#filter [value=all]").checked = true; box.value = ""; draw();
});
$("#url").addEventListener("input", (e) => { e.target.removeAttribute("aria-invalid"); $("#url-e").hidden = true; });

let seen = false; new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe($("#app"));
setInterval(() => {
  if (!seen || document.hidden) return; let end = false;
  for (const f of files) if (f.st === "run") {
    f.at = Math.min(1, f.at + (f.speed * .5) / f.mb); if (f.at === 1) { f.st = "done"; f.when = "Только что"; end = true; continue; }
    const li = $(`[data-id="${f.id}"]`); if (!li) continue; const b = $(".l-bar", li); b.style.setProperty("--p", `${f.at * 100}%`); b.setAttribute("aria-valuenow", Math.round(f.at * 100)); $(".l-text small", li).textContent = note(f);
  }
  if (end) draw(); else state();
}, 500);

function ask(name, run) { const d = $(`#${name}`); d.returnValue = ""; d.showModal(); d.addEventListener("close", () => { if (d.returnValue === "yes") run?.(); }, { once: true }); }
document.addEventListener("click", (e) => { const b = e.target.closest("[data-open]"); if (b) ask(b.dataset.open, () => toast(b.dataset.open === "drop" ? "Файл удалён" : "Аккаунт отключён на этом телефоне")); });
$("#say").addEventListener("click", () => toast("Ссылка скопирована"));
$("#rec").addEventListener("click", (e) => { const b = e.currentTarget, on = b.classList.toggle("live"); b.innerHTML = `${ic(on ? "pause" : "play")}<span>${on ? "Остановить запись" : "Начать запись"}</span>`; });
$$("[data-step]").forEach((s) => $$("button", s).forEach((b, i) => b.addEventListener("click", () => { const o = $("output", s); o.textContent = Math.max(0, Math.min(99, +o.textContent + (i ? 1 : -1))); })));

const room = { want: 22.5, is: 24.1, on: true };
function climate() {
  const mode = $("#mode :checked").value, gap = room.want - room.is, busy = room.on && (mode === "fan" || (mode === "cool" ? gap < 0 : gap > 0));
  $("#climate").toggleAttribute("data-off", !room.on); $("#deg").textContent = `${room.want.toLocaleString("ru-RU", { minimumFractionDigits: 1 })}°`;
  $("#state").textContent = `${!room.on ? "Выключен" : !busy ? "Ждёт" : { cool: "Охлаждает", heat: "Греет", fan: "Обдувает" }[mode]}, сейчас ${ru(room.is)}°`; $("#state").classList.toggle("live", busy);
  $("#power").classList.toggle("main", room.on); $("#power").setAttribute("aria-pressed", room.on);
}
$("#climate").addEventListener("click", (e) => { const b = e.target.closest("[data-deg], #power"); if (!b) return; if (b.id) room.on = !room.on; else { room.want = Math.min(30, Math.max(16, room.want + +b.dataset.deg)); room.on = true; } climate(); });
$("#mode").addEventListener("change", climate); climate();

const days = [["Пн", 11], ["Вт", 12], ["Ср", 13], ["Чт", 14], ["Пт", 15]], hours = ["10:00", "10:45", "11:30", "12:15", "13:00", "14:30", "15:15", "16:00", "16:45", "17:30", "18:15", "19:00"], long = { Пн: "понедельник", Вт: "вторник", Ср: "среду", Чт: "четверг", Пт: "пятницу" };
const busy = (d, i) => (i * 7 + d * 5) % 11 < 4, chosen = { d: 2, t: "13:00" };
$("#days").insertAdjacentHTML("beforeend", days.map(([w, n], i) => `<label><input type="radio" name="day" value="${i}" ${i === chosen.d ? "checked" : ""}><small>${w}</small><span>${n}</span></label>`).join("") + "<i></i>");
function times() {
  if (busy(chosen.d, hours.indexOf(chosen.t))) chosen.t = null;
  $$("#times > :not(legend)").forEach((x) => x.remove()); $("#times").insertAdjacentHTML("beforeend", hours.map((h, i) => (busy(chosen.d, i) ? `<span class="l-off">${h}<span class="l-sr"> занято</span></span>` : `<label class="l-cell"><input type="radio" name="time" value="${h}" ${h === chosen.t ? "checked" : ""}><span>${h}</span></label>`)).join("")); send();
}
const send = () => { const b = $("#book"), [w] = days[chosen.d]; b.disabled = !chosen.t; b.textContent = chosen.t ? `Записаться на ${long[w]}, ${chosen.t}` : "Выбери время"; };
$("#days").addEventListener("change", (e) => { chosen.d = +e.target.value; times(); }); $("#times").addEventListener("change", (e) => { chosen.t = e.target.value; send(); });
$("#book").addEventListener("click", () => toast(`Запись на ${long[days[chosen.d][0]]}, ${chosen.t}`)); times();
$("#size").addEventListener("input", (e) => { $("#demo").style.fontSize = `${e.target.value}px`; });
