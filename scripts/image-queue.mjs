import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const kitDir = path.join(here, "..", "knowledge", "styles", "kockers-soft-minimal", "kit");
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};
const isImage = (name) => /\.(png|jpe?g|webp)$/i.test(name);
const listImages = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter(isImage) : []);

export function parsePrompts(markdown) {
  return markdown
    .split(/^(?=#{1,6} )|^---\s*$/m)
    .map((block) => {
      const [head, ...lines] = block.trim().split(/\r?\n/);
      const [, name, ratio, rest = ""] = head.match(/^##\s+(?:\d+\.\s*)?([a-z0-9][a-z0-9-]*)\s+·\s+(\d+:\d+)(?:\s+·\s+(.+))?$/i) ?? [];
      if (!name) return null;
      const prompt = lines.filter((l) => l.startsWith(">")).map((l) => l.replace(/^>\s?/, "")).join("\n").trim();
      return prompt && {
        name,
        ratio,
        title: rest.match(/«([^»]+)»/)?.[1] ?? name,
        prompt,
        hint: lines.filter((l) => !l.startsWith(">")).join("\n").trim(),
        refs: [...rest.matchAll(/`([^`]+)`/g)].map((m) => m[1]).filter(isImage),
      };
    })
    .filter(Boolean);
}

export function createQueue({ imagesDir, downloadsDir, onChange = () => {} }) {
  const outDir = path.join(imagesDir, "from-gemini");
  const known = new Set();
  const seen = new Set();
  let waiting = [];
  let error = "";
  let timer = null;

  const findRef = (file) => [file, `for-gemini/${file}`].find((rel) => fs.existsSync(path.join(imagesDir, rel)));
  const findDone = (name) => listImages(outDir).find((f) => path.parse(f).name.toLowerCase() === name.toLowerCase());
  const downloads = () =>
    listImages(downloadsDir)
      .map((name) => ({ name, stat: fs.statSync(path.join(downloadsDir, name), { throwIfNoEntry: false }) }))
      .filter((f) => f.stat?.size)
      .sort((a, b) => a.stat.mtimeMs - b.stat.mtimeMs)
      .map((f) => ({ name: f.name, key: `${f.name}|${f.stat.size}|${f.stat.mtimeMs}` }));

  const state = () => {
    const common = listImages(imagesDir).find((f) => f.startsWith("material-reference."));
    const cards = parsePrompts(fs.readFileSync(path.join(imagesDir, "PROMPTS.md"), "utf8")).map((card) => {
      const names = card.refs.length ? card.refs : common ? [common] : [];
      const done = findDone(card.name);
      return {
        ...card,
        refs: names.map(findRef).filter(Boolean),
        missing: names.filter((f) => !findRef(f)),
        done: done ? `from-gemini/${done}?${fs.statSync(path.join(outDir, done)).mtimeMs}` : null,
        turn: waiting.indexOf(card.name) + 1,
      };
    });
    return { cards, error };
  };

  const accept = (name, file) => {
    fs.mkdirSync(outDir, { recursive: true });
    const old = findDone(name);
    if (old) {
      const { name: stem, ext } = path.parse(old);
      fs.mkdirSync(path.join(outDir, "old"), { recursive: true });
      fs.renameSync(path.join(outDir, old), path.join(outDir, "old", `${stem}-${Date.now()}${ext}`));
    }
    fs.copyFileSync(path.join(downloadsDir, file), path.join(outDir, name + path.extname(file).toLowerCase()));
  };

  const scan = () => {
    let again = false;
    let changed = false;
    for (const { name, key } of downloads()) {
      if (known.has(key)) continue;
      if (!seen.has(key)) {
        seen.add(key);
        again = true;
        continue;
      }
      if (waiting.length) {
        changed = true;
        try {
          accept(waiting[0], name);
          waiting.shift();
          error = "";
        } catch (e) {
          error = `Не скопировали ${name}: ${e.message}. Скачай файл ещё раз`;
        }
      }
      known.add(key);
    }
    if (again) later();
    if (changed) onChange();
  };
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(scan, 400);
  };

  for (const f of downloads()) known.add(f.key);
  const watcher = fs.watch(downloadsDir, later);

  return {
    state,
    take(name) {
      if (!waiting.length) for (const f of downloads()) known.add(f.key);
      if (!waiting.includes(name)) waiting.push(name);
      onChange();
    },
    drop(name) {
      waiting = waiting.filter((n) => n !== name);
      onChange();
    },
    close() {
      clearTimeout(timer);
      watcher.close();
    },
  };
}

export function startImageQueue({ imagesDir, downloadsDir, port = 4190 }) {
  const listeners = new Set();
  const queue = createQueue({
    imagesDir,
    downloadsDir,
    onChange: () => {
      for (const res of listeners) res.write(`data: ${JSON.stringify(queue.state())}\n\n`);
    },
  });

  const sendFile = (res, base, rel) => {
    const file = path.resolve(base, `./${rel}`);
    const type = types[path.extname(file).toLowerCase()];
    if (!type || !file.startsWith(path.resolve(base) + path.sep) || !fs.existsSync(file)) return void res.writeHead(404).end();
    res.writeHead(200, { "content-type": type, "cache-control": "no-cache", "x-content-type-options": "nosniff" });
    res.end(fs.readFileSync(file));
  };

  const server = http.createServer((req, res) => {
    try {
      if (!/^(127\.0\.0\.1|localhost):\d+$/.test(req.headers.host ?? "")) return void res.writeHead(403).end();
      const [, area, ...parts] = decodeURIComponent(new URL(req.url, "http://localhost").pathname).split("/");
      const rel = parts.join("/");
      if (req.method === "POST") {
        const known = queue.state().cards.some((c) => c.name === rel);
        if (!req.headers["x-image-queue"] || !known || !["take", "drop"].includes(area)) return void res.writeHead(400).end();
        queue[area](rel);
        return void res.writeHead(204).end();
      }
      if (area === "") return sendFile(res, here, "image-queue.html");
      if (area === "kit") return sendFile(res, kitDir, rel);
      if (area === "image") return sendFile(res, imagesDir, rel);
      if (area !== "events") return void res.writeHead(404).end();
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store" });
      res.write(`data: ${JSON.stringify(queue.state())}\n\n`);
      listeners.add(res);
      req.on("close", () => listeners.delete(res));
    } catch (e) {
      if (!res.headersSent) res.writeHead(500);
      res.end(String(e.message));
    }
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () =>
      resolve({
        url: `http://127.0.0.1:${server.address().port}/`,
        close: () => {
          queue.close();
          server.closeAllConnections();
          server.close();
        },
      }),
    );
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const imagesDir = path.resolve(process.argv[2] ?? "images");
  const downloadsDir = path.resolve(process.argv[3] ?? path.join(os.homedir(), "Downloads"));
  if (!fs.existsSync(path.join(imagesDir, "PROMPTS.md"))) {
    console.error(`Нет файла ${path.join(imagesDir, "PROMPTS.md")}\nЗапуск: node scripts/image-queue.mjs <папка images> [папка загрузок]`);
    process.exit(1);
  }
  startImageQueue({ imagesDir, downloadsDir }).then(
    ({ url }) => console.log(`Очередь картинок: ${url}\nЖдём файлы в ${downloadsDir}`),
    (e) => {
      console.error(e.code === "EADDRINUSE" ? "Порт 4190 занят: очередь уже открыта на http://127.0.0.1:4190/" : e.message);
      process.exit(1);
    },
  );
}
