const ENDPOINT = (process.env.AGENTATION_ENDPOINT || "http://127.0.0.1:4747").replace(/\/+$/, "");

async function req(method, pathname, body) {
  const headers = {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  const res = await fetch(`${ENDPOINT}${pathname}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    throw new Error(`${method} ${pathname} -> ${res.status}: ${typeof data === "string" ? data : JSON.stringify(data)}`);
  }
  return data;
}

function formatAnnotation(a) {
  const lines = [
    `[${a.id}] (${a.status || "pending"}${a.kind && a.kind !== "feedback" ? `, ${a.kind}` : ""})`,
    `  Комментарий: ${a.comment || "(пусто)"}`,
  ];
  if (a.element) lines.push(`  Элемент: ${a.element}`);
  if (a.elementPath) lines.push(`  Путь: ${a.elementPath}`);
  if (a.selectedText) lines.push(`  Выделение: ${a.selectedText}`);
  if (a.url) lines.push(`  URL: ${a.url}`);
  return lines.join("\n");
}

async function listAnnotations(all, asJson) {
  if (!all) {
    const pending = await req("GET", "/pending");
    const items = Array.isArray(pending?.annotations) ? pending.annotations : [];
    if (asJson) {
      console.log(JSON.stringify(items, null, 2));
      return;
    }
    if (items.length === 0) {
      console.log("Необработанных комментариев Agentation нет.");
      return;
    }
    console.log(`Необработанных комментариев: ${items.length}\n`);
    console.log(items.map(formatAnnotation).join("\n\n"));
    return;
  }

  const sessionsData = await req("GET", "/sessions");
  const sessions = Array.isArray(sessionsData)
    ? sessionsData
    : Array.isArray(sessionsData?.sessions)
      ? sessionsData.sessions
      : [];
  const allItems = [];
  for (const s of sessions) {
    const detail = await req("GET", `/sessions/${s.id}`);
    const list = Array.isArray(detail?.annotations) ? detail.annotations : [];
    allItems.push(...list);
  }
  if (asJson) {
    console.log(JSON.stringify(allItems, null, 2));
    return;
  }
  if (allItems.length === 0) {
    console.log("Комментариев Agentation нет.");
    return;
  }
  console.log(`Всего комментариев: ${allItems.length}\n`);
  console.log(allItems.map(formatAnnotation).join("\n\n"));
}

async function resolveAnnotation(id, summary, shouldDelete) {
  if (summary) {
    await req("POST", `/annotations/${id}/thread`, { role: "agent", content: summary });
  }
  await req("PATCH", `/annotations/${id}`, { status: "resolved", resolvedBy: "agent" });
  if (shouldDelete) {
    await req("DELETE", `/annotations/${id}`);
    console.log(`Закрыт и удалён комментарий ${id}`);
    return;
  }
  console.log(`Закрыт комментарий ${id}`);
}

async function deleteAnnotation(id) {
  await req("DELETE", `/annotations/${id}`);
  console.log(`Удалён комментарий ${id}`);
}

async function clearResolved() {
  const sessionsData = await req("GET", "/sessions");
  const sessions = Array.isArray(sessionsData)
    ? sessionsData
    : Array.isArray(sessionsData?.sessions)
      ? sessionsData.sessions
      : [];
  let removed = 0;
  for (const s of sessions) {
    const detail = await req("GET", `/sessions/${s.id}`);
    const list = Array.isArray(detail?.annotations) ? detail.annotations : [];
    for (const a of list) {
      if (a.status === "resolved" || a.status === "dismissed") {
        await req("DELETE", `/annotations/${a.id}`);
        removed += 1;
      }
    }
  }
  console.log(`Очищено закрытых комментариев: ${removed}`);
}

const args = process.argv.slice(2);
const cmd = args[0] || "list";
const hasFlag = (name) => args.includes(name);
const positional = args.filter((a) => !a.startsWith("--"));

try {
  if (cmd === "list") {
    await listAnnotations(hasFlag("--all"), hasFlag("--json"));
  } else if (cmd === "resolve") {
    const id = positional[1];
    const summary = positional.slice(2).join(" ").trim();
    if (!id) throw new Error("Укажи id комментария: resolve <id> [итог] [--delete]");
    await resolveAnnotation(id, summary, hasFlag("--delete"));
  } else if (cmd === "delete") {
    const id = positional[1];
    if (!id) throw new Error("Укажи id комментария: delete <id>");
    await deleteAnnotation(id);
  } else if (cmd === "clear-resolved") {
    await clearResolved();
  } else {
    console.error("Команды: list [--all] [--json] | resolve <id> [итог] [--delete] | delete <id> | clear-resolved");
    process.exit(1);
  }
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
}
