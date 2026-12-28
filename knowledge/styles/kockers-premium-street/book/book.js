const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], root = document.documentElement, K = window.Kockers;
const books = [
  ["Пикник на обочине", "Аркадий и Борис Стругацкие", "Фантастика", 8.9, 2140, ["ПИК", "НИК"], "#e8502f", "#101a3a", "#f3e9d2", '<circle cx="100" cy="196" r="62"/><rect x="0" y="196" width="200" height="104"/>', "Читается за вечер, а думаешь неделю."],
  ["Двенадцать стульев", "Илья Ильф и Евгений Петров", "Сатира", 9.3, 3312, ["12"], "#f5c22b", "#101a3a", "#101a3a", Array.from({ length: 12 }, (_, i) => `<rect x="${24 + (i % 4) * 40}" y="${168 + Math.floor(i / 4) * 38}" width="30" height="28" rx="4"/>`).join(""), "Смеюсь на тех же местах, что и дед."],
  ["Мы", "Евгений Замятин", "Фантастика", 8.6, 1870, ["МЫ"], "#101a3a", "#f3e9d2", "#f3e9d2", '<path d="M0 300V160h28v140zM43 300V160h28v140zM86 300V160h28v140zM129 300V160h28v140zM172 300V160h28v140z"/>', "Написано сто лет назад, а будто вчера."],
  ["Облако в штанах", "Владимир Маяковский", "Поэзия", 7.6, 960, ["ОБ", "ЛА", "КО"], "#d9dfe9", "#e02a2a", "#101a3a", '<path d="M0 300L200 170V300z"/>', "Лучше вслух, и чтобы соседи слышали."],
  ["Собачье сердце", "Михаил Булгаков", "Сатира", 8.8, 4025, ["СЕРД", "ЦЕ"], "#b3202c", "#f3e9d2", "#f3e9d2", '<circle cx="66" cy="214" r="46"/><circle cx="134" cy="214" r="46"/>', "Каждый год перечитываю."],
  ["Конармия", "Исаак Бабель", "Проза", 7.1, 514, ["КОН", "АР", "МИЯ"], "#c98f55", "#4a1410", "#1b0e0a", '<path d="M0 220l50-40 50 40 50-40 50 40v80H0z"/>', "Коротко и больно."],
  ["Левша", "Николай Лесков", "Проза", 6.1, 688, ["ЛЕВ", "ША"], "#2c7a78", "#f5c22b", "#f3e9d2", '<circle cx="100" cy="216" r="20"/><circle cx="100" cy="216" r="50" fill="none" stroke="#f5c22b" stroke-width="10"/>', "Короче школьного урока, а помню всю жизнь."],
  ["Чевенгур", "Андрей Платонов", "Проза", 4.2, 402, ["ЧЕ", "ВЕН", "ГУР"], "#7d8a76", "#232a20", "#f3e9d2", '<rect y="226" width="200" height="8"/><rect y="246" width="200" height="12"/><rect y="270" width="200" height="30"/>', "Тяжело, но бросить не вышло."],
];
const RANKS = { unrated: ["Без оценки", "—", 7], dirt: ["Грязь", "2,1", 4], bronze: ["Бронза", "4,2", 5], silver: ["Серебро", "6,1", 6], gold: ["Золото", "7,6", 8], platinum: ["Платина", "8,9", 9], diamond: ["Алмаз", "9,3", 10] };
const num = (v) => v.toFixed(1).replace(".", ","), rank = (v) => K.tier.fromScore(v * 2.5), votes = (n) => K.plural(n, ["оценка", "оценки", "оценок"]);
const mine = { 0: 9, 1: 10, 5: 6 }, shelf = { 0: 2, 1: 2, 5: 1 }, said = { 0: "Перечитано: Зона всё ещё страшнее любого монстра" };
let now = 0;

