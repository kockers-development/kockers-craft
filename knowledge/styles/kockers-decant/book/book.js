(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], root = document.documentElement;
  const wide = innerWidth > 900, hot = matchMedia("(prefers-reduced-motion: reduce)");

  for (const img of $$("[data-shot] img")) img.addEventListener("error", () => { img.hidden = true; });

  let shown = -1, busy = false;
  const asked = new URLSearchParams(location.search).get("theme");
  const theme = (t) => { root.dataset.theme = t; $("#theme").textContent = t === "dark" ? "День" : "Ночь"; for (const e of $$(".mast, .mast > *, .clock, .clock > *")) e.removeAttribute("data-theme"); if (shown >= 0) pass(); };
  theme(asked === "dark" ? "dark" : "light");
  $("#theme").onclick = () => theme(root.dataset.theme === "dark" ? "light" : "dark");
  addEventListener("message", (e) => { if (e.data?.type === "craft:theme") theme(e.data.theme === "dark" ? "dark" : "light"); });

  const sound = [$("#feel"), $("#feel-2")];
  sound.forEach((b) => (b.onclick = () => { Law.feel.set(!Law.feel.on); if (Law.feel.on) Law.feel.play("pour", 9000); }));
  document.addEventListener("feel", (e) => { $("#feel").setAttribute("aria-pressed", e.detail); $("#feel-2").textContent = e.detail ? "Выключить звук" : "Включить звук"; });

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const time = (h) => `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.floor(h % 1 * 60)).padStart(2, "0")}`;
  const pass = () => {
    busy = false; const max = root.scrollHeight - innerHeight, day = max > 0 ? Math.min(1, scrollY / max) : 0, h = day * 24;
    root.style.setProperty("--day", day.toFixed(4)); root.style.setProperty("--hour", h.toFixed(2));
    $("#clock").textContent = time(Math.min(h, 23.999)); const left = h > 23.95 ? 0 : Math.max(1, Math.round(24 - h)); $("#ahead").textContent = left ? `${Law.forms(left, ["остался", "осталось", "осталось"])} ${left}\u00a0${Law.forms(left, ["час", "часа", "часов"])}` : "сутки прошли";
    if (Math.abs(h - shown) > .3) { shown = h; Decant.wake(); }
    for (const bar of [$(".mast"), $(".clock")]) {
      const top = bar.matches(".mast"), slim = innerWidth <= 900, box = bar.getBoundingClientRect(), under = (x, y) => document.elementsFromPoint(Math.min(innerWidth - 2, x), clamp(y, 1, innerHeight - 2)).find((q) => q.closest(".plate"));
      const tint = (e, el) => { const t = el?.closest("[data-theme]")?.dataset.theme; if (t === e.dataset.theme) return; if (t) e.dataset.theme = t; else e.removeAttribute("data-theme"); };
      const edge = under(innerWidth / 2, top ? 1 : innerHeight - 2), plate = edge?.closest(".plate"), r = plate?.getBoundingClientRect(), bare = !plate || plate.matches(slim ? ".bed, .street" : ".bed, .street, .end, .matter");
      const veil = !bare && (slim || (top ? r.top < -24 : r.bottom > innerHeight + 34)), cut = bare ? 200 : top ? clamp(box.bottom - r.bottom, 0, box.height) : clamp(r.top - box.top + 26, 0, box.height + 26);
      bar.toggleAttribute("data-veil", veil); bar.style.setProperty("--cut", `${cut.toFixed(1)}px`); tint(bar, edge);
      for (const b of bar.children) { const q = b.getBoundingClientRect(), y = q.top + q.height / 2, own = veil && (top ? y < r.bottom : y > r.top); tint(b, own ? edge : under(q.left + q.width / 2, y)); }
    }
  };
  addEventListener("scroll", () => { if (!busy) { busy = true; requestAnimationFrame(pass); } }, { passive: true }); addEventListener("resize", pass); pass();

  const tabs = $$("[data-tabs]").map((t) => Kockers.tabs(t, { onChange: (b) => t.dispatchEvent(new CustomEvent("change", { detail: { index: $$("[role=tab]", t).indexOf(b) } })) })); Kockers.keys();

  const day = $("#day"), log = $("#log"), days = [{ ...day.values }, { past: 0, work: 8, screen: 2, book: 1, road: 2, food: 2, sleep: 9 }], starts = days.map((d) => ({ ...d })); let which = 0;
  const names = { past: "Прожито", work: "Работа", screen: "Телефон", book: "Книга", road: "Дорога", food: "Еда", sleep: "Сон" }, order = Object.keys(names), sum = (v) => order.reduce((n, k) => n + v[k], 0);
  const paint = () => {
    const v = (days[which] = { ...day.values }), was = starts[which], rest = sum(v) - v.past;
    $(".head .d-label").textContent = which ? "Пятница, 25 декабря" : "Четверг, 24 декабря"; $("#left").textContent = `${rest}\u00a0${Law.forms(rest, ["час", "часа", "часов"])}`;
    $("#sum tbody").innerHTML = order.map((k) => { const d = v[k] - was[k]; return `<tr><td>${names[k]}</td><td>${was[k]}</td><td>${v[k]}</td><td>${d > 0 ? "+" : d < 0 ? "−" : ""}${Math.abs(d)}</td></tr>`; }).join("");
    $$("#sum tfoot td").forEach((td, i) => (td.textContent = [sum(was), sum(v), sum(v) - sum(was)][i]));
    $("#receipt tbody").innerHTML = order.map((k) => `<tr><td>${names[k]}</td><td>${v[k]}</td></tr>`).join("");
  };
  paint();
  const note = (t) => { const li = document.createElement("li"); li.textContent = t; log.prepend(li); while (log.children.length > 3) log.lastChild.remove(); };
  day.addEventListener("pour", ({ detail: d }) => { paint(); note(d.text); if (!d.back) Law.toast({ text: d.text, quiet: true, undo: () => day.undo() }); });
  $("#app [data-tabs]").addEventListener("change", ({ detail }) => { if (detail.index === which) return; which = detail.index; day.fill(days[which]); paint(); log.replaceChildren(); note(which ? "Завтра ещё не началось, прожитого нет" : `Сегодня прожито ${days[0].past} часов`); });

  const edge = $("#edge"), pull = $("input", edge);
  pull.addEventListener("input", () => { const [a, b] = $$("b", edge); a.textContent = pull.value; b.textContent = 10 - pull.value; pull.setAttribute("aria-valuetext", `Работа ${pull.value}, телефон ${10 - pull.value}`); Law.feel.play("tick", 9000); });

  const memo = $("#memo"), rest = () => { const n = memo.maxLength - memo.value.length; $("#memo-left").textContent = n ? `${Law.forms(n, ["Остался", "Осталось", "Осталось"])} ${n}\u00a0${Law.forms(n, ["знак", "знака", "знаков"])}` : "Знаки кончились: чтобы дописать, что-нибудь сократи"; };
  memo.addEventListener("input", rest); rest();

  const flow = $("#flow"), bar = $("progress", flow), go = $("#flow-go"); let run = 0;
  const step = () => { flow.paint(); const gb = (100 - bar.value) / 100 * 3.4; $("#flow-text").textContent = bar.value >= 100 ? "Перелито 3,4\u00a0ГБ" : `Осталось ${gb.toFixed(1).replace(".", ",")}\u00a0ГБ`; };
  go.onclick = () => { cancelAnimationFrame(run); go.disabled = true; const t0 = performance.now(), len = hot.matches ? 1 : 4200; const f = (t) => { const k = Math.min(1, (t - t0) / len); bar.value = 100 * k; step(); if (k < 1) run = requestAnimationFrame(f); else { go.disabled = false; Law.feel.play("snap", 700); } }; run = requestAnimationFrame(f); };
  step();

  const lack = Law.dialog($("#lack"));
  $("#ask").onclick = (e) => {
    const picks = $$("input[name=from]"); for (const p of picks) { const { value } = day.find(p.value); p.disabled = value < 2; $("b", p.parentElement).textContent = `${value}\u00a0${Law.forms(value, ["час", "часа", "часов"])}`; }
    const free = picks.filter((p) => !p.disabled); if (!free.length) return Law.toast({ text: "Ни в телефоне, ни в работе уже нет двух часов" });
    if (!free.some((p) => p.checked)) free[0].checked = true; lack.open(e.currentTarget);
  };
  $("#lack").addEventListener("close", (e) => { if (e.target.returnValue !== "ok") return; const from = $("input[name=from]:checked").value; if (!day.pour(from, "sleep", 2)) Law.toast({ text: `Из ${day.find(from).out} двух часов уже не взять` }); e.target.returnValue = ""; });

  const drops = $("#drops");
  [14, 26, 44, 74, 118, 170].forEach((d) => { const i = document.createElement("i"); i.dataset.body = ""; i.dataset.bow = "0"; i.dataset.window = d > 60 ? 1 : 0; i.style.cssText = `width:${d}px;height:${d}px`; if (d < 40) i.dataset.capillary = d / 2; drops.append(i); });
  { const i = document.createElement("i"); i.dataset.body = ""; i.dataset.capillary = "20"; drops.append(i); }
  const slice = (w, tall = 44, wet = 2.85) => {
    const a = tall / 2 / Math.sin(wet / 2), run = (k) => { let x = 0, y = 0, f = 0; const p = [[0, 0]]; while (f < wet && x < w && p.length < 4000) { f += (k + y / a / a) * .25; x += Math.cos(f) * .25; y += Math.sin(f) * .25; p.push([x, y]); } return p; };
    let lo = 1e-12, hi = 1; for (let i = 0; i < 60; i++) { const k = Math.sqrt(lo * hi); if (Math.max(...run(k).map((q) => q[0])) > w / 2) lo = k; else hi = k; } return run(hi);
  };
  const side = $("#profile"), draw = () => {
    const box = drops.getBoundingClientRect(), base = 52; let d = "";
    for (const i of drops.querySelectorAll("i")) {
      const r = i.getBoundingClientRect(), x = r.left - box.left, w = Math.min(r.width, 260), flat = r.width - w, p = slice(w).filter((_, n, l) => n % 5 === 0 || n === l.length - 1), high = p.at(-1)[1], at = (q, s) => `${(x + w / 2 + (s > 0 ? flat : 0) + q[0] * s).toFixed(1)} ${(base - high + q[1]).toFixed(1)}`;
      d += `M${p.toReversed().map((q) => at(q, -1)).join("L")}L${p.map((q) => at(q, 1)).join("L")}Z`;
    }
    side.innerHTML = `<defs><linearGradient id="fade" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="glass" maskUnits="userSpaceOnUse" x="0" y="0" width="${box.width}" height="${base}"><rect width="${box.width}" height="${base}" fill="url(#fade)"/></mask></defs><path d="${d}" fill="var(--accent)"/><g transform="translate(0 ${base * 2 + 3}) scale(1 -1)" mask="url(#glass)"><path d="${d}" fill="var(--accent)"/></g>`;
  };
  new ResizeObserver(draw).observe(drops);

  const keys = $("#keys"), scale = wide ? Math.min(1.05, (keys.clientWidth - 7 * 16) / 1305) : .68;
  for (let n = 1; n <= 8; n++) { const d = Math.sqrt(n * 6400) * scale, b = document.createElement("button"); b.type = "button"; b.dataset.body = ""; b.dataset.bow = "0"; b.dataset.window = "1"; b.style.cssText = `width:${d}px;height:${d}px`; const hz = Math.round(Law.feel.tone(n * 9800)); b.innerHTML = `<b>${n}</b>${n > 1 || wide ? `<span>${hz}\u00a0Гц</span>` : ""}`; b.setAttribute("aria-label", `${n} ${Law.forms(n, ["час", "часа", "часов"])}, ${hz} ${Law.forms(hz, ["герц", "герца", "герц"])}`); b.onclick = () => { if (!Law.feel.on) Law.feel.set(true); Law.feel.play("join", n * 9800); }; keys.append(b); }

  const word = $("#specimen"), wideIn = $("#wide");
  const setWord = () => { const s = +wideIn.value; Law.ink(word, s); $("#wide-out").textContent = `${s}\u00a0%`; $("#heavy-out").textContent = Law.weight(s); wideIn.setAttribute("aria-valuetext", `${s} ${Law.forms(s, ["процент", "процента", "процентов"])}, вес ${Law.weight(s)}`); };
  wideIn.addEventListener("input", setWord); setWord();

  const neck = $("#neck"), [a, b] = $$("i", neck), ten = $("#tension"); let cut = false, touched = false; b.tieTo = a;
  const stretch = () => {
    const W = neck.clientWidth, H = neck.clientHeight, t = ten.value / 100, R = Math.min(H * .47, W * .2), r = R * .56, reach = r * .42, full = W - 6 - r * 2.7, x = full - r * 1.2 + t * r * 2.9, out = Math.min(1, Math.max(0, (x - full + r) / (2 * r))), wide1 = full - Math.PI * r * r * out / (2 * R), gap = x - r - wide1;
    a.style.cssText = `left:0;top:${H / 2 - R}px;width:${wide1}px;height:${R * 2}px;border-radius:${R}px`; b.style.cssText = `left:${x - r}px;top:${H / 2 - r}px;width:${r * 2}px;height:${r * 2}px`; 
    cut = gap > reach || (cut && gap > reach * .1); ten.setAttribute("aria-valuetext", cut ? "Капля оторвалась" : ((p) => `Натяжение ${p} ${Law.forms(p, ["процент", "процента", "процентов"])}`)(Math.round(100 * Math.min(1, Math.max(0, gap / reach)))));
  };
  const setTen = (v) => { ten.value = v; ten.closest(".d-split").paint(); stretch(); };
  ten.addEventListener("input", () => { touched = true; stretch(); }); new ResizeObserver(stretch).observe(neck);
  new IntersectionObserver(([e], io) => { if (!e.isIntersecting) return; io.disconnect(); if (hot.matches) { setTen(58); return; } const t0 = performance.now(); const go = (t) => { if (touched) return; const k = Math.min(1, (t - t0 - 500) / 2600); if (k > 0) setTen(59 * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(go); }; requestAnimationFrame(go); }, { threshold: .9 }).observe(neck);
  { const film = $("#film"), w = (film.width = 700); film.height = 1; const c = film.getContext("2d"), im = c.createImageData(w, 1), L = [640, 535, 455]; for (let x = 0; x < w; x++) { const v = L.map((l) => .5 - .5 * Math.cos(4 * Math.PI * 1.33 * (100 + x * .27) / l)), y = v[0] * .3 + v[1] * .59 + v[2] * .11; v.forEach((q, k) => (im.data[x * 4 + k] = 255 * Math.min(1, .80 + (q / Math.max(y, .3) - 1) * .42))); im.data[x * 4 + 3] = 255; } c.putImageData(im, 0, 0); }
  const copy = (c) => navigator.clipboard?.writeText(c).then(() => Law.toast({ text: `${c} в буфере`, life: 2400 }), () => Law.toast({ text: `Буфер недоступен, скопируй вручную: ${c}` }));
  const swatches = () => { const css = getComputedStyle(root), at = (v) => css.getPropertyValue(v).trim(); $("#tones").replaceChildren(...[["Фарфор", "--ground", 30], ["Карточка", "--surface", 15], ["Чернила", "--fg", 14], ["Ртуть", "--accent", 12], ["Отсвет", "--accent-2", 11], ["Кромка", "--rim", 11], ["Прожитое", "--dry", 15], ["Ошибка", "--danger", 9]].map(([n, v, k]) => { const c = at(v), l = parseInt(c.slice(1, 3), 16) * .3 + parseInt(c.slice(3, 5), 16) * .59 + parseInt(c.slice(5, 7), 16) * .11, e = document.createElement("button"); e.type = "button"; e.style.cssText = `--c:${c};--t:${l > 130 ? "#0c0d12" : "#ffffff"};--n:${k}`; e.innerHTML = `<b>${n}</b><span>${c}</span>`; e.setAttribute("aria-label", `${n}, ${c}. Скопировать`); e.onclick = () => copy(c); return e; })); };
  swatches(); new MutationObserver(swatches).observe(root, { attributes: true, attributeFilter: ["data-theme"] });

  const lay = (s) => {
    const g = $(".glass", s), w = +g.dataset.w, h = +g.dataset.h, W = s.clientWidth, H = s.clientHeight, q = s.dataset.quad.split(" ").map((p) => p.split(",").map((v, i) => v / 100 * (i ? H : W)));
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q, dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3, det = dx1 * dy2 - dx2 * dy1, m = (dx3 * dy2 - dx2 * dy3) / det, n = (dx1 * dy3 - dx3 * dy1) / det;
    const t = [(x1 - x0 + m * x1) / w, (y1 - y0 + m * y1) / w, 0, m / w, (x3 - x0 + n * x3) / h, (y3 - y0 + n * y3) / h, 0, n / h, 0, 0, 1, 0, x0, y0, 0, 1];
    g.style.width = `${w}px`; g.style.height = `${h}px`; g.style.transform = `matrix3d(${t.map((v) => +v.toFixed(8)).join()})`;
  };
  $$(".scene").forEach((s) => new ResizeObserver(() => lay(s)).observe(s));
})();
