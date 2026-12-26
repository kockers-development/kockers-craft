import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { pathToFileURL } from "node:url";

const { parsePrompts, startImageQueue } = await import(pathToFileURL(path.resolve("scripts/image-queue.mjs")).href);

const PROMPTS = `# Кадры

Вступление.

## 1. pillow · 16:10 · «Сон, 8 часов» — главный кадр

> Editorial photograph.
> No text.

Если вышла вода, добавь: \`opaque metal\`.

---

# Правки

## 2. poster-lit · 3:2 · приложи \`scene.png\`, затем \`poster.png\`

> Edit the first image.

## Заметка без кадра
`;

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "kockers-image-queue-"));
after(() => fs.rmSync(temp, { recursive: true, force: true }));

function setup(name: string) {
  const imagesDir = path.join(temp, name, "images");
  const downloadsDir = path.join(temp, name, "downloads");
  fs.mkdirSync(path.join(imagesDir, "for-gemini"), { recursive: true });
  fs.mkdirSync(downloadsDir, { recursive: true });
  fs.writeFileSync(path.join(imagesDir, "PROMPTS.md"), PROMPTS);
  fs.writeFileSync(path.join(imagesDir, "material-reference.png"), "ref");
  fs.writeFileSync(path.join(imagesDir, "for-gemini", "scene.png"), "scene");
  return { imagesDir, downloadsDir, out: path.join(imagesDir, "from-gemini") };
}

async function until(check: () => boolean) {
  for (let i = 0; i < 60 && !check(); i++) await new Promise((r) => setTimeout(r, 100));
  assert.ok(check(), "не дождались файла");
}

describe("очередь картинок", () => {
  it("разбирает кадры, формат, текст и приложенные картинки", () => {
    const [a, b, ...rest] = parsePrompts(PROMPTS);
    assert.deepEqual([a.name, a.ratio, a.title, a.prompt, a.refs], ["pillow", "16:10", "Сон, 8 часов", "Editorial photograph.\nNo text.", []]);
    assert.match(a.hint, /opaque metal/);
    assert.deepEqual([b.name, b.title, b.refs], ["poster-lit", "poster-lit", ["scene.png", "poster.png"]]);
    assert.equal(rest.length, 0);
  });

  it("раскладывает загрузки по очереди и бережёт прежний кадр", async () => {
    const { imagesDir, downloadsDir, out } = setup("flow");
    fs.writeFileSync(path.join(downloadsDir, "before.png"), "чужая");
    const queue = await startImageQueue({ imagesDir, downloadsDir, port: 0 });
    const post = (act: string, name: string, headers: Record<string, string> = { "x-image-queue": "1" }) =>
      fetch(`${queue.url}${act}/${name}`, { method: "POST", headers }).then((r) => r.status);
    try {
      assert.equal(await post("take", "pillow", {}), 400);
      assert.equal(await post("take", "unknown"), 400);
      assert.equal(await post("take", "pillow"), 204);
      assert.equal(await post("take", "poster-lit"), 204);
      fs.writeFileSync(path.join(downloadsDir, "notes.txt"), "не картинка");
      fs.writeFileSync(path.join(downloadsDir, "first.PNG"), "первый");
      await until(() => fs.existsSync(path.join(out, "pillow.png")));
      fs.writeFileSync(path.join(downloadsDir, "second.jpeg"), "второй");
      await until(() => fs.existsSync(path.join(out, "poster-lit.jpeg")));
      assert.equal(fs.readFileSync(path.join(out, "pillow.png"), "utf8"), "первый");
      assert.ok(fs.existsSync(path.join(downloadsDir, "first.PNG")));

      assert.equal(await post("take", "pillow"), 204);
      fs.writeFileSync(path.join(downloadsDir, "again.jpeg"), "заново");
      await until(() => fs.existsSync(path.join(out, "pillow.jpeg")));
      assert.ok(!fs.existsSync(path.join(out, "pillow.png")));
      assert.equal(fs.readdirSync(path.join(out, "old")).length, 1);

      fs.writeFileSync(path.join(downloadsDir, "stranger.png"), "лишняя");
      await new Promise((r) => setTimeout(r, 1200));
      assert.deepEqual(fs.readdirSync(out).sort(), ["old", "pillow.jpeg", "poster-lit.jpeg"]);
    } finally {
      queue.close();
    }
  });

  it("не отдаёт файлы за пределами папки и чужому хосту", async () => {
    const { imagesDir, downloadsDir } = setup("guard");
    fs.writeFileSync(path.join(temp, "guard", "secret.png"), "нельзя");
    const queue = await startImageQueue({ imagesDir, downloadsDir, port: 0 });
    try {
      assert.equal((await fetch(`${queue.url}image/material-reference.png`)).status, 200);
      assert.equal((await fetch(`${queue.url}image/..%2Fsecret.png`)).status, 404);
      assert.equal((await fetch(`${queue.url}image/PROMPTS.md`)).status, 404);
      const page = await (await fetch(queue.url)).text();
      for (const [, url] of page.matchAll(/(?:href|src)="(\/kit\/[^"]+)"/g)) assert.equal((await fetch(new URL(url!, queue.url))).status, 200, url);
    } finally {
      queue.close();
    }
  });
});
