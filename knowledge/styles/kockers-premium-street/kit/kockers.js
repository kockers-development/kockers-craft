(function () {
  "use strict";
  var root = document.documentElement;
  var TIERS = ["unrated", "dirt", "bronze", "silver", "gold", "platinum", "diamond"];
  var ICONS = {
    "activity": '<path d="M2.5 12.5H7l3-8 4.5 15 3-7h4"/>',
    "alert": '<path class="f" d="M12 3.5 22 20.5H2z"/><path d="M12 10v4M12 17.3h.01"/>',
    "bell": '<path class="f" d="M4.5 17.5c2-1.5 2-4 2-7a5.5 5.5 0 0 1 11 0c0 3 0 5.5 2 7z"/><path d="M10 21.5h4"/>',
    "book": '<path class="f" d="M5 3h14v18H7.5A2.5 2.5 0 0 1 5 18.5z"/><path d="M5 18.5A2.5 2.5 0 0 1 7.5 16H19"/>',
    "bookmark": '<path class="f" d="M5.5 3h13v18L12 15.5 5.5 21z"/>',
    "chat": '<path class="f" d="M3 4h18v13H11l-5 4.5V17H3z"/>',
    "check": '<path d="M4 12.5 9.5 18 20 6.5"/>',
    "chevron": '<path d="m9 5.5 6.5 6.5L9 18.5"/>',
    "copy": '<path class="f" d="M9 9h12v12H9z"/><path d="M5 15H3V3h12v2"/>',
    "eye": '<path class="f" d="M1.8 12S5.5 5.5 12 5.5 22.2 12 22.2 12 18.5 18.5 12 18.5 1.8 12 1.8 12z"/><circle cx="12" cy="12" r="2.3"/>',
    "flame": '<path class="f" d="M12 2.5c1 4 6.5 6 6.5 11.5a6.5 6.5 0 0 1-13 0c0-2.5 1.5-4 2.5-5.5 1 1 1.5 1.5 2 2.5 1.5-2.5 2-5 2-8.5z"/>',
    "folder": '<path class="f" d="M3 4h7l2.5 3.5H21V20H3z"/>',
    "grid": '<path class="f" d="M3.5 3.5h6v6h-6zM14.5 3.5h6v6h-6zM3.5 14.5h6v6h-6zM14.5 14.5h6v6h-6z"/>',
    "home": '<path class="f" d="M3.5 11 12 3.5l8.5 7.5v9.5h-17z"/><path d="M12 20.5v-5"/>',
    "image": '<path class="f" d="M3 4h18v16H3z"/><path d="m3.5 17.5 5-5.5 4 4 3-2.5 5 4.5M15.5 8.5h.01"/>',
    "inbox": '<path class="f" d="M3 13.5 5.5 4h13L21 13.5V20H3z"/><path d="M3 13.5h5l1.5 3h5l1.5-3h5"/>',
    "keyboard": '<path class="f" d="M2 5h20v14H2z"/><path d="M7 10h.01M12 10h.01M17 10h.01M8 14.8h8"/>',
    "minus": '<path d="M4.5 12h15"/>',
    "moon": '<path class="f" d="M20.5 14.5A9 9 0 1 1 9.5 3.5a7 7 0 0 0 11 11z"/>',
    "more": '<path stroke-width="4" d="M5 12h.01M12 12h.01M19 12h.01"/>',
    "plus": '<path d="M12 4.5v15M4.5 12h15"/>',
    "search": '<circle class="f" cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
    "send": '<path class="f" d="M21 3 3 10l7 4 4 7z"/><path d="M21 3 10 14"/>',
    "settings": '<path class="f" d="M8 3h8l5 5v8l-5 5H8l-5-5V8z"/><circle cx="12" cy="12" r="2.7"/>',
    "skull": '<path class="f" d="M12 3a8.5 8.5 0 0 0-5 15.3V21h10v-2.7A8.5 8.5 0 0 0 12 3z"/><path stroke-width="3.5" d="M8.8 11.5h.01M15.2 11.5h.01"/><path d="M12 21v-2"/>',
    "sliders": '<path d="M4 7h9M4 17h1M11 17h9"/><circle class="f" cx="16.5" cy="7" r="3"/><circle class="f" cx="8" cy="17" r="3"/>',
    "star": '<path class="f" d="m12 2.8 2.8 6 6.5.8-4.8 4.5 1.3 6.5-5.8-3.3-5.8 3.3 1.3-6.5-4.8-4.5 6.5-.8z"/>',
    "sun": '<circle class="f" cx="12" cy="12" r="4.2"/><path d="M12 2v1.5M12 20.5V22M2 12h1.5M20.5 12H22M5 5l1 1M18 18l1 1M5 19l1-1M18 6l1-1"/>',
    "tag": '<path class="f" d="M3 3h9l9 9-9 9-9-9z"/><path stroke-width="3.5" d="M8 8h.01"/>',
    "trash": '<path class="f" d="M5 7h14l-1 14H6z"/><path d="M3 7h18M9 7V3h6v4"/>',
    "undo": '<path d="M8.5 4.5 4 9l4.5 4.5M4 9h10a5.5 5.5 0 0 1 0 11H9"/>',
    "up": '<path d="M12 20V4.5M5 11.5l7-7 7 7"/>',
    "user": '<circle class="f" cx="12" cy="7.8" r="4.3"/><path class="f" d="M3.5 21c.5-4.5 4-6 8.5-6s8 1.5 8.5 6z"/>',
    "x": '<path d="m5.5 5.5 13 13M18.5 5.5l-13 13"/>'
  };

  var css = function (name, fallback) { return getComputedStyle(root).getPropertyValue(name).trim() || fallback; };
  var ms = function (name, fallback) { var v = parseFloat(css(name, "")); return isNaN(v) ? fallback : v; };
  var still = function () { return matchMedia("(prefers-reduced-motion: reduce)").matches || root.classList.contains("low-fx"); };
  var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };

  function icon(name, size, label) {
    var body = ICONS[name];
    if (!body) return "";
    var s = size || 20;
    var a11y = label ? ' role="img" aria-label="' + label + '"' : ' aria-hidden="true"';
    return '<svg class="t-ic' + (s === 16 ? " s16" : s === 24 ? " s24" : "") + '" width="' + s + '" height="' + s + '" viewBox="0 0 24 24"' + a11y + '><g fill="none" stroke="currentColor" stroke-width="2.75" stroke-linecap="round" stroke-linejoin="round">' + body + "</g></svg>";
  }
  function whole(scan) {
    scan();
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", scan, { once: true });
  }
  function mountIcons(scope) {
    if (!scope) { whole(function () { mountIcons(document); }); return; }
    each(scope.querySelectorAll("i[data-icon]"), function (el) {
      var tmp = document.createElement("span");
      tmp.innerHTML = icon(el.dataset.icon, +el.dataset.size || 20, el.getAttribute("aria-label"));
      var svg = tmp.firstChild;
      if (!svg) return;
      if (el.className) svg.setAttribute("class", svg.getAttribute("class") + " " + el.className);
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

  var mq = matchMedia("(prefers-color-scheme: dark)");
  var mode = "system";
  function applyTheme() { root.dataset.theme = mode === "system" ? (mq.matches ? "dark" : "light") : mode; }
  function system() { if (mode === "system") applyTheme(); }
  var theme = {
    follow: function () { mode = "system"; applyTheme(); mq.addEventListener("change", system); },
    set: function (m) { mode = m; applyTheme(); },
    get: function () { return root.dataset.theme || "light"; }
  };

  function tierFromScore(score) {
    var n = Number(score);
    if (!isFinite(n) || n <= 0) return "unrated";
    if (n < 6) return "dirt";
    if (n < 11) return "bronze";
    if (n < 15.5) return "silver";
    if (n < 19.5) return "gold";
    if (n < 23) return "platinum";
    return "diamond";
  }
  var tier = {
    list: TIERS.slice(),
    set: function (name, target) {
      var value = TIERS.indexOf(name) >= 0 ? name : "unrated";
      (target || root).dataset.tier = value;
      return value;
    },
    get: function (target) { return (target || root).dataset.tier || "unrated"; },
    fromScore: tierFromScore
  };

  var audio = null, paper = null;
  function rustle(at, length, from, to, gain) {
    if (!paper) {
      paper = audio.createBuffer(1, audio.sampleRate * 0.3, audio.sampleRate);
      var data = paper.getChannelData(0);
      for (var i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    }
    var src = audio.createBufferSource(), band = audio.createBiquadFilter(), g = audio.createGain();
    src.buffer = paper; band.type = "bandpass"; band.Q.value = 0.9;
    band.frequency.setValueAtTime(from, at); band.frequency.exponentialRampToValueAtTime(to, at + length);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(gain, at + length * 0.15); g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    src.connect(band).connect(g).connect(audio.destination); src.start(at); src.stop(at + length);
  }
  function wake() {
    if (!sound.on) return 0;
    audio = audio || new AudioContext();
    audio.resume();
    return audio.currentTime + 0.004;
  }
  var sound = {
    on: false,
    stick: function () {
      var t = wake();
      if (!t) return;
      if (navigator.vibrate) navigator.vibrate(12);
      rustle(t, 0.05, 2600, 900, 0.5);
      var low = audio.createOscillator(), g = audio.createGain();
      low.frequency.setValueAtTime(210, t + 0.012); low.frequency.exponentialRampToValueAtTime(95, t + 0.07);
      g.gain.setValueAtTime(0.35, t + 0.012); g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      low.connect(g).connect(audio.destination); low.start(t + 0.012); low.stop(t + 0.11);
    },
    peel: function () { var t = wake(); if (t) rustle(t, 0.17, 700, 3800, 0.28); }
  };

  function fresh(el) { el.setAttribute("data-fresh", ""); setTimeout(function () { el.removeAttribute("data-fresh"); }, ms("--dur-stick", 340) + 60); }
  function stick(el, on, quiet) {
    on = on !== false;
    if (el.hasAttribute("data-mine") === on) return false;
    el.toggleAttribute("data-mine", on);
    el.removeAttribute("data-peel");
    if (quiet) return true;
    if (on) sound.stick();
    else {
      sound.peel();
      if (!still()) { el.setAttribute("data-peel", ""); setTimeout(function () { el.removeAttribute("data-peel"); }, ms("--dur-peel", 220)); }
    }
    return true;
  }

  function owner(input) { return input.closest(".t-opt, .t-choice, .t-slider-wrap"); }
  function factory(input, untouched) {
    if (!("default" in input.dataset)) {
      var own = owner(input).hasAttribute("data-mine");
      if (input.type === "range") input.dataset.default = own ? "" : (!untouched && input.defaultValue) || input.value;
      else input.dataset.default = (untouched ? input.checked : input.defaultChecked) !== own ? "1" : "0";
    }
    return input.dataset.default;
  }
  function isMine(input) {
    if (input.type === "range") return factory(input) === "" || +input.value !== +factory(input);
    return input.type === "radio" ? input.checked && factory(input) !== "1" : (input.checked ? "1" : "0") !== factory(input);
  }
  function fill(input) {
    var min = +input.min || 0, max = +(input.max || 100), wrap = input.closest(".t-slider-wrap");
    input.style.setProperty("--p", (input.value - min) / (max - min) * 100 + "%");
    var out = wrap && wrap.querySelector(".t-slider-val"), step = String(input.step).split(".")[1];
    if (out) out.textContent = (+input.value).toFixed(step ? step.length : 0).replace(".", ",");
  }
  var OWN = ".t-opt input, .t-choice input, .t-slider-wrap input";
  function refresh(scope, quiet) {
    var stuck = 0, peeled = 0;
    each((scope || document).querySelectorAll(OWN), function (input) {
      var box = owner(input);
      if (input.type === "range") fill(input);
      if (!stick(box, isMine(input), true) || quiet) return;
      if (box.hasAttribute("data-mine")) stuck += 1;
      else {
        peeled += 1;
        if (!still()) { box.setAttribute("data-peel", ""); setTimeout(function () { box.removeAttribute("data-peel"); }, ms("--dur-peel", 220)); }
      }
    });
    if (stuck) sound.stick(); else if (peeled) sound.peel();
  }
  var mineOn = false;
  function mine(scope) {
    if (!scope) { whole(function () { mine(document); }); return; }
    each(scope.querySelectorAll(OWN), function (input) { factory(input, true); });
    refresh(scope, true);
    if (mineOn) return;
    mineOn = true;
    document.addEventListener("change", function (e) {
      var input = e.target;
      if (!input.matches || !input.matches(OWN)) return;
      refresh(input.type === "radio" ? input.closest("fieldset, form, [role=radiogroup]") || document : owner(input).parentNode);
    });
    document.addEventListener("input", function (e) { if (e.target.matches && e.target.matches(".t-slider-wrap input")) fill(e.target); });
    document.addEventListener("reset", function (e) { setTimeout(function () { refresh(e.target); }); });
    document.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("[data-stick]");
      if (!b) return;
      var on = b.getAttribute("aria-pressed") !== "true";
      b.setAttribute("aria-pressed", on ? "true" : "false");
      stick(b, on);
    });
  }

  var PRESETS = {
    menu:   { inn: [{ opacity: 0, transform: "translateY(-4px) scale(.96)" }, { opacity: 1, transform: "none" }], out: [{ opacity: 1 }, { opacity: 0 }], i: "--dur-menu", o: "--dur-press" },
    dialog: { inn: [{ opacity: 0, transform: "translateY(12px) scale(.97)" }, { opacity: 1, transform: "none" }], out: [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(6px) scale(.98)" }], i: "--dur-sheet", o: "--dur-press" },
    scrim:  { inn: [{ opacity: 0 }, { opacity: 1 }], i: "--dur-hover", o: "--dur-press" },
    toast:  { inn: [{ opacity: 0, transform: "translateY(24px) scale(.96)" }, { opacity: 1, transform: "none" }], out: [{ opacity: 1 }, { opacity: 0 }], i: "--dur-sheet", o: "--dur-press", ei: "--ease-spring" },
    sheet:  { inn: [{ transform: "translateX(calc(100% + 24px))" }, { transform: "none" }], i: "--dur-sheet", o: "--dur-peel" },
    drawer: { inn: [{ transform: "translateY(100%)" }, { transform: "none" }], i: "--dur-sheet", o: "--dur-peel" },
    fade:   { inn: [{ opacity: 0 }, { opacity: 1 }], i: "--dur-hover", o: "--dur-press" }
  };
  var phone = matchMedia("(max-width: 639px)");
  function preset(p) { return typeof p !== "string" ? p : (p === "sheet" || p === "dialog") && phone.matches ? PRESETS.drawer : PRESETS[p]; }
  var leaving = new WeakMap();
  function show(el, p) {
    var out = leaving.get(el);
    if (out) { leaving.delete(el); out.cancel(); }
    p = preset(p || "fade");
    el.hidden = false;
    if (still()) return Promise.resolve();
    return el.animate(p.inn, { duration: ms(p.i, 200), easing: css(p.ei || "--ease-smooth", "ease") }).finished;
  }
  function hide(el, p) {
    p = preset(p || "fade");
    if (still() || el.hidden) { el.hidden = true; return Promise.resolve(true); }
    if (leaving.has(el)) return leaving.get(el).gone;
    var from = el.style.transform ? [{ transform: el.style.transform }, p.inn[0]] : p.out || p.inn.slice().reverse();
    var a = el.animate(from, { duration: ms(p.o, 150), easing: css("--ease-smooth", "ease"), fill: "forwards" });
    leaving.set(el, a);
    a.gone = a.finished.then(function () { leaving.delete(el); el.hidden = true; el.style.transform = ""; a.cancel(); return true; }, function () { return false; });
    return a.gone;
  }

  function guardScrim(scrim, onClose) {
    var down = false;
    scrim.addEventListener("pointerdown", function (e) { down = e.target === scrim; });
    scrim.addEventListener("pointerup", function (e) { if (down && e.target === scrim) onClose(); down = false; });
  }

  function drag(el, onClose) {
    var grab = el.querySelector(".grab"), start = null, last = 0, at = 0, speed = 0;
    if (!grab) return;
    grab.addEventListener("pointerdown", function (e) { start = last = e.clientY; at = e.timeStamp; speed = 0; grab.setPointerCapture(e.pointerId); });
    grab.addEventListener("pointermove", function (e) {
      if (start === null) return;
      speed = (e.clientY - last) / Math.max(1, e.timeStamp - at); last = e.clientY; at = e.timeStamp;
      el.style.transform = "translateY(" + Math.max(0, e.clientY - start) + "px)";
    });
    function end() {
      if (start === null) return;
      var far = last - start; start = null;
      if (far > 90 || (far > 8 && speed > 0.6)) onClose();
      else if (far <= 0 || still()) el.style.transform = "";
      else {
        var a = el.animate([{ transform: el.style.transform }, { transform: "none" }], { duration: ms("--dur-move", 280), easing: css("--ease-spring", "ease") });
        el.style.transform = "";
        a.finished.catch(function () {});
      }
    }
    grab.addEventListener("pointerup", end);
    grab.addEventListener("pointercancel", end);
    grab.addEventListener("click", function (e) { if (!e.detail) onClose(); });
  }

  function nativeDialog(el, opts) {
    var kind = el.classList.contains("t-sheet") ? "sheet" : "dialog", busy = false;
    var api = {
      open: function () { if (!el.open) el.showModal(); return show(el, kind); },
      close: function () {
        if (!el.open || busy) return Promise.resolve();
        busy = true;
        return hide(el, kind).then(function (gone) {
          busy = false;
          if (!gone) return;
          if (dock && el.contains(dock)) { document.body.appendChild(dock); if (current && dock.showPopover) dock.showPopover(); }
          el.close();
          el.hidden = false;
        });
      }
    };
    function cancel() {
      if (opts.beforeClose && opts.beforeClose() === false) { el.style.transform = ""; return; }
      api.close();
      if (opts.onCancel) opts.onCancel();
    }
    el.addEventListener("cancel", function (e) { if (e.target !== el) return; e.preventDefault(); cancel(); });
    el.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && opts.onConfirm && !(e.target && /^(TEXTAREA|BUTTON)$/.test(e.target.tagName))) { e.preventDefault(); opts.onConfirm(); }
    });
    function outside(e) {
      var r = el.getBoundingClientRect();
      return e.target === el && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
    }
    var down = false;
    el.addEventListener("pointerdown", function (e) { down = outside(e); });
    el.addEventListener("pointerup", function (e) { if (down && outside(e)) cancel(); down = false; });
    if (kind === "sheet") drag(el, cancel);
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
      if (e.key === "Escape") { e.preventDefault(); api.close(); if (opts.onCancel) opts.onCancel(); }
      if (e.key === "Enter" && opts.onConfirm && !(e.target && e.target.tagName === "TEXTAREA")) { e.preventDefault(); opts.onConfirm(); }
    }
    guardScrim(scrim, function () { api.close(); if (opts.onCancel) opts.onCancel(); });
    return api;
  }

  var dock, current, timer;
  function toast(text, opts) {
    opts = opts || {};
    if (!dock) { dock = document.createElement("div"); dock.className = "t-toast-dock"; dock.setAttribute("role", "status"); if (dock.showPopover) dock.popover = "manual"; document.body.appendChild(dock); }
    var host = Array.prototype.filter.call(document.querySelectorAll("dialog:modal"), function (d) { return !leaving.has(d); }).pop() || document.body;
    if (dock.parentNode !== host) host.appendChild(dock);
    if (dock.showPopover) { if (dock.matches(":popover-open")) dock.hidePopover(); dock.showPopover(); }
    if (current) { var old = current; hide(old, "toast").then(function () { old.remove(); }); }
    clearTimeout(timer);
    var t = document.createElement("div");
    t.className = "t-toast"; t.hidden = true;
    t.innerHTML = (opts.icon ? icon(opts.icon) : "") + "<span></span>";
    t.querySelector("span").textContent = text;
    if (opts.action) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "act"; b.textContent = opts.action;
      b.addEventListener("click", function () { if (opts.onAction) opts.onAction(); close(); });
      t.appendChild(b);
    }
    dock.appendChild(t); current = t; show(t, "toast");
    function close() { clearTimeout(timer); if (current === t) current = null; hide(t, "toast").then(function () { t.remove(); }); }
    function life() { timer = setTimeout(function () { if (t.matches(":hover, :focus-within")) life(); else close(); }, opts.life || ms("--dur-toast-life", 6000)); }
    life();
    return { close: close };
  }

  function wait(promise, onShow, onHide) {
    var shown = false;
    var t = setTimeout(function () { shown = true; if (onShow) onShow(); }, ms("--dur-wait", 300));
    var done = function () { clearTimeout(t); if (shown && onHide) onHide(); };
    promise.then(done, done);
    return promise;
  }
  function stagger(nodes) {
    if (still()) return;
    each(nodes, function (n, i) {
      n.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: ms("--dur-sheet", 300), delay: i * 40, easing: css("--ease-smooth", "ease"), fill: "backwards" });
    });
  }

  var nf = new Intl.NumberFormat("ru-RU");
  var pr = new Intl.PluralRules("ru-RU");
  function num(n) { return nf.format(n); }
  function plural(n, forms) {
    var k = pr.select(n);
    return num(n) + "\u00a0" + (k === "one" ? forms[0] : k === "few" ? forms[1] : forms[2]);
  }
  var MON = ["янв", "февр", "марта", "апр", "мая", "июня", "июля", "авг", "сент", "окт", "нояб", "дек"];
  function ago(date, now) {
    var d = date instanceof Date ? date : new Date(date);
    now = now || new Date();
    var s = (now - d) / 1000;
    if (s < 60) return "только что";
    if (s < 3600) return Math.floor(s / 60) + "\u00a0мин назад";
    var startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (d >= startToday) return Math.floor(s / 3600) + "\u00a0ч назад";
    if (d >= new Date(startToday - 86400000)) return "вчера";
    var out = d.getDate() + "\u00a0" + MON[d.getMonth()];
    return d.getFullYear() === now.getFullYear() ? out : out + "\u00a0" + d.getFullYear();
  }

  var seq = 0;
  function uid(p) { seq += 1; return "ks-" + p + "-" + seq; }

  function select(box, opts) {
    opts = opts || {};
    var btn = box.querySelector(".t-field");
    var list = box.querySelector('[role="listbox"]');
    var val = btn.querySelector(".val");
    var input = box.querySelector('input[type="hidden"]');
    var placeholder = val.textContent;
    var active = -1;
    list.id = list.id || uid("lb");
    btn.setAttribute("role", "combobox");
    btn.setAttribute("aria-haspopup", "listbox");
    btn.setAttribute("aria-controls", list.id);
    btn.setAttribute("aria-expanded", "false");
    function options() { return list.querySelectorAll('[role="option"]'); }
    function items() { return Array.prototype.slice.call(list.querySelectorAll('[role="option"]:not([aria-disabled="true"])')); }
    each(options(), function (o) {
      o.id = o.id || uid("opt");
      o.tabIndex = -1;
      if (!o.querySelector(".ck")) o.insertAdjacentHTML("beforeend", icon("check").replace('class="t-ic', 'class="t-ic ck'));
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
      var cur = -1;
      items().forEach(function (o, j) { if (o.getAttribute("aria-selected") === "true") cur = j; });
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
      each(options(), function (x) { x.setAttribute("aria-selected", x === o ? "true" : "false"); });
      val.textContent = (o.dataset.label || o.textContent).trim();
      val.classList.remove("ph");
      box.dataset.value = o.dataset.value;
      if (input) input.value = o.dataset.value;
      stick(box, o.dataset.value !== usual, silent);
      if (silent) return;
      if (input) input.dispatchEvent(new Event("change", { bubbles: true }));
      if (opts.onChange) opts.onChange(o.dataset.value, o);
    }
    function clear() {
      each(options(), function (x) { x.setAttribute("aria-selected", "false"); });
      val.textContent = placeholder;
      val.classList.add("ph");
      delete box.dataset.value;
      if (input) input.value = "";
      stick(box, false, true);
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
    var usual = "default" in box.dataset ? box.dataset.default : box.hasAttribute("data-mine") ? "" : start;
    function restore() { if (start) setValue(start, true); else clear(); }
    restore();
    var form = box.closest("form");
    if (form) form.addEventListener("reset", restore);
    return { open: open, close: close, get value() { return box.dataset.value; }, set: function (v) { if (v === "" || v == null) clear(); else setValue(v, true); }, clear: clear };
  }

  var scopes = new WeakMap(), flipped = new WeakSet();
  function flip(t, on, quiet) {
    if (!("default" in t.dataset)) t.dataset.default = (t.getAttribute("aria-checked") === "true") !== t.hasAttribute("data-mine") ? "1" : "0";
    t.setAttribute("aria-checked", on ? "true" : "false");
    stick(t, on !== (t.dataset.default === "1"), quiet);
  }
  function toggles(scope, opts) {
    scope = scope || document;
    each(scope.querySelectorAll(".t-tg"), function (t) { flip(t, t.getAttribute("aria-checked") === "true", true); });
    if (scopes.has(scope)) { if (opts) scopes.set(scope, opts); return; }
    scopes.set(scope, opts || {});
    scope.addEventListener("click", function (e) {
      var t = e.target.closest(".t-tg"), done = scopes.get(scope).onChange;
      if (!t || t.disabled) return;
      if (!flipped.has(e)) { flipped.add(e); flip(t, t.getAttribute("aria-checked") !== "true"); }
      if (done) done(t, t.getAttribute("aria-checked") === "true");
    });
  }

  function stepper(box, opts) {
    opts = opts || {};
    var out = box.querySelector("output"), buttons = box.querySelectorAll("button");
    var min = +(box.dataset.min || 0), max = +(box.dataset.max || 100), step = +(box.dataset.step || 1), value = +out.textContent.replace(",", ".");
    var usual = "default" in box.dataset ? +box.dataset.default : box.hasAttribute("data-mine") ? null : value;
    var digits = Math.max.apply(null, [step, value, min].map(function (n) { return (String(n).split(".")[1] || "").length; }));
    function set(v, quiet) {
      value = +Math.min(max, Math.max(min, v)).toFixed(digits);
      out.textContent = String(value).replace(".", ",");
      var edge = value <= min ? 0 : value >= max ? 1 : -1;
      if (edge >= 0 && document.activeElement === buttons[edge]) buttons[1 - edge].focus();
      buttons[0].disabled = value <= min; buttons[1].disabled = value >= max;
      stick(box, value !== usual, quiet);
      if (!quiet && opts.onChange) opts.onChange(value);
    }
    buttons[0].addEventListener("click", function () { set(value - step); });
    buttons[1].addEventListener("click", function () { set(value + step); });
    set(value, true);
    return { set: set, get value() { return value; }, reset: function () { if (usual !== null) set(usual); } };
  }

  function segment(box, opts) {
    opts = opts || {};
    var all = Array.prototype.slice.call(box.querySelectorAll("button")), start = all.filter(function (b) { return b.getAttribute("aria-pressed") === "true"; })[0];
    function read(b) { return b ? b.dataset.value || b.textContent.trim() : ""; }
    var value = read(start), usual = "default" in box.dataset ? box.dataset.default : box.hasAttribute("data-mine") ? "" : value;
    function set(v, quiet) {
      if (!all.some(function (b) { return read(b) === v; })) return;
      var same = v === value;
      value = v;
      all.forEach(function (b) { b.setAttribute("aria-pressed", read(b) === v ? "true" : "false"); });
      stick(box, v !== usual, quiet);
      if (!quiet && !same && opts.onChange) opts.onChange(v);
    }
    box.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) set(read(b)); });
    set(value, true);
    return { set: set, get value() { return value; }, reset: function () { set(usual); } };
  }

  function tabs(list, opts) {
    opts = opts || {};
    var all = Array.prototype.slice.call(list.querySelectorAll('[role="tab"]'));
    function panel(t) { var id = t.getAttribute("aria-controls"); return id ? document.getElementById(id) : null; }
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
    var top = r.bottom + 10;
    if (top + t.height > innerHeight - 8) top = r.top - t.height - 10;
    tipEl.style.top = top + "px";
    tipEl.style.left = Math.max(8, Math.min(innerWidth - t.width - 8, r.left + r.width / 2 - t.width / 2)) + "px";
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
      if (!t || t === tipFor || e.pointerType === "touch") return;
      hideTip();
      tipTimer = setTimeout(function () { showTip(t); }, 450);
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
    style: "kockers-premium-street",
    icon: icon, icons: Object.keys(ICONS), mountIcons: mountIcons,
    keys: keys, theme: theme, tier: tier,
    mine: mine, refresh: refresh, stick: stick, fresh: fresh, sound: sound,
    show: show, hide: hide, presets: PRESETS,
    guardScrim: guardScrim, dialog: dialog, toast: toast,
    select: select, tabs: tabs, tips: tips, dropzone: dropzone, toggles: toggles, stepper: stepper, segment: segment,
    wait: wait, stagger: stagger,
    num: num, plural: plural, ago: ago
  };
})();