const art = ([, , , , , lines, bg, fig, ink, shape]) => `<svg viewBox="0 0 200 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><rect width="200" height="300" fill="${bg}"/><g fill="${fig}">${shape}</g><g fill="${ink}" font-family="Unbounded" font-weight="800" font-size="${Math.max(...lines.map((l) => l.length)) > 3 ? 46 : lines[0].length < 3 && lines.length < 2 ? 70 : 54}" letter-spacing="-3">${lines.map((l, i) => `<text x="12" y="${(lines.length < 2 ? 92 : 58) + i * 48}">${l}</text>`).join("")}</g></svg>`;
const cover = (b, i) => `<li data-book="${i}"><button type="button" class="t-cover" data-i="${i}"><span class="pic">${art(b)}<span class="t-rate big" data-tag="ты" hidden></span></span><span class="name">${b[0]}</span><span class="t-avg">${num(b[3])}</span><span class="by">${b[1]}</span></button></li>`;
const GENRES = ["Все", "Проза", "Фантастика", "Сатира", "Поэзия"];
const genres = (box, name) => box.insertAdjacentHTML("beforeend", GENRES.map((g, i) => `<label class="t-opt"><input type="radio" name="${name}" value="${i ? g : ""}"${i ? "" : " checked"}><span>${g}</span></label>`).join(""));

genres($("#genre"), "genre"); genres($("#p-genre"), "p-genre");
$("#ten").insertAdjacentHTML("beforeend", Array.from({ length: 10 }, (_, i) => `<label class="t-opt"><input type="radio" name="ten" value="${i + 1}"><span>${i + 1}</span></label>`).join(""));
$("#grid").innerHTML = books.map(cover).join(""); $("#p-grid").innerHTML = [0, 1, 4, 5].map((i) => cover(books[i], i)).join("");
$("#ranks").innerHTML = Object.entries(RANKS).map(([id, [name, avg, own]]) => `<button type="button" class="paper" data-tier="${id}" aria-pressed="${id === "unrated"}"><span class="t-tier-badge">${name}</span><span class="t-avg">${avg}</span><small>${id === "unrated" ? "Оценок нет" : "Средняя"}</small>${id === "unrated" ? "" : `<span class="t-rate">${own}</span>`}</button>`).join("");
$("#icons").innerHTML = K.icons.map((n) => `<button type="button" class="t-btn ib" data-stick aria-pressed="false" aria-label="${n}">${K.icon(n, 24)}</button>`).join("");

function paint(fresh) {
  for (const li of $$("[data-book]")) { const el = $(".t-rate", li), v = mine[li.dataset.book], had = el.textContent; el.hidden = v == null; el.textContent = v ?? ""; if (fresh && v != null && had !== String(v)) K.fresh(el); }
  $("#rows").innerHTML = [1, 0, 5, 7].map((i) => `<tr><td>${books[i][0]}</td><td>${RANKS[rank(books[i][3])][0]}</td><td class="num">${num(books[i][3])}</td><td class="num">${mine[i] ? `<span class="t-rate">${mine[i]}</span>` : "—"}</td></tr>`).join("");
}
function open(i) {
  now = i; const b = books[i], r = rank(b[3]); $("#card").dataset.tier = r;
  $$("#grid .t-cover").forEach((e, k) => e.setAttribute("aria-pressed", k === i));
  $("#c-cover").innerHTML = art(b); $("#c-title").textContent = b[0]; $("#c-by").textContent = b[1]; $("#c-avg").textContent = num(b[3]); $("#c-votes").textContent = votes(b[4]); $("#c-tier").textContent = RANKS[r][0];
  $("#her").textContent = Math.round(b[3]); $("#her-text").textContent = b[10];
  $$("#ten input").forEach((e, k) => (e.checked = mine[i] === k + 1)); $$("#shelf input").forEach((e, k) => (e.checked = shelf[i] === k)); $$(".react input").forEach((e) => (e.checked = false)); K.refresh($("#card"), true);
  $("#own").hidden = !said[i]; $("#own-text").textContent = said[i] ?? ""; $("#own-rate").textContent = mine[i] ?? "";
}
function sift() {
  const g = $("#genre input:checked").value, q = $("#find").value.trim().toLowerCase(), only = $("#only").getAttribute("aria-checked") === "true"; let n = 0;
  $$("#grid > li").forEach((e, i) => { e.hidden = !!((g && books[i][2] !== g) || (only && mine[i] == null) || (q && !(books[i][0] + books[i][1]).toLowerCase().includes(q))); n += !e.hidden; });
  $("#nothing").hidden = n > 0;
}

