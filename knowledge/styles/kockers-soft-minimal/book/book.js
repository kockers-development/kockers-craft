const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], root = document.documentElement, K = window.Kockers;
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches, sleep = (ms) => new Promise((r) => setTimeout(r, still() ? 0 : ms)), esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const works = [["Втулка заднего колеса", 2400, "Анна Лебедева"], ["Переборка вилки", 3800, "Игорь Савин"], ["Правка обода", 1100, "Ольга Мороз"], ["Замена цепи", 900, "Тимур Гараев"], ["Скрипит каретка", 1600, "Павел Юдин"], ["Тормозные колодки", 700, "Роман Ким"], ["Сборка колеса", 2900, "Дина Аксёнова"], ["Прокачка тормозов", 1500, "Вера Соколова"], ["Шиповка шин", 1200, "Денис Орлов"], ["Рулевая колонка", 1300, "Юля Ветрова"], ["Трос переключателя", 600, "Лев Дроздов"], ["Полная сборка", 5400, "Нина Белова"], ["Настройка скоростей", 800, "Артём Зуев"], ["Замена покрышек", 1800, "Мария Тихая"], ["Обмотка руля", 1200, "Глеб Рощин"], ["Чистка кассеты", 500, "Инна Седова"]];
const special = { 0: { due: -2, chat: [["Добрый день, как там моё колесо?"], ["Разобрали втулку, ждём подшипник", "me"], ["Успеете до выходных?"]] }, 1: { due: 1, ask: true, chat: [["Вилка готова на две трети, меняем сальники", "me"], ["Можно забрать в субботу?"]] }, 2: { due: -1 }, 3: { due: 0, ask: true, chat: [["Нужна цепь на 11 скоростей?"]] }, 4: { due: 1, chat: [["Сколько выйдет каретка?"], ["1\u00a0600\u00a0₽ с работой", "me", "lost"]] } };
const orders = works.map(([what, sum, who], i) => ({ id: i + 1, what, sum, who, due: i >> 2, ready: i > 6 && i % 3 === 0, ask: false, chat: [["Когда примерно будет готово?"], ["Напишем, как закончим", "me"], ["Хорошо, жду"]], ...special[i] }));
let cur = 1, filter = "all", span = 0;

