import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { type StartedUiServer, startUiServer } from "../src/ui-server.js";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

describe("UI HTTP server API and security", () => {
  let tempRoot = "";
  let started: StartedUiServer | null = null;

  before(async () => {
    tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "kc-ui-server-test-"));
    fs.cpSync(path.join(REPO_ROOT, "knowledge"), path.join(tempRoot, "knowledge"), {
      recursive: true,
    });
    fs.copyFileSync(
      path.join(REPO_ROOT, "package.json"),
      path.join(tempRoot, "package.json"),
    );

    started = await startUiServer({
      rootDir: tempRoot,
      port: 0,
      strictPort: true,
    });
  });

  after(async () => {
    if (started) {
      await started.close();
      started = null;
    }
    if (tempRoot) {
      fs.rmSync(tempRoot, { recursive: true, force: true });
    }
  });

  it("GET /api/data returns 200 with entries and styles", async () => {
    assert.ok(started);
    const res = await fetch(`${started.url}/api/data`);
    assert.equal(res.status, 200);

    const data = (await res.json()) as {
      mode: string;
      writable: boolean;
      entries: Array<{ id: string }>;
      styles: Array<{ id: string }>;
    };
    assert.equal(data.mode, "local");
    assert.equal(data.writable, true);
    assert.ok(data.entries.length >= 45);
    assert.ok(data.styles.some((s) => s.id === "kockers-soft-minimal"));
    assert.ok(data.styles.some((s) => s.id === "material-3-expressive"));
  });

  it("POST /api/check checks code and returns issues", async () => {
    assert.ok(started);
    const res = await fetch(`${started.url}/api/check`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: started.url,
      },
      body: JSON.stringify({
        filePath: "Card.css",
        content: ".card {\n  padding: 13px;\n  border-radius: 12px;\n  border-left: 3px solid #f00;\n}\n",
      }),
    });

    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      filesChecked: number;
      issues: Array<{ ruleId: string }>;
      summary: { errors: number; warnings: number };
    };
    assert.equal(body.filesChecked, 1);
    assert.ok(body.issues.some((i) => i.ruleId === "spacing-grid"));
    assert.ok(body.issues.some((i) => i.ruleId === "no-side-border-radius"));
    assert.ok(body.summary.errors >= 1);
    assert.ok(body.summary.warnings >= 1);

    const commitRes = await fetch(`${started.url}/api/check`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: started.url,
      },
      body: JSON.stringify({
        commitMessage: "feat: add card\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
      }),
    });
    assert.equal(commitRes.status, 200);
    const commitBody = (await commitRes.json()) as {
      issues: Array<{ ruleId: string }>;
      summary: { errors: number };
    };
    assert.ok(commitBody.issues.some((i) => i.ruleId === "no-ai-attribution"));
    assert.ok(commitBody.summary.errors >= 1);
  });

  it("rejects POST requests with foreign Origin header (403)", async () => {
    assert.ok(started);
    const res = await fetch(`${started.url}/api/check`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://evil.example",
      },
      body: JSON.stringify({
        filePath: "Card.css",
        content: ".card { padding: 16px; }",
      }),
    });

    assert.equal(res.status, 403);
    const body = (await res.json()) as { ok: boolean; error: string };
    assert.equal(body.ok, false);
    assert.match(body.error, /Origin/i);
  });

  it("rejects requests with foreign Host header (403)", async () => {
    assert.ok(started);
    const port = started.port;

    const response = await new Promise<{ statusCode: number; body: string }>((resolve, reject) => {
      const req = http.request(
        {
          hostname: "127.0.0.1",
          port,
          path: "/api/data",
          method: "GET",
          headers: {
            Host: "evil.example",
          },
        },
        (res) => {
          const chunks: Buffer[] = [];
          res.on("data", (chunk: Buffer) => chunks.push(chunk));
          res.on("end", () => {
            resolve({
              statusCode: res.statusCode ?? 0,
              body: Buffer.concat(chunks).toString("utf8"),
            });
          });
        },
      );
      req.on("error", reject);
      req.end();
    });

    assert.equal(response.statusCode, 403);
    const parsed = JSON.parse(response.body) as { ok: boolean; error: string };
    assert.equal(parsed.ok, false);
    assert.match(parsed.error, /Host/i);
  });

  it("rejects POST requests with Content-Type text/plain (415)", async () => {
    assert.ok(started);
    const res = await fetch(`${started.url}/api/check`, {
      method: "POST",
      headers: {
        "Content-Type": "text/plain",
        Origin: started.url,
      },
      body: JSON.stringify({
        filePath: "Card.css",
        content: ".card { padding: 16px; }",
      }),
    });

    assert.equal(res.status, 415);
    const body = (await res.json()) as { ok: boolean; error: string };
    assert.equal(body.ok, false);
    assert.match(body.error, /application\/json/i);
  });

  it("rejects POST requests with foreign port in localhost Origin (403)", async () => {
    assert.ok(started);
    const foreignPort = started.port === 9999 ? 9998 : 9999;
    const res = await fetch(`${started.url}/api/check`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: `http://localhost:${foreignPort}`,
      },
      body: JSON.stringify({
        filePath: "Card.css",
        content: ".card { padding: 16px; }",
      }),
    });

    assert.equal(res.status, 403);
    const body = (await res.json()) as { ok: boolean; error: string };
    assert.equal(body.ok, false);
    assert.match(body.error, /Origin/i);
  });

  it("blocks path traversal on /fonts/..%2Fpackage.json", async () => {
    assert.ok(started);
    const resEncoded = await fetch(`${started.url}/fonts/..%2Fpackage.json`);
    assert.ok([400, 403, 404].includes(resEncoded.status));

    const resEncodedWoff = await fetch(`${started.url}/fonts/..%2Fsecret.woff2`);
    assert.ok([400, 403, 404].includes(resEncodedWoff.status));
  });

  it("serves the style cover, the book and the kit next to it", async () => {
    assert.ok(started);
    const styleDir = path.join(tempRoot, "knowledge", "styles", "kockers-stardust");
    fs.writeFileSync(path.join(styleDir, "cover.webp"), "cover");
    fs.rmSync(path.join(styleDir, "book"), { recursive: true, force: true });
    fs.mkdirSync(path.join(styleDir, "book", "img"), { recursive: true });
    fs.writeFileSync(path.join(styleDir, "book", "index.html"), "<!doctype html><title>Книга</title>");
    fs.writeFileSync(path.join(styleDir, "book", "img", "a.svg"), "<svg/>");
    fs.writeFileSync(path.join(styleDir, "book", "notes.txt"), "черновик");

    const get = (p: string) => fetch(`${started?.url}${p}`, { redirect: "manual" });
    const cover = await get("/styles/kockers-stardust/cover.webp");
    assert.equal(cover.status, 200);
    assert.equal(cover.headers.get("content-type"), "image/webp");
    assert.equal(await cover.text(), "cover");

    const book = await get("/books/kockers-stardust/?theme=light");
    assert.equal(book.status, 200);
    assert.match(book.headers.get("content-type") ?? "", /^text\/html/);
    assert.equal(book.headers.get("content-security-policy"), "frame-ancestors 'self'");
    assert.match(await book.text(), /Книга/);

    const bare = await get("/books/kockers-stardust?theme=light");
    assert.equal(bare.status, 302);
    assert.equal(bare.headers.get("location"), "/books/kockers-stardust/?theme=light");

    assert.match((await get("/books/kockers-stardust/img/a.svg")).headers.get("content-type") ?? "", /^image\/svg/);
    assert.match((await get("/books/kockers-stardust/kit/tokens.css")).headers.get("content-type") ?? "", /^text\/css/);

    const data = (await (await get("/api/data")).json()) as { styles: Array<{ id: string; cover?: boolean; book?: boolean }> };
    const stardust = data.styles.find((s) => s.id === "kockers-stardust");
    assert.equal(stardust?.cover, true);
    assert.equal(stardust?.book, true);

    for (const missing of [
      "/books/kockers-stardust/none.html",
      "/books/kockers-stardust/img/",
      "/books/kockers-stardust/img",
      "/books/kockers-stardust/notes.txt",
      "/books/no-such-style/",
      "/styles/no-such-style/cover.webp",
      "/styles/kockers-stardust/style.json",
    ]) {
      assert.equal((await get(missing)).status, 404, missing);
    }
  });

  it("adds the Agentation overlay at the end of the dashboard and the book only on request", async () => {
    const tag = '<script src="/__dev/agentation.js"></script></body>';
    const write = (rel: string, text: string) => {
      const file = path.join(tempRoot, rel);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, text);
    };
    write("dist/app.html", "<body><script>const t = '</body>';</script></body></html>");
    write(".tmp/agentation-overlay.js", "1");
    write("knowledge/styles/kockers-stardust/book/index.html", "<body>Книга</body>");
    const dev = await startUiServer({ rootDir: tempRoot, port: 0, strictPort: true, agentation: true });
    try {
      const get = async (url: string) => (await fetch(url)).text();
      assert.equal(await get(`${dev.url}/`), `<body><script>const t = '</body>';</script>${tag}</html>`);
      assert.equal(await get(`${dev.url}/books/kockers-stardust/`), `<body>Книга${tag}`);
      assert.doesNotMatch(await get(`${started?.url}/books/kockers-stardust/`), /agentation/);
    } finally {
      await dev.close();
    }
  });

  it("keeps book routes inside the style folder and behind the Host check", async () => {
    assert.ok(started);
    const port = started.port;
    const rawGet = (rawPath: string, host = `127.0.0.1:${port}`) =>
      new Promise<{ status: number; body: string }>((resolve, reject) => {
        http
          .request({ hostname: "127.0.0.1", port, path: rawPath, headers: { Host: host } }, (res) => {
            let body = "";
            res.setEncoding("utf8");
            res.on("data", (chunk: string) => (body += chunk));
            res.on("end", () => resolve({ status: res.statusCode ?? 0, body }));
          })
          .on("error", reject)
          .end();
      });

    for (const escape of [
      "/books/kockers-stardust/../style.json",
      "/books/kockers-stardust/%2e%2e/style.json",
      "/books/kockers-stardust/..%2Fstyle.json",
      "/books/kockers-stardust/%2e%2e%2fstyle.json",
      "/books/kockers-stardust/..%5Cstyle.json",
      "/books/kockers-stardust/kit/..%2Fstyle.json",
      "/books/kockers-stardust/kit%2F..%2F..%2Fkockers-soft-minimal%2Fstyle.json",
      "/books/..%2Fstyles%2Fkockers-stardust/style.json",
      "/books/%2e%2e/%2e%2e/package.json",
      "/books/kockers-stardust/%00index.html",
      "/books/kockers-stardust/%E0%A4%A",
      "/styles/..%2F..%2Fstyles%2Fkockers-stardust/cover.webp",
    ]) {
      const res = await rawGet(escape);
      assert.ok([400, 404].includes(res.status), `${escape}: ${res.status}`);
      assert.doesNotMatch(res.body, /tagline|"version"/, escape);
    }

    assert.equal((await rawGet("/books/kockers-stardust/", "evil.example")).status, 403);
    assert.equal((await rawGet("/styles/kockers-stardust/cover.webp", "evil.example")).status, 403);
  });

  it("POST /api/entries and DELETE /api/entries create and remove an entry in temp copy", async () => {
    assert.ok(started);
    const testId = "principles/ui-server-smoke-entry";

    const createRes = await fetch(`${started.url}/api/entries`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: started.url,
      },
      body: JSON.stringify({
        id: testId,
        title: "Тестовая карточка API",
        kind: "principle",
        domain: "qa",
        platforms: ["all"],
        severity: "medium",
        tags: ["api", "тест"],
        summary: "Создана через POST /api/entries",
        body: "## Суть\n\nПроверка создания и удаления карточки через UI-сервер.",
        updated: "2026-04-02",
      }),
    });

    assert.equal(createRes.status, 200);
    const created = (await createRes.json()) as {
      ok: boolean;
      filePath: string;
      entry: { id: string };
    };
    assert.equal(created.ok, true);
    assert.equal(created.entry.id, testId);
    assert.ok(fs.existsSync(path.join(tempRoot, created.filePath)));

    const afterCreateRes = await fetch(`${started.url}/api/data`);
    const afterCreateData = (await afterCreateRes.json()) as {
      entries: Array<{ id: string }>;
    };
    assert.ok(afterCreateData.entries.some((e) => e.id === testId));

    const deleteRes = await fetch(
      `${started.url}/api/entries?id=${encodeURIComponent(testId)}`,
      {
        method: "DELETE",
        headers: {
          Origin: started.url,
        },
      },
    );

    assert.equal(deleteRes.status, 200);
    const deleted = (await deleteRes.json()) as {
      ok: boolean;
      deletedFile: string;
    };
    assert.equal(deleted.ok, true);
    assert.equal(deleted.deletedFile, created.filePath);
    assert.equal(fs.existsSync(path.join(tempRoot, created.filePath)), false);

    const afterDeleteRes = await fetch(`${started.url}/api/data`);
    const afterDeleteData = (await afterDeleteRes.json()) as {
      entries: Array<{ id: string }>;
    };
    assert.equal(afterDeleteData.entries.some((e) => e.id === testId), false);
  });
});
