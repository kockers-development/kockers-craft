(function () {
  "use strict";
  var root = document.documentElement;
  var ICONS = {
"search": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"11\" cy=\"11\" r=\"7\"/><path d=\"m20 20-3.6-3.6\"/></g>",
"inbox": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M22 12h-6l-2 3h-4l-2-3H2\"/><path d=\"M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z\"/></g>",
"book": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20\"/></g>",
"send": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m22 2-7 20-4-9-9-4z\"/><path d=\"M22 2 11 13\"/></g>",
"tag": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12.59 2.59A2 2 0 0 0 11.17 2H4a2 2 0 0 0-2 2v7.17a2 2 0 0 0 .59 1.42l8.7 8.7a2.43 2.43 0 0 0 3.42 0l6.58-6.58a2.43 2.43 0 0 0 0-3.42z\"/><circle cx=\"7.5\" cy=\"7.5\" r=\"1\"/></g>",
"activity": "<path d=\"M22 12h-4l-3 9L9 3l-3 9H2\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
"settings": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M20 7h-9\"/><path d=\"M14 17H5\"/><circle cx=\"17\" cy=\"17\" r=\"3\"/><circle cx=\"7\" cy=\"7\" r=\"3\"/></g>",
"copy": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect width=\"14\" height=\"14\" x=\"8\" y=\"8\" rx=\"2\"/><path d=\"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2\"/></g>",
"trash": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3 6h18\"/><path d=\"M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6\"/><path d=\"M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2\"/></g>",
"x": "<path d=\"M18 6 6 18M6 6l12 12\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"/>",
"check": "<path d=\"M20 6 9 17l-5-5\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.25\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
"check-thin": "<path d=\"M20 6 9 17l-5-5\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
"plus": "<path d=\"M12 5v14M5 12h14\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"/>",
"minus": "<path d=\"M5 12h14\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.25\" stroke-linecap=\"round\"/>",
"square": "<rect x=\"5\" y=\"5\" width=\"14\" height=\"14\" rx=\"2\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.25\"/>",
"close": "<path d=\"M18 6 6 18M6 6l12 12\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.25\" stroke-linecap=\"round\"/>",
"up": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m5 12 7-7 7 7\"/><path d=\"M12 19V5\"/></g>",
"sliders": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6\"/></g>",
"image": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><circle cx=\"9\" cy=\"9\" r=\"2\"/><path d=\"m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21\"/></g>",
"sun": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41\"/></g>",
"moon": "<path d=\"M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
"keyboard": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect width=\"20\" height=\"14\" x=\"2\" y=\"5\" rx=\"2\"/><path d=\"M6 9h.01M10 9h.01M14 9h.01M18 9h.01M8 13h.01M12 13h.01M16 13h.01M7 16h10\"/></g>",
"folder": "<path d=\"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
"alert": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 8v4M12 16h.01\"/></g>",
"undo": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M9 14 4 9l5-5\"/><path d=\"M4 9h10.5a5.5 5.5 0 0 1 0 11H11\"/></g>",
"chevron": "<path d=\"m9 18 6-6-6-6\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
"more": "<g fill=\"currentColor\"><circle cx=\"5\" cy=\"12\" r=\"1.6\"/><circle cx=\"12\" cy=\"12\" r=\"1.6\"/><circle cx=\"19\" cy=\"12\" r=\"1.6\"/></g>",
"bell": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9\"/><path d=\"M10.3 21a1.94 1.94 0 0 0 3.4 0\"/></g>"
};
  var css = function (name, fallback) {
    var v = getComputedStyle(root).getPropertyValue(name).trim();
    return v || fallback;
  };
  var ms = function (name, fallback) { var v = parseFloat(css(name, "")); return isNaN(v) ? fallback : v; };
  var still = function () { return matchMedia("(prefers-reduced-motion: reduce)").matches; };

  function icon(name, size, label) {
    var body = ICONS[name];
    if (!body) return "";
    var s = size || 16;
    var a11y = label ? ' role="img" aria-label="' + label + '"' : ' aria-hidden="true"';
    return '<svg class="t-ic" width="' + s + '" height="' + s + '" viewBox="0 0 24 24"' + a11y + ">" + body + "</svg>";
  }
  function whole(scan) {
    scan();
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", scan, { once: true });
  }
  function mountIcons(scope) {
    if (!scope) { whole(function () { mountIcons(document); }); return; }
    scope.querySelectorAll("i[data-icon]").forEach(function (el) {
      var tmp = document.createElement("span");
      tmp.innerHTML = icon(el.dataset.icon, +el.dataset.size || 16, el.getAttribute("aria-label"));
      var svg = tmp.firstChild;
      if (!svg) return;
      if (el.className) svg.setAttribute("class", "t-ic " + el.className);
      el.replaceWith(svg);
    });
  }

  var NAV = { Tab: 1, ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1, Home: 1, End: 1, PageUp: 1, PageDown: 1 };
  var keysOn = false;
  function keys() {
    if (keysOn) return;
    keysOn = true;
    addEventListener("keydown", function (e) { if (NAV[e.key]) root.setAttribute("data-keys", ""); }, true);
    addEventListener("pointerdown", function () { root.removeAttribute("data-keys"); }, true);
  }

  var mq = matchMedia("(prefers-color-scheme: light)");
  var mode = "system";
  function apply() { root.dataset.theme = mode === "system" ? (mq.matches ? "light" : "dark") : mode; }
  var theme = {
    follow: function () { mode = "system"; apply(); mq.addEventListener("change", function () { if (mode === "system") apply(); }); },
    set: function (m) { mode = m; apply(); },
    get: function () { return root.dataset.theme || "dark"; }
  };

  var PRESETS = {
    menu:   { inn: [{ opacity: 0, transform: "translateY(-4px) scale(.96)" }, { opacity: 1, transform: "none" }], out: [{ opacity: 1 }, { opacity: 0 }], i: "--dur-hover", o: "--dur-out-menu" },
    dialog: { inn: [{ opacity: 0, transform: "translateY(8px) scale(.98)" }, { opacity: 1, transform: "none" }], out: [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(4px) scale(.98)" }], i: "--dur-in", o: "--dur-out" },
    scrim:  { inn: [{ opacity: 0 }, { opacity: 1 }], i: "--dur-in", o: "--dur-out" },
    toast:  { inn: [{ opacity: 0, transform: "translateY(14px) scale(.94)" }, { opacity: 1, transform: "none" }], i: "--dur-in", o: "--dur-out" },
    sheet:  { inn: [{ transform: "translateX(calc(100% + 24px))" }, { transform: "none" }], i: "--dur-sheet", o: "--dur-out-sheet", ei: "--ease-sheet", eo: "--ease-sheet-out" },
    fade:   { inn: [{ opacity: 0 }, { opacity: 1 }], i: "--dur-hover", o: "--dur-out-menu" }
  };
  if (matchMedia("(max-width: 599px)").matches) PRESETS.sheet.inn = [{ transform: "translateY(100%)" }, { transform: "none" }];
  function preset(p) { return typeof p === "string" ? PRESETS[p] : p; }
  function show(el, p) {
    p = preset(p || "fade");
    el.hidden = false;
    if (still()) return Promise.resolve();
    return el.animate(p.inn, { duration: ms(p.i, 200), easing: css(p.ei || "--ease", "cubic-bezier(0.2, 0, 0, 1)") }).finished;
  }
  function hide(el, p) {
    p = preset(p || "fade");
    if (still() || el.hidden) { el.hidden = true; return Promise.resolve(); }
    var frames = p.out || p.inn.slice().reverse();
    var a = el.animate(frames, { duration: ms(p.o, 150), easing: css(p.eo || "--ease", "cubic-bezier(0.2, 0, 0, 1)"), fill: "forwards" });
    return a.finished.then(function () { el.hidden = true; a.cancel(); });
  }

  function guardScrim(scrim, onClose) {
    var down = false;
    scrim.addEventListener("pointerdown", function (e) { down = e.target === scrim; });
    scrim.addEventListener("pointerup", function (e) { if (down && e.target === scrim) onClose(); down = false; });
  }

  function nativeDialog(el, opts) {
    var api = {
      open: function () { if (!el.open) el.showModal(); return show(el, "dialog"); },
      close: function () { if (!el.open) return Promise.resolve(); return hide(el, "dialog").then(function () { el.close(); el.hidden = false; }); }
    };
    function cancel() {
      if (opts.beforeClose && opts.beforeClose() === false) return;
      api.close();
      opts.onCancel && opts.onCancel();
    }
    el.addEventListener("cancel", function (e) { e.preventDefault(); cancel(); });
    el.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && opts.onConfirm && !(e.target && (e.target.tagName === "TEXTAREA" || e.target.tagName === "BUTTON"))) { e.preventDefault(); opts.onConfirm(); }
    });
    function outside(e) {
      var r = el.getBoundingClientRect();
      return e.target === el && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
    }
    var down = false;
    el.addEventListener("pointerdown", function (e) { down = outside(e); });
    el.addEventListener("pointerup", function (e) { if (down && outside(e)) cancel(); down = false; });
    return api;
  }

  function dialog(scrim, opts) {
    opts = opts || {};
    if (scrim.tagName === "DIALOG") return nativeDialog(scrim, opts);
    var box = scrim.querySelector(".t-dlg");
    var api = {
      open: function () { show(scrim, "scrim"); if (box) show(box, "dialog"); addEventListener("keydown", onKey, true); },
      close: function () { removeEventListener("keydown", onKey, true); if (box) hide(box, "dialog"); return hide(scrim, "scrim"); }
    };
    function onKey(e) {
      if (e.target && e.target.closest && e.target.closest(".t-select") && e.target.getAttribute("aria-expanded") === "true") return;
      if (e.key === "Escape") { e.preventDefault(); api.close(); opts.onCancel && opts.onCancel(); }
      if (e.key === "Enter" && opts.onConfirm && !(e.target && e.target.tagName === "TEXTAREA")) { e.preventDefault(); opts.onConfirm(); }
    }
    guardScrim(scrim, function () { api.close(); opts.onCancel && opts.onCancel(); });
    return api;
  }

  var dock, current, timer;
  function toast(text, opts) {
    opts = opts || {};
    if (!dock) { dock = document.createElement("div"); dock.className = "t-toast-dock"; document.body.appendChild(dock); }
    if (current) { var old = current; hide(old, "toast").then(function () { old.remove(); }); }
    clearTimeout(timer);
    var t = document.createElement("div");
    t.className = "t-toast"; t.setAttribute("role", "status"); t.hidden = true;
    t.innerHTML = (opts.icon ? icon(opts.icon) : "") + "<span></span>";
    t.querySelector("span").textContent = text;
    if (opts.action) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "act"; b.textContent = opts.action;
      b.addEventListener("click", function () { opts.onAction && opts.onAction(); close(); });
      t.appendChild(b);
    }
    dock.appendChild(t); current = t; show(t, "toast");
    function close() { clearTimeout(timer); if (current === t) current = null; hide(t, "toast").then(function () { t.remove(); }); }
    timer = setTimeout(close, opts.life || ms("--dur-toast", 6000));
    return { close: close };
  }

  function wait(promise, onShow, onHide) {
    var shown = false;
    var t = setTimeout(function () { shown = true; onShow && onShow(); }, ms("--dur-wait", 300));
    var done = function () { clearTimeout(t); if (shown && onHide) onHide(); };
    promise.then(done, done);
    return promise;
  }
  function stagger(nodes) {
    if (still()) return;
    var step = ms("--dur-stagger", 40), d = ms("--dur-page", 320);
    Array.prototype.forEach.call(nodes, function (n, i) {
      n.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: d, delay: i * step, easing: css("--ease", "ease"), fill: "backwards" });
    });
  }

  var nf = new Intl.NumberFormat("ru-RU");
  var pr = new Intl.PluralRules("ru-RU");
  function num(n) { return nf.format(n); }
  function plural(n, forms) {
    var k = pr.select(n);
    var w = k === "one" ? forms[0] : k === "few" ? forms[1] : forms[2];
    return num(n) + " " + w;
  }
  var MON = ["янв", "февр", "марта", "апр", "мая", "июня", "июля", "авг", "сент", "окт", "нояб", "дек"];
  function ago(date, now) {
    var d = date instanceof Date ? date : new Date(date);
    now = now || new Date();
    var s = (now - d) / 1000;
    if (s < 60) return "только что";
    if (s < 3600) return Math.floor(s / 60) + " мин назад";
    var startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (d >= startToday) return Math.floor(s / 3600) + " ч назад";
    if (d >= new Date(startToday - 86400000)) return "вчера";
    var out = d.getDate() + " " + MON[d.getMonth()];
    return d.getFullYear() === now.getFullYear() ? out : out + " " + d.getFullYear();
  }

  var seq = 0;
  function uid(p) { seq += 1; return "k-" + p + "-" + seq; }

  function select(box, opts) {
    opts = opts || {};
    var btn = box.querySelector(".t-field");
    var list = box.querySelector('[role="listbox"]');
    var val = btn.querySelector(".val");
    var input = box.querySelector('input[type="hidden"]');
    var placeholder = val.textContent;
    var active = -1;
    list.id = list.id || uid("lb");
    btn.setAttribute("aria-haspopup", "listbox");
    btn.setAttribute("aria-controls", list.id);
    btn.setAttribute("aria-expanded", "false");
    function items() { return Array.prototype.slice.call(list.querySelectorAll('[role="option"]:not([aria-disabled="true"])')); }
    Array.prototype.forEach.call(list.querySelectorAll('[role="option"]'), function (o) {
      o.id = o.id || uid("opt");
      o.tabIndex = -1;
      if (!o.querySelector(".ck")) o.insertAdjacentHTML("beforeend", icon("check-thin", 14).replace('class="t-ic"', 'class="t-ic ck"'));
    });
    function isOpen() { return btn.getAttribute("aria-expanded") === "true"; }
    function mark(i) {
      var all = items();
      all.forEach(function (o, j) { o.classList.toggle("hv", j === i); });
      active = i;
      if (all[i]) { btn.setAttribute("aria-activedescendant", all[i].id); all[i].scrollIntoView({ block: "nearest" }); }
      else btn.removeAttribute("aria-activedescendant");
    }
    function outside(e) { if (!box.contains(e.target)) close(); }
    function open() {
      if (isOpen()) return;
      btn.setAttribute("aria-expanded", "true");
      box.classList.remove("up");
      list.hidden = false;
      var r = list.getBoundingClientRect();
      if (r.bottom > innerHeight && btn.getBoundingClientRect().top > r.height) box.classList.add("up");
      list.hidden = true;
      show(list, "menu");
      var all = items(), cur = -1;
      all.forEach(function (o, j) { if (o.getAttribute("aria-selected") === "true") cur = j; });
      mark(cur < 0 ? 0 : cur);
      addEventListener("pointerdown", outside, true);
    }
    function close() {
      if (!isOpen()) return;
      btn.setAttribute("aria-expanded", "false");
      mark(-1);
      removeEventListener("pointerdown", outside, true);
      hide(list, "menu");
    }
    function setValue(v, silent) {
      var o = list.querySelector('[role="option"][data-value="' + CSS.escape(String(v)) + '"]');
      if (!o) return;
      Array.prototype.forEach.call(list.querySelectorAll('[role="option"]'), function (x) { x.setAttribute("aria-selected", x === o ? "true" : "false"); });
      val.textContent = (o.dataset.label || o.textContent).trim();
      val.classList.remove("ph");
      box.dataset.value = o.dataset.value;
      if (input) input.value = o.dataset.value;
      if (silent) return;
      if (input) input.dispatchEvent(new Event("change", { bubbles: true }));
      if (opts.onChange) opts.onChange(o.dataset.value, o);
    }
    function clear() {
      Array.prototype.forEach.call(list.querySelectorAll('[role="option"]'), function (x) { x.setAttribute("aria-selected", "false"); });
      val.textContent = placeholder;
      val.classList.add("ph");
      delete box.dataset.value;
      if (input) input.value = "";
    }
    function pick(o) { setValue(o.dataset.value); close(); btn.focus(); }
    btn.addEventListener("click", function () { if (isOpen()) close(); else open(); });
    btn.addEventListener("keydown", function (e) {
      var all = items(), n = all.length;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        if (!isOpen()) { open(); return; }
        mark(Math.max(0, Math.min(n - 1, active + (e.key === "ArrowDown" ? 1 : -1))));
      } else if (e.key === "Home" || e.key === "End") {
        if (!isOpen()) return;
        e.preventDefault();
        mark(e.key === "Home" ? 0 : n - 1);
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (isOpen() && all[active]) pick(all[active]); else open();
      } else if (e.key === "Escape") {
        if (isOpen()) { e.preventDefault(); e.stopPropagation(); close(); }
      } else if (e.key === "Tab") {
        close();
      }
    });
    list.addEventListener("click", function (e) {
      var o = e.target.closest('[role="option"]');
      if (o && list.contains(o) && o.getAttribute("aria-disabled") !== "true") pick(o);
    });
    var initial = list.querySelector('[role="option"][aria-selected="true"]');
    var start = (input && input.value) || (initial && initial.dataset.value) || "";
    function restore() { if (start) setValue(start, true); else clear(); }
    restore();
    var form = box.closest("form");
    if (form) form.addEventListener("reset", restore);
    return { open: open, close: close, get value() { return box.dataset.value; }, set: function (v) { if (v === "" || v == null) clear(); else setValue(v, true); }, clear: clear };
  }

  function toggles(scope, opts) {
    opts = opts || {};
    (scope || document).addEventListener("click", function (e) {
      var t = e.target.closest(".t-tg");
      if (!t || t.disabled) return;
      var on = t.getAttribute("aria-checked") !== "true";
      t.setAttribute("aria-checked", on ? "true" : "false");
      if (opts.onChange) opts.onChange(t, on);
    });
  }
  function segment(el, opts) {
    opts = opts || {};
    var all = Array.prototype.slice.call(el.querySelectorAll("[aria-pressed]"));
    function set(value, quiet) {
      all.forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.value === String(value) ? "true" : "false"); });
      if (!quiet && opts.onChange) opts.onChange(value);
    }
    el.addEventListener("click", function (e) {
      var b = e.target.closest("[aria-pressed]");
      if (b && el.contains(b) && b.getAttribute("aria-pressed") !== "true") set(b.dataset.value);
    });
    return { set: set };
  }

  var audio, heard = 0;
  function tone(from, to, life, gain) {
    if (!sound.on) return;
    audio = audio || new AudioContext();
    audio.resume();
    var t = audio.currentTime + 0.004, o = audio.createOscillator(), g = audio.createGain();
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + life);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + life);
    o.connect(g).connect(audio.destination);
    o.start(t); o.stop(t + life + 0.02);
  }
  var sound = {
    on: false,
    tick: function () { var now = performance.now(); if (now - heard > 32) { heard = now; tone(1500, 1100, 0.02, 0.03); } },
    tap: function () { tone(340, 210, 0.07, 0.09); },
    done: function () { tone(620, 390, 0.26, 0.06); }
  };

  var clamp = function (v) { return Math.max(0, Math.min(1, v)); };
  var rawValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  function range(input) {
    var min = input.min === "" ? 0 : +input.min, max = input.max === "" ? 100 : +input.max;
    return { min: min, max: max, step: input.step === "any" ? 0 : +input.step || 1, at: max > min ? (input.value - min) / (max - min) : 0 };
  }
  function slide(input) { input.parentElement.style.setProperty("--t-at", range(input).at); }
  function put(input, value) {
    var was = input.value;
    rawValue.call(input, value);
    if (input.value === was) return false;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    sound.tick();
    return true;
  }

  var GRIPS = {
    ".t-slider .rail": function (rail, e, buzz) {
      var input = rail.querySelector("input"), r = range(input), way = rail.clientWidth - 28, was = input.value, from, edge = 0;
      if (input.matches(":disabled")) return null;
      e.preventDefault();
      input.focus({ preventScroll: true });
      if (Math.abs(rail.style.getPropertyValue("--t-at") - r.at) < 1e-4) from = parseFloat(getComputedStyle(rail).getPropertyValue("--t-at"));
      else { from = r.at; slide(input); }
      rail.style.setProperty("--t-hand", from);
      rail.setAttribute("data-grab", "");
      return {
        slop: 1,
        move: function (dx) {
          var raw = from + dx / way, at = clamp(raw), over = (raw - at) * way, pull = 10 * (1 - 1 / (1 + Math.abs(over) / 60)), v = r.min + at * (r.max - r.min);
          rail.style.setProperty("--t-hand", at);
          rail.style.setProperty("--t-pull-l", (over < 0 ? pull : 0) + "px");
          rail.style.setProperty("--t-pull-r", (over > 0 ? pull : 0) + "px");
          if (over && !edge) buzz();
          edge = over;
          put(input, r.step ? +(r.min + Math.round((v - r.min) / r.step) * r.step).toFixed(6) : v);
        },
        end: function () {
          rail.removeAttribute("data-grab");
          rail.style.setProperty("--t-pull-l", "0px");
          rail.style.setProperty("--t-pull-r", "0px");
          if (input.value !== was) input.dispatchEvent(new Event("change", { bubbles: true }));
        }
      };
    },
    ".t-tg": function (tg) {
      var on = tg.getAttribute("aria-checked") === "true", at = on ? 1 : 0, reach = 0;
      return {
        slop: 3,
        move: function (dx) { at = clamp((on ? 1 : 0) + dx / 20); reach = Math.max(reach, Math.abs(dx)); tg.style.setProperty("--t-hand", at); tg.setAttribute("data-grab", ""); },
        end: function (far, lost) { tg.removeAttribute("data-grab"); if (far && !lost && (reach <= 10 || at > 0.5 !== on)) tg.click(); }
      };
    },
    ".t-seg": function (seg, e) {
      var all = Array.prototype.slice.call(seg.children), was = all.find(function (b) { return b.matches('[aria-pressed="true"], [aria-selected="true"], .on'); });
      if (!was || !was.contains(e.target) || all.length < 2 || !CSS.supports("anchor-scope", "all")) return { slop: Infinity };
      var at = all.map(function (b) { return [b.offsetLeft, b.offsetWidth]; }), i = all.indexOf(was), last = at.length - 1, aim = was;
      return {
        slop: 2,
        move: function (dx) {
          var l = Math.max(at[0][0], Math.min(at[last][0], at[i][0] + dx)), n = 0;
          while (n < last - 1 && at[n + 1][0] <= l) n += 1;
          var t = (l - at[n][0]) / (at[n + 1][0] - at[n][0]), w = at[n][1] + t * (at[n + 1][1] - at[n][1]), next = all[t < 0.5 ? n : n + 1];
          seg.style.setProperty("--t-l", l + "px");
          seg.style.setProperty("--t-r", seg.clientWidth - l - w + "px");
          seg.setAttribute("data-grab", "");
          if (next !== aim) { aim = next; sound.tick(); }
          all.forEach(function (b) { b.toggleAttribute("data-near", b === aim); });
        },
        end: function (far, lost) {
          seg.removeAttribute("data-grab");
          all.forEach(function (b) { b.removeAttribute("data-near"); });
          if (!far || lost || aim === was) return;
          aim.click();
          if (seg.contains(document.activeElement)) aim.focus({ preventScroll: true });
        }
      };
    }
  };
  var handOn = false, ate = false;
  function hand() {
    whole(function () { document.querySelectorAll(".t-slider input").forEach(slide); });
    if (handOn) return;
    handOn = true;
    root.setAttribute("data-hand", "");
    addEventListener("pointerdown", function () { ate = false; }, true);
    addEventListener("click", function (e) { if (ate && e.isTrusted && e.detail) { ate = false; e.stopPropagation(); e.preventDefault(); } }, true);
    document.addEventListener("input", function (e) { if (e.target.matches(".t-slider input")) slide(e.target); });
    document.addEventListener("reset", function (e) { setTimeout(function () { e.target.querySelectorAll(".t-slider input").forEach(slide); }); });
    document.addEventListener("click", function (e) {
      var step = e.target.closest(".t-slider [data-step]"), seg = e.target.closest(".t-seg > *"), input;
      if (step) {
        input = step.closest(".t-slider").querySelector("input");
        if (input.matches(":disabled")) return;
        var r = range(input);
        if (put(input, +((+input.value) + step.dataset.step * (r.step || (r.max - r.min) / 100)).toFixed(6))) input.dispatchEvent(new Event("change", { bubbles: true }));
      } else if (e.target.closest(".t-tg, .t-choice")) sound.tap();
      if (seg) {
        var on = seg.parentElement.querySelector(':scope > :is([aria-pressed="true"], [aria-selected="true"], .on)');
        if (on !== seg) { sound.tap(); seg.parentElement.toggleAttribute("data-back", Boolean(on) && seg.offsetLeft < on.offsetLeft); }
      }
    }, true);
    document.addEventListener("pointerdown", function (e) {
      if (e.button || !e.isPrimary || !e.target.closest) return;
      var kind = Object.keys(GRIPS).find(function (k) { return e.target.closest(k); });
      var el = kind && e.target.closest(kind);
      if (!el || el.matches(":disabled")) return;
      var touch = e.pointerType !== "mouse", buzz = function () { if (touch && navigator.vibrate) navigator.vibrate(8); };
      var grip = GRIPS[kind](el, e, buzz);
      if (!grip) return;
      var off = new AbortController(), x = e.clientX, fresh = touch, far = false;
      function on(type, fn) { addEventListener(type, function (m) { if (m.pointerId === e.pointerId) fn(m); }, { signal: off.signal }); }
      if (touch) el.addEventListener("touchmove", function (m) { if (far && m.cancelable) m.preventDefault(); }, { signal: off.signal, passive: false });
      on("pointermove", function (m) {
        if (fresh) { fresh = false; x = m.clientX; }
        var dx = m.clientX - x;
        if (!far && Math.abs(dx) < grip.slop) return;
        if (!far) { far = true; el.setPointerCapture(e.pointerId); }
        grip.move(dx);
      });
      function stop(lost) {
        off.abort();
        ate = far;
        if (grip.end) grip.end(far, lost);
        if (!lost && kind !== ".t-slider .rail") buzz();
      }
      on("pointerup", function () { stop(false); });
      on("pointercancel", function () { stop(true); });
    });
  }
  function quiet() { root.setAttribute("data-quiet", ""); }

  function tabs(list, opts) {
    opts = opts || {};
    var all = Array.prototype.slice.call(list.querySelectorAll('[role="tab"]'));
    function panel(t) { var id = t.getAttribute("aria-controls"); return id ? document.getElementById(id) : null; }
    all.forEach(function (t) {
      if (t.children.length) return;
      var s = document.createElement("span"); s.className = "lbl"; s.dataset.text = t.textContent.trim(); s.textContent = t.textContent;
      t.textContent = ""; t.appendChild(s);
    });
    function choose(t, focus) {
      all.forEach(function (x) {
        var on = x === t;
        x.setAttribute("aria-selected", on ? "true" : "false");
        x.tabIndex = on ? 0 : -1;
        var p = panel(x);
        if (p) { p.hidden = !on; p.tabIndex = 0; }
      });
      if (focus) t.focus();
      if (opts.onChange) opts.onChange(t);
    }
    list.addEventListener("click", function (e) { var t = e.target.closest('[role="tab"]'); if (t && list.contains(t)) choose(t); });
    list.addEventListener("keydown", function (e) {
      var i = all.indexOf(document.activeElement);
      if (i < 0) return;
      var next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: all.length - 1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      choose(all[(next + all.length) % all.length], true);
    });
    choose(all.filter(function (t) { return t.getAttribute("aria-selected") === "true"; })[0] || all[0]);
    return { select: function (i) { if (all[i]) choose(all[i]); } };
  }

  var tipEl, tipFor, tipTimer, tipsOn = false;
  function placeTip(target) {
    var r = target.getBoundingClientRect(), t = tipEl.getBoundingClientRect();
    var top = r.bottom + 8;
    if (top + t.height > innerHeight - 8) top = r.top - t.height - 8;
    var left = Math.max(8, Math.min(innerWidth - t.width - 8, r.left + r.width / 2 - t.width / 2));
    tipEl.style.top = top + "px";
    tipEl.style.left = left + "px";
  }
  function showTip(target) {
    clearTimeout(tipTimer);
    if (!tipEl) { tipEl = document.createElement("span"); tipEl.className = "t-tip"; tipEl.style.position = "fixed"; tipEl.style.pointerEvents = "none"; tipEl.setAttribute("role", "tooltip"); tipEl.id = uid("tip"); tipEl.hidden = true; document.body.appendChild(tipEl); }
    tipFor = target;
    tipEl.textContent = target.dataset.tip;
    (target.dataset.kbd || "").split(" ").filter(Boolean).forEach(function (k) { var c = document.createElement("span"); c.className = "t-kbd"; c.textContent = k; tipEl.appendChild(c); });
    target.setAttribute("aria-describedby", tipEl.id);
    tipEl.hidden = false;
    placeTip(target);
    tipEl.hidden = true;
    show(tipEl, "fade");
  }
  function hideTip() {
    clearTimeout(tipTimer);
    if (tipFor) tipFor.removeAttribute("aria-describedby");
    tipFor = null;
    if (tipEl && !tipEl.hidden) hide(tipEl, "fade");
  }
  function tips() {
    if (tipsOn) return;
    tipsOn = true;
    document.addEventListener("pointerover", function (e) {
      var t = e.target.closest && e.target.closest("[data-tip]");
      if (!t || t === tipFor) return;
      hideTip();
      tipTimer = setTimeout(function () { showTip(t); }, 500);
    });
    document.addEventListener("pointerout", function (e) {
      var t = e.target.closest && e.target.closest("[data-tip]");
      if (t && !t.contains(e.relatedTarget)) hideTip();
    });
    document.addEventListener("focusin", function (e) { var t = e.target.closest && e.target.closest("[data-tip]"); if (t && root.hasAttribute("data-keys")) showTip(t); });
    document.addEventListener("focusout", hideTip);
    document.addEventListener("pointerdown", hideTip, true);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") hideTip(); });
    addEventListener("scroll", hideTip, true);
  }

  var tints = new Map();
  function pickTint(px) {
    var sum = [], i;
    for (i = 0; i < 24; i += 1) sum.push({ w: 0, x: 0, y: 0 });
    for (i = 0; i + 3 < px.length; i += 4) {
      var r = px[i] / 255, g = px[i + 1] / 255, b = px[i + 2] / 255;
      var max = Math.max(r, g, b), d = max - Math.min(r, g, b);
      if (px[i + 3] < 128 || max < 0.16 || d < 0.12) continue;
      var h = (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * Math.PI / 3;
      var s = sum[Math.floor(h / (2 * Math.PI) * 24) % 24];
      s.w += d; s.x += Math.cos(h) * d; s.y += Math.sin(h) * d;
    }
    var best = sum.reduce(function (a, c) { return c.w > a.w ? c : a; });
    if (best.w < px.length / 4 * 0.02) return null;
    var hue = (Math.atan2(best.y, best.x) * 180 / Math.PI + 360) % 360;
    return { hue: Math.round(hue), warm: hue > 10 && hue < 75 };
  }
  function photoTint(host, img) {
    var src = img && img.currentSrc || img && img.src;
    function put(t) {
      host.classList.toggle("tint", Boolean(t));
      host.classList.toggle("warm", Boolean(t && t.warm));
      if (t) host.style.setProperty("--tint", "hsl(" + t.hue + " 70% 55%)"); else host.style.removeProperty("--tint");
    }
    if (!src) { put(null); return; }
    if (tints.has(src)) { put(tints.get(src)); return; }
    function read() {
      var t = null;
      try {
        var c = document.createElement("canvas");
        c.width = c.height = 24;
        var x = c.getContext("2d", { willReadFrequently: true });
        x.drawImage(img, 0, 0, 24, 24);
        t = pickTint(x.getImageData(0, 0, 24, 24).data);
      } catch (e) { t = null; }
      if (tints.size > 127) tints.delete(tints.keys().next().value);
      tints.set(src, t);
      put(t);
    }
    if (img.complete && img.naturalWidth) read(); else img.addEventListener("load", read, { once: true });
  }

  function dropzone(zone, opts) {
    opts = opts || {};
    var input = zone.querySelector('input[type="file"]');
    var depth = 0;
    function emit(files) { if (files && files.length && opts.onFiles) opts.onFiles(Array.prototype.slice.call(files)); }
    zone.addEventListener("dragenter", function (e) { e.preventDefault(); depth += 1; zone.classList.add("over"); });
    zone.addEventListener("dragover", function (e) { e.preventDefault(); });
    zone.addEventListener("dragleave", function () { depth -= 1; if (depth <= 0) { depth = 0; zone.classList.remove("over"); } });
    zone.addEventListener("drop", function (e) { e.preventDefault(); depth = 0; zone.classList.remove("over"); emit(e.dataTransfer && e.dataTransfer.files); });
    if (input) input.addEventListener("change", function () { emit(input.files); input.value = ""; });
    return { input: input };
  }

  window.Kockers = {
    version: 3,
    icon: icon, icons: Object.keys(ICONS), mountIcons: mountIcons,
    keys: keys, theme: theme, hand: hand, quiet: quiet, slide: slide, sound: sound,
    show: show, hide: hide, presets: PRESETS,
    guardScrim: guardScrim, dialog: dialog, toast: toast,
    select: select, tabs: tabs, tips: tips, dropzone: dropzone, toggles: toggles, segment: segment, photoTint: photoTint,
    wait: wait, stagger: stagger,
    num: num, plural: plural, ago: ago
  };
})();