const DAYS = ["день", "дня", "дней"], day = (n) => (n === 0 ? "Сегодня" : n === 1 ? "Завтра" : n === -1 ? "Вчера" : new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short" }).format(Date.now() + n * 864e5).replace(".", "")), money = (n) => (n ? `${K.num(n)}\u00a0₽` : "—");
const date = (n) => new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long" }).format(Date.now() + n * 864e5).replace(" ", "\u00a0");
const lost = (o) => o.chat.some((m) => m[2]), late = (o) => !o.ready && o.due < 0, waits = (o) => late(o) || lost(o) || (!o.ready && o.ask), word = (o) => (lost(o) && !late(o) ? "Ответ не ушёл" : o.ready ? "Готов" : o.due < 0 ? `Просрочен на ${K.plural(-o.due, DAYS)}` : o.ask ? "Ждёт ответа" : "В работе"), rank = (o) => (waits(o) ? (late(o) ? -500 : -100) : o.ready ? 900 : 0) + o.due, mark = (on) => (on ? " data-wait" : "");
const lbl = (t, n) => `<span class="lbl" data-text="${t}">${t}</span>${n == null ? "" : `<em>${n}</em>`}`;
const act = (o) => {
  if (!waits(o)) return o.ready ? "" : `<button type="button" class="t-btn ib s32" data-done="${o.id}" aria-label="Отметить готовым: ${esc(o.what)}">${K.icon("check")}</button>`;
  const [text, label] = late(o) ? ["Сдвинуть", "Сдвинуть срок"] : lost(o) ? ["Повторить", "Отправить ещё раз"] : ["Ответить", "Ответить"];
  return `<button type="button" class="t-btn s32" data-fix="${o.id}" data-wait aria-label="${label}: ${esc(o.what)}">${text}</button>`;
};

function fill(box, list, tag, cls, html) {
  const was = new Map([...box.children].map((e) => [e.dataset.id, e])), top = new Map([...box.children].map((e) => [e, e.getBoundingClientRect().top])), held = document.activeElement;
  const next = list.map((o) => { const e = was.get(String(o.id)) ?? Object.assign(document.createElement(tag), { className: cls }), h = html(o); e.dataset.id = o.id; e.toggleAttribute("data-wait", !!waits(o)); if (e.memo !== h) e.innerHTML = e.memo = h; return e; });
  if (next.length !== box.childElementCount || next.some((e, i) => e !== box.children[i])) box.replaceChildren(...next);
  if (held !== document.activeElement && document.contains(held)) held.focus({ preventScroll: true });
  if (still() || !was.size) return;
  for (const e of next) { const y = top.has(e) ? top.get(e) - e.getBoundingClientRect().top : null; if (y === null || Math.abs(y) > 130) e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, delay: 140, fill: "backwards" }); else if (Math.abs(y) > 1) e.animate([{ transform: `translateY(${y}px)` }, { transform: "none" }], { duration: 320, easing: "cubic-bezier(.2, 0, 0, 1)" }); }
}
function render() {
  const q = $("#find").value.trim().toLowerCase(), list = [...orders].sort((a, b) => rank(a) - rank(b) || a.id - b.id), n = orders.filter(waits).length, held = document.activeElement?.closest?.("[data-id]"), box = held?.parentElement, id = held?.dataset.id;
  const shown = list.filter((o) => (filter === "all" || (filter === "ready" ? o.ready : filter === "wait" ? waits(o) : !o.ready)) && (!q || `${o.what} ${o.who}`.toLowerCase().includes(q)));
  fill($("#rows"), shown, "tr", "", (o) => `<td class="what"><button type="button" class="open">${esc(o.what)}</button><small class="t-state">${word(o)}</small></td><td class="who">${esc(o.who)}</td><td class="due">${day(o.due)}</td><td class="st"><span class="t-state">${word(o)}</span></td><td class="num sum">${money(o.sum)}</td><td class="t-act">${act(o)}</td>`);
  fill($("#feed"), list.filter((o) => waits(o) || (!o.ready && o.due <= span)), "div", "t-setrow", (o) => `<span class="tx"><b>${esc(o.what)}</b><span class="t-state">${waits(o) ? word(o) : day(o.due)}</span></span>${act(o)}`);
  $$("#rows > tr").forEach((e) => e.setAttribute("aria-selected", +e.dataset.id === cur));
  if (box && !document.activeElement?.closest?.("[data-id]")) ($(`[data-id="${id}"] .t-btn`, box) ?? $(`[data-id="${id}"] .open`, box) ?? $("button", box))?.focus({ preventScroll: true });
  $("#calm").toggleAttribute("data-wait", n > 0); $("#calm").textContent = n ? `${K.plural(n, ["заказ ждёт", "заказа ждут", "заказов ждут"])} тебя` : "Всё в порядке";
  const ready = orders.filter((o) => o.ready).length; [orders.length, n, orders.length - ready, ready].forEach((v, i) => ($$("#filter em")[i].textContent = v));
  $("#nothing").hidden = shown.length > 0; $("#nothing b").textContent = q ? `По запросу «${$("#find").value.trim()}» ничего нет` : "Здесь пусто"; $("#clear").hidden = !q; talk();
}
const order = (id) => orders.find((o) => o.id === id), drop = (o, m) => o.chat.splice(o.chat.indexOf(m), 1), busy = new Set();
const bubble = ([text, by, failed]) => `<p class="t-msg${by ? ` ${by}` : ""}">${esc(text)}</p>${failed ? `<div class="t-note" data-wait><span>Не ушло</span><button type="button" class="t-btn s32" data-retry data-wait>Повторить</button></div>` : ""}`;
function talk() {
  const o = order(cur) ?? orders[0], box = $("#chat"), fresh = box.of !== o.id, want = o.chat.map(bubble);
  cur = o.id; $("#o-what").textContent = o.what; $("#o-by").textContent = `${o.who}, ${day(o.due).toLowerCase()}${o.sum ? `, ${money(o.sum)}` : ""}`;
  if (fresh) { box.replaceChildren(); box.items = []; box.of = o.id; $("#say-text").value = o.draft ?? ""; typing(); }
  let i = 0; while (i < want.length && box.items[i]?.html === want[i]) i += 1;
  if (i === want.length && i === box.items.length) return;
  const grew = !fresh && want.length > box.items.length;
  box.items.splice(i).forEach((x) => x.nodes.forEach((e) => e.remove()));
  want.slice(i).forEach((html) => { const nodes = [...document.createRange().createContextualFragment(html).childNodes]; box.append(...nodes); box.items.push({ html, nodes }); });
  box.scrollTop = 1e6; if (grew && !still()) box.lastElementChild.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 240, easing: "cubic-bezier(.2, 0, 0, 1)" });
}
async function settle(id, change, text) {
  if (busy.has(id)) return;
  busy.add(id);
  const o = order(id), rows = $$(`:is(#rows, #feed) > [data-id="${id}"][data-wait]`), lit = [...rows, ...rows.flatMap((e) => $$("[data-wait]", e)), ...(id === cur && lost(o) ? $$("#chat [data-wait]") : [])];
  if (lit.length) { rows.forEach((e) => (e.memo = null)); lit.forEach((e) => e.removeAttribute("data-wait")); K.sound.done(); await sleep(190); }
  busy.delete(id);
  const undo = change(o); render(); K.toast(text(o), undo && { action: "Вернуть", onAction: () => { undo(); render(); $(`#rows [data-id="${id}"] .t-btn`)?.focus({ preventScroll: true }); } });
}
const shift = (id) => settle(id, (o) => { const was = o.due, m = [`Срок сдвинут на ${date(Math.max(was, 0) + 3)}`, "sys"]; o.due = Math.max(was, 0) + 3; o.chat.push(m); return () => { o.due = was; drop(o, m); }; }, (o) => `Срок сдвинут на ${date(o.due)}`);
const done = (id) => settle(id, (o) => { o.ready = true; return () => (o.ready = false); }, (o) => `Заказ «${o.what}» готов`);
const resend = (id) => settle(id, (o) => { o.chat.forEach((m) => (m.length = Math.min(m.length, 2))); }, () => "Ответ ушёл");
const pick = (id, write) => { cur = id; render(); if (write || innerWidth < 1241) $(".talk").scrollIntoView({ block: "nearest", behavior: still() ? "auto" : "smooth" }); if (write) $("#say-text").focus({ preventScroll: true }); };
const typing = () => { const text = $("#say-text").value; order(cur).draft = text; $("#send").toggleAttribute("data-wait", !!text.trim()); };

