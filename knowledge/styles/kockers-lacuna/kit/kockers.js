(() => {
  const ICONS = {
    again: '<path d="M15.5 7.5A6 6 0 1 0 16 11M16 3.8v4h-4"/>',
    alert: '<path d="M10 3l7.5 13.5h-15zM10 8.5v3.5M10 14.4v.01"/>',
    back: '<path d="M12 5l-5 5 5 5"/>',
    check: '<path d="M4 10.5l4 4 8-9"/>',
    copy: '<path d="M7 7h9.500v9.500H7zM13 7V3.500H3.500V13H7"/>',
    down: '<path d="M10 3v9M6 8.5l4 4 4-4M4 16.5h12"/>',
    flame: '<path d="M10.2 2.5c.6 3.2 4.6 4.6 4.6 8.9a4.8 4.8 0 0 1-9.6 0c0-2 1-3.2 2-4.2.2 1.4.9 2 1.7 2 1.5 0 1.7-3.2 1.3-6.700z"/>',
    folder: '<path d="M3 15.5v-11h5l2 2.5h7v8.5z"/>',
    minus: '<path d="M4 10h12"/>',
    more: '<path d="M4.5 10h.01M10 10h.01M15.5 10h.01" stroke-width="3"/>',
    next: '<path d="M8 5l5 5-5 5"/>',
    pause: '<path d="M7 5v10M13 5v10" stroke-width="3"/>',
    play: '<path d="M6.5 4.5l9 5.5-9 5.5z" fill="currentColor"/>',
    plus: '<path d="M10 4v12M4 10h12"/>',
    power: '<path d="M10 2.800v7M6 5.200a6 6 0 1 0 8 0"/>',
    snow: '<path d="M10 2.5v15M3.5 6.2l13 7.6M16.5 6.2l-13 7.6"/>',
    sound: '<path d="M7.5 14.5V5.5l8-2v9"/><circle cx="5.5" cy="14.5" r="2"/><circle cx="13.5" cy="12.5" r="2"/>',
    trash: '<path d="M3.5 6h13M8 6V3.5h4V6M5.5 6l.7 10.5h7.6L14.5 6"/>',
    video: '<path d="M3 4.5h14v11H3zM8.5 7.8l3.6 2.2-3.6 2.2z"/>',
    wind: '<path d="M2.5 8h9.200a2.3 2.3 0 1 0-2.2-3M2.5 12h12a2.3 2.3 0 1 1-2.2 3"/>',
    x: '<path d="M5 5l10 10M15 5L5 15"/>',
  };
  const icon = (name) => `<svg class="l-ic" viewBox="0 0 20 20" aria-hidden="true">${ICONS[name] ?? ""}</svg>`;
  const mountIcons = (root = document) => root.querySelectorAll("[data-icon]").forEach((el) => { el.outerHTML = icon(el.dataset.icon); });

  let audio = null;
  const sound = {
    on: false,
    seat(deep = 1) {
      if (!this.on) return;
      audio ??= new AudioContext(); audio.resume();
      const t = audio.currentTime + .004, low = audio.createOscillator(), g = audio.createGain(), f = 150 - 30 * deep;
      low.frequency.setValueAtTime(f * 1.7, t); low.frequency.exponentialRampToValueAtTime(f, t + .03);
      g.gain.setValueAtTime(.4, t); g.gain.exponentialRampToValueAtTime(.001, t + .09); low.connect(g).connect(audio.destination); low.start(t); low.stop(t + .1);
    },
  };

  const fill = (el) => {
    const min = Number(el.min || 0), max = Number(el.max || 100);
    el.parentElement.style.setProperty("--p", `${((el.value - min) / (max - min)) * 100}%`);
  };
  const ranges = (root = document) => root.querySelectorAll(".l-range input").forEach(fill);

  let bar, timer;
  function toast(text, { action, onAction } = {}) {
    bar ??= document.body.appendChild(Object.assign(document.createElement("div"), { className: "l-toast", popover: "manual", role: "status" }));
    clearTimeout(timer); bar.hidePopover(); bar.replaceChildren(text); bar.style.paddingRight = action ? "" : "18px";
    const go = () => { if (bar.matches(":hover, :focus-within")) timer = setTimeout(go, 1000); else bar.hidePopover(); };
    if (action) { const b = Object.assign(document.createElement("button"), { className: "l-btn small", type: "button", textContent: action }); b.onclick = () => { bar.hidePopover(); onAction?.(); }; bar.append(b); }
    bar.showPopover(); timer = setTimeout(go, 6000);
  }

  document.addEventListener("input", (e) => { if (e.target.matches?.(".l-range input")) fill(e.target); });
  document.addEventListener("reset", (e) => setTimeout(() => ranges(e.target)));
  document.addEventListener("beforetoggle", (e) => { if (e.target.matches?.(".l-dialog") && e.newState === "open") e.target.returnValue = ""; }, true);
  document.addEventListener("change", (e) => { if (e.target.matches?.("input:is([type=radio], [type=checkbox], [type=range])")) sound.seat(); });
  document.addEventListener("pointerdown", (e) => { if (e.target.closest?.(".l-btn:not(:disabled)")) sound.seat(.4); });
  document.addEventListener("click", (e) => { const menu = e.target.closest?.(".l-menu"); if (menu && e.target.closest("button")) menu.hidePopover(); });
  document.addEventListener("keydown", (e) => {
    const menu = e.target.closest?.(".l-menu"), step = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!menu || !step) return;
    const all = [...menu.querySelectorAll("button:not(:disabled)")]; e.preventDefault(); all.at((all.indexOf(e.target) + step) % all.length).focus();
  });
  document.addEventListener("toggle", (e) => { if (e.target.matches?.(".l-menu") && e.newState === "open") e.target.querySelector("button:not(:disabled)")?.focus(); }, true);

  const start = () => { mountIcons(); ranges(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
  window.Kockers = { icon, mountIcons, sound, toast, ranges };
})();