K.keys(); K.mountIcons(); K.tips(); K.mine();
K.toggles(document, { onChange: (t, on) => { if (t.id === "sound") { K.sound.on = on; if (on) K.sound.stick(); } if (t.id === "only") sift(); if (t.id === "slow") root.classList.toggle("slow", on); } });
$$("#theme button").forEach((b) => (b.onclick = () => { if (b.getAttribute("aria-pressed") === "true") return; $$("#theme button").forEach((x) => x.setAttribute("aria-pressed", x === b)); root.dataset.theme = b.dataset.v; K.stick($("#theme"), b.dataset.v !== "dark"); }));
if (root.dataset.theme === "light") { $$("#theme button").forEach((x) => x.setAttribute("aria-pressed", x.dataset.v === "light")); K.stick($("#theme"), true, true); }

$("#grid").onclick = $("#p-grid").onclick = (e) => { const b = e.target.closest("[data-i]"); if (b) open(+b.dataset.i); };
$("#ten").addEventListener("change", (e) => {
  const i = now, before = mine[i]; mine[i] = +e.target.value; paint(true); $("#own-rate").textContent = mine[i];
  K.toast(`«${books[i][0]}»: твоя оценка ${mine[i]}`, { action: "Вернуть", onAction: () => { if (before == null) delete mine[i]; else mine[i] = before; paint(); if (now === i) open(i); sift(); K.sound.peel(); } });
});
$("#shelf").addEventListener("change", (e) => (shelf[now] = $$("#shelf input").indexOf(e.target)));
$("#genre").addEventListener("change", sift); $("#find").oninput = sift;
$("#clear").onclick = () => { $("#genre input").checked = true; $("#find").value = ""; const o = $("#only"); if (o.getAttribute("aria-checked") === "true") o.click(); K.refresh($("#genre")); sift(); };
$("#p-genre").addEventListener("change", (e) => $$("#p-grid > li").forEach((li) => (li.hidden = !!e.target.value && books[li.dataset.book][2] !== e.target.value)));
$("#say").onsubmit = (e) => { e.preventDefault(); const v = $("#say-text").value.trim(); if (!v) return $("#say-text").focus(); said[now] = v; $("#say-text").value = ""; open(now); K.fresh($("#own")); K.sound.stick(); };
$("#send").onsubmit = (e) => { e.preventDefault(); const v = $("#send-text").value.trim(); if (!v) return $("#send-text").focus(); const p = Object.assign(document.createElement("p"), { className: "t-msg", textContent: v }); p.dataset.mine = ""; $("#chat").append(p); $("#send-text").value = ""; K.fresh(p); K.sound.stick(); };
$("#name").oninput = (e) => { const bad = /[^\p{L}\p{N} ]/u.test(e.target.value); e.target.closest(".t-field").classList.toggle("err", bad); e.target.setAttribute("aria-invalid", bad); $("#name-e").hidden = !bad; };
$("#p-new").onsubmit = (e) => { e.preventDefault(); const f = $("#name"); if (f.getAttribute("aria-invalid") === "true" || !f.value.trim()) return f.focus(); K.toast(`Подборка «${f.value.trim()}» создана`); };
$("#p-add").onclick = () => $("#name").focus();

const size = K.stepper($("#size"), { onChange: (v) => ($("#p-chat").style.fontSize = `${v}px`) }); K.stepper($("#copies")); K.select($("#sort")); K.tabs($("#tabs"), { onChange: (t) => K.stick($("#tabs"), t.textContent !== "Неделя") });
$("#reset").onclick = () => { $$("#p-set .t-tg[data-mine]").forEach((t) => t.click()); $("#lang input").checked = true; K.refresh($("#lang")); size.reset(); };
$("#tag .x").onclick = () => { K.sound.peel(); $("#tag").hidden = true; K.toast("Метка убрана", { action: "Вернуть", onAction: () => { $("#tag").hidden = false; K.fresh($("#tag")); K.sound.stick(); } }); };
K.dropzone($("#drop-zone"), { onFiles: (f) => ($("#drop-zone strong").textContent = f[0].name) });
$("#ping").onclick = () => K.toast("Подборка сохранена");
$$("#ranks .paper").forEach((p) => (p.onclick = () => { $$("#ranks .paper").forEach((x) => x.setAttribute("aria-pressed", x === p)); K.tier.set(p.dataset.tier); }));

const over = Object.fromEntries($$("dialog").map((d) => [d.id, K.dialog(d)]));
$$("[data-open]").forEach((b) => (b.onclick = () => over[b.dataset.open].open()));
$$("[data-close]").forEach((b) => (b.onclick = () => { over[b.closest("dialog").id].close(); if (b.dataset.close) K.toast("Подборка удалена", { action: "Вернуть" }); }));

open(0); paint();