$("#filter").innerHTML = [["all", "Все"], ["wait", "Ждут тебя"], ["work", "В работе"], ["ready", "Готовы"]].map(([v, t], i) => `<button type="button" data-value="${v}" aria-pressed="${!i}">${lbl(t, 0)}</button>`).join("");
$("#span").innerHTML = [[0, "Сегодня"], [2, "Три дня"], [99, "Все"]].map(([v, t], i) => `<button type="button" data-value="${v}" aria-pressed="${!i}">${lbl(t)}</button>`).join("");
K.keys(); K.quiet(); K.mountIcons(); K.tips(); K.hand(); render();

const paper = K.segment($("#theme"), { onChange: (v) => (root.dataset.theme = v) }); if (root.dataset.theme === "light") paper.set("light", true);
K.segment($("#filter"), { onChange: (v) => { filter = v; render(); $("#scroll").scrollTop = 0; } }); K.segment($("#span"), { onChange: (v) => { span = +v; $("#h-day").textContent = { 0: "Сегодня", 2: "Ближайшие три дня", 99: "Все заказы" }[v]; render(); $("#feed").scrollTop = 0; } }); K.segment($("#period")); K.tabs($("#tabs")); K.select($("#sort"));
K.select($("#acc"), { onChange: (v) => (root.dataset.acc = v) });
K.toggles(document, { onChange: (t, on) => { if (t.id === "sound") { K.sound.on = on; K.sound.tap(); } if (t.id === "slow") root.classList.toggle("slow", on); } });
document.addEventListener("click", (e) => {
  const b = e.target.closest?.("[data-fix], [data-done], [data-retry]"); if (!b) return;
  if ("retry" in b.dataset) { resend(cur).then(() => $("#say-text").focus({ preventScroll: true })); return; }
  const o = order(+(b.dataset.fix ?? b.dataset.done)); if (b.dataset.done) done(o.id); else if (late(o)) shift(o.id); else if (lost(o)) resend(o.id); else pick(o.id, true);
});
$("#rows").onclick = (e) => { const tr = e.target.closest("tr"); if (tr && !e.target.closest(".t-btn")) pick(+tr.dataset.id); };
$("#find").oninput = render; $("#clear").onclick = () => { $("#find").value = ""; render(); $("#find").focus(); };
$("#say-text").oninput = typing;
$("#say").onsubmit = (e) => { e.preventDefault(); const f = $("#say-text"), o = order(cur), t = f.value.trim(); if (!t) return f.focus(); o.chat.push([t, "me"]); o.ask = false; f.value = ""; typing(); K.sound.done(); render(); };

