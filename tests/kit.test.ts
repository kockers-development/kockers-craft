import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { addKitComponents, getKitComponent, initKit, listKitComponents, loadKitRegistry } from "../src/core/kit.js";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const STYLE = "kockers-soft-minimal";
const KIT = path.join(REPO_ROOT, "knowledge", "styles", STYLE, "kit");
const tmpRoots: string[] = [];

function tmpProject(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kc-kit-"));
  tmpRoots.push(dir);
  return dir;
}

after(() => {
  for (const dir of tmpRoots) fs.rmSync(dir, { recursive: true, force: true });
});

describe("kit registry", () => {
  it("диалог закреплён в окне, иначе showModal прокручивает страницу", () => {
    for (const id of [STYLE, "kockers-stardust"]) {
      const css = fs.readFileSync(path.join(REPO_ROOT, "knowledge", "styles", id, "kit", "kockers.css"), "utf8");
      assert.match(css, /^dialog\.t-dlg \{ position: fixed;/m, id);
    }
  });

  it("каждый файл реестра существует, зависимости ссылаются на компоненты", () => {
    const reg = loadKitRegistry(REPO_ROOT, STYLE);
    const names = new Set(reg.components.map((c) => c.name));
    for (const rel of reg.core.files) assert.ok(fs.existsSync(path.join(KIT, rel)), rel);
    for (const c of reg.components) {
      for (const rel of [c.docs, c.html, ...(c.react?.files ?? [])].filter((x): x is string => Boolean(x))) {
        assert.ok(fs.existsSync(path.join(KIT, rel)), `${c.name}: ${rel}`);
      }
      for (const dep of c.react?.registryDeps ?? []) assert.ok(names.has(dep), `${c.name} → ${dep}`);
      assert.ok(c.usage.split("\n").length <= 10, `${c.name}: пример длиннее 10 строк`);
    }
  });

  it("относительные импорты React-компонентов закрыты registryDeps", () => {
    const reg = loadKitRegistry(REPO_ROOT, STYLE);
    const fileOwner = new Map<string, string>();
    for (const c of reg.components) for (const f of c.react?.files ?? []) fileOwner.set(path.basename(f, ".tsx"), c.name);
    for (const c of reg.components) {
      const own = new Set((c.react?.files ?? []).map((f) => path.basename(f, ".tsx")));
      const reachable = new Set<string>([c.name]);
      const queue = [...(c.react?.registryDeps ?? [])];
      while (queue.length) {
        const n = queue.shift()!;
        if (reachable.has(n)) continue;
        reachable.add(n);
        queue.push(...(reg.components.find((x) => x.name === n)?.react?.registryDeps ?? []));
      }
      for (const f of c.react?.files ?? []) {
        const src = fs.readFileSync(path.join(KIT, f), "utf8");
        for (const m of src.matchAll(/from "\.\/(\w+)"/g)) {
          const owner = fileOwner.get(m[1]);
          assert.ok(own.has(m[1]) || (owner && reachable.has(owner)), `${c.name}: импорт ./${m[1]} не в registryDeps`);
        }
        if (/@base-ui\/react/.test(src)) assert.ok(c.react?.peerDependencies.includes("@base-ui/react"), `${c.name}: нет peer @base-ui/react`);
      }
    }
  });

  it("list возвращает компоненты со стеками", () => {
    const list = listKitComponents(REPO_ROOT, STYLE);
    const select = list.find((c) => c.name === "select");
    assert.deepEqual(select?.stacks, ["html", "react"]);
    assert.deepEqual(select?.peerDependencies, ["@base-ui/react"]);
  });

  it("get отдаёт код и документацию", () => {
    const comp = getKitComponent(REPO_ROOT, STYLE, "Dialog", "react");
    assert.equal(comp.files[0].path, "react/Dialog.tsx");
    assert.match(comp.files[0].content, /t-dlg/);
    assert.ok(comp.docs && comp.docs.length > 0);
  });
});

describe("kit init", () => {
  it("html: копирует ядро, шрифты и иконки, печатает подключение", () => {
    const cwd = tmpProject();
    const res = initKit(REPO_ROOT, { style: STYLE, stack: "html", cwd, icons: true });
    for (const rel of ["tokens.css", "kockers.css", "kockers.js", "tailwind.css", "fonts/KockersSans-Bold.woff2", "icons/search.svg"]) {
      assert.ok(fs.existsSync(path.join(cwd, "kockers", rel)), rel);
    }
    assert.ok(res.imports.some((l) => l.includes('href="./kockers/kockers.css"')));
    assert.ok(res.files.every((f) => f.status === "written"));
  });

  it("react: акцент подставляется в tokens.css, повтор без --force ничего не трогает", () => {
    const cwd = tmpProject();
    initKit(REPO_ROOT, { style: STYLE, stack: "react", cwd, accent: "cobalt" });
    const css = fs.readFileSync(path.join(cwd, "src", "kockers", "tokens.css"), "utf8");
    assert.match(css, /--accent: var\(--acc-cobalt\);/);
    assert.match(css, /--accent-ink: var\(--acc-cobalt-ink\);/);
    fs.writeFileSync(path.join(cwd, "src", "kockers", "kockers.css"), "/* local */");
    const again = initKit(REPO_ROOT, { style: STYLE, stack: "react", cwd });
    assert.ok(again.files.every((f) => f.status === "skipped"));
    assert.equal(fs.readFileSync(path.join(cwd, "src", "kockers", "kockers.css"), "utf8"), "/* local */");
    assert.ok(again.imports.includes('import "./src/kockers/kockers.css";'));
  });

  it("отклоняет неизвестный акцент, чужой стиль и выход из cwd", () => {
    const cwd = tmpProject();
    assert.throws(() => initKit(REPO_ROOT, { style: STYLE, stack: "html", cwd, accent: "pink" }), /акцент/);
    assert.throws(() => initKit(REPO_ROOT, { style: "../evil", stack: "html", cwd }), /id стиля/);
    assert.throws(() => initKit(REPO_ROOT, { style: STYLE, stack: "html", cwd, dir: "../outside" }), /пределы/);
  });
});

describe("kit add", () => {
  it("react: select dialog card с транзитивными зависимостями", () => {
    const cwd = tmpProject();
    const res = addKitComponents(REPO_ROOT, { style: STYLE, stack: "react", cwd, names: ["select", "dialog", "card"] });
    const files = fs.readdirSync(path.join(cwd, "src", "components", "ui")).sort();
    assert.deepEqual(files, ["Card.tsx", "Dialog.tsx", "Icon.tsx", "Select.tsx"]);
    assert.deepEqual(res.peerDependencies, ["@base-ui/react"]);
    assert.deepEqual(res.usage.map((u) => u.name).sort(), ["card", "dialog", "select"]);
  });

  it("html: сниппеты в указанную папку, неизвестное имя — ошибка", () => {
    const cwd = tmpProject();
    addKitComponents(REPO_ROOT, { style: STYLE, stack: "html", cwd, names: ["select", "accordion"], dir: "snippets" });
    assert.ok(fs.existsSync(path.join(cwd, "snippets", "select.html")));
    assert.ok(fs.existsSync(path.join(cwd, "snippets", "accordion.html")));
    assert.throws(() => addKitComponents(REPO_ROOT, { style: STYLE, stack: "html", cwd, names: ["../../etc"] }), /не найден/);
  });

  it("CLI: craft init и craft component add работают из собранного бандла", () => {
    const cli = path.join(REPO_ROOT, "dist", "cli.mjs");
    if (!fs.existsSync(cli)) return;
    const cwd = tmpProject();
    const init = spawnSync(process.execPath, [cli, "init", "--style", STYLE, "--stack", "react", "--json"], { cwd, encoding: "utf8" });
    assert.equal(init.status, 0, init.stderr);
    assert.ok(fs.existsSync(path.join(cwd, "src", "kockers", "kockers.css")));
    const add = spawnSync(process.execPath, [cli, "component", "add", "button", "--style", STYLE, "--json"], { cwd, encoding: "utf8" });
    assert.equal(add.status, 0, add.stderr);
    assert.deepEqual(JSON.parse(add.stdout).components, ["icon", "kbd", "tooltip", "button"]);
  });

  it("CLI: после init --stack html компоненты без --stack идут HTML-сниппетами", () => {
    const cli = path.join(REPO_ROOT, "dist", "cli.mjs");
    if (!fs.existsSync(cli)) return;
    const cwd = tmpProject();
    assert.equal(spawnSync(process.execPath, [cli, "init", "--style", STYLE, "--stack", "html", "--json"], { cwd }).status, 0);
    const add = spawnSync(process.execPath, [cli, "component", "add", "select", "--style", STYLE, "--json"], { cwd, encoding: "utf8" });
    assert.equal(add.status, 0, add.stderr);
    assert.equal(JSON.parse(add.stdout).stack, "html");
    assert.ok(fs.existsSync(path.join(cwd, "kockers", "components", "select.html")));
    assert.ok(!fs.existsSync(path.join(cwd, "src")));
  });
});
