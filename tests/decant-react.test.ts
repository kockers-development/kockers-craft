import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, it } from "node:test";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
import { findBrowser, runAudit } from "../src/core/auditor.js";
import { addKitComponents, initKit } from "../src/core/kit.js";

const ROOT = process.cwd();
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "kc-react-"));
after(() => fs.rmSync(temp, { recursive: true, force: true }));

const APP = `
import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { Button } from "./components/ui/Button";
import { Dialog } from "./components/ui/Dialog";
import { Field } from "./components/ui/Field";
import { Tray } from "./components/ui/Tray";

const log = [];
function App() {
  const [ask, setAsk] = useState(false), [inner, setInner] = useState(false), [strict, setStrict] = useState(true), [hours, setHours] = useState({ work: 8, book: 2 });
  Object.assign(window, { log, setAsk, setInner, setStrict, hours });
  return (
    <main>
      <Button onClick={() => setAsk(true)}>Добавить час</Button>
      <Field label="Дело" className="wide" />
      <Tray label="Часы" onPour={(p) => { log.push("перелив"); if (!strict) setHours(p.values); }} parts={[{ key: "work", name: "Работа", value: hours.work }, { key: "book", name: "Книга", value: hours.book }]} />
      <Dialog open={ask} title="Откуда взять?" onClose={(v) => { log.push("внешний:" + v); if (!strict || v !== "ok") setAsk(false); }} actions={<Button data-close value="ok">Перелить</Button>}>
        <Dialog open={inner} title="Точно?" onClose={(v) => { log.push("внутренний:" + v); setInner(false); }} actions={<Button data-close value="да">Да</Button>} />
      </Dialog>
    </main>
  );
}
createRoot(document.getElementById("root")).render(<StrictMode><App /></StrictMode>);
`;

const STILL = `<script>if (name === "still") { const real = matchMedia; window.matchMedia = (q) => (q.includes("reduced-motion") ? Object.assign(new EventTarget(), { matches: true, media: q }) : real(q)); }</script>`;

const PROBE = `(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), bad = [];
  await Promise.all([...document.querySelectorAll("iframe")].map(async (frame) => {
    const w = frame.contentWindow, d = frame.contentDocument, [outer, inner] = d.querySelectorAll("dialog"), tray = d.querySelector("kockers-tray");
    const ok = (what, v) => v || bad.push(frame.name + ": " + what + " " + w.log.splice(0).join());
    const press = async (box) => { [...box.querySelectorAll("[data-close]")].filter((b) => b.closest("dialog") === box)[0].click(); await wait(700); };
    ok("класс поля потерян", d.querySelector("input.d-input.wide"));
    d.querySelector("button").click(); await wait(100); ok("не открылся", outer.open);
    await press(outer); ok("отказ закрыть не вернул диалог", outer.open);
    w.setInner(true); await wait(600); ok("вложенный не открылся", inner.open); w.log.length = 0;
    await press(inner); ok("вложенный закрыл внешний", !inner.open && outer.open && w.log.join() === "внутренний:да");
    w.setStrict(false); await wait(50); await press(outer); ok("не закрылся", !outer.open);
    w.setAsk(true); await wait(600); w.setAsk(false); await wait(80); w.setAsk(true); await wait(700); ok("открытие во время закрытия потеряно", outer.open);
    await press(outer); ok("не закрылся во второй раз", !outer.open);
    w.setStrict(true); await wait(50); w.log.length = 0; tray.pour("work", "book", 3); await wait(300);
    ok("отклонённый перелив остался в сосуде", w.log.length === 1 && tray.values.work === 8 && tray.values.book === 2);
    w.setStrict(false); await wait(50); tray.pour("work", "book", 3); await wait(300);
    ok("принятый перелив пропал", w.hours.work === 5 && tray.values.work === 5 && tray.values.book === 5);
  }));
  if (bad.length) throw bad.join("; ");
})()`;

it("React-набор Decant: диалог и сосуд слушаются состояния, в том числе без анимации", { skip: findBrowser() ? false : "нет Edge/Chrome/Chromium" }, async () => {
  const names = ["button", "dialog", "field", "tray"];
  const { imports } = initKit(ROOT, { style: "kockers-decant", stack: "react", cwd: temp });
  addKitComponents(ROOT, { style: "kockers-decant", stack: "react", cwd: temp, names });
  fs.writeFileSync(path.join(temp, "src", "app.tsx"), imports.join("\n").replaceAll("./src/", "./") + APP);
  await build({ entryPoints: [path.join(temp, "src", "app.tsx")], bundle: true, outdir: temp, jsx: "automatic", loader: { ".woff2": "file" }, nodePaths: [path.join(ROOT, "node_modules")], define: { "process.env.NODE_ENV": '"development"' }, logLevel: "error" });
  const head = '<!doctype html><html lang="ru"><meta charset="utf-8"><title>Decant</title>';
  fs.writeFileSync(path.join(temp, "app.html"), `${head}<link rel="stylesheet" href="app.css">${STILL}<div id="root"></div><script src="app.js"></script></html>`);
  fs.writeFileSync(path.join(temp, "index.html"), `${head}${["moving", "still"].map((n) => `<iframe name="${n}" src="app.html" width="600" height="800"></iframe>`).join("")}</html>`);
  await assert.doesNotReject(runAudit({ url: pathToFileURL(path.join(temp, "index.html")).href, outDir: path.join(temp, "shots"), viewports: [{ width: 1280, height: 900 }], themes: ["light"], seed: PROBE }));
});