$("#noise .t-note .t-btn").onclick = async () => { $$("#noise [data-wait]").forEach((x) => x.removeAttribute("data-wait")); K.sound.done(); await sleep(190); $("#noise .t-note").remove(); $("#noise .t-tg").focus({ preventScroll: true }); };
for (const id of ["loud", "off"]) $(`#${id}`).oninput = (e) => ($(`output[for="${id}"]`).textContent = `${e.target.value} %`);
const pool = [["Скрипит каретка", "Подшипник приедет 30 декабря"], ["Переборка вилки", "Сальники приедут 31 декабря"], ["Сборка колеса", "Спицы приедут 2 января"]];
$("#parts-add").onclick = () => { const [a, b] = pool.find(([a]) => !$(`#parts [data-part="${a}"]`)); $("#parts").insertAdjacentHTML("beforeend", `<div class="t-setrow" data-part="${a}"><span class="tx"><b>${a}</b><span>${b}</span></span><button type="button" class="t-btn s32" aria-label="Принять деталь: ${a}">Принять</button></div>`); if (!still()) $("#parts").lastElementChild.animate([{ opacity: 0, transform: "translateY(-6px)" }, { opacity: 1, transform: "none" }], { duration: 240, easing: "cubic-bezier(.2, 0, 0, 1)" }); if ($("#parts").childElementCount > 2) { $("#parts-add").hidden = true; $("#parts > :last-child button").focus({ preventScroll: true }); } };
$("#parts").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; b.closest(".t-setrow").remove(); $("#parts-add").hidden = false; ($("#parts button") ?? $("#parts-add")).focus({ preventScroll: true }); };
const client = $("#c-name"), tel = $("#c-tel"), told = (f, text) => { f.closest(".t-field").classList.toggle("err", !!text); f.setAttribute("aria-invalid", !!text); $(`#${f.id}-e`).textContent = text; return !text; };
const check = () => { const n = 11 - tel.value.replace(/\D/g, "").length, named = told(client, client.value.trim() ? "" : "Впиши имя клиента"); return told(tel, n > 0 ? `Не хватает ${K.plural(n, ["цифры", "цифр", "цифр"])}` : n < 0 ? K.plural(-n, ["лишняя цифра", "лишние цифры", "лишних цифр"]) : "") && named; };
$("#client").oninput = () => { $("#c-save").toggleAttribute("data-wait", check()); $("#c-save").textContent = "Сохранить"; }; $("#client").onsubmit = (e) => { e.preventDefault(); if (!check()) return (client.value.trim() ? tel : client).focus(); $("#c-save").removeAttribute("data-wait"); $("#c-save").textContent = "Сохранено"; K.sound.done(); };

const goods = [["Цепь, 11 скоростей", 2900, 4], ["Тормозные колодки", 750, 18], ["Камера 29″", 480, 26], ["Подшипник 6805", 320, 9], ["Трос переключателя", 260, 31], ["Покрышка 29″", 3400, 6], ["Втулка задняя", 5200, 2], ["Педали", 2600, 3]];
$("#stock").innerHTML = goods.map(([a, p, n], i) => `<div class="t-tile"><b>${a}</b><span class="num">${money(p)}, ${n}\u00a0шт.</span><button type="button" class="t-btn s32" data-buy="${i}" aria-label="В заказ: ${a}">В заказ</button></div>`).join("");
$("#stock").onclick = (e) => { const b = e.target.closest("[data-buy]"); if (!b) return; const [a, p] = goods[b.dataset.buy], o = order(cur), m = [`${a}: в заказе, ${money(p)}`, "sys"]; o.sum += p; o.chat.push(m); render(); K.toast(`${a}: в заказе «${o.what}»`, { action: "Вернуть", onAction: () => { o.sum -= p; drop(o, m); render(); b.focus({ preventScroll: true }); } }); };

$("#k-save").onclick = (e) => { const b = e.currentTarget; b.removeAttribute("data-wait"); K.sound.done(); b.textContent = "Сохранено"; setTimeout(() => { b.textContent = "Сохранить"; b.setAttribute("data-wait", ""); }, 2600); };
$("#fail .t-btn").onclick = (e) => { const b = e.currentTarget, box = $("#fail"), t = $("span", box); box.removeAttribute("data-wait"); b.removeAttribute("data-wait"); K.sound.done(); t.textContent = "Копия создана"; box.focus({ preventScroll: true }); b.hidden = true; setTimeout(() => { t.textContent = "Копия не создана: пропала связь"; b.hidden = false; box.setAttribute("data-wait", ""); b.setAttribute("data-wait", ""); }, 3200); };
$("#tag button").onclick = () => { const line = $("#tag").parentElement; line.tabIndex = -1; line.focus({ preventScroll: true }); $("#tag").hidden = true; K.toast("Метка убрана", { action: "Вернуть", onAction: () => { $("#tag").hidden = false; $("#tag button").focus({ preventScroll: true }); } }); };
K.dropzone($("#drop-zone"), { onFiles: (f) => ($("#drop-zone b").textContent = f[0].name) });
let run = 0; $("#run").onclick = (e) => { const b = e.currentTarget, bar = $("#prog i"), say = (k) => { bar.style.width = `${k}%`; $("#prog").setAttribute("aria-valuenow", k); }; if (run) { clearInterval(run); run = 0; say(0); b.textContent = "Начать"; $("#prog-t").textContent = "Выгрузка остановлена"; return; } let k = 0; b.textContent = "Остановить"; run = setInterval(() => { k = Math.min(100, k + 10); say(k); $("#prog-t").textContent = `Выгружено ${k} %`; if (k === 100) { clearInterval(run); run = 0; b.textContent = "Ещё раз"; } }, 260); };
$("#ping").onclick = () => K.toast("Копия создана");
$("#copy").onclick = async () => { await navigator.clipboard.writeText($("#code").textContent); $("#copy span").textContent = "Скопировано"; setTimeout(() => ($("#copy span").textContent = "Скопировать"), 1600); };

const over = Object.fromEntries($$("dialog").map((d) => [d.id, K.dialog(d)]));
document.addEventListener("click", (e) => { const o = e.target.closest?.("[data-open]"), c = e.target.closest?.("[data-close]"); if (o) { if (o.dataset.open === "add") { $("#add-f").reset(); $("#a-ok").removeAttribute("data-wait"); } over[o.dataset.open].open(); if (o.dataset.open === "add") $("#a-what").focus(); } if (c) { over[c.closest("dialog").id].close(); if (c.dataset.close) K.toast("Заказ удалён", { action: "Вернуть" }); } });
$("#a-what").oninput = (e) => $("#a-ok").toggleAttribute("data-wait", !!e.target.value.trim());
$("#add-f").onsubmit = (e) => { e.preventDefault(); const what = $("#a-what").value.trim(); if (!what) return $("#a-what").focus(); cur = Math.max(...orders.map((o) => o.id)) + 1; orders.push({ id: cur, what, who: $("#a-who").value.trim() || "Без клиента", sum: 0, due: 0, ready: false, ask: false, chat: [] }); over.add.close(); $("#find").value = ""; render(); K.toast("Заказ добавлен"); };
