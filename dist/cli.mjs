#!/usr/bin/env node
import { createRequire as __kcCreateRequire } from "node:module"; const require = __kcCreateRequire(import.meta.url);

// src/cli.ts
import fs7 from "node:fs";
import os2 from "node:os";
import path7 from "node:path";

// src/core/loader.ts
import fs3 from "node:fs";
import path3 from "node:path";
import { fileURLToPath } from "node:url";

// src/core/frontmatter.ts
var DEFAULT_KEY_ORDER = [
  "id",
  "title",
  "kind",
  "domain",
  "platforms",
  "severity",
  "tags",
  "summary",
  "demoId",
  "ruleId",
  "source",
  "updated",
  "avoid",
  "instead"
];
function stripInlineComment(raw) {
  let quote = null;
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (quote) {
      if (ch === "\\" && quote === '"') {
        i += 1;
      } else if (ch === quote) {
        if (quote === "'" && raw[i + 1] === "'") {
          i += 1;
        } else {
          quote = null;
        }
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === "#" && (i === 0 || /\s/.test(raw[i - 1]))) {
      return raw.slice(0, i).trimEnd();
    }
  }
  return raw;
}
function unquoteScalar(raw) {
  const s = raw.trim();
  if (s.length >= 2 && s.startsWith('"') && s.endsWith('"')) {
    let out = "";
    for (let i = 1; i < s.length - 1; i += 1) {
      const ch = s[i];
      if (ch === "\\" && i + 1 < s.length - 1) {
        const next = s[i + 1];
        if (next === "n") out += "\n";
        else if (next === "r") out += "\r";
        else if (next === "t") out += "	";
        else if (next === '"' || next === "\\" || next === "/") out += next;
        else out += next;
        i += 1;
      } else {
        out += ch;
      }
    }
    return out;
  }
  if (s.length >= 2 && s.startsWith("'") && s.endsWith("'")) {
    return s.slice(1, -1).replace(/''/g, "'");
  }
  return s;
}
function parseScalar(raw) {
  const cleaned = stripInlineComment(raw).trim();
  if (!cleaned) return "";
  if (cleaned.startsWith('"') && cleaned.endsWith('"') || cleaned.startsWith("'") && cleaned.endsWith("'")) {
    return unquoteScalar(cleaned);
  }
  if (cleaned === "true") return true;
  if (cleaned === "false") return false;
  if (cleaned === "null" || cleaned === "~") return null;
  if (/^-?\d+(?:\.\d+)?$/.test(cleaned)) {
    const num = Number(cleaned);
    if (Number.isFinite(num)) return num;
  }
  return cleaned;
}
function parseInlineArray(raw) {
  const inner = raw.slice(1, -1).trim();
  if (!inner) return [];
  const items = [];
  let current = "";
  let quote = null;
  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i];
    if (quote) {
      current += ch;
      if (ch === "\\" && quote === '"' && i + 1 < inner.length) {
        i += 1;
        current += inner[i];
      } else if (ch === quote) {
        if (quote === "'" && inner[i + 1] === "'") {
          i += 1;
          current += inner[i];
        } else {
          quote = null;
        }
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
    } else if (ch === ",") {
      const token = current.trim();
      if (token.length > 0) {
        items.push(parseScalar(token));
      }
      current = "";
    } else {
      current += ch;
    }
  }
  const tail = current.trim();
  if (tail.length > 0) {
    items.push(parseScalar(tail));
  }
  return items;
}
function consumeBlockScalar(lines, startIdx, style) {
  const collected = [];
  let baseIndent = -1;
  let idx = startIdx;
  while (idx < lines.length) {
    const line = lines[idx];
    if (!line.trim()) {
      collected.push("");
      idx += 1;
      continue;
    }
    const indentMatch = line.match(/^(\s*)/);
    const indent = indentMatch ? indentMatch[1].length : 0;
    if (indent === 0) break;
    if (baseIndent === -1) baseIndent = indent;
    if (indent < baseIndent) break;
    collected.push(line.slice(baseIndent));
    idx += 1;
  }
  while (collected.length > 0 && collected[collected.length - 1] === "") {
    collected.pop();
  }
  if (style === "|") {
    return { value: collected.join("\n"), nextIdx: idx };
  }
  const folded = [];
  let paragraph = [];
  for (const row of collected) {
    if (row === "") {
      if (paragraph.length > 0) {
        folded.push(paragraph.join(" "));
        paragraph = [];
      }
      folded.push("");
    } else {
      paragraph.push(row.trim());
    }
  }
  if (paragraph.length > 0) {
    folded.push(paragraph.join(" "));
  }
  return { value: folded.join("\n"), nextIdx: idx };
}
function parseFrontmatter(raw) {
  const text = raw.replace(/^\uFEFF/, "");
  const lines = text.split(/\r?\n/);
  if (lines.length === 0 || lines[0].trimEnd() !== "---") {
    return { data: {}, body: text, hasFrontmatter: false };
  }
  let endIdx = -1;
  for (let i2 = 1; i2 < lines.length; i2 += 1) {
    const line = lines[i2].trimEnd();
    if (line === "---" || line === "...") {
      endIdx = i2;
      break;
    }
  }
  if (endIdx === -1) {
    throw new Error("\u041D\u0435 \u0437\u0430\u043A\u0440\u044B\u0442 \u0431\u043B\u043E\u043A YAML frontmatter (\u043E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u0437\u0430\u043A\u0440\u044B\u0432\u0430\u044E\u0449\u0438\u0439 ---)");
  }
  const fmLines = lines.slice(1, endIdx);
  const data = {};
  let i = 0;
  while (i < fmLines.length) {
    const line = fmLines[i];
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      i += 1;
      continue;
    }
    const keyMatch = line.match(/^([A-Za-z0-9_-]+)\s*:(?:\s*(.*))?$/);
    if (!keyMatch) {
      throw new Error(`\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u0430\u044F \u0441\u0442\u0440\u043E\u043A\u0430 YAML frontmatter (\u0441\u0442\u0440\u043E\u043A\u0430 ${i + 2}): ${trimmed}`);
    }
    const key = keyMatch[1];
    const restRaw = keyMatch[2] ?? "";
    const rest = stripInlineComment(restRaw).trim();
    if (rest === "|" || rest === ">" || rest === "|-" || rest === ">-") {
      const style = rest.startsWith("|") ? "|" : ">";
      const block = consumeBlockScalar(fmLines, i + 1, style);
      data[key] = block.value;
      i = block.nextIdx;
      continue;
    }
    if (!rest) {
      const items = [];
      let j = i + 1;
      let sawList = false;
      while (j < fmLines.length) {
        const nextLine = fmLines[j];
        const nextTrimmed = nextLine.trim();
        if (!nextTrimmed || nextTrimmed.startsWith("#")) {
          j += 1;
          continue;
        }
        const itemMatch = nextLine.match(/^\s*-\s+(.*)$/);
        if (itemMatch) {
          sawList = true;
          items.push(parseScalar(itemMatch[1]));
          j += 1;
          continue;
        }
        if (/^\s*-\s*$/.test(nextLine)) {
          sawList = true;
          items.push("");
          j += 1;
          continue;
        }
        break;
      }
      if (sawList) {
        data[key] = items;
        i = j;
      } else {
        data[key] = "";
        i += 1;
      }
      continue;
    }
    if (rest.startsWith("[") && rest.endsWith("]")) {
      data[key] = parseInlineArray(rest);
      i += 1;
      continue;
    }
    data[key] = parseScalar(restRaw);
    i += 1;
  }
  const body = lines.slice(endIdx + 1).join("\n").replace(/^\r?\n/, "");
  return { data, body, hasFrontmatter: true };
}
function needsQuotes(val) {
  if (val === "") return true;
  if (/^\s|\s$/.test(val)) return true;
  if (val === "true" || val === "false" || val === "null" || val === "~") return true;
  if (/^-?\d+(?:\.\d+)?$/.test(val)) return true;
  if (/^[-?:,[\]{}#&*!|>'"%@`]/.test(val)) return true;
  if (/[:#,"\n\r\t[\]{}]/.test(val)) return true;
  return false;
}
function serializeScalar(val) {
  if (val === null) return "null";
  if (typeof val === "boolean" || typeof val === "number") return String(val);
  const str = String(val);
  return needsQuotes(str) ? JSON.stringify(str) : str;
}
function serializeFrontmatter(data, body, keyOrder = DEFAULT_KEY_ORDER) {
  const keys = Object.keys(data).filter((k) => data[k] !== void 0);
  const ordered = [];
  for (const k of keyOrder) {
    if (keys.includes(k)) ordered.push(k);
  }
  for (const k of keys) {
    if (!ordered.includes(k)) ordered.push(k);
  }
  const yamlLines = ["---"];
  for (const key of ordered) {
    const val = data[key];
    if (Array.isArray(val)) {
      if (val.length === 0) {
        yamlLines.push(`${key}: []`);
      } else {
        const rendered = val.map((item) => serializeScalar(item));
        const inline = `[${rendered.join(", ")}]`;
        if (inline.length <= 80 && !rendered.some((r) => r.includes("\n"))) {
          yamlLines.push(`${key}: ${inline}`);
        } else {
          yamlLines.push(`${key}:`);
          for (const item of rendered) {
            yamlLines.push(`  - ${item}`);
          }
        }
      }
    } else if (typeof val === "string" && val.includes("\n")) {
      yamlLines.push(`${key}: |`);
      for (const line of val.split(/\r?\n/)) {
        yamlLines.push(`  ${line}`);
      }
    } else {
      yamlLines.push(`${key}: ${serializeScalar(val)}`);
    }
  }
  yamlLines.push("---");
  const cleanBody = body.replace(/^\s+/, "").replace(/\s+$/, "");
  return `${yamlLines.join("\n")}

${cleanBody}
`;
}
function parseMarkdownSections(markdown) {
  const lines = markdown.split(/\r?\n/);
  const sections = [];
  let current = null;
  let inFence = false;
  let fenceChar = "";
  for (const line of lines) {
    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
    if (fenceMatch) {
      const marker = fenceMatch[1][0];
      if (!inFence) {
        inFence = true;
        fenceChar = marker;
      } else if (marker === fenceChar) {
        inFence = false;
        fenceChar = "";
      }
    }
    if (!inFence) {
      const headingMatch = line.match(/^(#{1,6})\s+(.+?)\s*#*$/);
      if (headingMatch) {
        if (current) {
          sections.push({
            heading: current.heading,
            level: current.level,
            content: current.lines.join("\n").trim()
          });
        }
        current = {
          heading: headingMatch[2].trim(),
          level: headingMatch[1].length,
          lines: []
        };
        continue;
      }
    }
    if (current) {
      current.lines.push(line);
    }
  }
  if (current) {
    sections.push({
      heading: current.heading,
      level: current.level,
      content: current.lines.join("\n").trim()
    });
  }
  return sections;
}
function extractSectionText(markdown, headings) {
  const wanted = new Set(headings.map((h) => h.trim().toLowerCase()));
  const sections = parseMarkdownSections(markdown);
  for (const sec of sections) {
    if (wanted.has(sec.heading.toLowerCase()) && sec.content) {
      return sec.content;
    }
  }
  return void 0;
}

// src/core/projects.ts
import fs2 from "node:fs";
import os from "node:os";
import path2 from "node:path";

// src/core/writer.ts
import fs from "node:fs";
import path from "node:path";
var PLATFORM_GROUP_DIR = {
  "windows-tauri": "desktop-tauri",
  desktop: "desktop-tauri",
  "desktop-tauri": "desktop-tauri",
  "android-compose": "android-compose",
  web: "web-fullstack",
  "web-fullstack": "web-fullstack",
  "browser-ext": "browser-extensions",
  "browser-extensions": "browser-extensions",
  "ru-text": "ru-text",
  qa: "engineering-qa",
  "engineering-qa": "engineering-qa"
};
function todayIsoDate() {
  return (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
}
function isPlainObject(val) {
  return Boolean(val) && typeof val === "object" && !Array.isArray(val);
}
function assertStringField(val, field) {
  if (typeof val !== "string") {
    throw new Error(`\u041F\u043E\u043B\u0435 ${field} \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u0441\u0442\u0440\u043E\u043A\u043E\u0439`);
  }
  return val;
}
function assertOptionalStringField(val, field) {
  if (val === void 0) return void 0;
  if (typeof val !== "string") {
    throw new Error(`\u041F\u043E\u043B\u0435 ${field} \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u0441\u0442\u0440\u043E\u043A\u043E\u0439`);
  }
  return val;
}
function assertStringArrayField(val, field) {
  if (!Array.isArray(val) || !val.every((item) => typeof item === "string")) {
    throw new Error(`\u041F\u043E\u043B\u0435 ${field} \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043C\u0430\u0441\u0441\u0438\u0432\u043E\u043C \u0441\u0442\u0440\u043E\u043A`);
  }
  return val;
}
function assertObjectField(val, field) {
  if (!isPlainObject(val)) {
    throw new Error(`\u041F\u043E\u043B\u0435 ${field} \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043E\u0431\u044A\u0435\u043A\u0442\u043E\u043C`);
  }
  return val;
}
function assertValidEntryId(id) {
  if (typeof id !== "string") {
    throw new Error("\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u044B\u0439 id: \u043E\u0436\u0438\u0434\u0430\u0435\u0442\u0441\u044F \u043D\u0435\u043F\u0443\u0441\u0442\u0430\u044F \u0441\u0442\u0440\u043E\u043A\u0430");
  }
  const clean = id.trim();
  if (!clean || clean.includes("..") || clean.includes("\\") || !ENTRY_ID_RE.test(clean)) {
    throw new Error(
      `\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u044B\u0439 id "${id}": \u0440\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u044B \u0442\u043E\u043B\u044C\u043A\u043E [a-z0-9-] \u0438 \u043E\u0434\u0438\u043D \u0440\u0430\u0437\u0434\u0435\u043B\u0438\u0442\u0435\u043B\u044C / (\u0431\u0435\u0437 .. \u0438 \u043F\u0440\u043E\u0431\u0435\u043B\u043E\u0432)`
    );
  }
  return clean;
}
function assertValidStyleId(id) {
  if (typeof id !== "string") {
    throw new Error("\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u044B\u0439 id \u0441\u0442\u0438\u043B\u044F: \u043E\u0436\u0438\u0434\u0430\u0435\u0442\u0441\u044F \u043D\u0435\u043F\u0443\u0441\u0442\u0430\u044F \u0441\u0442\u0440\u043E\u043A\u0430");
  }
  const clean = id.trim();
  if (!clean || clean.includes("..") || clean.includes("\\") || !STYLE_ID_RE.test(clean)) {
    throw new Error(
      `\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u044B\u0439 id \u0441\u0442\u0438\u043B\u044F "${id}": \u0440\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u044B \u0442\u043E\u043B\u044C\u043A\u043E \u0441\u0438\u043C\u0432\u043E\u043B\u044B [a-z0-9-]`
    );
  }
  return clean;
}
function resolveInsideKnowledge(knowledgeDir, relativePath) {
  const base = path.resolve(knowledgeDir);
  const target = path.resolve(base, relativePath);
  const rel = path.relative(base, target);
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error(`\u041D\u0435\u0431\u0435\u0437\u043E\u043F\u0430\u0441\u043D\u044B\u0439 \u043F\u0443\u0442\u044C \u0437\u0430 \u043F\u0440\u0435\u0434\u0435\u043B\u0430\u043C\u0438 knowledge/: ${relativePath}`);
  }
  return target;
}
function inferPlatformDir(domain, platforms) {
  if (domain === "copy") return "ru-text";
  if (domain === "qa") return "engineering-qa";
  for (const plat of platforms) {
    if (plat !== "all" && PLATFORM_GROUP_DIR[plat]) {
      return PLATFORM_GROUP_DIR[plat];
    }
  }
  return "engineering-qa";
}
function resolveEntryRelativePath(id, kind, domain, platforms) {
  const cleanId = assertValidEntryId(id);
  const parts = cleanId.split("/");
  const hasGroup = parts.length === 2;
  const group = hasGroup ? parts[0] : "";
  const name = hasGroup ? parts[1] : parts[0];
  if (kind === "principle") {
    const fileSlug = hasGroup && group !== "principles" ? `${group}-${name}` : name;
    return `principles/${fileSlug}.md`;
  }
  if (kind === "anti-pattern") {
    const fileSlug = hasGroup && group !== "anti-patterns" ? `${group}-${name}` : name;
    return `anti-patterns/${fileSlug}.md`;
  }
  if (kind === "checklist") {
    const fileSlug = hasGroup && group !== "checklists" ? `${group}-${name}` : name;
    return `checklists/${fileSlug}.md`;
  }
  if (hasGroup) {
    if (group === "recipes") {
      return `recipes/${name}.md`;
    }
    const mapped = PLATFORM_GROUP_DIR[group] ?? group;
    return `platforms/${mapped}/${name}.md`;
  }
  if (kind === "recipe") {
    return `recipes/${name}.md`;
  }
  return `platforms/${inferPlatformDir(domain, platforms)}/${name}.md`;
}
function rebuildDistIndexIfExists(rootDir, index) {
  const distDir = path.join(rootDir, "dist");
  if (!fs.existsSync(distDir)) return;
  const outPath = path.join(distDir, "index.json");
  fs.writeFileSync(outPath, `${JSON.stringify(index, null, 2)}
`, "utf8");
}
function buildDefaultTokensCss(style) {
  const lines = [":root {"];
  for (const [k, v] of Object.entries(style.palette.dark)) {
    lines.push(`  --kc-${k}: ${v};`);
  }
  for (const [k, v] of Object.entries(style.radii)) {
    lines.push(`  --kc-radius-${k}: ${v};`);
  }
  lines.push(`  --kc-font-display: ${style.typography.displayFont};`);
  lines.push(`  --kc-font-body: ${style.typography.bodyFont};`);
  lines.push(`  --kc-font-mono: ${style.typography.monoFont};`);
  lines.push("}");
  lines.push("");
  lines.push('[data-theme="light"] {');
  for (const [k, v] of Object.entries(style.palette.light)) {
    lines.push(`  --kc-${k}: ${v};`);
  }
  lines.push("}");
  return `${lines.join("\n")}
`;
}
function buildDefaultGuide(style) {
  const lines = [
    `# ${style.name}`,
    "",
    style.tagline,
    "",
    "## \u041F\u0440\u0438\u043D\u0446\u0438\u043F\u044B",
    ...style.principles.map((p) => `- ${p}`),
    "",
    "## \u0422\u0438\u043F\u043E\u0433\u0440\u0430\u0444\u0438\u043A\u0430 \u0438 \u0434\u0432\u0438\u0436\u0435\u043D\u0438\u0435",
    `- \u0417\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u0438: ${style.typography.displayFont}`,
    `- \u041E\u0441\u043D\u043E\u0432\u043D\u043E\u0439 \u0442\u0435\u043A\u0441\u0442: ${style.typography.bodyFont}`,
    `- \u041C\u043E\u043D\u043E\u0448\u0438\u0440\u0438\u043D\u043D\u044B\u0439: ${style.typography.monoFont}`,
    `- \u0414\u0432\u0438\u0436\u0435\u043D\u0438\u0435: ${style.motion.philosophy}`
  ];
  return `${lines.join("\n")}
`;
}
function upsertEntry(rootDir, input) {
  if (!isPlainObject(input)) {
    throw new Error("\u0414\u0430\u043D\u043D\u044B\u0435 \u043A\u0430\u0440\u0442\u043E\u0447\u043A\u0438 \u0434\u043E\u043B\u0436\u043D\u044B \u0431\u044B\u0442\u044C \u043E\u0431\u044A\u0435\u043A\u0442\u043E\u043C");
  }
  const rawId = assertStringField(input.id, "id");
  const title = assertStringField(input.title, "title");
  const kind = assertStringField(input.kind, "kind");
  const domain = assertStringField(input.domain, "domain");
  const platforms = assertStringArrayField(input.platforms, "platforms");
  const severity = assertStringField(input.severity, "severity");
  const tags = assertStringArrayField(input.tags, "tags");
  const summary = assertStringField(input.summary, "summary");
  const body = assertStringField(input.body, "body");
  const rawUpdated = assertOptionalStringField(input.updated, "updated");
  const demoId = assertOptionalStringField(input.demoId, "demoId");
  const ruleId = assertOptionalStringField(input.ruleId, "ruleId");
  const source = assertOptionalStringField(input.source, "source");
  const avoid = assertOptionalStringField(input.avoid, "avoid");
  const instead = assertOptionalStringField(input.instead, "instead");
  const resolvedRoot = resolveRootDir(rootDir);
  const knowledgeDir = path.join(resolvedRoot, "knowledge");
  fs.mkdirSync(knowledgeDir, { recursive: true });
  const cleanId = assertValidEntryId(rawId);
  const updated = rawUpdated?.trim() || todayIsoDate();
  const existingLoad = loadKnowledge(resolvedRoot, { strict: false });
  const existingEntry = existingLoad.index.entries.find((e) => e.id === cleanId);
  let targetRelFromKnowledge;
  if (existingEntry) {
    targetRelFromKnowledge = existingEntry.filePath.replace(/^knowledge\//, "");
  } else {
    targetRelFromKnowledge = resolveEntryRelativePath(
      cleanId,
      kind,
      domain,
      platforms
    );
  }
  const targetAbsPath = resolveInsideKnowledge(knowledgeDir, targetRelFromKnowledge);
  const targetRelFromRoot = `knowledge/${targetRelFromKnowledge.split(path.sep).join("/")}`;
  const hadPrevious = fs.existsSync(targetAbsPath);
  if (hadPrevious) {
    const isSameEntry = Boolean(existingEntry) && path.resolve(resolvedRoot, existingEntry.filePath) === path.resolve(targetAbsPath);
    if (!isSameEntry) {
      const occupant = existingLoad.index.entries.find(
        (e) => path.resolve(resolvedRoot, e.filePath) === path.resolve(targetAbsPath)
      );
      const occupantDesc = occupant ? ` (\u0437\u0430\u043D\u044F\u0442 \u043A\u0430\u0440\u0442\u043E\u0447\u043A\u043E\u0439 "${occupant.id}")` : "";
      throw new Error(`\u041A\u043E\u043D\u0444\u043B\u0438\u043A\u0442 \u043F\u0443\u0442\u0438: \u0444\u0430\u0439\u043B "${targetRelFromRoot}" \u0443\u0436\u0435 \u0441\u0443\u0449\u0435\u0441\u0442\u0432\u0443\u0435\u0442${occupantDesc}`);
    }
  }
  const fmData = {
    id: cleanId,
    title: title.trim(),
    kind,
    domain,
    platforms,
    severity,
    tags,
    summary: summary.trim(),
    ...demoId?.trim() ? { demoId: demoId.trim() } : {},
    ...ruleId?.trim() ? { ruleId: ruleId.trim() } : {},
    ...source?.trim() ? { source: source.trim() } : {},
    updated,
    ...avoid?.trim() ? { avoid: avoid.trim() } : {},
    ...instead?.trim() ? { instead: instead.trim() } : {}
  };
  const validation = validateEntryRecord(fmData, body, targetRelFromRoot);
  if (validation.errors.length > 0 || !validation.entry) {
    throw new KnowledgeValidationError(validation.errors);
  }
  const markdown = serializeFrontmatter(fmData, body);
  const secretIssues = scanForSecrets(markdown, targetRelFromRoot);
  if (secretIssues.length > 0) {
    throw new KnowledgeValidationError(secretIssues);
  }
  const previousContent = hadPrevious ? fs.readFileSync(targetAbsPath) : null;
  fs.mkdirSync(path.dirname(targetAbsPath), { recursive: true });
  try {
    fs.writeFileSync(targetAbsPath, markdown, "utf8");
    const rebuilt = loadKnowledge(resolvedRoot, { strict: true });
    rebuildDistIndexIfExists(resolvedRoot, rebuilt.index);
    const saved = rebuilt.index.entries.find((e) => e.id === cleanId) ?? validation.entry;
    return {
      filePath: targetRelFromRoot,
      entry: saved,
      index: rebuilt.index
    };
  } catch (err) {
    if (previousContent !== null) {
      fs.writeFileSync(targetAbsPath, previousContent);
    } else if (fs.existsSync(targetAbsPath)) {
      fs.unlinkSync(targetAbsPath);
    }
    throw err;
  }
}
function deleteEntry(rootDir, id) {
  const resolvedRoot = resolveRootDir(rootDir);
  const knowledgeDir = path.join(resolvedRoot, "knowledge");
  const cleanId = assertValidEntryId(id);
  const loaded = loadKnowledge(resolvedRoot, { strict: false });
  const existing = loaded.index.entries.find((e) => e.id === cleanId);
  if (!existing) {
    throw new Error(`\u041A\u0430\u0440\u0442\u043E\u0447\u043A\u0430 "${cleanId}" \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u0430 \u0432 \u0431\u0430\u0437\u0435 \u0437\u043D\u0430\u043D\u0438\u0439`);
  }
  const relFromKnowledge = existing.filePath.replace(/^knowledge\//, "");
  const absPath = resolveInsideKnowledge(knowledgeDir, relFromKnowledge);
  if (!fs.existsSync(absPath)) {
    throw new Error(`\u0424\u0430\u0439\u043B \u043A\u0430\u0440\u0442\u043E\u0447\u043A\u0438 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D: ${existing.filePath}`);
  }
  const backupContent = fs.readFileSync(absPath);
  fs.unlinkSync(absPath);
  try {
    const rebuilt = loadKnowledge(resolvedRoot, { strict: true });
    rebuildDistIndexIfExists(resolvedRoot, rebuilt.index);
    return {
      deletedFile: existing.filePath,
      index: rebuilt.index
    };
  } catch (err) {
    fs.writeFileSync(absPath, backupContent);
    throw err;
  }
}
function upsertStyle(rootDir, input) {
  if (!isPlainObject(input)) {
    throw new Error("\u0414\u0430\u043D\u043D\u044B\u0435 \u0441\u0442\u0438\u043B\u044F \u0434\u043E\u043B\u0436\u043D\u044B \u0431\u044B\u0442\u044C \u043E\u0431\u044A\u0435\u043A\u0442\u043E\u043C");
  }
  const rawId = assertStringField(input.id, "id");
  const name = assertStringField(input.name, "name");
  const tagline = assertStringField(input.tagline, "tagline");
  const status = assertOptionalStringField(input.status, "status");
  const author = assertOptionalStringField(input.author, "author");
  const bestFor = assertStringArrayField(input.bestFor, "bestFor");
  const avoidFor = input.avoidFor !== void 0 ? assertStringArrayField(input.avoidFor, "avoidFor") : [];
  const paletteObj = assertObjectField(input.palette, "palette");
  assertObjectField(paletteObj.dark, "palette.dark");
  assertObjectField(paletteObj.light, "palette.light");
  const radii = assertObjectField(input.radii, "radii");
  const motion = assertObjectField(input.motion, "motion");
  const typography = assertObjectField(input.typography, "typography");
  const principles = assertStringArrayField(input.principles, "principles");
  const previewPreset = assertOptionalStringField(input.previewPreset, "previewPreset");
  const rawTokensCssInput = assertOptionalStringField(input.tokensCss, "tokensCss");
  const rawGuideInput = assertOptionalStringField(input.guide, "guide");
  const tokensJsonInput = input.tokensJson !== void 0 ? assertObjectField(input.tokensJson, "tokensJson") : void 0;
  const resolvedRoot = resolveRootDir(rootDir);
  const knowledgeDir = path.join(resolvedRoot, "knowledge");
  const cleanId = assertValidStyleId(rawId);
  const styleDirAbs = resolveInsideKnowledge(knowledgeDir, `styles/${cleanId}`);
  const styleRelDir = `knowledge/styles/${cleanId}`;
  const styleJsonPayload = {
    id: cleanId,
    name: name.trim(),
    tagline: tagline.trim(),
    status: status ?? "custom",
    author: author?.trim() || "kockers-development",
    bestFor,
    avoidFor,
    palette: paletteObj,
    radii,
    motion,
    typography,
    principles,
    previewPreset: previewPreset?.trim() || cleanId
  };
  const kitManaged = fs.existsSync(path.join(styleDirAbs, "kit", "tokens.css"));
  const tokensJson = kitManaged ? JSON.parse(fs.readFileSync(path.join(styleDirAbs, "tokens.json"), "utf8")) : tokensJsonInput ?? {
    id: cleanId,
    palette: paletteObj,
    radii,
    motion,
    typography
  };
  const tokensCss = kitManaged ? fs.readFileSync(styleTokensCssPath(styleDirAbs), "utf8") : rawTokensCssInput?.trim() || buildDefaultTokensCss(styleJsonPayload);
  const guide = rawGuideInput?.trim() || buildDefaultGuide(styleJsonPayload);
  const validation = validateStyleRecord(
    styleJsonPayload,
    guide,
    tokensJson,
    tokensCss,
    styleRelDir,
    cleanId
  );
  if (validation.errors.length > 0 || !validation.style) {
    throw new KnowledgeValidationError(validation.errors);
  }
  const rawStyleJson = `${JSON.stringify(styleJsonPayload, null, 2)}
`;
  const rawTokensJson = `${JSON.stringify(tokensJson, null, 2)}
`;
  const rawGuide = `${guide.trim()}
`;
  const rawTokensCss = `${tokensCss.trim()}
`;
  const secretIssues = [
    ...scanForSecrets(rawStyleJson, `${styleRelDir}/style.json`),
    ...scanForSecrets(rawGuide, `${styleRelDir}/GUIDE.md`),
    ...scanForSecrets(rawTokensJson, `${styleRelDir}/tokens.json`),
    ...scanForSecrets(rawTokensCss, `${styleRelDir}/tokens.css`)
  ];
  if (secretIssues.length > 0) {
    throw new KnowledgeValidationError(secretIssues);
  }
  const styleFileNames = ["style.json", "GUIDE.md", "tokens.json", "tokens.css"];
  const dirExisted = fs.existsSync(styleDirAbs);
  const backups = /* @__PURE__ */ new Map();
  for (const fname of styleFileNames) {
    const fpath = path.join(styleDirAbs, fname);
    backups.set(fname, fs.existsSync(fpath) ? fs.readFileSync(fpath) : null);
  }
  fs.mkdirSync(styleDirAbs, { recursive: true });
  try {
    fs.writeFileSync(path.join(styleDirAbs, "style.json"), rawStyleJson, "utf8");
    fs.writeFileSync(path.join(styleDirAbs, "GUIDE.md"), rawGuide, "utf8");
    if (!kitManaged) {
      fs.writeFileSync(path.join(styleDirAbs, "tokens.json"), rawTokensJson, "utf8");
      fs.writeFileSync(path.join(styleDirAbs, "tokens.css"), rawTokensCss, "utf8");
    }
    const rebuilt = loadKnowledge(resolvedRoot, { strict: true });
    rebuildDistIndexIfExists(resolvedRoot, rebuilt.index);
    const saved = rebuilt.index.styles.find((s) => s.id === cleanId) ?? validation.style;
    return {
      dirPath: styleRelDir,
      style: saved,
      index: rebuilt.index
    };
  } catch (err) {
    if (!dirExisted) {
      fs.rmSync(styleDirAbs, { recursive: true, force: true });
    } else {
      for (const fname of styleFileNames) {
        const fpath = path.join(styleDirAbs, fname);
        const prev = backups.get(fname) ?? null;
        if (prev !== null) {
          fs.writeFileSync(fpath, prev);
        } else if (fs.existsSync(fpath)) {
          fs.unlinkSync(fpath);
        }
      }
    }
    throw err;
  }
}

// src/core/projects.ts
var PROJECT_ID_RE = /^[a-z0-9-]+$/;
var PROJECT_SCOPES = ["org", "local"];
var PROJECT_DESIGN_MODES = [
  "preserve",
  "audit-only",
  "adopt-style",
  "extract-style",
  "redesign"
];
var PROJECT_DESIGN_STATUSES = [
  "approved",
  "in-progress",
  "needs-cleanup",
  "frozen"
];
var LOCAL_PROJECTS_HINT = "~/.kockers-craft/projects.local.json";
var DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function todayIsoDate2() {
  return (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
}
function isPlainObject2(val) {
  return Boolean(val) && typeof val === "object" && !Array.isArray(val);
}
function isNonEmptyString(val) {
  return typeof val === "string" && val.trim().length > 0;
}
function normalizePath(targetPath) {
  const resolved = path2.resolve(targetPath).replace(/\\/g, "/").replace(/\/+$/, "");
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}
function isSubPath(childDir, parentDir) {
  const normChild = normalizePath(childDir);
  const normParent = normalizePath(parentDir);
  return normChild === normParent || normChild.startsWith(`${normParent}/`);
}
function normalizeRepoSlug(raw) {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  let repoPart = trimmed;
  const scpMatch = trimmed.match(/^[^@\s]+@[^:\s]+:(.+)$/);
  if (scpMatch) {
    repoPart = scpMatch[1];
  } else if (trimmed.includes("://")) {
    try {
      const parsed = new URL(trimmed);
      repoPart = parsed.pathname.replace(/^\/+/, "");
    } catch {
      repoPart = trimmed;
    }
  }
  return repoPart.replace(/^\/+/, "").replace(/\/+$/, "").replace(/\.git$/i, "").toLowerCase();
}
function slugifyId(raw) {
  const cleaned = raw.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
  return cleaned || "local-project";
}
function getLocalProjectsDir() {
  const envDir = process.env.KOCKERS_CRAFT_LOCAL_DIR?.trim();
  return envDir ? path2.resolve(envDir) : path2.join(os.homedir(), ".kockers-craft");
}
function getLocalProjectsFile() {
  return path2.join(getLocalProjectsDir(), "projects.local.json");
}
function getOrgProjectsFile(rootDir) {
  return path2.join(resolveRootDir(rootDir), "knowledge", "projects.json");
}
function validateProjectRecord(raw, fileLabel, options = {}) {
  const errors = [];
  const pushErr = (message) => errors.push({ file: fileLabel, message });
  if (!isPlainObject2(raw)) {
    pushErr("\u0417\u0430\u043F\u0438\u0441\u044C \u043F\u0440\u043E\u0435\u043A\u0442\u0430 \u0434\u043E\u043B\u0436\u043D\u0430 \u0431\u044B\u0442\u044C JSON-\u043E\u0431\u044A\u0435\u043A\u0442\u043E\u043C");
    return { errors };
  }
  if (!isNonEmptyString(raw.id)) {
    pushErr("\u041E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u043E\u0431\u044F\u0437\u0430\u0442\u0435\u043B\u044C\u043D\u043E\u0435 \u043F\u043E\u043B\u0435 id");
  } else {
    const cleanId = raw.id.trim();
    if (cleanId.includes("..") || cleanId.includes("/") || cleanId.includes("\\") || !PROJECT_ID_RE.test(cleanId)) {
      pushErr(`\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0439 \u0444\u043E\u0440\u043C\u0430\u0442 id \u043F\u0440\u043E\u0435\u043A\u0442\u0430 "${raw.id}" (\u0440\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u044B \u0442\u043E\u043B\u044C\u043A\u043E [a-z0-9-])`);
    }
  }
  if (!isNonEmptyString(raw.name)) {
    pushErr("\u041E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u043E\u0431\u044F\u0437\u0430\u0442\u0435\u043B\u044C\u043D\u043E\u0435 \u043F\u043E\u043B\u0435 name");
  }
  let resolvedScope = "local";
  if (options.forceLocalScope) {
    if (raw.scope !== void 0 && (!isNonEmptyString(raw.scope) || !PROJECT_SCOPES.includes(raw.scope.trim()))) {
      pushErr(`\u041F\u043E\u043B\u0435 scope \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043E\u0434\u043D\u0438\u043C \u0438\u0437: ${PROJECT_SCOPES.join(", ")}`);
    }
    resolvedScope = "local";
  } else if (!isNonEmptyString(raw.scope) || !PROJECT_SCOPES.includes(raw.scope.trim())) {
    pushErr(`\u041F\u043E\u043B\u0435 scope \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043E\u0434\u043D\u0438\u043C \u0438\u0437: ${PROJECT_SCOPES.join(", ")}`);
  } else {
    resolvedScope = raw.scope.trim();
    if (options.expectedScope && resolvedScope !== options.expectedScope) {
      pushErr(`\u041E\u0436\u0438\u0434\u0430\u0435\u0442\u0441\u044F scope "${options.expectedScope}", \u043F\u043E\u043B\u0443\u0447\u0435\u043D "${resolvedScope}"`);
    }
  }
  if (!isNonEmptyString(raw.designMode) || !PROJECT_DESIGN_MODES.includes(raw.designMode.trim())) {
    pushErr(`\u041F\u043E\u043B\u0435 designMode \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043E\u0434\u043D\u0438\u043C \u0438\u0437: ${PROJECT_DESIGN_MODES.join(", ")}`);
  }
  if (!isNonEmptyString(raw.designStatus) || !PROJECT_DESIGN_STATUSES.includes(raw.designStatus.trim())) {
    pushErr(`\u041F\u043E\u043B\u0435 designStatus \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043E\u0434\u043D\u0438\u043C \u0438\u0437: ${PROJECT_DESIGN_STATUSES.join(", ")}`);
  }
  if (raw.styleId !== void 0) {
    if (typeof raw.styleId !== "string") {
      pushErr("\u041F\u043E\u043B\u0435 styleId \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u0441\u0442\u0440\u043E\u043A\u043E\u0439");
    } else if (raw.styleId.trim() && !STYLE_ID_RE.test(raw.styleId.trim())) {
      pushErr(`\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0439 \u0444\u043E\u0440\u043C\u0430\u0442 styleId "${raw.styleId}" (\u0440\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u044B \u0442\u043E\u043B\u044C\u043A\u043E [a-z0-9-])`);
    }
  }
  if (!Array.isArray(raw.platforms) || raw.platforms.length === 0) {
    pushErr("\u041F\u043E\u043B\u0435 platforms \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043D\u0435\u043F\u0443\u0441\u0442\u044B\u043C \u043C\u0430\u0441\u0441\u0438\u0432\u043E\u043C");
  } else {
    for (const p of raw.platforms) {
      if (typeof p !== "string" || !ENTRY_PLATFORMS.includes(p.trim())) {
        pushErr(`\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u0430\u044F \u043F\u043B\u0430\u0442\u0444\u043E\u0440\u043C\u0430 "${String(p)}" (\u0440\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u044B: ${ENTRY_PLATFORMS.join(", ")})`);
      }
    }
  }
  const normalizedMatch = {};
  if (!isPlainObject2(raw.match)) {
    pushErr("\u041F\u043E\u043B\u0435 match \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043E\u0431\u044A\u0435\u043A\u0442\u043E\u043C");
  } else {
    if (options.forbidPathPrefix && raw.match.pathPrefix !== void 0) {
      pushErr("\u041F\u043E\u043B\u0435 match.pathPrefix \u0437\u0430\u043F\u0440\u0435\u0449\u0435\u043D\u043E \u0434\u043B\u044F \u043E\u0431\u0449\u0438\u0445 \u043F\u0440\u043E\u0435\u043A\u0442\u043E\u0432 \u043E\u0440\u0433\u0430\u043D\u0438\u0437\u0430\u0446\u0438\u0438 (scope: org)");
    }
    for (const key of ["repo", "dirName", "pathPrefix"]) {
      const val = raw.match[key];
      if (val === void 0) continue;
      if (typeof val !== "string") {
        pushErr(`\u041F\u043E\u043B\u0435 match.${key} \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u0441\u0442\u0440\u043E\u043A\u043E\u0439`);
      } else if (val.trim()) {
        normalizedMatch[key] = val.trim();
      }
    }
  }
  let normalizedIgnoreRules;
  if (raw.ignoreRules !== void 0) {
    if (!Array.isArray(raw.ignoreRules) || !raw.ignoreRules.every((r) => isNonEmptyString(r))) {
      pushErr("\u041F\u043E\u043B\u0435 ignoreRules \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043C\u0430\u0441\u0441\u0438\u0432\u043E\u043C \u043D\u0435\u043F\u0443\u0441\u0442\u044B\u0445 \u0441\u0442\u0440\u043E\u043A");
    } else if (raw.ignoreRules.length > 0) {
      normalizedIgnoreRules = raw.ignoreRules.map((r) => r.trim());
    }
  }
  if (raw.notes !== void 0 && typeof raw.notes !== "string") {
    pushErr("\u041F\u043E\u043B\u0435 notes \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u0441\u0442\u0440\u043E\u043A\u043E\u0439");
  }
  if (!isNonEmptyString(raw.updated) || !DATE_RE.test(raw.updated.trim())) {
    pushErr("\u041F\u043E\u043B\u0435 updated \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u0441\u0442\u0440\u043E\u043A\u043E\u0439 \u0434\u0430\u0442\u044B \u0444\u043E\u0440\u043C\u0430\u0442\u0430 YYYY-MM-DD");
  }
  if (errors.length > 0) {
    return { errors };
  }
  const project = {
    id: raw.id.trim(),
    name: raw.name.trim(),
    scope: resolvedScope,
    designMode: raw.designMode.trim(),
    designStatus: raw.designStatus.trim(),
    ...isNonEmptyString(raw.styleId) ? { styleId: raw.styleId.trim() } : {},
    platforms: raw.platforms.map((p) => p.trim()),
    match: normalizedMatch,
    ...normalizedIgnoreRules ? { ignoreRules: normalizedIgnoreRules } : {},
    ...isNonEmptyString(raw.notes) ? { notes: raw.notes.trim() } : {},
    updated: raw.updated.trim()
  };
  return { project, errors: [] };
}
function parseProjectsPayload(rawText, fileLabel, options) {
  const errors = [];
  if (options.checkSecrets) {
    errors.push(...scanForSecrets(rawText, fileLabel));
  }
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    errors.push({
      file: fileLabel,
      message: `\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u0430\u0440\u0441\u0438\u043D\u0433\u0430 JSON: ${err instanceof Error ? err.message : String(err)}`
    });
    return { projects: [], errors };
  }
  if (!isPlainObject2(parsed)) {
    errors.push({ file: fileLabel, message: "\u0424\u0430\u0439\u043B \u043F\u0440\u043E\u0435\u043A\u0442\u043E\u0432 \u0434\u043E\u043B\u0436\u0435\u043D \u0441\u043E\u0434\u0435\u0440\u0436\u0430\u0442\u044C JSON-\u043E\u0431\u044A\u0435\u043A\u0442" });
    return { projects: [], errors };
  }
  if (parsed.version !== void 0 && parsed.version !== 1) {
    errors.push({ file: fileLabel, message: `\u041D\u0435\u043F\u043E\u0434\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0435\u043C\u0430\u044F \u0432\u0435\u0440\u0441\u0438\u044F \u0440\u0435\u0435\u0441\u0442\u0440\u0430 \u043F\u0440\u043E\u0435\u043A\u0442\u043E\u0432: ${String(parsed.version)}` });
  }
  if (!Array.isArray(parsed.projects)) {
    errors.push({ file: fileLabel, message: "\u041F\u043E\u043B\u0435 projects \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043C\u0430\u0441\u0441\u0438\u0432\u043E\u043C" });
    return { projects: [], errors };
  }
  const projects = [];
  const seenIds = /* @__PURE__ */ new Set();
  for (let i = 0; i < parsed.projects.length; i += 1) {
    const res = validateProjectRecord(parsed.projects[i], `${fileLabel}#${i}`, options);
    errors.push(...res.errors);
    if (res.project) {
      if (seenIds.has(res.project.id)) {
        errors.push({
          file: fileLabel,
          message: `\u0414\u0443\u0431\u043B\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435 id \u043F\u0440\u043E\u0435\u043A\u0442\u0430 "${res.project.id}"`
        });
      } else {
        seenIds.add(res.project.id);
        projects.push(res.project);
      }
    }
  }
  return { projects, errors };
}
function loadOrgProjectsWithIssues(rootDir) {
  const filePath = getOrgProjectsFile(rootDir);
  if (!fs2.existsSync(filePath)) {
    return { projects: [], errors: [] };
  }
  const raw = fs2.readFileSync(filePath, "utf8");
  if (!raw.trim()) {
    return { projects: [], errors: [] };
  }
  return parseProjectsPayload(raw, "knowledge/projects.json", {
    expectedScope: "org",
    forbidPathPrefix: true,
    checkSecrets: true
  });
}
function loadOrgProjects(rootDir) {
  const { projects, errors } = loadOrgProjectsWithIssues(rootDir);
  if (errors.length > 0) {
    throw new KnowledgeValidationError(errors);
  }
  return projects;
}
function loadLocalProjects() {
  const filePath = getLocalProjectsFile();
  if (!fs2.existsSync(filePath)) {
    return [];
  }
  const raw = fs2.readFileSync(filePath, "utf8");
  if (!raw.trim()) {
    return [];
  }
  const { projects, errors } = parseProjectsPayload(raw, filePath, {
    forceLocalScope: true,
    forbidPathPrefix: false,
    checkSecrets: false
  });
  if (errors.length > 0) {
    throw new KnowledgeValidationError(errors);
  }
  return projects;
}
function sortProjects(projects) {
  return [...projects].sort((a, b) => {
    if (a.scope !== b.scope) {
      return a.scope === "org" ? -1 : 1;
    }
    return a.name.localeCompare(b.name, "ru");
  });
}
function loadAllProjects(rootDir) {
  const orgProjects = loadOrgProjects(rootDir);
  const localProjects = loadLocalProjects();
  return sortProjects([...orgProjects, ...localProjects]);
}
function readProjectMarker(startDir) {
  if (!startDir || !startDir.trim()) return null;
  let dir = path2.resolve(startDir.trim());
  try {
    if (fs2.existsSync(dir) && fs2.statSync(dir).isFile()) {
      dir = path2.dirname(dir);
    }
  } catch {
  }
  for (let depth = 0; depth < 6; depth += 1) {
    const markerPath = path2.join(dir, ".kockers-craft.json");
    try {
      if (fs2.existsSync(markerPath) && fs2.statSync(markerPath).isFile()) {
        const parsed = JSON.parse(fs2.readFileSync(markerPath, "utf8"));
        if (!isPlainObject2(parsed)) return null;
        const folderName = path2.basename(dir) || "local-project";
        const candidate = {
          id: isNonEmptyString(parsed.id) ? parsed.id.trim() : slugifyId(folderName),
          name: isNonEmptyString(parsed.name) ? parsed.name.trim() : folderName,
          scope: "local",
          designMode: isNonEmptyString(parsed.designMode) ? parsed.designMode.trim() : isNonEmptyString(parsed.styleId) ? "adopt-style" : "preserve",
          designStatus: isNonEmptyString(parsed.designStatus) ? parsed.designStatus.trim() : "approved",
          ...parsed.styleId !== void 0 ? { styleId: parsed.styleId } : {},
          platforms: parsed.platforms !== void 0 ? parsed.platforms : ["all"],
          match: isPlainObject2(parsed.match) ? parsed.match : { dirName: folderName, pathPrefix: dir },
          ...parsed.ignoreRules !== void 0 ? { ignoreRules: parsed.ignoreRules } : {},
          ...parsed.notes !== void 0 ? { notes: parsed.notes } : {},
          updated: isNonEmptyString(parsed.updated) ? parsed.updated.trim() : todayIsoDate2()
        };
        const validated = validateProjectRecord(candidate, markerPath, {
          forceLocalScope: true
        });
        return validated.project ?? null;
      }
    } catch {
      return null;
    }
    if (fs2.existsSync(path2.join(dir, ".git"))) {
      break;
    }
    const parent = path2.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return null;
}
function readGitRemoteUrl(dotGitPath) {
  try {
    let configPath = "";
    const stat = fs2.statSync(dotGitPath);
    if (stat.isDirectory()) {
      configPath = path2.join(dotGitPath, "config");
    } else if (stat.isFile()) {
      const text = fs2.readFileSync(dotGitPath, "utf8");
      const m = text.match(/^gitdir:\s*(.+)$/im);
      if (m) {
        const gitDir = path2.resolve(path2.dirname(dotGitPath), m[1].trim());
        configPath = path2.join(gitDir, "config");
      }
    }
    if (!configPath || !fs2.existsSync(configPath)) return null;
    const rawConfig = fs2.readFileSync(configPath, "utf8");
    let currentRemote = null;
    let fallbackUrl = null;
    for (const rawLine of rawConfig.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#") || line.startsWith(";")) continue;
      const sectionMatch = line.match(/^\[(.+)\]$/);
      if (sectionMatch) {
        const remoteMatch = sectionMatch[1].match(/^remote\s+"([^"]+)"$/i);
        currentRemote = remoteMatch ? remoteMatch[1] : null;
        continue;
      }
      if (currentRemote !== null) {
        const urlMatch = line.match(/^url\s*=\s*(.+)$/i);
        if (urlMatch) {
          const normalized = normalizeRepoSlug(urlMatch[1]);
          if (!normalized) continue;
          if (currentRemote.toLowerCase() === "origin") {
            return normalized;
          }
          if (!fallbackUrl) {
            fallbackUrl = normalized;
          }
        }
      }
    }
    return fallbackUrl;
  } catch {
    return null;
  }
}
function findGitContext(startDir) {
  if (!startDir) return { gitRoot: null, repo: null };
  let dir = path2.resolve(startDir);
  for (let depth = 0; depth < 6; depth += 1) {
    const dotGitPath = path2.join(dir, ".git");
    if (fs2.existsSync(dotGitPath)) {
      return {
        gitRoot: dir,
        repo: readGitRemoteUrl(dotGitPath)
      };
    }
    const parent = path2.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return { gitRoot: null, repo: null };
}
function matchByPrefix(projects, candidatePaths) {
  let bestProject = null;
  let bestLen = -1;
  for (const project of projects) {
    if (!project.match.pathPrefix) continue;
    const normPrefix = normalizePath(project.match.pathPrefix);
    if (!normPrefix) continue;
    for (const candidate of candidatePaths) {
      const normCandidate = normalizePath(candidate);
      if (normCandidate === normPrefix || normCandidate.startsWith(`${normPrefix}/`)) {
        if (normPrefix.length > bestLen) {
          bestLen = normPrefix.length;
          bestProject = project;
        }
      }
    }
  }
  return bestProject;
}
function matchByRepo(projects, repo) {
  if (!repo) return null;
  for (const project of projects) {
    if (!project.match.repo) continue;
    if (normalizeRepoSlug(project.match.repo) === repo) {
      return project;
    }
  }
  return null;
}
function matchByDirName(projects, dirNames) {
  for (const candidate of dirNames) {
    const cleanCandidate = candidate.trim().toLowerCase();
    if (!cleanCandidate) continue;
    for (const project of projects) {
      if (!project.match.dirName) continue;
      if (project.match.dirName.trim().toLowerCase() === cleanCandidate) {
        return project;
      }
    }
  }
  return null;
}
function loadLocalProjectsSafe() {
  try {
    return loadLocalProjects();
  } catch {
    return [];
  }
}
function resolveProject(rootDir, query = {}) {
  const resolvedRoot = resolveRootDir(rootDir);
  const localProjects = loadLocalProjectsSafe();
  const orgProjects = loadOrgProjectsWithIssues(resolvedRoot).projects;
  if (query.projectId && query.projectId.trim()) {
    const wanted = query.projectId.trim().toLowerCase();
    return localProjects.find((p) => p.id.toLowerCase() === wanted) ?? orgProjects.find((p) => p.id.toLowerCase() === wanted) ?? null;
  }
  const rawCwd = query.cwd?.trim() || "";
  const rawFile = query.filePath?.trim() || "";
  if (!rawCwd && !rawFile) {
    return null;
  }
  let explicitCwd = null;
  let searchDir = "";
  if (rawFile) {
    if (path2.isAbsolute(rawFile)) {
      const fileDir = path2.dirname(path2.resolve(rawFile));
      searchDir = fileDir;
      if (rawCwd) {
        const resolvedCwd = path2.resolve(rawCwd);
        if (isSubPath(fileDir, resolvedCwd)) {
          explicitCwd = resolvedCwd;
        }
      }
    } else if (rawCwd) {
      explicitCwd = path2.resolve(rawCwd);
      searchDir = path2.dirname(path2.resolve(explicitCwd, rawFile));
    } else {
      searchDir = path2.dirname(path2.resolve(rawFile));
    }
  } else if (rawCwd) {
    explicitCwd = path2.resolve(rawCwd);
    searchDir = explicitCwd;
  }
  const marker = readProjectMarker(searchDir) ?? (explicitCwd && explicitCwd !== searchDir ? readProjectMarker(explicitCwd) : null);
  if (marker) {
    return marker;
  }
  let gitCtx = findGitContext(searchDir);
  if (!gitCtx.gitRoot && explicitCwd && explicitCwd !== searchDir) {
    gitCtx = findGitContext(explicitCwd);
  }
  const candidatePaths = [searchDir];
  if (explicitCwd && explicitCwd !== searchDir) {
    candidatePaths.push(explicitCwd);
  }
  if (gitCtx.gitRoot && !candidatePaths.includes(gitCtx.gitRoot)) {
    candidatePaths.push(gitCtx.gitRoot);
  }
  const candidateDirNames = [];
  if (gitCtx.gitRoot) {
    candidateDirNames.push(path2.basename(gitCtx.gitRoot));
  }
  if (explicitCwd) {
    candidateDirNames.push(path2.basename(explicitCwd));
  }
  if (!gitCtx.gitRoot && !explicitCwd) {
    candidateDirNames.push(path2.basename(searchDir));
  }
  const localMatched = matchByPrefix(localProjects, candidatePaths) ?? matchByRepo(localProjects, gitCtx.repo) ?? matchByDirName(localProjects, candidateDirNames);
  if (localMatched) {
    return localMatched;
  }
  return matchByRepo(orgProjects, gitCtx.repo) ?? matchByDirName(orgProjects, candidateDirNames) ?? null;
}
function writeProjectsFile(filePath, projects) {
  const payload = {
    version: 1,
    projects: [...projects].sort((a, b) => a.id.localeCompare(b.id))
  };
  fs2.mkdirSync(path2.dirname(filePath), { recursive: true });
  fs2.writeFileSync(filePath, `${JSON.stringify(payload, null, 2)}
`, "utf8");
}
function upsertProject(rootDir, input) {
  if (!isPlainObject2(input)) {
    throw new Error("\u0414\u0430\u043D\u043D\u044B\u0435 \u043F\u0440\u043E\u0435\u043A\u0442\u0430 \u0434\u043E\u043B\u0436\u043D\u044B \u0431\u044B\u0442\u044C \u043E\u0431\u044A\u0435\u043A\u0442\u043E\u043C");
  }
  const rawId = typeof input.id === "string" ? input.id.trim() : "";
  if (!rawId || rawId.includes("..") || rawId.includes("/") || rawId.includes("\\") || !PROJECT_ID_RE.test(rawId)) {
    throw new Error(`\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u044B\u0439 id \u043F\u0440\u043E\u0435\u043A\u0442\u0430 "${String(input.id ?? "")}": \u0440\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u044B \u0442\u043E\u043B\u044C\u043A\u043E [a-z0-9-]`);
  }
  if (!isNonEmptyString(input.name)) {
    throw new Error("\u041E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u043E\u0431\u044F\u0437\u0430\u0442\u0435\u043B\u044C\u043D\u043E\u0435 \u043F\u043E\u043B\u0435 name");
  }
  if (!isNonEmptyString(input.scope) || !PROJECT_SCOPES.includes(input.scope.trim())) {
    throw new Error(`\u041F\u043E\u043B\u0435 scope \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043E\u0434\u043D\u0438\u043C \u0438\u0437: ${PROJECT_SCOPES.join(", ")}`);
  }
  const scope = input.scope.trim();
  if (!isNonEmptyString(input.designMode) || !PROJECT_DESIGN_MODES.includes(input.designMode.trim())) {
    throw new Error(`\u041F\u043E\u043B\u0435 designMode \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043E\u0434\u043D\u0438\u043C \u0438\u0437: ${PROJECT_DESIGN_MODES.join(", ")}`);
  }
  if (!isNonEmptyString(input.designStatus) || !PROJECT_DESIGN_STATUSES.includes(input.designStatus.trim())) {
    throw new Error(`\u041F\u043E\u043B\u0435 designStatus \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043E\u0434\u043D\u0438\u043C \u0438\u0437: ${PROJECT_DESIGN_STATUSES.join(", ")}`);
  }
  if (input.styleId !== void 0 && typeof input.styleId !== "string") {
    throw new Error("\u041F\u043E\u043B\u0435 styleId \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u0441\u0442\u0440\u043E\u043A\u043E\u0439");
  }
  const styleId = typeof input.styleId === "string" && input.styleId.trim() ? input.styleId.trim() : void 0;
  if (styleId && !STYLE_ID_RE.test(styleId)) {
    throw new Error(`\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u044B\u0439 styleId "${styleId}": \u0440\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u044B \u0442\u043E\u043B\u044C\u043A\u043E [a-z0-9-]`);
  }
  let platforms = ["all"];
  if (input.platforms !== void 0) {
    if (!Array.isArray(input.platforms) || input.platforms.length === 0) {
      throw new Error("\u041F\u043E\u043B\u0435 platforms \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043D\u0435\u043F\u0443\u0441\u0442\u044B\u043C \u043C\u0430\u0441\u0441\u0438\u0432\u043E\u043C");
    }
    platforms = input.platforms.map((p) => {
      if (typeof p !== "string" || !ENTRY_PLATFORMS.includes(p.trim())) {
        throw new Error(`\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u0430\u044F \u043F\u043B\u0430\u0442\u0444\u043E\u0440\u043C\u0430 "${String(p)}" (\u0440\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u044B: ${ENTRY_PLATFORMS.join(", ")})`);
      }
      return p.trim();
    });
  }
  const normalizedMatch = {};
  if (input.match !== void 0) {
    if (!isPlainObject2(input.match)) {
      throw new Error("\u041F\u043E\u043B\u0435 match \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043E\u0431\u044A\u0435\u043A\u0442\u043E\u043C");
    }
    const rawMatch = input.match;
    if (scope === "org" && rawMatch.pathPrefix !== void 0) {
      if (typeof rawMatch.pathPrefix !== "string" || rawMatch.pathPrefix.trim().length > 0) {
        throw new Error("\u041F\u043E\u043B\u0435 match.pathPrefix \u0437\u0430\u043F\u0440\u0435\u0449\u0435\u043D\u043E \u0434\u043B\u044F \u043E\u0431\u0449\u0438\u0445 \u043F\u0440\u043E\u0435\u043A\u0442\u043E\u0432 \u043E\u0440\u0433\u0430\u043D\u0438\u0437\u0430\u0446\u0438\u0438 (scope: org)");
      }
    }
    for (const key of ["repo", "dirName", "pathPrefix"]) {
      const val = rawMatch[key];
      if (val === void 0) continue;
      if (typeof val !== "string") {
        throw new Error(`\u041F\u043E\u043B\u0435 match.${key} \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u0441\u0442\u0440\u043E\u043A\u043E\u0439`);
      }
      if (val.trim()) {
        if (key === "pathPrefix" && scope === "org") continue;
        normalizedMatch[key] = val.trim();
      }
    }
  }
  let ignoreRules;
  if (input.ignoreRules !== void 0) {
    if (!Array.isArray(input.ignoreRules) || !input.ignoreRules.every((r) => isNonEmptyString(r))) {
      throw new Error("\u041F\u043E\u043B\u0435 ignoreRules \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043C\u0430\u0441\u0441\u0438\u0432\u043E\u043C \u043D\u0435\u043F\u0443\u0441\u0442\u044B\u0445 \u0441\u0442\u0440\u043E\u043A");
    }
    if (input.ignoreRules.length > 0) {
      ignoreRules = input.ignoreRules.map((r) => r.trim());
    }
  }
  if (input.notes !== void 0 && typeof input.notes !== "string") {
    throw new Error("\u041F\u043E\u043B\u0435 notes \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u0441\u0442\u0440\u043E\u043A\u043E\u0439");
  }
  const notes = typeof input.notes === "string" && input.notes.trim() ? input.notes.trim() : void 0;
  if (input.updated !== void 0 && typeof input.updated !== "string") {
    throw new Error("\u041F\u043E\u043B\u0435 updated \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u0441\u0442\u0440\u043E\u043A\u043E\u0439");
  }
  const updated = typeof input.updated === "string" && input.updated.trim() ? input.updated.trim() : todayIsoDate2();
  if (!DATE_RE.test(updated)) {
    throw new Error("\u041F\u043E\u043B\u0435 updated \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u0441\u0442\u0440\u043E\u043A\u043E\u0439 \u0434\u0430\u0442\u044B \u0444\u043E\u0440\u043C\u0430\u0442\u0430 YYYY-MM-DD");
  }
  const candidate = {
    id: rawId,
    name: input.name.trim(),
    scope,
    designMode: input.designMode.trim(),
    designStatus: input.designStatus.trim(),
    ...styleId ? { styleId } : {},
    platforms,
    match: normalizedMatch,
    ...ignoreRules ? { ignoreRules } : {},
    ...notes ? { notes } : {},
    updated
  };
  const resolvedRoot = resolveRootDir(rootDir);
  if (scope === "org") {
    const validation2 = validateProjectRecord(candidate, "knowledge/projects.json", {
      expectedScope: "org",
      forbidPathPrefix: true
    });
    if (validation2.errors.length > 0 || !validation2.project) {
      throw new KnowledgeValidationError(validation2.errors);
    }
    const secretIssues = scanForSecrets(
      JSON.stringify(validation2.project, null, 2),
      "knowledge/projects.json"
    );
    if (secretIssues.length > 0) {
      throw new KnowledgeValidationError(secretIssues);
    }
    const orgFile = getOrgProjectsFile(resolvedRoot);
    const existing = loadOrgProjects(resolvedRoot);
    const next = existing.filter((p) => p.id !== validation2.project.id);
    next.push(validation2.project);
    const existedBefore = fs2.existsSync(orgFile);
    const prevContent = existedBefore ? fs2.readFileSync(orgFile) : null;
    try {
      writeProjectsFile(orgFile, next);
      const rebuilt = loadKnowledge(resolvedRoot, { strict: true });
      rebuildDistIndexIfExists(resolvedRoot, rebuilt.index);
      return {
        project: validation2.project,
        filePath: "knowledge/projects.json",
        scope,
        projects: loadAllProjects(resolvedRoot),
        index: rebuilt.index
      };
    } catch (err) {
      if (prevContent !== null) {
        fs2.writeFileSync(orgFile, prevContent);
      } else if (fs2.existsSync(orgFile)) {
        fs2.unlinkSync(orgFile);
      }
      throw err;
    }
  }
  const validation = validateProjectRecord(candidate, getLocalProjectsFile(), {
    forceLocalScope: true
  });
  if (validation.errors.length > 0 || !validation.project) {
    throw new KnowledgeValidationError(validation.errors);
  }
  const localFile = getLocalProjectsFile();
  const existingLocal = loadLocalProjects();
  const nextLocal = existingLocal.filter((p) => p.id !== validation.project.id);
  nextLocal.push(validation.project);
  writeProjectsFile(localFile, nextLocal);
  return {
    project: validation.project,
    filePath: localFile,
    scope,
    projects: loadAllProjects(resolvedRoot)
  };
}
function deleteProject(rootDir, id, scope) {
  const cleanId = typeof id === "string" ? id.trim() : "";
  if (!cleanId || cleanId.includes("..") || cleanId.includes("/") || cleanId.includes("\\") || !PROJECT_ID_RE.test(cleanId)) {
    throw new Error(`\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u044B\u0439 id \u043F\u0440\u043E\u0435\u043A\u0442\u0430 "${String(id ?? "")}": \u0440\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u044B \u0442\u043E\u043B\u044C\u043A\u043E [a-z0-9-]`);
  }
  if (!isNonEmptyString(scope) || !PROJECT_SCOPES.includes(scope)) {
    throw new Error(`\u041F\u043E\u043B\u0435 scope \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043E\u0434\u043D\u0438\u043C \u0438\u0437: ${PROJECT_SCOPES.join(", ")}`);
  }
  const resolvedRoot = resolveRootDir(rootDir);
  if (scope === "local") {
    const localFile = getLocalProjectsFile();
    const existing2 = loadLocalProjects();
    if (!existing2.some((p) => p.id === cleanId)) {
      throw new Error(`\u041F\u0440\u043E\u0435\u043A\u0442 "${cleanId}" \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D \u0432 \u043B\u043E\u043A\u0430\u043B\u044C\u043D\u043E\u043C \u0440\u0435\u0435\u0441\u0442\u0440\u0435`);
    }
    const next2 = existing2.filter((p) => p.id !== cleanId);
    writeProjectsFile(localFile, next2);
    return {
      deletedId: cleanId,
      scope,
      filePath: localFile,
      projects: loadAllProjects(resolvedRoot)
    };
  }
  const orgFile = getOrgProjectsFile(resolvedRoot);
  const existing = loadOrgProjects(resolvedRoot);
  if (!existing.some((p) => p.id === cleanId)) {
    throw new Error(`\u041F\u0440\u043E\u0435\u043A\u0442 "${cleanId}" \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D \u0432 \u0440\u0435\u0435\u0441\u0442\u0440\u0435 \u043E\u0440\u0433\u0430\u043D\u0438\u0437\u0430\u0446\u0438\u0438`);
  }
  const next = existing.filter((p) => p.id !== cleanId);
  const prevContent = fs2.existsSync(orgFile) ? fs2.readFileSync(orgFile) : null;
  try {
    writeProjectsFile(orgFile, next);
    const rebuilt = loadKnowledge(resolvedRoot, { strict: true });
    rebuildDistIndexIfExists(resolvedRoot, rebuilt.index);
    return {
      deletedId: cleanId,
      scope,
      filePath: "knowledge/projects.json",
      projects: loadAllProjects(resolvedRoot),
      index: rebuilt.index
    };
  } catch (err) {
    if (prevContent !== null) {
      fs2.writeFileSync(orgFile, prevContent);
    }
    throw err;
  }
}

// src/core/loader.ts
var ENTRY_KINDS = [
  "principle",
  "anti-pattern",
  "rule",
  "checklist",
  "recipe"
];
var ENTRY_DOMAINS = [
  "design",
  "ui-ux",
  "performance",
  "architecture",
  "copy",
  "qa",
  "platform"
];
var ENTRY_PLATFORMS = [
  "all",
  "windows-tauri",
  "android-compose",
  "web",
  "browser-ext",
  "desktop"
];
var ENTRY_SEVERITIES = [
  "critical",
  "high",
  "medium",
  "tip"
];
var STYLE_STATUSES = [
  "stable",
  "draft",
  "custom"
];
var STYLE_COLOR_KEYS = [
  "ground",
  "surface",
  "raised",
  "fg",
  "dim",
  "accent",
  "accentInk",
  "danger",
  "ok",
  "line"
];
var ENTRY_ID_RE = /^[a-z0-9-]+(?:\/[a-z0-9-]+)?$/;
var STYLE_ID_RE = /^[a-z0-9-]+$/;
var DATE_RE2 = /^\d{4}-\d{2}-\d{2}$/;
var SECRET_RULES = [
  {
    re: /[A-Za-z]:\\{1,2}Users\\{1,2}(?![<{[%])[^\\\s"'`<>]+/gi,
    reason: "\u041D\u0430\u0439\u0434\u0435\u043D \u043B\u043E\u043A\u0430\u043B\u044C\u043D\u044B\u0439 \u043F\u0443\u0442\u044C Windows \u0441 \u0438\u043C\u0435\u043D\u0435\u043C \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044F (C:\\Users\\\u2026)"
  },
  {
    re: /[A-Za-z]:\/Users\/(?![<{[%])[^/\s"'`<>]+/gi,
    reason: "\u041D\u0430\u0439\u0434\u0435\u043D \u043B\u043E\u043A\u0430\u043B\u044C\u043D\u044B\u0439 \u043F\u0443\u0442\u044C Windows \u0441 \u0438\u043C\u0435\u043D\u0435\u043C \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044F (C:/Users/\u2026)"
  },
  {
    re: /\/(?:Users|home)\/(?![<{[%])[A-Za-z0-9._-]+\//g,
    reason: "\u041D\u0430\u0439\u0434\u0435\u043D \u043B\u043E\u043A\u0430\u043B\u044C\u043D\u044B\u0439 \u0434\u043E\u043C\u0430\u0448\u043D\u0438\u0439 \u043F\u0443\u0442\u044C (/Users/\u2026 \u0438\u043B\u0438 /home/\u2026)"
  },
  {
    re: /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g,
    reason: "\u041D\u0430\u0439\u0434\u0435\u043D \u0442\u043E\u043A\u0435\u043D GitHub"
  },
  {
    re: /\bsk-(?:proj-|ant-|live-|test-)?[A-Za-z0-9_-]{16,}\b/g,
    reason: "\u041D\u0430\u0439\u0434\u0435\u043D \u0441\u0435\u043A\u0440\u0435\u0442\u043D\u044B\u0439 \u043A\u043B\u044E\u0447 \u0444\u043E\u0440\u043C\u0430\u0442\u0430 sk-\u2026"
  },
  {
    re: /\bAKIA[0-9A-Z]{16}\b/g,
    reason: "\u041D\u0430\u0439\u0434\u0435\u043D \u043A\u043B\u044E\u0447 \u0434\u043E\u0441\u0442\u0443\u043F\u0430 AWS (AKIA\u2026)"
  },
  {
    re: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g,
    reason: "\u041D\u0430\u0439\u0434\u0435\u043D \u0442\u043E\u043A\u0435\u043D Slack (xox\u2026)"
  },
  {
    re: /\bAIza[0-9A-Za-z_-]{35}\b/g,
    reason: "\u041D\u0430\u0439\u0434\u0435\u043D \u043A\u043B\u044E\u0447 Google API (AIza\u2026)"
  },
  {
    re: /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/g,
    reason: "\u041D\u0430\u0439\u0434\u0435\u043D \u043F\u0440\u0438\u0432\u0430\u0442\u043D\u044B\u0439 \u043A\u0440\u0438\u043F\u0442\u043E\u0433\u0440\u0430\u0444\u0438\u0447\u0435\u0441\u043A\u0438\u0439 \u043A\u043B\u044E\u0447 (PRIVATE KEY)"
  }
];
var KnowledgeValidationError = class extends Error {
  issues;
  constructor(issues) {
    const details = issues.map((item) => `- ${item.file}: ${item.message}`).join("\n");
    super(`\u041E\u0448\u0438\u0431\u043A\u0438 \u0432\u0430\u043B\u0438\u0434\u0430\u0446\u0438\u0438 \u0431\u0430\u0437\u044B \u0437\u043D\u0430\u043D\u0438\u0439 (${issues.length}):
${details}`);
    this.name = "KnowledgeValidationError";
    this.issues = issues;
  }
};
function resolveRootDir(hintDir) {
  if (hintDir && hintDir.trim()) {
    return path3.resolve(hintDir.trim());
  }
  if (process.env.KOCKERS_CRAFT_ROOT && process.env.KOCKERS_CRAFT_ROOT.trim()) {
    return path3.resolve(process.env.KOCKERS_CRAFT_ROOT.trim());
  }
  const starts = [
    path3.dirname(fileURLToPath(import.meta.url)),
    process.cwd()
  ];
  for (const start of starts) {
    let dir = path3.resolve(start);
    for (let depth = 0; depth < 6; depth += 1) {
      if (fs3.existsSync(path3.join(dir, "plugin.json")) || fs3.existsSync(path3.join(dir, "knowledge")) || fs3.existsSync(path3.join(dir, "dist", "index.json"))) {
        return dir;
      }
      const parent = path3.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }
  return path3.resolve(process.cwd());
}
function toPosixRelative(rootDir, targetPath) {
  return path3.relative(rootDir, targetPath).split(path3.sep).join("/");
}
function readPackageVersion(rootDir) {
  try {
    const pkgPath = path3.join(rootDir, "package.json");
    if (fs3.existsSync(pkgPath)) {
      const parsed = JSON.parse(fs3.readFileSync(pkgPath, "utf8"));
      if (typeof parsed.version === "string" && parsed.version.trim()) {
        return parsed.version.trim();
      }
    }
  } catch {
  }
  try {
    const pluginPath = path3.join(rootDir, "plugin.json");
    if (fs3.existsSync(pluginPath)) {
      const parsed = JSON.parse(fs3.readFileSync(pluginPath, "utf8"));
      if (typeof parsed.version === "string" && parsed.version.trim()) {
        return parsed.version.trim();
      }
    }
  } catch {
  }
  return "1.2.0";
}
function buildEmptyIndex(version = "1.2.0") {
  return {
    version,
    builtAt: (/* @__PURE__ */ new Date()).toISOString(),
    counts: {
      total: 0,
      byKind: {
        principle: 0,
        "anti-pattern": 0,
        rule: 0,
        checklist: 0,
        recipe: 0
      },
      byPlatform: {},
      styles: 0,
      projects: 0
    },
    entries: [],
    styles: [],
    projects: []
  };
}
function scanForSecrets(text, fileLabel) {
  const issues = [];
  for (const rule of SECRET_RULES) {
    rule.re.lastIndex = 0;
    const match = rule.re.exec(text);
    if (match) {
      issues.push({
        file: fileLabel,
        message: `${rule.reason}: "${match[0].slice(0, 48)}"`
      });
    }
  }
  return issues;
}
function isNonEmptyString2(val) {
  return typeof val === "string" && val.trim().length > 0;
}
function isStringArray(val) {
  return Array.isArray(val) && val.every((item) => typeof item === "string" && item.trim().length > 0);
}
function isPlainObject3(val) {
  return Boolean(val) && typeof val === "object" && !Array.isArray(val);
}
function validateEntryRecord(raw, body, filePath) {
  const errors = [];
  const pushErr = (message) => errors.push({ file: filePath, message });
  if (!isNonEmptyString2(raw.id)) {
    pushErr("\u041E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u043E\u0431\u044F\u0437\u0430\u0442\u0435\u043B\u044C\u043D\u043E\u0435 \u043F\u043E\u043B\u0435 id");
  } else if (!ENTRY_ID_RE.test(raw.id.trim())) {
    pushErr(`\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0439 \u0444\u043E\u0440\u043C\u0430\u0442 id "${raw.id}" (\u0440\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u044B [a-z0-9-] \u0438 \u043E\u0434\u0438\u043D \u0441\u043B\u044D\u0448 <\u0433\u0440\u0443\u043F\u043F\u0430>/<\u0438\u043C\u044F>)`);
  }
  if (!isNonEmptyString2(raw.title)) {
    pushErr("\u041E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u043E\u0431\u044F\u0437\u0430\u0442\u0435\u043B\u044C\u043D\u043E\u0435 \u043F\u043E\u043B\u0435 title");
  }
  if (!isNonEmptyString2(raw.kind) || !ENTRY_KINDS.includes(raw.kind)) {
    pushErr(`\u041F\u043E\u043B\u0435 kind \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043E\u0434\u043D\u0438\u043C \u0438\u0437: ${ENTRY_KINDS.join(", ")}`);
  }
  if (!isNonEmptyString2(raw.domain) || !ENTRY_DOMAINS.includes(raw.domain)) {
    pushErr(`\u041F\u043E\u043B\u0435 domain \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043E\u0434\u043D\u0438\u043C \u0438\u0437: ${ENTRY_DOMAINS.join(", ")}`);
  }
  if (!Array.isArray(raw.platforms) || raw.platforms.length === 0) {
    pushErr("\u041F\u043E\u043B\u0435 platforms \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043D\u0435\u043F\u0443\u0441\u0442\u044B\u043C \u043C\u0430\u0441\u0441\u0438\u0432\u043E\u043C");
  } else {
    for (const p of raw.platforms) {
      if (typeof p !== "string" || !ENTRY_PLATFORMS.includes(p)) {
        pushErr(`\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u0430\u044F \u043F\u043B\u0430\u0442\u0444\u043E\u0440\u043C\u0430 "${String(p)}" (\u0440\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u044B: ${ENTRY_PLATFORMS.join(", ")})`);
      }
    }
  }
  if (!isNonEmptyString2(raw.severity) || !ENTRY_SEVERITIES.includes(raw.severity)) {
    pushErr(`\u041F\u043E\u043B\u0435 severity \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043E\u0434\u043D\u0438\u043C \u0438\u0437: ${ENTRY_SEVERITIES.join(", ")}`);
  }
  if (!Array.isArray(raw.tags) || !raw.tags.every((t) => isNonEmptyString2(t))) {
    pushErr("\u041F\u043E\u043B\u0435 tags \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043C\u0430\u0441\u0441\u0438\u0432\u043E\u043C \u043D\u0435\u043F\u0443\u0441\u0442\u044B\u0445 \u0441\u0442\u0440\u043E\u043A");
  }
  if (!isNonEmptyString2(raw.summary)) {
    pushErr("\u041E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u043E\u0431\u044F\u0437\u0430\u0442\u0435\u043B\u044C\u043D\u043E\u0435 \u043F\u043E\u043B\u0435 summary");
  }
  if (!isNonEmptyString2(raw.updated) || !DATE_RE2.test(raw.updated.trim())) {
    pushErr("\u041F\u043E\u043B\u0435 updated \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u0441\u0442\u0440\u043E\u043A\u043E\u0439 \u0434\u0430\u0442\u044B \u0444\u043E\u0440\u043C\u0430\u0442\u0430 YYYY-MM-DD");
  }
  if (!body.trim()) {
    pushErr("\u041F\u0443\u0441\u0442\u043E\u0435 \u0442\u0435\u043B\u043E Markdown-\u043A\u0430\u0440\u0442\u043E\u0447\u043A\u0438");
  }
  for (const optKey of ["demoId", "ruleId", "source", "avoid", "instead"]) {
    if (raw[optKey] !== void 0 && typeof raw[optKey] !== "string") {
      pushErr(`\u041E\u043F\u0446\u0438\u043E\u043D\u0430\u043B\u044C\u043D\u043E\u0435 \u043F\u043E\u043B\u0435 ${optKey} \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u0441\u0442\u0440\u043E\u043A\u043E\u0439`);
    }
  }
  if (errors.length > 0) {
    return { errors };
  }
  const trimmedBody = body.trim();
  const avoidFromBody = extractSectionText(trimmedBody, ["\u041A\u0430\u043A \u043D\u0435 \u043D\u0430\u0434\u043E"]);
  const insteadFromBody = extractSectionText(trimmedBody, ["\u041A\u0430\u043A \u043D\u0430\u0434\u043E"]);
  const entry = {
    id: raw.id.trim(),
    title: raw.title.trim(),
    kind: raw.kind,
    domain: raw.domain,
    platforms: raw.platforms.map((p) => p.trim()),
    severity: raw.severity,
    tags: raw.tags.map((t) => t.trim()),
    summary: raw.summary.trim(),
    body: trimmedBody,
    filePath,
    updated: raw.updated.trim()
  };
  if (isNonEmptyString2(raw.demoId)) entry.demoId = raw.demoId.trim();
  if (isNonEmptyString2(raw.ruleId)) entry.ruleId = raw.ruleId.trim();
  if (isNonEmptyString2(raw.source)) entry.source = raw.source.trim();
  if (isNonEmptyString2(raw.avoid)) {
    entry.avoid = raw.avoid.trim();
  } else if (avoidFromBody) {
    entry.avoid = avoidFromBody;
  }
  if (isNonEmptyString2(raw.instead)) {
    entry.instead = raw.instead.trim();
  } else if (insteadFromBody) {
    entry.instead = insteadFromBody;
  }
  return { entry, errors: [] };
}
function validateColorSet(raw, themeName, filePath, errors) {
  if (!isPlainObject3(raw)) {
    errors.push({ file: filePath, message: `\u041E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u043E\u0431\u044A\u0435\u043A\u0442 palette.${themeName}` });
    return void 0;
  }
  const result = {};
  for (const key of STYLE_COLOR_KEYS) {
    if (!isNonEmptyString2(raw[key])) {
      errors.push({ file: filePath, message: `\u041E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u0446\u0432\u0435\u0442 palette.${themeName}.${key}` });
    } else {
      result[key] = raw[key].trim();
    }
  }
  return result;
}
function validateStringRecord(raw, fieldLabel, filePath, errors) {
  if (!isPlainObject3(raw)) {
    errors.push({ file: filePath, message: `\u041F\u043E\u043B\u0435 ${fieldLabel} \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043E\u0431\u044A\u0435\u043A\u0442\u043E\u043C` });
    return {};
  }
  const out = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v !== "string" && typeof v !== "number") {
      errors.push({ file: filePath, message: `\u0417\u043D\u0430\u0447\u0435\u043D\u0438\u0435 ${fieldLabel}.${k} \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u0441\u0442\u0440\u043E\u043A\u043E\u0439` });
    } else {
      out[k] = String(v).trim();
    }
  }
  return out;
}
function validateStyleRecord(styleJson, guide, tokensJson, tokensCss, dirPath, expectedId) {
  const errors = [];
  const styleFile = `${dirPath}/style.json`;
  if (!isPlainObject3(styleJson)) {
    errors.push({ file: styleFile, message: "style.json \u0434\u043E\u043B\u0436\u0435\u043D \u0441\u043E\u0434\u0435\u0440\u0436\u0430\u0442\u044C JSON-\u043E\u0431\u044A\u0435\u043A\u0442" });
    return { errors };
  }
  if (!isNonEmptyString2(styleJson.id) || !STYLE_ID_RE.test(styleJson.id.trim())) {
    errors.push({ file: styleFile, message: "\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0439 id \u0441\u0442\u0438\u043B\u044F (\u0440\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u044B [a-z0-9-])" });
  } else if (styleJson.id.trim() !== expectedId) {
    errors.push({
      file: styleFile,
      message: `id \u0441\u0442\u0438\u043B\u044F "${styleJson.id}" \u043D\u0435 \u0441\u043E\u0432\u043F\u0430\u0434\u0430\u0435\u0442 \u0441 \u0438\u043C\u0435\u043D\u0435\u043C \u043F\u0430\u043F\u043A\u0438 "${expectedId}"`
    });
  }
  if (!isNonEmptyString2(styleJson.name)) {
    errors.push({ file: styleFile, message: "\u041E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u043F\u043E\u043B\u0435 name" });
  }
  if (!isNonEmptyString2(styleJson.tagline)) {
    errors.push({ file: styleFile, message: "\u041E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u043F\u043E\u043B\u0435 tagline" });
  }
  if (!isNonEmptyString2(styleJson.status) || !STYLE_STATUSES.includes(styleJson.status)) {
    errors.push({ file: styleFile, message: `status \u0434\u043E\u043B\u0436\u0435\u043D \u0431\u044B\u0442\u044C \u043E\u0434\u043D\u0438\u043C \u0438\u0437: ${STYLE_STATUSES.join(", ")}` });
  }
  if (!isNonEmptyString2(styleJson.author)) {
    errors.push({ file: styleFile, message: "\u041E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u043F\u043E\u043B\u0435 author" });
  }
  if (!isStringArray(styleJson.bestFor) || styleJson.bestFor.length === 0) {
    errors.push({ file: styleFile, message: "\u041F\u043E\u043B\u0435 bestFor \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043D\u0435\u043F\u0443\u0441\u0442\u044B\u043C \u043C\u0430\u0441\u0441\u0438\u0432\u043E\u043C \u0441\u0442\u0440\u043E\u043A" });
  }
  if (!Array.isArray(styleJson.avoidFor) || !styleJson.avoidFor.every((s) => isNonEmptyString2(s))) {
    errors.push({ file: styleFile, message: "\u041F\u043E\u043B\u0435 avoidFor \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043C\u0430\u0441\u0441\u0438\u0432\u043E\u043C \u0441\u0442\u0440\u043E\u043A" });
  }
  if (!isStringArray(styleJson.principles) || styleJson.principles.length === 0) {
    errors.push({ file: styleFile, message: "\u041F\u043E\u043B\u0435 principles \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043D\u0435\u043F\u0443\u0441\u0442\u044B\u043C \u043C\u0430\u0441\u0441\u0438\u0432\u043E\u043C \u0441\u0442\u0440\u043E\u043A" });
  }
  if (!isNonEmptyString2(styleJson.previewPreset)) {
    errors.push({ file: styleFile, message: "\u041E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u043F\u043E\u043B\u0435 previewPreset" });
  }
  let darkPalette;
  let lightPalette;
  if (!isPlainObject3(styleJson.palette)) {
    errors.push({ file: styleFile, message: "\u041E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u043E\u0431\u044A\u0435\u043A\u0442 palette" });
  } else {
    darkPalette = validateColorSet(styleJson.palette.dark, "dark", styleFile, errors);
    lightPalette = validateColorSet(styleJson.palette.light, "light", styleFile, errors);
  }
  const radii = validateStringRecord(styleJson.radii, "radii", styleFile, errors);
  let motionObj = {
    philosophy: "",
    curves: {},
    durations: {}
  };
  if (!isPlainObject3(styleJson.motion)) {
    errors.push({ file: styleFile, message: "\u041E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u043E\u0431\u044A\u0435\u043A\u0442 motion" });
  } else {
    if (!isNonEmptyString2(styleJson.motion.philosophy)) {
      errors.push({ file: styleFile, message: "\u041E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u0435\u0442 motion.philosophy" });
    }
    const curves = validateStringRecord(styleJson.motion.curves, "motion.curves", styleFile, errors);
    const durations = validateStringRecord(styleJson.motion.durations, "motion.durations", styleFile, errors);
    motionObj = {
      philosophy: isNonEmptyString2(styleJson.motion.philosophy) ? styleJson.motion.philosophy.trim() : "",
      curves,
      durations
    };
  }
  let typoObj = {
    displayFont: "",
    bodyFont: "",
    monoFont: "",
    notes: ""
  };
  if (!isPlainObject3(styleJson.typography)) {
    errors.push({ file: styleFile, message: "\u041E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u043E\u0431\u044A\u0435\u043A\u0442 typography" });
  } else {
    for (const k of ["displayFont", "bodyFont", "monoFont", "notes"]) {
      if (typeof styleJson.typography[k] !== "string") {
        errors.push({ file: styleFile, message: `\u041F\u043E\u043B\u0435 typography.${k} \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u0441\u0442\u0440\u043E\u043A\u043E\u0439` });
      }
    }
    typoObj = {
      displayFont: String(styleJson.typography.displayFont ?? "").trim(),
      bodyFont: String(styleJson.typography.bodyFont ?? "").trim(),
      monoFont: String(styleJson.typography.monoFont ?? "").trim(),
      notes: String(styleJson.typography.notes ?? "").trim()
    };
  }
  if (!guide.trim()) {
    errors.push({ file: `${dirPath}/GUIDE.md`, message: "\u0424\u0430\u0439\u043B GUIDE.md \u043D\u0435 \u0434\u043E\u043B\u0436\u0435\u043D \u0431\u044B\u0442\u044C \u043F\u0443\u0441\u0442\u044B\u043C" });
  }
  if (!isPlainObject3(tokensJson)) {
    errors.push({ file: `${dirPath}/tokens.json`, message: "\u0424\u0430\u0439\u043B tokens.json \u0434\u043E\u043B\u0436\u0435\u043D \u0441\u043E\u0434\u0435\u0440\u0436\u0430\u0442\u044C JSON-\u043E\u0431\u044A\u0435\u043A\u0442" });
  }
  if (!tokensCss.trim()) {
    errors.push({ file: `${dirPath}/tokens.css`, message: "\u0424\u0430\u0439\u043B tokens.css \u043D\u0435 \u0434\u043E\u043B\u0436\u0435\u043D \u0431\u044B\u0442\u044C \u043F\u0443\u0441\u0442\u044B\u043C" });
  }
  if (errors.length > 0 || !darkPalette || !lightPalette) {
    return { errors };
  }
  return {
    errors: [],
    style: {
      id: styleJson.id.trim(),
      name: styleJson.name.trim(),
      tagline: styleJson.tagline.trim(),
      status: styleJson.status,
      author: styleJson.author.trim(),
      bestFor: styleJson.bestFor.map((s) => s.trim()),
      avoidFor: styleJson.avoidFor.map((s) => s.trim()),
      palette: {
        dark: darkPalette,
        light: lightPalette
      },
      radii,
      motion: motionObj,
      typography: typoObj,
      principles: styleJson.principles.map((s) => s.trim()),
      previewPreset: styleJson.previewPreset.trim(),
      guide: guide.trim(),
      tokensCss: tokensCss.trim(),
      tokensJson,
      dirPath
    }
  };
}
function styleTokensCssPath(styleAbsDir) {
  const kitPath = path3.join(styleAbsDir, "kit", "tokens.css");
  return fs3.existsSync(kitPath) ? kitPath : path3.join(styleAbsDir, "tokens.css");
}
function collectMarkdownFiles(dir, stylesRoot) {
  const result = [];
  if (!fs3.existsSync(dir)) return result;
  const items = fs3.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const item of items) {
    const fullPath = path3.join(dir, item.name);
    if (item.isDirectory()) {
      if (path3.resolve(fullPath) === path3.resolve(stylesRoot)) {
        continue;
      }
      result.push(...collectMarkdownFiles(fullPath, stylesRoot));
    } else if (item.isFile() && item.name.toLowerCase().endsWith(".md")) {
      result.push(fullPath);
    }
  }
  return result;
}
function buildCounts(entries, styles, projects = []) {
  const byKind = {
    principle: 0,
    "anti-pattern": 0,
    rule: 0,
    checklist: 0,
    recipe: 0
  };
  const byPlatform = {};
  for (const entry of entries) {
    byKind[entry.kind] = (byKind[entry.kind] ?? 0) + 1;
    for (const plat of entry.platforms) {
      byPlatform[plat] = (byPlatform[plat] ?? 0) + 1;
    }
  }
  return {
    total: entries.length,
    byKind,
    byPlatform,
    styles: styles.length,
    projects: projects.length
  };
}
function loadKnowledge(rootDir, options = {}) {
  const resolvedRoot = resolveRootDir(rootDir);
  const knowledgeDir = path3.join(resolvedRoot, "knowledge");
  const stylesDir = path3.join(knowledgeDir, "styles");
  const version = readPackageVersion(resolvedRoot);
  const errors = [];
  const warnings = [];
  if (!fs3.existsSync(knowledgeDir)) {
    warnings.push({
      file: "knowledge",
      message: "\u041A\u0430\u0442\u0430\u043B\u043E\u0433 knowledge/ \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D, \u0441\u043E\u0431\u0440\u0430\u043D \u043F\u0443\u0441\u0442\u043E\u0439 \u0438\u043D\u0434\u0435\u043A\u0441"
    });
    return {
      index: buildEmptyIndex(version),
      errors,
      warnings
    };
  }
  const mdFiles = collectMarkdownFiles(knowledgeDir, stylesDir);
  const entries = [];
  const seenEntryIds = /* @__PURE__ */ new Map();
  for (const absPath of mdFiles) {
    const relPath = toPosixRelative(resolvedRoot, absPath);
    const raw = fs3.readFileSync(absPath, "utf8");
    errors.push(...scanForSecrets(raw, relPath));
    let parsed;
    try {
      parsed = parseFrontmatter(raw);
    } catch (err) {
      errors.push({
        file: relPath,
        message: err instanceof Error ? err.message : String(err)
      });
      continue;
    }
    if (!parsed.hasFrontmatter) {
      errors.push({
        file: relPath,
        message: "\u041E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u0431\u043B\u043E\u043A YAML frontmatter (--- ... ---)"
      });
      continue;
    }
    const validated = validateEntryRecord(parsed.data, parsed.body, relPath);
    errors.push(...validated.errors);
    if (validated.entry) {
      const prevFile = seenEntryIds.get(validated.entry.id);
      if (prevFile) {
        errors.push({
          file: relPath,
          message: `\u0414\u0443\u0431\u043B\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435 id "${validated.entry.id}" (\u0443\u0436\u0435 \u043E\u043F\u0440\u0435\u0434\u0435\u043B\u0451\u043D \u0432 ${prevFile})`
        });
      } else {
        seenEntryIds.set(validated.entry.id, relPath);
        entries.push(validated.entry);
      }
    }
  }
  const styles = [];
  const seenStyleIds = /* @__PURE__ */ new Map();
  if (fs3.existsSync(stylesDir)) {
    const dirs = fs3.readdirSync(stylesDir, { withFileTypes: true }).filter((d) => d.isDirectory()).sort((a, b) => a.name.localeCompare(b.name));
    for (const dirEntry of dirs) {
      const styleAbsDir = path3.join(stylesDir, dirEntry.name);
      const styleRelDir = toPosixRelative(resolvedRoot, styleAbsDir);
      const styleJsonPath = path3.join(styleAbsDir, "style.json");
      const guidePath = path3.join(styleAbsDir, "GUIDE.md");
      const tokensJsonPath = path3.join(styleAbsDir, "tokens.json");
      const tokensCssPath = styleTokensCssPath(styleAbsDir);
      const missingFiles = [];
      for (const [fname, fpath] of [
        ["style.json", styleJsonPath],
        ["GUIDE.md", guidePath],
        ["tokens.json", tokensJsonPath],
        ["tokens.css", tokensCssPath]
      ]) {
        if (!fs3.existsSync(fpath)) {
          missingFiles.push(fname);
          errors.push({
            file: `${styleRelDir}/${fname}`,
            message: `\u041E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u043E\u0431\u044F\u0437\u0430\u0442\u0435\u043B\u044C\u043D\u044B\u0439 \u0444\u0430\u0439\u043B \u043F\u043E\u0434\u0441\u0442\u0438\u043B\u044F ${fname}`
          });
        }
      }
      if (missingFiles.length > 0) {
        continue;
      }
      const rawStyleJson = fs3.readFileSync(styleJsonPath, "utf8");
      const rawGuide = fs3.readFileSync(guidePath, "utf8");
      const rawTokensJson = fs3.readFileSync(tokensJsonPath, "utf8");
      const rawTokensCss = fs3.readFileSync(tokensCssPath, "utf8");
      errors.push(
        ...scanForSecrets(rawStyleJson, `${styleRelDir}/style.json`),
        ...scanForSecrets(rawGuide, `${styleRelDir}/GUIDE.md`),
        ...scanForSecrets(rawTokensJson, `${styleRelDir}/tokens.json`),
        ...scanForSecrets(rawTokensCss, `${styleRelDir}/tokens.css`)
      );
      let parsedStyleJson;
      try {
        parsedStyleJson = JSON.parse(rawStyleJson);
      } catch (err) {
        errors.push({
          file: `${styleRelDir}/style.json`,
          message: `\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u0430\u0440\u0441\u0438\u043D\u0433\u0430 JSON: ${err instanceof Error ? err.message : String(err)}`
        });
        continue;
      }
      let parsedTokensJson;
      try {
        parsedTokensJson = JSON.parse(rawTokensJson);
      } catch (err) {
        errors.push({
          file: `${styleRelDir}/tokens.json`,
          message: `\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u0430\u0440\u0441\u0438\u043D\u0433\u0430 JSON: ${err instanceof Error ? err.message : String(err)}`
        });
        continue;
      }
      const validatedStyle = validateStyleRecord(
        parsedStyleJson,
        rawGuide,
        parsedTokensJson,
        rawTokensCss,
        styleRelDir,
        dirEntry.name
      );
      errors.push(...validatedStyle.errors);
      if (validatedStyle.style) {
        const prevStyleDir = seenStyleIds.get(validatedStyle.style.id);
        if (prevStyleDir) {
          errors.push({
            file: styleRelDir,
            message: `\u0414\u0443\u0431\u043B\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435 id \u0441\u0442\u0438\u043B\u044F "${validatedStyle.style.id}" (\u0443\u0436\u0435 \u043E\u043F\u0440\u0435\u0434\u0435\u043B\u0451\u043D \u0432 ${prevStyleDir})`
          });
        } else {
          seenStyleIds.set(validatedStyle.style.id, styleRelDir);
          if (fs3.existsSync(path3.join(styleAbsDir, "kit", "registry.json"))) validatedStyle.style.kit = true;
          styles.push(validatedStyle.style);
        }
      }
    }
  }
  const loadedProjects = loadOrgProjectsWithIssues(resolvedRoot);
  errors.push(...loadedProjects.errors);
  const projects = [...loadedProjects.projects].sort((a, b) => a.name.localeCompare(b.name, "ru"));
  entries.sort((a, b) => a.id.localeCompare(b.id));
  styles.sort((a, b) => a.id.localeCompare(b.id));
  if (entries.length === 0 && styles.length === 0 && projects.length === 0 && errors.length === 0) {
    warnings.push({
      file: "knowledge",
      message: "\u0411\u0430\u0437\u0430 \u0437\u043D\u0430\u043D\u0438\u0439 \u043F\u043E\u043A\u0430 \u043F\u0443\u0441\u0442\u0430 (0 \u043A\u0430\u0440\u0442\u043E\u0447\u0435\u043A \u0438 0 \u0441\u0442\u0438\u043B\u0435\u0439)"
    });
  }
  if (options.strict && errors.length > 0) {
    throw new KnowledgeValidationError(errors);
  }
  const index = {
    version,
    builtAt: (/* @__PURE__ */ new Date()).toISOString(),
    counts: buildCounts(entries, styles, projects),
    entries,
    styles,
    projects
  };
  return { index, errors, warnings };
}
function getMaxMtimeMs(dir) {
  let maxTime = 0;
  const stack = [dir];
  while (stack.length > 0) {
    const current = stack.pop();
    let list;
    try {
      list = fs3.readdirSync(current, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const item of list) {
      const full = path3.join(current, item.name);
      try {
        const stat = fs3.statSync(full);
        if (stat.mtimeMs > maxTime) maxTime = stat.mtimeMs;
      } catch {
      }
      if (item.isDirectory()) {
        stack.push(full);
      }
    }
  }
  return maxTime;
}
function readDistIndex(distIndexPath) {
  try {
    if (!fs3.existsSync(distIndexPath)) return null;
    const parsed = JSON.parse(fs3.readFileSync(distIndexPath, "utf8"));
    if (parsed && Array.isArray(parsed.entries) && Array.isArray(parsed.styles)) {
      return parsed;
    }
  } catch {
  }
  return null;
}
function loadIndexFromDiskOrDist(rootDir) {
  const resolvedRoot = resolveRootDir(rootDir);
  const knowledgeDir = path3.join(resolvedRoot, "knowledge");
  const distIndexPath = path3.join(resolvedRoot, "dist", "index.json");
  const hasKnowledge = fs3.existsSync(knowledgeDir);
  if (!hasKnowledge) {
    const prebuilt = readDistIndex(distIndexPath);
    if (prebuilt) return prebuilt;
    return buildEmptyIndex(readPackageVersion(resolvedRoot));
  }
  if (fs3.existsSync(distIndexPath)) {
    try {
      const distStat = fs3.statSync(distIndexPath);
      const maxKnowledgeTime = getMaxMtimeMs(knowledgeDir);
      if (maxKnowledgeTime > 0 && distStat.mtimeMs >= maxKnowledgeTime) {
        const prebuilt = readDistIndex(distIndexPath);
        if (prebuilt) return prebuilt;
      }
    } catch {
    }
  }
  const loaded = loadKnowledge(resolvedRoot, { strict: false });
  if (loaded.index.entries.length === 0 && loaded.index.styles.length === 0) {
    const prebuilt = readDistIndex(distIndexPath);
    if (prebuilt) return prebuilt;
  }
  return loaded.index;
}

// src/core/brief.ts
var BRIEF_MAX_CHARS = 4e3;
var OPT_IN_TAGS = ["sqlite"];
var SEVERITY_WEIGHT = {
  critical: 4,
  high: 3,
  medium: 2,
  tip: 1
};
var TASK_DOMAIN_PRIORITY = {
  "new-app": ["design", "ui-ux", "platform", "performance", "copy", "architecture", "qa"],
  redesign: ["design", "ui-ux", "performance", "copy", "platform", "architecture", "qa"],
  feature: ["platform", "ui-ux", "architecture", "performance", "copy", "design", "qa"],
  bugfix: ["qa", "performance", "platform", "architecture", "ui-ux", "copy", "design"],
  audit: ["qa", "ui-ux", "performance", "copy", "platform", "design", "architecture"],
  copy: ["copy", "ui-ux", "qa", "design", "platform", "architecture", "performance"]
};
function matchesPlatforms(entry, platforms) {
  if (entry.platforms.includes("all")) return true;
  if (platforms.includes("all")) return true;
  return entry.platforms.some((p) => platforms.includes(p));
}
function platformSpecificity(entry, platforms) {
  const nonAll = new Set(platforms.filter((p) => p !== "all"));
  if (nonAll.size === 0) return entry.platforms.includes("all") ? 1 : 0;
  return entry.platforms.some((p) => nonAll.has(p)) ? 2 : 1;
}
function domainScore(domain, taskType) {
  const list = Object.hasOwn(TASK_DOMAIN_PRIORITY, taskType) ? TASK_DOMAIN_PRIORITY[taskType] : TASK_DOMAIN_PRIORITY.feature;
  const idx = list.indexOf(domain);
  return idx === -1 ? 0 : list.length - idx;
}
function toBriefItem(entry) {
  return {
    id: entry.id,
    title: entry.title,
    domain: entry.domain,
    platforms: entry.platforms,
    severity: entry.severity,
    summary: entry.summary
  };
}
function cssVars(css, prefix) {
  const seen = /* @__PURE__ */ new Map();
  for (const m of css.matchAll(new RegExp(`--(${prefix}[\\w-]*):\\s*([^;]+);`, "g"))) {
    if (!seen.has(m[1])) seen.set(m[1], m[2].trim());
  }
  return [...seen];
}
function sentences(text) {
  return text.trim().split(/(?<=[.!?])\s+/).filter(Boolean);
}
function firstSentence(text) {
  return sentences(text)[0] ?? "";
}
function buildStyleCard(style) {
  const d = style.palette.dark;
  const l = style.palette.light;
  const px = (v) => v.replace(/px$/, "");
  const lines = [
    `- \u041F\u043E\u0432\u0435\u0440\u0445\u043D\u043E\u0441\u0442\u0438: ground ${d.ground} \u2192 surface ${d.surface} \u2192 raised ${d.raised}; \u0442\u0435\u043A\u0441\u0442 ${d.fg} / ${d.dim}; \u0430\u043A\u0446\u0435\u043D\u0442 ${d.accent}. \u0421\u0432\u0435\u0442\u043B\u0430\u044F: ${l.ground} \u2192 ${l.surface} \u2192 ${l.raised}, \u0442\u0435\u043A\u0441\u0442 ${l.fg}.`,
    `- \u0420\u0430\u0434\u0438\u0443\u0441\u044B: ${Object.entries(style.radii).map(([k, v]) => `${k} ${px(v)}`).join(" \xB7 ")}.`
  ];
  const heights = cssVars(style.tokensCss, "size-").filter(([n]) => !/icon|dialog|scrollbar|touch/.test(n));
  if (heights.length) lines.push(`- \u0412\u044B\u0441\u043E\u0442\u044B: ${heights.map(([n, v]) => `${n.replace(/^size-/, "")} ${px(v)}`).join(" \xB7 ")}.`);
  const weights = [...new Set([...style.tokensCss.matchAll(/^\.[\w-]+ \{[^}]*font-weight: (\d+)/gm)].map((m) => m[1]))].sort((a, b) => Number(b) - Number(a));
  const font = style.typography.bodyFont.split(",")[0].replace(/"/g, "").trim();
  const typeNote = sentences(style.typography.notes).find((s) => !s.includes(font)) ?? "";
  lines.push(`- \u0428\u0440\u0438\u0444\u0442: ${font}${weights.length ? `, \u0432\u0435\u0441\u0430 ${weights.join("/")}` : ""}. ${typeNote}`.trimEnd());
  lines.push(`- \u0414\u0432\u0438\u0436\u0435\u043D\u0438\u0435: ${firstSentence(style.motion.philosophy)}`);
  for (const p of style.principles.slice(0, 5)) lines.push(`- ${p}`);
  return lines;
}
function itemLine(item) {
  return `- \`${item.id}\` \u2014 ${item.title}`;
}
function renderBriefMarkdown(brief) {
  const lines = [`# \u0411\u0440\u0438\u0444 Kockers Craft \xB7 ${brief.taskType} \xB7 ${brief.platforms.join(", ")}`];
  const section = (title, body) => {
    if (body.length) lines.push("", `## ${title}`, ...body);
  };
  if (brief.projectNotice) section(brief.projectNotice.title, brief.projectNotice.lines);
  if (brief.styleSelection) {
    section("\u0412\u044B\u0431\u043E\u0440 \u043F\u043E\u0434\u0441\u0442\u0438\u043B\u044F \u0434\u0438\u0437\u0430\u0439\u043D\u0430", [
      brief.styleSelection.instruction,
      ...brief.styleSelection.availableStyles.length ? brief.styleSelection.availableStyles.map((s) => `- **${s.id}** (\xAB${s.name}\xBB) \u2014 ${s.tagline}`) : ["- \u041F\u043E\u0434\u0441\u0442\u0438\u043B\u0435\u0439 \u0432 \u0431\u0430\u0437\u0435 \u043D\u0435\u0442 \u2014 \u043F\u043E\u043F\u0440\u043E\u0441\u0438 \u0440\u0435\u0444\u0435\u0440\u0435\u043D\u0441\u044B \u0434\u043B\u044F \u043D\u043E\u0432\u043E\u0433\u043E \u0441\u0442\u0438\u043B\u044F."]
    ]);
  }
  if (brief.selectedStyle) {
    const s = brief.selectedStyle;
    section(`\u0412\u044B\u0431\u0440\u0430\u043D\u043D\u044B\u0439 \u0441\u0442\u0438\u043B\u044C: ${s.name} (${s.id})`, [s.tagline, ...s.card]);
  }
  section("\u041F\u043E\u0440\u044F\u0434\u043E\u043A \u0440\u0430\u0431\u043E\u0442\u044B", brief.pipeline.map((step, i) => `${i + 1}. ${step}`));
  section("\u0420\u0435\u0446\u0435\u043F\u0442\u044B \u044D\u043A\u0440\u0430\u043D\u043E\u0432", brief.recipes.map(itemLine));
  section("\u041F\u0440\u0438\u043D\u0446\u0438\u043F\u044B", brief.principles.map(itemLine));
  section("\u0410\u043D\u0442\u0438-\u043F\u0430\u0442\u0442\u0435\u0440\u043D\u044B", brief.antiPatterns.map(itemLine));
  section("\u041F\u0440\u0430\u0432\u0438\u043B\u0430 \u043F\u043B\u0430\u0442\u0444\u043E\u0440\u043C\u044B", brief.rules.map(itemLine));
  section("\u0427\u0435\u043A\u043B\u0438\u0441\u0442\u044B", brief.checklists.map(itemLine));
  lines.push("", '\u041F\u043E\u043B\u043D\u044B\u0439 \u0442\u0435\u043A\u0441\u0442 \u043B\u044E\u0431\u043E\u0439 \u043A\u0430\u0440\u0442\u043E\u0447\u043A\u0438: `craft_get({ ids: ["..."] })`; \u0433\u0430\u0439\u0434 \u0438 \u0442\u043E\u043A\u0435\u043D\u044B \u0441\u0442\u0438\u043B\u044F: `craft_styles({ styleId })`.');
  return lines.join("\n");
}
function fitBudget(data) {
  const lists = ["rules", "antiPatterns", "principles", "checklists"];
  let markdown = renderBriefMarkdown(data);
  while (markdown.length > BRIEF_MAX_CHARS) {
    const longest = [...lists].sort((a, b) => data[b].length - data[a].length)[0];
    const key = data[longest].length > 2 ? longest : [...lists, "recipes"].find((k) => data[k].length > 0);
    if (!key) break;
    data[key] = data[key].slice(0, -1);
    markdown = renderBriefMarkdown(data);
  }
  return markdown;
}
function buildBrief(index, options = {}) {
  const platforms = options.platforms && options.platforms.length > 0 ? options.platforms : ["all"];
  const rawTaskType = options.taskType ?? "feature";
  if (typeof rawTaskType !== "string" || !Object.hasOwn(TASK_DOMAIN_PRIORITY, rawTaskType)) {
    const allowed = Object.keys(TASK_DOMAIN_PRIORITY).join(", ");
    throw new Error(`\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u044B\u0439 taskType "${String(rawTaskType)}" (\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u044B: ${allowed})`);
  }
  const taskType = rawTaskType;
  const topics = new Set((options.topics ?? []).map((t) => t.trim().toLowerCase()).filter(Boolean));
  const scoped = index.entries.filter(
    (entry) => matchesPlatforms(entry, platforms) && !entry.tags.some((t) => OPT_IN_TAGS.includes(t) && !topics.has(t))
  );
  const recipes = taskType === "bugfix" || taskType === "copy" ? [] : scoped.filter((e) => e.kind === "recipe").sort((a, b) => SEVERITY_WEIGHT[b.severity] - SEVERITY_WEIGHT[a.severity] || a.id.localeCompare(b.id)).map(toBriefItem);
  const principles = scoped.filter((e) => e.kind === "principle").sort((a, b) => {
    const sevDiff = SEVERITY_WEIGHT[b.severity] - SEVERITY_WEIGHT[a.severity];
    if (sevDiff !== 0) return sevDiff;
    return a.id.localeCompare(b.id);
  }).slice(0, 6).map(toBriefItem);
  const antiPatterns = scoped.filter(
    (e) => e.kind === "anti-pattern" && (e.severity === "critical" || e.severity === "high")
  ).sort((a, b) => {
    const sevDiff = SEVERITY_WEIGHT[b.severity] - SEVERITY_WEIGHT[a.severity];
    if (sevDiff !== 0) return sevDiff;
    const domDiff = domainScore(b.domain, taskType) - domainScore(a.domain, taskType);
    if (domDiff !== 0) return domDiff;
    return a.id.localeCompare(b.id);
  }).slice(0, 10).map(toBriefItem);
  const rules = scoped.filter((e) => e.kind === "rule").sort((a, b) => {
    const specDiff = platformSpecificity(b, platforms) - platformSpecificity(a, platforms);
    if (specDiff !== 0) return specDiff;
    const domDiff = domainScore(b.domain, taskType) - domainScore(a.domain, taskType);
    if (domDiff !== 0) return domDiff;
    const sevDiff = SEVERITY_WEIGHT[b.severity] - SEVERITY_WEIGHT[a.severity];
    if (sevDiff !== 0) return sevDiff;
    return a.id.localeCompare(b.id);
  }).slice(0, 8).map(toBriefItem);
  const checklists = scoped.filter((e) => e.kind === "checklist").sort((a, b) => {
    const specDiff = platformSpecificity(b, platforms) - platformSpecificity(a, platforms);
    if (specDiff !== 0) return specDiff;
    return a.id.localeCompare(b.id);
  }).slice(0, 2).map(toBriefItem);
  let resolvedProject = null;
  if (options.resolvedProject !== void 0) {
    resolvedProject = options.resolvedProject;
  } else if (options.project?.trim() || options.cwd?.trim()) {
    resolvedProject = resolveProject(resolveRootDir(), {
      projectId: options.project,
      cwd: options.cwd
    });
    if (!resolvedProject && options.project?.trim() && index.projects?.length) {
      const wanted = options.project.trim().toLowerCase();
      resolvedProject = index.projects.find((p) => p.id.toLowerCase() === wanted) ?? null;
    }
  }
  let projectNotice;
  let effectiveStyleId = options.styleId?.trim() || void 0;
  let suppressStyleSelection = false;
  if (resolvedProject) {
    const metaLine = `\u041F\u0440\u043E\u0435\u043A\u0442: **${resolvedProject.name}** (\`${resolvedProject.id}\`, \u0441\u043B\u043E\u0439: ${resolvedProject.scope}, \u0440\u0435\u0436\u0438\u043C: \`${resolvedProject.designMode}\`, \u0441\u0442\u0430\u0442\u0443\u0441: \`${resolvedProject.designStatus}\`).`;
    if (resolvedProject.designMode === "preserve" || resolvedProject.designStatus === "frozen") {
      suppressStyleSelection = true;
      const noticeLines = [
        metaLine,
        "\u041D\u0415 \u043C\u0435\u043D\u044F\u0439 \u043F\u0430\u043B\u0438\u0442\u0440\u0443, \u0442\u0438\u043F\u043E\u0433\u0440\u0430\u0444\u0438\u043A\u0443, \u0441\u043A\u0440\u0443\u0433\u043B\u0435\u043D\u0438\u044F \u0438 \u0432\u0438\u0437\u0443\u0430\u043B\u044C\u043D\u044B\u0439 \u0441\u0442\u0438\u043B\u044C \u0431\u0435\u0437 \u043F\u0440\u044F\u043C\u043E\u0433\u043E \u0437\u0430\u043F\u0440\u043E\u0441\u0430 \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044F; \u043F\u0440\u0438\u043C\u0435\u043D\u044F\u0439 \u0442\u043E\u043B\u044C\u043A\u043E \u0438\u043D\u0436\u0435\u043D\u0435\u0440\u043D\u044B\u0435 \u043F\u0440\u0430\u0432\u0438\u043B\u0430, \u043E\u043F\u0442\u0438\u043C\u0438\u0437\u0430\u0446\u0438\u0438 \u0438 \u0443\u043A\u0430\u0437\u0430\u043D\u043D\u044B\u0435 \u0437\u0430\u043C\u0435\u0442\u043A\u0438 \u043F\u0440\u043E\u0435\u043A\u0442\u0430."
      ];
      if (resolvedProject.styleId) {
        noticeLines.push(
          `\u041F\u0440\u0438\u0432\u044F\u0437\u0430\u043D\u043D\u044B\u0439 \u0441\u0442\u0438\u043B\u044C: \`${resolvedProject.styleId}\` \u2014 \u043D\u0435 \u043D\u0430\u0432\u044F\u0437\u044B\u0432\u0430\u0439 \u0441\u043C\u0435\u043D\u0443 \u0441\u0442\u0438\u043B\u044F.`
        );
      }
      if (resolvedProject.notes) {
        noticeLines.push(`\u0417\u0430\u043C\u0435\u0442\u043A\u0438 \u043F\u0440\u043E\u0435\u043A\u0442\u0430: ${resolvedProject.notes}`);
      }
      projectNotice = {
        title: "\u0421\u0442\u0430\u0442\u0443\u0441 \u043F\u0440\u043E\u0435\u043A\u0442\u0430: \u0434\u0438\u0437\u0430\u0439\u043D \u0437\u0430\u0449\u0438\u0449\u0451\u043D",
        lines: noticeLines
      };
    } else if (resolvedProject.designMode === "audit-only") {
      suppressStyleSelection = true;
      const noticeLines = [
        metaLine,
        "\u0414\u0438\u0437\u0430\u0439\u043D-\u043A\u043E\u0434 \u043F\u0440\u043E\u0435\u043A\u0442\u0430 \u0441\u043E\u0445\u0440\u0430\u043D\u044F\u0435\u0442\u0441\u044F; \u043F\u0440\u0435\u0434\u043B\u0430\u0433\u0430\u0439 \u0442\u043E\u043B\u044C\u043A\u043E \u0443\u0441\u0442\u0440\u0430\u043D\u0435\u043D\u0438\u0435 \u0430\u043D\u0442\u0438-\u043F\u0430\u0442\u0442\u0435\u0440\u043D\u043E\u0432, UX-\u043A\u043E\u0441\u044F\u043A\u043E\u0432 \u0438 \u043E\u043F\u0442\u0438\u043C\u0438\u0437\u0430\u0446\u0438\u044E \u043F\u0440\u043E\u0438\u0437\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044C\u043D\u043E\u0441\u0442\u0438."
      ];
      if (resolvedProject.notes) {
        noticeLines.push(`\u0417\u0430\u043C\u0435\u0442\u043A\u0438 \u043F\u0440\u043E\u0435\u043A\u0442\u0430: ${resolvedProject.notes}`);
      }
      projectNotice = {
        title: `\u0421\u0442\u0430\u0442\u0443\u0441 \u043F\u0440\u043E\u0435\u043A\u0442\u0430: ${resolvedProject.name} (audit-only)`,
        lines: noticeLines
      };
    } else if (resolvedProject.designMode === "extract-style") {
      suppressStyleSelection = true;
      const noticeLines = [
        metaLine,
        "\u0423 \u043F\u0440\u043E\u0435\u043A\u0442\u0430 \u0441\u0432\u043E\u0439 \u0441\u0442\u0438\u043B\u044C \u2014 \u043F\u0440\u0435\u0434\u043B\u043E\u0436\u0438 \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044E \u0441\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C \u0435\u0433\u043E \u0432 \u043E\u0431\u0449\u0443\u044E \u0431\u0430\u0437\u0443 `Kockers Craft` (\u043F\u0430\u0439\u043F\u043B\u0430\u0439\u043D: \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u0435 \u2192 \u0442\u043E\u043A\u0435\u043D\u044B \u2192 \u0433\u0430\u0439\u0434 \u2192 \u0436\u0438\u0432\u0430\u044F \u043A\u0430\u0440\u0442\u043E\u0447\u043A\u0430 \u0432 GUI)."
      ];
      if (resolvedProject.notes) {
        noticeLines.push(`\u0417\u0430\u043C\u0435\u0442\u043A\u0438 \u043F\u0440\u043E\u0435\u043A\u0442\u0430: ${resolvedProject.notes}`);
      }
      projectNotice = {
        title: `\u0421\u0442\u0430\u0442\u0443\u0441 \u043F\u0440\u043E\u0435\u043A\u0442\u0430: ${resolvedProject.name} (extract-style)`,
        lines: noticeLines
      };
    } else if (resolvedProject.designMode === "adopt-style") {
      if (!effectiveStyleId && resolvedProject.styleId) {
        effectiveStyleId = resolvedProject.styleId;
      }
      const noticeLines = [
        metaLine,
        ...effectiveStyleId ? [`\u0418\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0435\u0442\u0441\u044F \u0441\u0442\u0438\u043B\u044C \u043F\u0440\u043E\u0435\u043A\u0442\u0430: \`${effectiveStyleId}\`.`] : [],
        ...resolvedProject.notes ? [`\u0417\u0430\u043C\u0435\u0442\u043A\u0438 \u043F\u0440\u043E\u0435\u043A\u0442\u0430: ${resolvedProject.notes}`] : []
      ];
      projectNotice = {
        title: `\u0421\u0442\u0430\u0442\u0443\u0441 \u043F\u0440\u043E\u0435\u043A\u0442\u0430: ${resolvedProject.name} (adopt-style)`,
        lines: noticeLines
      };
    } else if (resolvedProject.designMode === "redesign") {
      const noticeLines = [
        metaLine,
        "\u0414\u0438\u0437\u0430\u0439\u043D \u043F\u0440\u043E\u0435\u043A\u0442\u0430 \u043E\u0442\u043A\u0440\u044B\u0442 \u043A \u043F\u0435\u0440\u0435\u0440\u0430\u0431\u043E\u0442\u043A\u0435 \u0438 \u0432\u044B\u0431\u043E\u0440\u0443 \u0441\u0442\u0438\u043B\u044F.",
        ...resolvedProject.notes ? [`\u0417\u0430\u043C\u0435\u0442\u043A\u0438 \u043F\u0440\u043E\u0435\u043A\u0442\u0430: ${resolvedProject.notes}`] : []
      ];
      projectNotice = {
        title: `\u0421\u0442\u0430\u0442\u0443\u0441 \u043F\u0440\u043E\u0435\u043A\u0442\u0430: ${resolvedProject.name} (redesign)`,
        lines: noticeLines
      };
    }
  } else if (taskType !== "new-app") {
    projectNotice = {
      title: "\u0421\u043E\u043B\u0438\u0434\u0430\u0440\u043D\u043E\u0441\u0442\u044C \u0441 \u0441\u0443\u0449\u0435\u0441\u0442\u0432\u0443\u044E\u0449\u0438\u043C \u0434\u0438\u0437\u0430\u0439\u043D\u043E\u043C",
      lines: [
        "\u041D\u0435 \u043F\u0435\u0440\u0435\u043F\u0438\u0441\u044B\u0432\u0430\u0439 \u0434\u0438\u0437\u0430\u0439\u043D \u0441\u0443\u0449\u0435\u0441\u0442\u0432\u0443\u044E\u0449\u0435\u0433\u043E \u043F\u0440\u043E\u0435\u043A\u0442\u0430 \u0441\u0430\u043C\u043E\u0432\u043E\u043B\u044C\u043D\u043E.",
        '\u0415\u0441\u043B\u0438 \u0443 \u043F\u0440\u043E\u0435\u043A\u0442\u0430 \u0443\u0436\u0435 \u0435\u0441\u0442\u044C \u0441\u0432\u043E\u0439 \u0441\u0442\u0438\u043B\u044C \u2014 \u043F\u0440\u0435\u0434\u043B\u043E\u0436\u0438 \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044E \u0432\u044B\u0431\u043E\u0440 (`preserve` / `audit-only` / `extract-style` / `adopt-style`) \u0438 \u0441\u043E\u0445\u0440\u0430\u043D\u0438 \u0441\u0442\u0430\u0442\u0443\u0441 \u043F\u0440\u043E\u0435\u043A\u0442\u0430 \u0447\u0435\u0440\u0435\u0437 `craft_projects` (`scope: "local"` \u0434\u043B\u044F \u043B\u0438\u0447\u043D\u043E\u0433\u043E \u043F\u0440\u043E\u0435\u043A\u0442\u0430, `scope: "org"` \u0434\u043B\u044F \u043E\u0431\u0449\u0435\u0433\u043E \u0432 `kockers-development`).'
      ]
    };
  }
  let styleSelection;
  if (!suppressStyleSelection && !effectiveStyleId && (taskType === "new-app" || taskType === "redesign")) {
    styleSelection = {
      instruction: "\u041F\u0435\u0440\u0435\u0434 \u0442\u0435\u043C \u043A\u0430\u043A \u0432\u0435\u0440\u0441\u0442\u0430\u0442\u044C UI, \u043F\u0440\u0435\u0434\u043B\u043E\u0436\u0438 \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044E \u0432\u044B\u0431\u0440\u0430\u0442\u044C \u043E\u0434\u0438\u043D \u0438\u0437 \u043F\u043E\u0434\u0441\u0442\u0438\u043B\u0435\u0439 \u0434\u0438\u0437\u0430\u0439\u043D\u0430 \u043D\u0438\u0436\u0435 \u0438\u043B\u0438 \u043F\u0440\u0438\u0441\u043B\u0430\u0442\u044C \u0432\u0438\u0437\u0443\u0430\u043B\u044C\u043D\u044B\u0435 \u0440\u0435\u0444\u0435\u0440\u0435\u043D\u0441\u044B (\u0441\u043A\u0440\u0438\u043D\u0448\u043E\u0442\u044B, \u0441\u0441\u044B\u043B\u043A\u0438, \u043F\u0440\u0438\u043C\u0435\u0440\u044B) \u0434\u043B\u044F \u0440\u0430\u0437\u0440\u0430\u0431\u043E\u0442\u043A\u0438 \u043D\u043E\u0432\u043E\u0433\u043E \u0441\u0442\u0438\u043B\u044F. \u0411\u0430\u0437\u043E\u0432\u044B\u0435 \u043F\u0440\u0438\u043D\u0446\u0438\u043F\u044B \u0438 \u0430\u043D\u0442\u0438-\u043F\u0430\u0442\u0442\u0435\u0440\u043D\u044B Kockers Craft \u0434\u0435\u0439\u0441\u0442\u0432\u0443\u044E\u0442 \u043F\u0440\u0438 \u043B\u044E\u0431\u043E\u043C \u0432\u044B\u0431\u0440\u0430\u043D\u043D\u043E\u043C \u0441\u0442\u0438\u043B\u0435.",
      availableStyles: index.styles.map((s) => ({
        id: s.id,
        name: s.name,
        tagline: s.tagline,
        status: s.status,
        bestFor: s.bestFor,
        avoidFor: s.avoidFor
      }))
    };
  }
  let selectedStyle;
  if (effectiveStyleId) {
    const wanted = effectiveStyleId.toLowerCase();
    const found = index.styles.find((s) => s.id.toLowerCase() === wanted);
    if (!found) {
      const available = index.styles.map((s) => s.id).join(", ") || "\u043D\u0435\u0442 \u0434\u043E\u0441\u0442\u0443\u043F\u043D\u044B\u0445 \u0441\u0442\u0438\u043B\u0435\u0439";
      throw new Error(`\u041F\u043E\u0434\u0441\u0442\u0438\u043B\u044C "${effectiveStyleId}" \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D (\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u044B: ${available})`);
    }
    selectedStyle = {
      id: found.id,
      name: found.name,
      tagline: found.tagline,
      kit: Boolean(found.kit),
      card: buildStyleCard(found)
    };
  }
  const styleFrozen = suppressStyleSelection && !selectedStyle;
  const pipeline = styleFrozen ? [
    "\u0421\u043E\u0445\u0440\u0430\u043D\u044F\u0439 \u0434\u0438\u0437\u0430\u0439\u043D \u043F\u0440\u043E\u0435\u043A\u0442\u0430: \u043F\u0440\u0430\u0432\u044C \u0442\u043E\u043B\u044C\u043A\u043E \u0442\u043E, \u0447\u0442\u043E \u043F\u0440\u043E\u0441\u0438\u0442 \u0437\u0430\u0434\u0430\u0447\u0430, \u0438 \u0443\u0441\u0442\u0440\u0430\u043D\u044F\u0439 \u0430\u043D\u0442\u0438-\u043F\u0430\u0442\u0442\u0435\u0440\u043D\u044B \u043D\u0438\u0436\u0435.",
    "\u041F\u0435\u0440\u0435\u0434 \u0441\u0434\u0430\u0447\u0435\u0439 \u2014 `craft_check` \u043F\u043E \u0438\u0437\u043C\u0435\u043D\u0451\u043D\u043D\u044B\u043C \u0444\u0430\u0439\u043B\u0430\u043C \u0434\u043E 0 \u043E\u0448\u0438\u0431\u043E\u043A."
  ] : [
    selectedStyle?.kit ? `\u041F\u043E\u0434\u043A\u043B\u044E\u0447\u0438 \u043D\u0430\u0431\u043E\u0440: \`craft init --style ${selectedStyle.id} --stack react|html\` (MCP: \`craft_kit\` action init), \u043A\u043E\u043C\u043F\u043E\u043D\u0435\u043D\u0442\u044B \u2014 \`craft component add select dialog card\`.` : selectedStyle ? `\u0412\u043E\u0437\u044C\u043C\u0438 \u0442\u043E\u043A\u0435\u043D\u044B \u0438 \u0433\u0430\u0439\u0434: \`craft_styles({ styleId: "${selectedStyle.id}" })\`.` : "\u0421\u043E\u0433\u043B\u0430\u0441\u0443\u0439 \u0441\u0442\u0438\u043B\u044C \u0441 \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u0435\u043C (\u0432\u044B\u0431\u043E\u0440 \u0432\u044B\u0448\u0435), \u0437\u0430\u0442\u0435\u043C \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0438 \u0435\u0433\u043E \u043D\u0430\u0431\u043E\u0440 \u0447\u0435\u0440\u0435\u0437 `craft init`.",
    "\u0421\u043E\u0431\u0438\u0440\u0430\u0439 \u044D\u043A\u0440\u0430\u043D \u043F\u043E \u043F\u043E\u0434\u0445\u043E\u0434\u044F\u0449\u0435\u043C\u0443 \u0440\u0435\u0446\u0435\u043F\u0442\u0443 \u0442\u043E\u043B\u044C\u043A\u043E \u0438\u0437 \u043A\u043B\u0430\u0441\u0441\u043E\u0432 \u0438 \u043A\u043E\u043C\u043F\u043E\u043D\u0435\u043D\u0442\u043E\u0432 \u043D\u0430\u0431\u043E\u0440\u0430: \u043D\u0438\u043A\u0430\u043A\u0438\u0445 \u0441\u0432\u043E\u0438\u0445 \u043A\u043E\u043D\u0442\u0440\u043E\u043B\u043E\u0432, \u043D\u0430\u0442\u0438\u0432\u043D\u044B\u0445 select \u0438 \u0434\u0430\u0442, \u0441\u043B\u0443\u0447\u0430\u0439\u043D\u044B\u0445 \u043E\u0442\u0441\u0442\u0443\u043F\u043E\u0432 \u0438 \u0446\u0432\u0435\u0442\u043E\u0432.",
    "\u041F\u0435\u0440\u0435\u0434 \u0441\u0434\u0430\u0447\u0435\u0439 \u2014 `craft_check` \u043F\u043E \u0438\u0437\u043C\u0435\u043D\u0451\u043D\u043D\u044B\u043C \u0444\u0430\u0439\u043B\u0430\u043C \u0434\u043E 0 \u043E\u0448\u0438\u0431\u043E\u043A."
  ];
  const data = {
    platforms,
    taskType,
    ...resolvedProject ? { resolvedProject } : {},
    ...projectNotice ? { projectNotice } : {},
    pipeline,
    recipes,
    principles,
    antiPatterns,
    rules,
    checklists,
    ...styleSelection ? { styleSelection } : {},
    ...selectedStyle ? { selectedStyle } : {}
  };
  const markdown = fitBudget(data);
  return { ...data, markdown };
}

// src/core/kit.ts
import fs4 from "node:fs";
import path4 from "node:path";

// src/core/kit-tokens.ts
var KIT_ACCENTS = ["amber", "sand", "cobalt", "gold"];
function tokenValue(tok, theme, first) {
  return typeof tok.value === "string" ? tok.value : tok.value[theme] ?? tok.value[first];
}
function cssRef(raw) {
  const m = /^\{(.+)\}$/.exec(raw);
  return m ? `var(--${m[1]})` : raw;
}
function withAccent(tokens, accent) {
  const color = {
    ...tokens.color,
    tokens: tokens.color.tokens.map((t) => {
      if (t.name === "accent") return { ...t, value: `{acc-${accent}}` };
      if (t.name === "accent-ink") return { ...t, value: `{acc-${accent}-ink}` };
      return t;
    })
  };
  return { ...tokens, color };
}
function renderKitCss(tokens) {
  const [first, second] = tokens.color.themes.map((t) => t.id);
  const themeBlock = (selector, theme, indent = "") => {
    const lines = [`${indent}${selector} {`];
    for (const tok of tokens.color.tokens) lines.push(`${indent}  --${tok.name}: ${cssRef(tokenValue(tok, theme, first))};`);
    for (const tok of tokens.shadow?.tokens ?? []) lines.push(`${indent}  --${tok.name}: ${tokenValue(tok, theme, first)};`);
    lines.push(`${indent}  color-scheme: ${theme};`, `${indent}}`);
    return lines.join("\n");
  };
  const out = [
    themeBlock(`:root, [data-theme="${first}"]`, first),
    `@media (prefers-color-scheme: ${second}) {
${themeBlock(`:root:not([data-theme="${first}"])`, second, "  ")}
}`,
    themeBlock(`[data-theme="${second}"]`, second)
  ];
  const stat = [":root {"];
  for (const [family, block] of Object.entries(tokens)) {
    const tokensList = block?.tokens;
    if (Array.isArray(tokensList) && family !== "color" && family !== "shadow") {
      for (const tok of tokensList) stat.push(`  --${tok.name}: ${String(tok.value)};`);
    }
  }
  for (const [k, v] of Object.entries(tokens.type.families)) stat.push(`  --font-${k}: ${v};`);
  for (const [alias, target] of Object.entries(tokens.color.aliases?.tokens ?? {})) stat.push(`  --${alias}: var(--${target});`);
  stat.push("}");
  out.push(stat.join("\n"));
  for (const group of tokens.type.groups) {
    for (const s of group.styles) {
      const ls = s.letterSpacing ? ` letter-spacing: ${s.letterSpacing};` : "";
      const tt = s.textTransform ? ` text-transform: ${s.textTransform};` : "";
      out.push(`.${s.name} { font-family: var(--font-${s.family ?? group.family}); font-size: ${s.fontSize}; line-height: ${s.lineHeight}; font-weight: ${s.fontWeight};${ls}${tt} }`);
    }
  }
  for (const f of tokens.type.fonts) {
    out.push(`@font-face { font-family: "${f.family}"; src: url("${f.file}") format("woff2"); font-weight: ${f.weight}; font-style: normal; font-display: swap; }`);
  }
  const radiusNames = { "radius-6": "key", "radius-12": "mini", "radius-16": "tile", "radius-20": "pocket", "radius-28": "card", "radius-full": "pill" };
  const tw = ['@import "./tokens.css";', "", "@theme inline {"];
  tw.push(...tokens.color.tokens.map((t) => `  --color-${t.name}: var(--${t.name});`), "");
  tw.push(...tokens.radius.tokens.filter((t) => radiusNames[t.name]).map((t) => `  --radius-${radiusNames[t.name]}: ${String(t.value)};`), "");
  tw.push(`  --font-sans: ${tokens.type.families.sans};`, `  --font-mono: ${tokens.type.families.mono};`, "");
  tw.push(...tokens.shadow.tokens.map((t) => `  --shadow-${t.name.replace(/^sh-/, "")}: var(--${t.name});`), "");
  tw.push(...tokens.easing.tokens.map((t) => `  --ease-${t.name === "ease" ? "trail" : t.name.replace(/^ease-/, "")}: ${String(t.value)};`), "");
  for (const group of tokens.type.groups) {
    for (const s of group.styles) {
      tw.push(`  --text-${s.name}: ${s.fontSize};`, `  --text-${s.name}--line-height: ${s.lineHeight};`, `  --text-${s.name}--font-weight: ${s.fontWeight};`);
      if (s.letterSpacing) tw.push(`  --text-${s.name}--letter-spacing: ${s.letterSpacing};`);
    }
  }
  tw.push("}");
  return { tokensCss: `${out.join("\n")}
`, tailwindCss: `${tw.join("\n")}
` };
}

// src/core/kit.ts
var STYLE_ID_RE2 = /^[a-z0-9][a-z0-9-]*$/;
function kitRoot(rootDir, styleId) {
  if (!STYLE_ID_RE2.test(styleId)) throw new Error(`\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0439 id \u0441\u0442\u0438\u043B\u044F: "${styleId}".`);
  const dir = path4.join(rootDir, "knowledge", "styles", styleId, "kit");
  if (!fs4.existsSync(path4.join(dir, "registry.json"))) {
    throw new Error(`\u0423 \u0441\u0442\u0438\u043B\u044F "${styleId}" \u043D\u0435\u0442 \u0433\u043E\u0442\u043E\u0432\u043E\u0433\u043E \u043D\u0430\u0431\u043E\u0440\u0430 kit/registry.json.`);
  }
  return dir;
}
function insideOf(base, rel) {
  const abs = path4.resolve(base, rel);
  const relBack = path4.relative(base, abs);
  if (relBack.startsWith("..") || path4.isAbsolute(relBack)) {
    throw new Error(`\u041F\u0443\u0442\u044C "${rel}" \u0432\u044B\u0445\u043E\u0434\u0438\u0442 \u0437\u0430 \u043F\u0440\u0435\u0434\u0435\u043B\u044B "${base}".`);
  }
  return abs;
}
function loadKitRegistry(rootDir, styleId) {
  return JSON.parse(fs4.readFileSync(path4.join(kitRoot(rootDir, styleId), "registry.json"), "utf8"));
}
function listKitComponents(rootDir, styleId) {
  return loadKitRegistry(rootDir, styleId).components.map((c) => ({
    name: c.name,
    title: c.title,
    stacks: [c.html ? "html" : null, c.react ? "react" : null].filter((s) => s !== null),
    peerDependencies: c.react?.peerDependencies ?? []
  }));
}
function resolveComponents(registry, names, stack) {
  const byName = new Map(registry.components.map((c) => [c.name.toLowerCase(), c]));
  const ordered = [];
  const seen = /* @__PURE__ */ new Set();
  const visit = (raw, requestedBy) => {
    const name = raw.trim().toLowerCase();
    const comp = byName.get(name);
    if (!comp) {
      const known = registry.components.map((c) => c.name).join(", ");
      throw new Error(`\u041A\u043E\u043C\u043F\u043E\u043D\u0435\u043D\u0442 "${raw}" \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D${requestedBy ? ` (\u043D\u0443\u0436\u0435\u043D \u0434\u043B\u044F ${requestedBy})` : ""}. \u0414\u043E\u0441\u0442\u0443\u043F\u043D\u044B: ${known}.`);
    }
    if (seen.has(comp.name)) return;
    seen.add(comp.name);
    if (stack === "react") {
      if (!comp.react) throw new Error(`\u0423 \u043A\u043E\u043C\u043F\u043E\u043D\u0435\u043D\u0442\u0430 "${comp.name}" \u043D\u0435\u0442 React-\u0432\u0435\u0440\u0441\u0438\u0438, \u0432\u043E\u0437\u044C\u043C\u0438 --stack html.`);
      for (const dep of comp.react.registryDeps) visit(dep, comp.name);
    } else if (!comp.html) {
      throw new Error(`\u0423 \u043A\u043E\u043C\u043F\u043E\u043D\u0435\u043D\u0442\u0430 "${comp.name}" \u043D\u0435\u0442 HTML-\u0441\u043D\u0438\u043F\u043F\u0435\u0442\u0430, \u0432\u043E\u0437\u044C\u043C\u0438 --stack react.`);
    }
    ordered.push(comp);
  };
  for (const n of names) visit(n);
  return ordered;
}
function componentFiles(comp, stack) {
  return stack === "react" ? comp.react?.files ?? [] : comp.html ? [comp.html] : [];
}
function writeFile(target, content, force, results, cwd) {
  const rel = path4.relative(cwd, target).split(path4.sep).join("/");
  if (fs4.existsSync(target) && !force) {
    results.push({ path: rel, status: "skipped" });
    return;
  }
  fs4.mkdirSync(path4.dirname(target), { recursive: true });
  fs4.writeFileSync(target, content);
  results.push({ path: rel, status: "written" });
}
function importDir(cwd, abs) {
  const rel = path4.relative(cwd, abs).split(path4.sep).join("/");
  return rel.startsWith(".") ? rel : `./${rel}`;
}
function initKit(rootDir, opts) {
  const base = kitRoot(rootDir, opts.style);
  const registry = loadKitRegistry(rootDir, opts.style);
  if (opts.accent !== void 0 && !KIT_ACCENTS.includes(opts.accent)) {
    throw new Error(`\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u044B\u0439 \u0430\u043A\u0446\u0435\u043D\u0442 "${opts.accent}". \u0414\u043E\u0441\u0442\u0443\u043F\u043D\u044B: ${KIT_ACCENTS.join(", ")}.`);
  }
  const target = insideOf(opts.cwd, opts.dir ?? (opts.stack === "react" ? "src/kockers" : "kockers"));
  const results = [];
  for (const rel of registry.core.files) {
    let content = fs4.readFileSync(insideOf(base, rel));
    if (rel === "tokens.css" && opts.accent) {
      const tokens = JSON.parse(fs4.readFileSync(path4.join(base, "..", "tokens.json"), "utf8"));
      content = renderKitCss(withAccent(tokens, opts.accent)).tokensCss;
    }
    writeFile(insideOf(target, rel), content, Boolean(opts.force), results, opts.cwd);
  }
  if (opts.icons) {
    const iconsDir = path4.join(base, "icons");
    for (const f of fs4.readdirSync(iconsDir).filter((n) => n.endsWith(".svg"))) {
      writeFile(insideOf(target, `icons/${f}`), fs4.readFileSync(path4.join(iconsDir, f)), Boolean(opts.force), results, opts.cwd);
    }
  }
  const dir = importDir(opts.cwd, target);
  const fill = (lines) => lines.map((l) => l.replaceAll("{dir}", dir));
  return {
    style: opts.style,
    stack: opts.stack,
    dir,
    accent: opts.accent ?? null,
    files: results,
    imports: fill(opts.stack === "react" ? registry.core.react : registry.core.html),
    tailwind: fill(registry.core.tailwind)
  };
}
function addKitComponents(rootDir, opts) {
  if (opts.names.length === 0) throw new Error("\u0423\u043A\u0430\u0436\u0438 \u0445\u043E\u0442\u044F \u0431\u044B \u043E\u0434\u0438\u043D \u043A\u043E\u043C\u043F\u043E\u043D\u0435\u043D\u0442.");
  const base = kitRoot(rootDir, opts.style);
  const registry = loadKitRegistry(rootDir, opts.style);
  const comps = resolveComponents(registry, opts.names, opts.stack);
  const target = insideOf(opts.cwd, opts.dir ?? (opts.stack === "react" ? "src/components/ui" : "kockers/components"));
  const results = [];
  const done = /* @__PURE__ */ new Set();
  for (const comp of comps) {
    for (const rel of componentFiles(comp, opts.stack)) {
      if (done.has(rel)) continue;
      done.add(rel);
      writeFile(insideOf(target, path4.basename(rel)), fs4.readFileSync(insideOf(base, rel)), Boolean(opts.force), results, opts.cwd);
    }
  }
  const requested = new Set(opts.names.map((n) => n.trim().toLowerCase()));
  return {
    style: opts.style,
    stack: opts.stack,
    dir: importDir(opts.cwd, target),
    components: comps.map((c) => c.name),
    files: results,
    peerDependencies: [...new Set(comps.flatMap((c) => c.react?.peerDependencies ?? []))],
    usage: comps.filter((c) => requested.has(c.name)).map((c) => ({ name: c.name, usage: c.usage }))
  };
}

// src/core/checker.ts
import fs5 from "node:fs";
import path5 from "node:path";
var UI_EXTENSIONS = /* @__PURE__ */ new Set([
  ".css",
  ".scss",
  ".sass",
  ".less",
  ".tsx",
  ".jsx",
  ".html",
  ".htm",
  ".vue",
  ".svelte"
]);
var TEXT_EXTENSIONS = /* @__PURE__ */ new Set([
  ".tsx",
  ".jsx",
  ".ts",
  ".js",
  ".mjs",
  ".cjs",
  ".vue",
  ".svelte",
  ".html",
  ".htm",
  ".kt",
  ".kts",
  ".rs",
  ".json",
  ".txt"
]);
var IGNORED_DIRS = /* @__PURE__ */ new Set([
  ".git",
  "node_modules",
  "dist",
  "build",
  "target",
  ".next",
  "out",
  "coverage"
]);
var CYRILLIC_RE = /[А-Яа-яЁё]/;
var B = "(?=[^\u0410-\u042F\u0430-\u044F\u0401\u0451A-Za-z0-9]|$)";
var A = "(?:^|[^\u0410-\u042F\u0430-\u044F\u0401\u0451A-Za-z0-9])";
var SPACING_CSS_RE = /\b(padding(?:-(?:top|right|bottom|left|inline|block|inline-start|inline-end|block-start|block-end))?|margin(?:-(?:top|right|bottom|left|inline|block|inline-start|inline-end|block-start|block-end))?|(?:row-|column-)?gap)\s*:(?!\s*["'`])\s*([^;},\n]+)/gi;
var SPACING_JS_RE = /\b(padding(?:Top|Right|Bottom|Left|Inline|Block)?|margin(?:Top|Right|Bottom|Left|Inline|Block)?|(?:row|column)?[Gg]ap)\s*:\s*["'`]([^"'`]+)["'`]/g;
var PX_TOKEN_RE = /(-?\d+(?:\.\d+)?)px\b/gi;
var SIDE_BORDER_CSS_RE = /\b(border-(?:left|right|inline-start|inline-end))\s*:(?!\s*["'`])\s*([^;},\n]+)/gi;
var SIDE_BORDER_JS_RE = /\b(border(?:Left|Right|InlineStart|InlineEnd))\s*:\s*["'`]([^"'`]+)["'`]/g;
var RADIUS_NONZERO_RE = /\b(?:border(?:-(?:top|bottom)-(?:left|right))?-radius|border(?:TopLeft|TopRight|BottomLeft|BottomRight)?Radius)\s*:\s*["']?(?!0(?:px)?(?:\s*;|\s*$|\s*["'}]))([^;},\n"']+)/i;
var SCROLLBAR_WIDTH_RE = /\b(scrollbar-(?:width|color)|scrollbar(?:Width|Color))\s*:\s*([^;},\n]+)/gi;
var GRADIENT_CLIP_CSS_RE = /\b(?:-webkit-)?background-clip\s*:\s*["']?text\b/i;
var GRADIENT_CLIP_JS_RE = /\bWebkitBackgroundClip\s*:\s*["']text["']/i;
var HARD_SHADOW_RE = /\b(box-shadow|boxShadow)\s*:\s*["']?([^;},\n"']+)/gi;
var ANIM_BOTH_CSS_RE = /\banimation-fill-mode\s*:\s*(both|forwards)\b|\banimation\s*:[^;}\n]*\b(both|forwards)\b/gi;
var ANIM_BOTH_JS_RE = /\banimationFillMode\s*:\s*["'](both|forwards)["']|\banimation\s*:\s*["'][^"']*\b(both|forwards)\b[^"']*["']/gi;
var STATIC_SCALE_ONE_RE = /\b(?:transform\s*:\s*["']?[^;},\n"']*\bscale\(\s*1(?:\.0+)?\s*\)|scale\s*:\s*["']?\s*1(?:\.0+)?\s*["']?(?:\s*[;},]|$))/i;
var RU_SLOP_RULES = [
  {
    re: new RegExp(`${A}(\u043E\u0441\u0443\u0449\u0435\u0441\u0442\u0432\u0438\u0442[\u044C\u044F]|\u043E\u0441\u0443\u0449\u0435\u0441\u0442\u0432\u043B\u044F[\u0430-\u044F\u0451]*|\u043F\u0440\u043E\u0438\u0437\u0432\u043E\u0434\u0438\u0442(?:\u0441\u044F)?|\u043F\u0440\u043E\u0438\u0437\u0432\u0435\u0441\u0442\u0438)${B}`, "i"),
    hint: "\u041A\u0430\u043D\u0446\u0435\u043B\u044F\u0440\u0438\u0442: \u0437\u0430\u043C\u0435\u043D\u0438 \xAB\u043E\u0441\u0443\u0449\u0435\u0441\u0442\u0432\u0438\u0442\u044C/\u043F\u0440\u043E\u0438\u0437\u0432\u043E\u0434\u0438\u0442\u0441\u044F\xBB \u043F\u0440\u044F\u043C\u044B\u043C \u0433\u043B\u0430\u0433\u043E\u043B\u043E\u043C"
  },
  {
    re: new RegExp(`${A}\u0434\u0430\u043D\u043D(?:\u044B\u0439|\u0430\u044F|\u043E\u0435|\u043E\u0433\u043E|\u043E\u043C\u0443|\u043E\u043C)\\s+\u0444\u0443\u043D\u043A\u0446\u0438\u043E\u043D\u0430\u043B${B}|${A}\u0434\u0430\u043D\u043D\u044B\u0439${B}`, "i"),
    hint: "\u041A\u0430\u043D\u0446\u0435\u043B\u044F\u0440\u0438\u0442 \xAB\u0434\u0430\u043D\u043D\u044B\u0439 / \u0434\u0430\u043D\u043D\u044B\u0439 \u0444\u0443\u043D\u043A\u0446\u0438\u043E\u043D\u0430\u043B\xBB \u2014 \u043D\u0430\u0437\u043E\u0432\u0438 \u043F\u0440\u0435\u0434\u043C\u0435\u0442 \u043A\u043E\u043D\u043A\u0440\u0435\u0442\u043D\u043E"
  },
  {
    re: new RegExp(`${A}\u0432\\s+\u0440\u0430\u043C\u043A\u0430\u0445${B}`, "i"),
    hint: "\u041A\u0430\u043D\u0446\u0435\u043B\u044F\u0440\u0438\u0442 \xAB\u0432 \u0440\u0430\u043C\u043A\u0430\u0445\xBB \u2014 \u043F\u0435\u0440\u0435\u0441\u0442\u0440\u043E\u0439 \u0444\u0440\u0430\u0437\u0443 \u043F\u0440\u043E\u0449\u0435"
  },
  {
    re: new RegExp(`${A}(?:\u043D\u0430\u0436\u043C\u0438\u0442\u0435|\u043D\u0430\u0436\u043C\u0438|\u043A\u043B\u0438\u043A\u043D\u0438\u0442\u0435|\u043A\u043B\u0438\u043A\u043D\u0438)\\s+(?:\u0437\u0434\u0435\u0441\u044C|\u0441\u044E\u0434\u0430|\u0442\u0443\u0442)${B}|${A}(?:\u043D\u0430\u0436\u043C\u0438\u0442\u0435|\u043A\u043B\u0438\u043A\u043D\u0438\u0442\u0435),\\s*\u0447\u0442\u043E\u0431\u044B${B}`, "i"),
    hint: "\u0418\u043D\u0441\u0442\u0440\u0443\u043A\u0446\u0438\u044F \xAB\u043D\u0430\u0436\u043C\u0438\u0442\u0435 \u0437\u0434\u0435\u0441\u044C/\u0447\u0442\u043E\u0431\u044B\xBB \u2014 \u043D\u0430\u0437\u043E\u0432\u0438 \u0434\u0435\u0439\u0441\u0442\u0432\u0438\u0435 \u043D\u0430 \u0441\u0430\u043C\u043E\u0439 \u043A\u043D\u043E\u043F\u043A\u0435"
  },
  {
    re: new RegExp(`${A}\u0443\u0441\u043F\u0435\u0448\u043D\u043E\\s+(?:\u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D[\u043E\u0430]?|\u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D[\u043E\u0430]?|\u0434\u043E\u0431\u0430\u0432\u043B\u0435\u043D[\u043E\u0430]?|\u0443\u0434\u0430\u043B\u0435\u043D[\u043E\u0430]?|\u0437\u0430\u0433\u0440\u0443\u0436\u0435\u043D[\u043E\u0430]?|\u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D[\u043E\u0430]?)${B}|${A}\u043E\u043F\u0435\u0440\u0430\u0446\u0438\u044F\\s+\u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u0430\\s+\u0443\u0441\u043F\u0435\u0448\u043D\u043E${B}`, "i"),
    hint: "\u0428\u0442\u0430\u043C\u043F \xAB\u0443\u0441\u043F\u0435\u0448\u043D\u043E \u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u043E\xBB \u2014 \u0441\u043E\u043E\u0431\u0449\u0438 \u0444\u0430\u043A\u0442 \u043A\u043E\u0440\u043E\u0442\u043A\u043E (\xAB\u0421\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u043E\xBB)"
  },
  {
    re: new RegExp(`${A}\u043F\u0440\u043E\u0438\u0437\u043E\u0448\u043B\u0430\\s+\u043E\u0448\u0438\u0431\u043A\u0430${B}|${A}\u0447\u0442\u043E-\u0442\u043E\\s+\u043F\u043E\u0448\u043B\u043E\\s+\u043D\u0435\\s+\u0442\u0430\u043A${B}`, "i"),
    hint: "\u0420\u0430\u0437\u043C\u044B\u0442\u0430\u044F \u043E\u0448\u0438\u0431\u043A\u0430 \u2014 \u043D\u0430\u0437\u043E\u0432\u0438 \u043F\u0440\u0438\u0447\u0438\u043D\u0443 \u0438 \u0447\u0442\u043E \u0434\u0435\u043B\u0430\u0442\u044C \u0434\u0430\u043B\u044C\u0448\u0435"
  },
  {
    re: new RegExp(`${A}\u0432\u044B\\s+\u0443\u0432\u0435\u0440\u0435\u043D\u044B(?:,\\s*\u0447\u0442\u043E\\s+\u0445\u043E\u0442\u0438\u0442\u0435)?${B}`, "i"),
    hint: "\u0428\u0442\u0430\u043C\u043F \xAB\u0412\u044B \u0443\u0432\u0435\u0440\u0435\u043D\u044B\u2026\xBB \u2014 \u0441\u043F\u0440\u043E\u0441\u0438 \u043F\u0440\u044F\u043C\u043E \u0441 \u043F\u043E\u0441\u043B\u0435\u0434\u0441\u0442\u0432\u0438\u0435\u043C (\xAB\u0423\u0434\u0430\u043B\u0438\u0442\u044C \u043A\u0430\u0440\u0442\u043E\u0447\u043A\u0443? \u041E\u0442\u043C\u0435\u043D\u0438\u0442\u044C \u043D\u0435\u043B\u044C\u0437\u044F\xBB)"
  },
  {
    re: new RegExp(`${A}\u044F\u0432\u043B\u044F(?:\u0435\u0442\u0441\u044F|\u044E\u0442\u0441\u044F)${B}`, "i"),
    hint: "\u041A\u0430\u043D\u0446\u0435\u043B\u044F\u0440\u0438\u0442 \xAB\u044F\u0432\u043B\u044F\u0435\u0442\u0441\u044F\xBB \u2014 \u0441\u0432\u044F\u0436\u0438 \u0442\u0438\u0440\u0435 \u0438\u043B\u0438 \u043F\u0435\u0440\u0435\u0441\u0442\u0440\u043E\u0439 \u0433\u043B\u0430\u0433\u043E\u043B\u043E\u043C"
  },
  {
    re: new RegExp(`${A}\u043F\u043E\u0436\u0430\u043B\u0443\u0439\u0441\u0442\u0430${B}`, "i"),
    hint: "\u041B\u0438\u0448\u043D\u0435\u0435 \xAB\u043F\u043E\u0436\u0430\u043B\u0443\u0439\u0441\u0442\u0430\xBB \u0432 \u0438\u043D\u0442\u0435\u0440\u0444\u0435\u0439\u0441\u0435 \u2014 \u043F\u0438\u0448\u0438 \u043A\u043E\u0440\u043E\u0442\u043A\u043E \u0438 \u043F\u043E \u0434\u0435\u043B\u0443"
  },
  {
    re: new RegExp(`${A}(?:\u0432\\s+\u0441\u043B\u0443\u0447\u0430\u0435\\s+\u0435\u0441\u043B\u0438|\u043F\u0440\u0438\\s+\u043D\u0430\u043B\u0438\u0447\u0438\u0438|\u0432\\s+\u043D\u0430\u0441\u0442\u043E\u044F\u0449\u0438\u0439\\s+\u043C\u043E\u043C\u0435\u043D\u0442)${B}`, "i"),
    hint: "\u041A\u0430\u043D\u0446\u0435\u043B\u044F\u0440\u0438\u0442 (\xAB\u0432 \u0441\u043B\u0443\u0447\u0430\u0435 \u0435\u0441\u043B\u0438 / \u043F\u0440\u0438 \u043D\u0430\u043B\u0438\u0447\u0438\u0438 / \u0432 \u043D\u0430\u0441\u0442\u043E\u044F\u0449\u0438\u0439 \u043C\u043E\u043C\u0435\u043D\u0442\xBB) \u2014 \u0437\u0430\u043C\u0435\u043D\u0438 \u043F\u0440\u043E\u0441\u0442\u044B\u043C\u0438 \u0441\u043B\u043E\u0432\u0430\u043C\u0438"
  }
];
var AI_COMMIT_RULES = [
  {
    re: /co-authored-by:\s*[^\n]*(claude|anthropic|copilot|openai|chatgpt|gemini|\bai\b)/i,
    message: "\u0423\u0431\u0435\u0440\u0438 Co-Authored-By \u0441 \u0443\u043F\u043E\u043C\u0438\u043D\u0430\u043D\u0438\u0435\u043C AI \u0438\u0437 \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u044F \u043A\u043E\u043C\u043C\u0438\u0442\u0430"
  },
  {
    re: /generated\s+(?:with|by)\s+(?:claude|anthropic|\bai\b|copilot|cursor|chatgpt|gemini)/i,
    message: "\u0423\u0431\u0435\u0440\u0438 \u0441\u0442\u0440\u043E\u043A\u0443 \xABGenerated with \u2026\xBB \u0438\u0437 \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u044F \u043A\u043E\u043C\u043C\u0438\u0442\u0430"
  },
  {
    re: /\b(?:claude(?:\s+code)?|anthropic)\b/i,
    message: "\u0423\u043F\u043E\u043C\u0438\u043D\u0430\u043D\u0438\u044F Claude/Anthropic \u0432 \u043A\u043E\u043C\u043C\u0438\u0442\u0430\u0445 \u0437\u0430\u043F\u0440\u0435\u0449\u0435\u043D\u044B"
  },
  {
    re: /\b(?:written|authored|created)\s+by\s+(?:ai|llm)\b/i,
    message: "\u0423\u0431\u0435\u0440\u0438 \u0443\u043F\u043E\u043C\u0438\u043D\u0430\u043D\u0438\u0435 AI-\u0430\u0432\u0442\u043E\u0440\u0441\u0442\u0432\u0430 \u0438\u0437 \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u044F \u043A\u043E\u043C\u043C\u0438\u0442\u0430"
  }
];
var SKIP_TEXT_LINE_RE = /(^|[^\w.])(assert\w*!?|expect|describe|it|test)\s*\(|console\.(log|debug|info|warn|error|trace)|tracing::|println!|eprintln!|^\s*RegExp\(|new\s+RegExp\(/;
function isUiFile(filePath) {
  if (!filePath) return false;
  return UI_EXTENSIONS.has(path5.extname(filePath).toLowerCase());
}
function isTextCheckableFile(filePath) {
  if (!filePath) return false;
  return TEXT_EXTENSIONS.has(path5.extname(filePath).toLowerCase());
}
function stripLineComments(line) {
  let quote = null;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quote) {
      if (ch === "\\" && quote !== "'") {
        i += 1;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
    } else if (ch === "/" && line[i + 1] === "/") {
      return line.slice(0, i);
    } else if (ch === "/" && line[i + 1] === "*") {
      const end = line.indexOf("*/", i + 2);
      if (end !== -1) {
        return `${line.slice(0, i)}${stripLineComments(line.slice(end + 2))}`;
      }
      return line.slice(0, i);
    }
  }
  return line;
}
function stripBlockCommentsPreservingLines(content) {
  return content.replace(/\/\*[\s\S]*?\*\//g, (block) => block.replace(/[^\r\n]/g, " ")).replace(/<!--[\s\S]*?-->/g, (block) => block.replace(/[^\r\n]/g, " "));
}
function nearestGrid(val) {
  const abs = Math.abs(val);
  const rounded = Math.round(abs / 4) * 4;
  return val < 0 ? -rounded : rounded;
}
function isSideBorderColored(rawValue) {
  const val = rawValue.trim().toLowerCase();
  if (!val || val === "none" || val === "0" || val === "0px" || val.startsWith("0 ") || val.startsWith("0px ")) {
    return { colored: false, thicknessPx: 0 };
  }
  if (val.includes("transparent")) {
    return { colored: false, thicknessPx: 0 };
  }
  const pxMatch = val.match(/(\d+(?:\.\d+)?)px\b/);
  const thicknessPx = pxMatch ? Number(pxMatch[1]) : 0;
  if (thicknessPx <= 0) {
    return { colored: false, thicknessPx: 0 };
  }
  const hasStyle = /\b(?:solid|dashed|dotted|double)\b/.test(val);
  if (!hasStyle) {
    return { colored: false, thicknessPx: 0 };
  }
  return { colored: true, thicknessPx };
}
var SCROLLBAR_FALLBACK_RE = /@supports\s+not\s+selector\(\s*::-webkit-scrollbar\s*\)/;
function insideScrollbarFallback(prefix) {
  const stack = [];
  let last = 0;
  for (let i = 0; i < prefix.length; i += 1) {
    const ch = prefix[i];
    if (ch === "{") {
      stack.push(prefix.slice(last, i));
      last = i + 1;
    } else if (ch === "}") {
      stack.pop();
      last = i + 1;
    } else if (ch === ";") {
      last = i + 1;
    }
  }
  return stack.some((header) => SCROLLBAR_FALLBACK_RE.test(header));
}
function findEnclosingSelectorHeader(lines, lineIndex) {
  let depth = 0;
  for (let i = lineIndex; i >= 0; i -= 1) {
    const line = lines[i];
    for (let j = line.length - 1; j >= 0; j -= 1) {
      if (line[j] === "}") depth += 1;
      else if (line[j] === "{") {
        if (depth === 0) {
          const prefix = line.slice(0, j).trim();
          if (prefix) return prefix;
          for (let k = i - 1; k >= 0; k -= 1) {
            const prev = lines[k].trim();
            if (prev) return prev;
          }
          return "";
        }
        depth -= 1;
      }
    }
  }
  return "";
}
function hasRadiusInBlock(lines, lineIndex) {
  let start = lineIndex;
  let end = lineIndex;
  let depth = 0;
  let foundOpen = false;
  for (let i = lineIndex; i >= 0; i -= 1) {
    const line = lines[i];
    for (let j = line.length - 1; j >= 0; j -= 1) {
      if (line[j] === "}") depth += 1;
      else if (line[j] === "{") {
        if (depth === 0) {
          start = i;
          foundOpen = true;
          break;
        }
        depth -= 1;
      }
    }
    if (foundOpen) break;
  }
  if (!foundOpen) {
    const slice = lines.slice(Math.max(0, lineIndex - 8), Math.min(lines.length, lineIndex + 9)).join("\n");
    return RADIUS_NONZERO_RE.test(slice);
  }
  depth = 0;
  for (let i = start; i < lines.length; i += 1) {
    for (const ch of lines[i]) {
      if (ch === "{") depth += 1;
      else if (ch === "}") {
        depth -= 1;
        if (depth <= 0) {
          end = i;
          const block2 = lines.slice(start, end + 1).join("\n");
          return RADIUS_NONZERO_RE.test(block2);
        }
      }
    }
  }
  const block = lines.slice(start).join("\n");
  return RADIUS_NONZERO_RE.test(block);
}
function isInsideKeyframes(lines, lineIndex) {
  let depth = 0;
  for (let i = lineIndex; i >= 0; i -= 1) {
    const line = lines[i];
    for (let j = line.length - 1; j >= 0; j -= 1) {
      if (line[j] === "}") depth += 1;
      else if (line[j] === "{") {
        if (depth === 0) {
          if (/@keyframes\b/i.test(line)) return true;
        }
        depth = Math.max(0, depth - 1);
      }
    }
    if (/@keyframes\b/i.test(line) && depth <= 1) return true;
  }
  return false;
}
function lineNumberAt(text, index) {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i += 1) {
    if (text.charCodeAt(i) === 10) line += 1;
  }
  return line;
}
var STRAIGHT_CYRILLIC_QUOTES_RE = /(?:^|[\s(«—–:,;])"([^"\n]*[А-Яа-яЁё][^"\n]*)"(?=[\s).,;:!?»—–-]|$)/g;
function unescapeStringLiteral(raw, quote) {
  let out = raw.replace(/\$\{[^{}]*\}/g, " ").replace(/\\n/g, " ");
  if (quote === '"') out = out.replace(/\\"/g, '"');
  else if (quote === "'") out = out.replace(/\\'/g, "'");
  else if (quote === "`") out = out.replace(/\\`/g, "`");
  return out.trim();
}
function isCodeLikePlainLine(line) {
  const trimmed = line.trim();
  if (!trimmed) return false;
  if (/^(?:const|let|var|return|export|import|function|class|interface|type)\b/.test(trimmed)) {
    return true;
  }
  if (/^"[^"]+"\s*:/.test(trimmed)) return true;
  if (/^[A-Za-z_:][\w.:-]*\s*=\s*["'`]/.test(trimmed)) return true;
  if (/^<[A-Za-z!/]/.test(trimmed)) return true;
  return false;
}
function extractRussianUiStrings(line, treatAsPlain) {
  if (!CYRILLIC_RE.test(line)) return [];
  if (SKIP_TEXT_LINE_RE.test(line)) return [];
  if (/^\s*(\/\/|\*|\/\*|--|import\s|export\s+type)/.test(line)) return [];
  const clean = stripLineComments(line);
  if (!CYRILLIC_RE.test(clean)) return [];
  if (treatAsPlain && !isCodeLikePlainLine(clean)) {
    const prose = clean.replace(/`[^`]*`/g, " ").replace(/<[^>]+>/g, " ").replace(/\]\([^)]*\)/g, "]").trim();
    if (CYRILLIC_RE.test(prose) && !/[;{}]/.test(prose)) {
      return [prose];
    }
    return [];
  }
  const results = [];
  const jsxTextRe = />([^<>]*[А-Яа-яЁё][^<>]*)</g;
  let m;
  let working = clean;
  while ((m = jsxTextRe.exec(clean)) !== null) {
    const inner = m[1].replace(/\{[^{}]*\}/g, " ").trim();
    if (CYRILLIC_RE.test(inner) && !/[;=]\s*$/.test(inner)) {
      results.push(inner);
    }
  }
  working = working.replace(jsxTextRe, "><");
  const litRe = /(["'`])((?:\\.|(?!\1)[^\\])*)\1/g;
  while ((m = litRe.exec(working)) !== null) {
    const text = unescapeStringLiteral(m[2], m[1]);
    if (CYRILLIC_RE.test(text)) {
      results.push(text);
    }
  }
  if (treatAsPlain && results.length === 0) {
    const stripped = clean.replace(/`[^`]*`/g, " ").replace(/<[^>]+>/g, " ").trim();
    if (CYRILLIC_RE.test(stripped) && !/[;{}]/.test(stripped)) {
      results.push(stripped);
    }
  }
  return results;
}
function checkUiLines(strippedContent, fileLabel, allowHtmlTags, issues) {
  const lines = strippedContent.split(/\r?\n/);
  const fullHasTransparent = /transparent\b/i.test(strippedContent);
  for (let idx = 0; idx < lines.length; idx += 1) {
    const rawLine = lines[idx];
    const clean = stripLineComments(rawLine);
    if (!clean.trim()) continue;
    const lineNum = idx + 1;
    const snippet = rawLine.trim().slice(0, 140);
    for (const re of [SPACING_CSS_RE, SPACING_JS_RE]) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(clean)) !== null) {
        const prop = m[1];
        const rawVal = m[2];
        if (/calc\(|clamp\(|var\(|min\(|max\(/i.test(rawVal)) continue;
        PX_TOKEN_RE.lastIndex = 0;
        let pxMatch;
        while ((pxMatch = PX_TOKEN_RE.exec(rawVal)) !== null) {
          const num = Number(pxMatch[1]);
          if (!Number.isFinite(num)) continue;
          const abs = Math.abs(num);
          if (abs <= 2) continue;
          if (abs % 4 !== 0) {
            issues.push({
              ruleId: "spacing-grid",
              entryId: "principles/spacing-and-keylines",
              severity: "warning",
              category: "layout",
              file: fileLabel,
              line: lineNum,
              snippet,
              message: `${prop}: ${pxMatch[1]}px \u043D\u0435 \u043A\u0440\u0430\u0442\u043D\u043E \u0441\u0435\u0442\u043A\u0435 4px/8px`,
              suggestion: `\u0417\u0430\u043C\u0435\u043D\u0438 ${pxMatch[1]}px \u043D\u0430 ${nearestGrid(num)}px`
            });
          }
        }
      }
    }
    for (const re of [SIDE_BORDER_CSS_RE, SIDE_BORDER_JS_RE]) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(clean)) !== null) {
        const borderInfo = isSideBorderColored(m[2]);
        if (!borderInfo.colored) continue;
        if (hasRadiusInBlock(lines, idx) || borderInfo.thicknessPx >= 2) {
          issues.push({
            ruleId: "no-side-border-radius",
            entryId: "anti-patterns/side-border-on-rounded-card",
            severity: "error",
            category: "anti-slop",
            file: fileLabel,
            line: lineNum,
            snippet,
            message: `\u041E\u0434\u043D\u043E\u0441\u0442\u043E\u0440\u043E\u043D\u043D\u0438\u0439 \u0446\u0432\u0435\u0442\u043D\u043E\u0439 ${m[1]} \u0440\u044F\u0434\u043E\u043C \u0441\u043E \u0441\u043A\u0440\u0443\u0433\u043B\u0435\u043D\u0438\u0435\u043C \u043E\u0431\u0440\u0430\u0437\u0443\u0435\u0442 \u0438\u0437\u043E\u0433\u043D\u0443\u0442\u044B\u0435 \xAB\u0441\u043A\u043E\u0431\u043A\u0438\xBB`,
            suggestion: "\u0417\u0430\u043C\u0435\u043D\u0438 \u0431\u043E\u043A\u043E\u0432\u043E\u0439 border \u0442\u043E\u043D\u0430\u043B\u044C\u043D\u043E\u0439 \u043F\u043E\u0432\u0435\u0440\u0445\u043D\u043E\u0441\u0442\u044C\u044E \u0438\u043B\u0438 \u0432\u043D\u0443\u0442\u0440\u0435\u043D\u043D\u0435\u0439 \u0442\u043E\u0447\u043A\u043E\u0439/\u0431\u0435\u0439\u0434\u0436\u0435\u043C \u0432\u043D\u0443\u0442\u0440\u0438 padding"
          });
        }
      }
    }
    if (/\brounded(?:-(?:sm|md|lg|xl|2xl|3xl|full))?\b/.test(clean) && !/\brounded-none\b/.test(clean) && /\bborder-[lr]-(?:2|4|8|\[)/.test(clean)) {
      issues.push({
        ruleId: "no-side-border-radius",
        entryId: "anti-patterns/side-border-on-rounded-card",
        severity: "error",
        category: "anti-slop",
        file: fileLabel,
        line: lineNum,
        snippet,
        message: "\u041A\u043B\u0430\u0441\u0441\u044B Tailwind border-l-/border-r- \u0441 rounded-* \u0441\u043E\u0437\u0434\u0430\u044E\u0442 \u0431\u043E\u043A\u043E\u0432\u0443\u044E \u043F\u043E\u043B\u043E\u0441\u0443 \u043D\u0430 \u0441\u043A\u0440\u0443\u0433\u043B\u0451\u043D\u043D\u043E\u0439 \u043A\u0430\u0440\u0442\u043E\u0447\u043A\u0435",
        suggestion: "\u0418\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0439 \u0442\u043E\u043D\u0430\u043B\u044C\u043D\u0443\u044E \u0437\u0430\u043B\u0438\u0432\u043A\u0443 \u0438\u043B\u0438 \u0432\u043D\u0443\u0442\u0440\u0435\u043D\u043D\u0438\u0439 \u0432\u0435\u0434\u0443\u0449\u0438\u0439 \u0438\u043D\u0434\u0438\u043A\u0430\u0442\u043E\u0440 \u0432\u043C\u0435\u0441\u0442\u043E border-l/border-r"
      });
    }
    SCROLLBAR_WIDTH_RE.lastIndex = 0;
    let sbMatch;
    while ((sbMatch = SCROLLBAR_WIDTH_RE.exec(clean)) !== null) {
      if (insideScrollbarFallback(`${lines.slice(0, idx).join("\n")}
${clean.slice(0, sbMatch.index)}`)) continue;
      issues.push({
        ruleId: "no-scrollbar-width",
        entryId: "anti-patterns/native-scrollbar-and-pickers",
        severity: "warning",
        category: "anti-slop",
        file: fileLabel,
        line: lineNum,
        snippet,
        message: `${sbMatch[1]} \u0432 WebView2/Chromium \u043E\u0442\u043A\u043B\u044E\u0447\u0430\u0435\u0442 \u043A\u0430\u0441\u0442\u043E\u043C\u043D\u044B\u0439 ::-webkit-scrollbar`,
        suggestion: "\u0423\u0434\u0430\u043B\u0438 scrollbar-width \u0438 scrollbar-color, \u043E\u0444\u043E\u0440\u043C\u0438 \u0441\u043A\u0440\u043E\u043B\u043B \u0447\u0435\u0440\u0435\u0437 ::-webkit-scrollbar \u0438 \u0434\u043E\u0431\u0430\u0432\u044C scrollbar-gutter: stable"
      });
    }
    if ((GRADIENT_CLIP_CSS_RE.test(clean) || GRADIENT_CLIP_JS_RE.test(clean)) && fullHasTransparent) {
      issues.push({
        ruleId: "no-gradient-text",
        entryId: "anti-patterns/gradient-text-and-kicker",
        severity: "warning",
        category: "anti-slop",
        file: fileLabel,
        line: lineNum,
        snippet,
        message: "\u0413\u0440\u0430\u0434\u0438\u0435\u043D\u0442\u043D\u044B\u0439 \u0442\u0435\u043A\u0441\u0442 (background-clip: text + transparent) \u0443\u0445\u0443\u0434\u0448\u0430\u0435\u0442 \u0447\u0438\u0442\u0430\u0435\u043C\u043E\u0441\u0442\u044C \u0438 \u0432\u044B\u0433\u043B\u044F\u0434\u0438\u0442 \u043A\u0430\u043A AI-\u0448\u0430\u0431\u043B\u043E\u043D",
        suggestion: "\u0418\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0439 \u0446\u0435\u043B\u044C\u043D\u044B\u0439 \u043A\u043E\u043D\u0442\u0440\u0430\u0441\u0442\u043D\u044B\u0439 \u0446\u0432\u0435\u0442 \u0442\u0435\u043A\u0441\u0442\u0430 \u0438\u0437 \u043F\u0430\u043B\u0438\u0442\u0440\u044B \u0431\u0435\u0437 \u0433\u0440\u0430\u0434\u0438\u0435\u043D\u0442\u043D\u043E\u0439 \u0437\u0430\u043B\u0438\u0432\u043A\u0438"
      });
    }
    if (/\bbg-clip-text\b/.test(clean) && /\btext-transparent\b/.test(clean)) {
      issues.push({
        ruleId: "no-gradient-text",
        entryId: "anti-patterns/gradient-text-and-kicker",
        severity: "warning",
        category: "anti-slop",
        file: fileLabel,
        line: lineNum,
        snippet,
        message: "\u0413\u0440\u0430\u0434\u0438\u0435\u043D\u0442\u043D\u044B\u0439 \u0442\u0435\u043A\u0441\u0442 (bg-clip-text text-transparent) \u0441\u043D\u0438\u0436\u0430\u0435\u0442 \u043A\u043E\u043D\u0442\u0440\u0430\u0441\u0442 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u0430",
        suggestion: "\u041E\u0441\u0442\u0430\u0432\u044C \u043C\u043E\u043D\u043E\u0445\u0440\u043E\u043C\u043D\u044B\u0439 \u043A\u043E\u043D\u0442\u0440\u0430\u0441\u0442\u043D\u044B\u0439 \u0442\u0435\u043A\u0441\u0442 (fg) \u0438 \u043D\u043E\u0440\u043C\u0430\u043B\u044C\u043D\u0443\u044E \u0438\u0435\u0440\u0430\u0440\u0445\u0438\u044E \u0440\u0430\u0437\u043C\u0435\u0440\u043E\u0432"
      });
    }
    HARD_SHADOW_RE.lastIndex = 0;
    let shMatch;
    while ((shMatch = HARD_SHADOW_RE.exec(clean)) !== null) {
      const val = shMatch[2];
      const offsetMatch = val.match(
        /(-?\d+(?:\.\d+)?)px\s+(-?\d+(?:\.\d+)?)px\s+0(?:px)?(?:\s|$|[^\d.])/
      );
      if (offsetMatch) {
        const ox = Math.abs(Number(offsetMatch[1]));
        const oy = Math.abs(Number(offsetMatch[2]));
        if (ox >= 2 || oy >= 2) {
          issues.push({
            ruleId: "no-hard-offset-shadow",
            entryId: "anti-patterns/lazy-identical-cards-bento",
            severity: "warning",
            category: "anti-slop",
            file: fileLabel,
            line: lineNum,
            snippet,
            message: `\u0416\u0451\u0441\u0442\u043A\u0430\u044F \u0441\u0434\u0432\u0438\u043D\u0443\u0442\u0430\u044F \u0442\u0435\u043D\u044C \u0431\u0435\u0437 \u0440\u0430\u0437\u043C\u044B\u0442\u0438\u044F (${offsetMatch[0].trim()})`,
            suggestion: "\u0418\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0439 \u043C\u044F\u0433\u043A\u0443\u044E \u043A\u043E\u043C\u043F\u043E\u0437\u0438\u0442\u043D\u0443\u044E \u0442\u0435\u043D\u044C \u0438\u043B\u0438 \u0440\u0430\u0437\u0434\u0435\u043B\u0435\u043D\u0438\u0435 \u043F\u043E\u0432\u0435\u0440\u0445\u043D\u043E\u0441\u0442\u0435\u0439 \u0442\u043E\u043D \u0432 \u0442\u043E\u043D"
          });
        }
      }
    }
    for (const re of [ANIM_BOTH_CSS_RE, ANIM_BOTH_JS_RE]) {
      re.lastIndex = 0;
      if (re.test(clean)) {
        issues.push({
          ruleId: "scroll-animation-both",
          entryId: "anti-patterns/scroll-animation-both-explosion",
          severity: "warning",
          category: "performance",
          file: fileLabel,
          line: lineNum,
          snippet,
          message: "animation-fill-mode: both/forwards \u0443\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0435\u0442 \u043A\u043E\u043C\u043F\u043E\u0437\u0438\u0442\u043D\u044B\u0435 \u0441\u043B\u043E\u0438 \u0432 \u043F\u0430\u043C\u044F\u0442\u0438 (layer explosion \u043D\u0430 \u0441\u043F\u0438\u0441\u043A\u0430\u0445)",
          suggestion: "\u0417\u0430\u043C\u0435\u043D\u0438 both/forwards \u043D\u0430 backwards \u0434\u043B\u044F \u0432\u0445\u043E\u0434\u043D\u044B\u0445 \u0430\u043D\u0438\u043C\u0430\u0446\u0438\u0439 \u0438 \u043D\u0435 \u0434\u0435\u0440\u0436\u0438 fill-mode \u043F\u043E\u0441\u043B\u0435 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u0438\u044F"
        });
        break;
      }
    }
    if (STATIC_SCALE_ONE_RE.test(clean)) {
      const header = findEnclosingSelectorHeader(lines, idx);
      const inInteractiveState = /:(?:hover|active|focus|focus-visible|checked)\b/i.test(header);
      if (!inInteractiveState && !isInsideKeyframes(lines, idx)) {
        issues.push({
          ruleId: "static-scale-one",
          entryId: "desktop-tauri/scroll-165fps-compositing",
          severity: "info",
          category: "performance",
          file: fileLabel,
          line: lineNum,
          snippet,
          message: "transform: scale(1) \u0432 \u043F\u043E\u043A\u043E\u0435 \u0441\u043E\u0437\u0434\u0430\u0451\u0442 \u043B\u0438\u0448\u043D\u0438\u0439 \u043A\u043E\u043C\u043F\u043E\u0437\u0438\u0442\u043D\u044B\u0439 \u0441\u043B\u043E\u0439 \u043F\u0440\u0438 \u043F\u0440\u043E\u043A\u0440\u0443\u0442\u043A\u0435",
          suggestion: "\u0423\u0431\u0435\u0440\u0438 scale(1) \u0438\u0437 \u0441\u043E\u0441\u0442\u043E\u044F\u043D\u0438\u044F \u043F\u043E\u043A\u043E\u044F \u0438 \u043F\u0440\u0438\u043C\u0435\u043D\u044F\u0439 transform \u0442\u043E\u043B\u044C\u043A\u043E \u0432 :active / \u0430\u043D\u0438\u043C\u0430\u0446\u0438\u0438"
        });
      }
    }
  }
  if (allowHtmlTags) {
    const selectRe = /<select(?:\s|>|\/)/gi;
    let m;
    while ((m = selectRe.exec(strippedContent)) !== null) {
      const lineNum = lineNumberAt(strippedContent, m.index);
      issues.push({
        ruleId: "no-native-pickers",
        entryId: "anti-patterns/native-scrollbar-and-pickers",
        severity: "warning",
        category: "anti-slop",
        file: fileLabel,
        line: lineNum,
        snippet: (lines[lineNum - 1] ?? "").trim().slice(0, 140),
        message: "\u041D\u0430\u0442\u0438\u0432\u043D\u044B\u0439 <select> \u0440\u0435\u043D\u0434\u0435\u0440\u0438\u0442 \u043D\u0435\u0441\u0442\u0438\u043B\u0438\u0437\u043E\u0432\u0430\u043D\u043D\u043E\u0435 \u0441\u0438\u0441\u0442\u0435\u043C\u043D\u043E\u0435 \u0432\u044B\u043F\u0430\u0434\u0430\u044E\u0449\u0435\u0435 \u043C\u0435\u043D\u044E",
        suggestion: "\u0421\u0434\u0435\u043B\u0430\u0439 \u043A\u0430\u0441\u0442\u043E\u043C\u043D\u044B\u0439 \u0432\u044B\u043F\u0430\u0434\u0430\u044E\u0449\u0438\u0439 \u0441\u043F\u0438\u0441\u043E\u043A \u0438\u043B\u0438 \u0441\u0435\u0433\u043C\u0435\u043D\u0442\u043D\u044B\u0439 \u043F\u0435\u0440\u0435\u043A\u043B\u044E\u0447\u0430\u0442\u0435\u043B\u044C \u0432 \u0442\u043E\u043A\u0435\u043D\u0430\u0445 \u043F\u0440\u043E\u0435\u043A\u0442\u0430"
      });
    }
    const nativeInputRe = /<input\b[^>]*\btype\s*=\s*["'](?:date|time|datetime-local|month|week)["'][^>]*>/gi;
    while ((m = nativeInputRe.exec(strippedContent)) !== null) {
      const lineNum = lineNumberAt(strippedContent, m.index);
      issues.push({
        ruleId: "no-native-pickers",
        entryId: "anti-patterns/native-scrollbar-and-pickers",
        severity: "warning",
        category: "anti-slop",
        file: fileLabel,
        line: lineNum,
        snippet: (lines[lineNum - 1] ?? "").trim().slice(0, 140),
        message: "\u041D\u0430\u0442\u0438\u0432\u043D\u044B\u0439 date/time picker \u0432\u044B\u043F\u0430\u0434\u0430\u0435\u0442 \u0441\u0438\u0441\u0442\u0435\u043C\u043D\u044B\u043C \u0431\u0435\u043B\u044B\u043C \u043F\u043E\u043F\u0430\u043F\u043E\u043C \u041E\u0421",
        suggestion: "\u0418\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0439 \u043A\u0430\u0441\u0442\u043E\u043C\u043D\u044B\u0439 \u043F\u0438\u043A\u0435\u0440 \u0438\u043B\u0438 \u0442\u0435\u043A\u0441\u0442\u043E\u0432\u044B\u0439 \u0432\u0432\u043E\u0434 \u0441 \u043F\u043E\u0434\u0441\u043A\u0430\u0437\u043A\u043E\u0439 \u0444\u043E\u0440\u043C\u0430\u0442\u0430"
      });
    }
    const btnTitleRe = /<button\b[^>]*?(?<![-\w])title\s*=\s*["'{][^>]*>/gi;
    while ((m = btnTitleRe.exec(strippedContent)) !== null) {
      const lineNum = lineNumberAt(strippedContent, m.index);
      issues.push({
        ruleId: "no-native-title-attr",
        entryId: "desktop-tauri/tactile-press-and-pickers",
        severity: "warning",
        category: "anti-slop",
        file: fileLabel,
        line: lineNum,
        snippet: (lines[lineNum - 1] ?? "").trim().slice(0, 140),
        message: "\u0410\u0442\u0440\u0438\u0431\u0443\u0442 title= \u043D\u0430 <button> \u0432\u044B\u0437\u044B\u0432\u0430\u0435\u0442 \u043C\u0435\u0434\u043B\u0435\u043D\u043D\u044B\u0439 \u0441\u0438\u0441\u0442\u0435\u043C\u043D\u044B\u0439 \u0441\u0435\u0440\u044B\u0439 \u0442\u0443\u043B\u0442\u0438\u043F",
        suggestion: "\u0417\u0430\u043C\u0435\u043D\u0438 \u043D\u0430 aria-label \u0438 \u043F\u0440\u0438 \u043D\u0435\u043E\u0431\u0445\u043E\u0434\u0438\u043C\u043E\u0441\u0442\u0438 \u043A\u0430\u0441\u0442\u043E\u043C\u043D\u044B\u0439 \u0442\u0443\u043B\u0442\u0438\u043F \u0432 \u0441\u0442\u0438\u043B\u0435 \u043F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u044F"
      });
    }
  }
}
function checkRuTextLines(content, fileLabel, treatAsPlain, issues) {
  const lines = content.split(/\r?\n/);
  let inCodeFence = false;
  for (let idx = 0; idx < lines.length; idx += 1) {
    const rawLine = lines[idx];
    if (treatAsPlain && /^\s*(?:```|~~~)/.test(rawLine)) {
      inCodeFence = !inCodeFence;
      continue;
    }
    if (inCodeFence) continue;
    const strings = extractRussianUiStrings(rawLine, treatAsPlain);
    if (strings.length === 0) continue;
    const lineNum = idx + 1;
    const snippet = rawLine.trim().slice(0, 140);
    const seenRuleOnLine = /* @__PURE__ */ new Set();
    for (const text of strings) {
      for (const slop of RU_SLOP_RULES) {
        if (slop.re.test(text)) {
          const key = `ru-slop-phrases:${slop.hint}`;
          if (seenRuleOnLine.has(key)) continue;
          seenRuleOnLine.add(key);
          issues.push({
            ruleId: "ru-slop-phrases",
            entryId: "anti-patterns/ai-slop-russian-copy",
            severity: "warning",
            category: "ru-text",
            file: fileLabel,
            line: lineNum,
            snippet,
            message: `${slop.hint} (\xAB${text.slice(0, 64)}\xBB)`,
            suggestion: "\u041F\u0435\u0440\u0435\u043F\u0438\u0448\u0438 \u043D\u0430 \u0436\u0438\u0432\u043E\u043C \u0440\u0443\u0441\u0441\u043A\u043E\u043C: \u043A\u043E\u0440\u043E\u0442\u043A\u0438\u0439 \u0444\u0430\u043A\u0442 \u0438\u043B\u0438 \u043F\u0440\u044F\u043C\u043E\u0435 \u0434\u0435\u0439\u0441\u0442\u0432\u0438\u0435 \u0433\u043B\u0430\u0433\u043E\u043B\u043E\u043C"
          });
        }
      }
      const trimmed = text.trim();
      if (trimmed.length < 80 && CYRILLIC_RE.test(trimmed) && (/(?:[А-Яа-яЁё0-9»)])!\s*$/.test(trimmed) || /^(?:Ошибка|Внимание|Готово|Успех|Ура)!/i.test(trimmed)) && !seenRuleOnLine.has("ru-exclamation")) {
        seenRuleOnLine.add("ru-exclamation");
        issues.push({
          ruleId: "ru-exclamation",
          entryId: "ru-text/ru-ui-voice-and-actions",
          severity: "warning",
          category: "ru-text",
          file: fileLabel,
          line: lineNum,
          snippet,
          message: `\u041B\u0438\u0448\u043D\u0438\u0439 \u0432\u043E\u0441\u043A\u043B\u0438\u0446\u0430\u0442\u0435\u043B\u044C\u043D\u044B\u0439 \u0437\u043D\u0430\u043A \u0432 \u043A\u043E\u0440\u043E\u0442\u043A\u043E\u0439 UI-\u0441\u0442\u0440\u043E\u043A\u0435 (\xAB${trimmed}\xBB)`,
          suggestion: "\u0423\u0431\u0435\u0440\u0438 \u0432\u043E\u0441\u043A\u043B\u0438\u0446\u0430\u0442\u0435\u043B\u044C\u043D\u044B\u0439 \u0437\u043D\u0430\u043A \u0438 \u043F\u0438\u0448\u0438 \u0441\u043F\u043E\u043A\u043E\u0439\u043D\u044B\u043C \u0438\u043D\u0444\u043E\u0440\u043C\u0430\u0442\u0438\u0432\u043D\u044B\u043C \u0442\u043E\u043D\u043E\u043C"
        });
      }
      const sanitizedForQuotes = text.replace(/\b[A-Za-z_:][\w.:-]*\s*=\s*"[^"\n]*"/g, " ");
      STRAIGHT_CYRILLIC_QUOTES_RE.lastIndex = 0;
      const quoteMatch = STRAIGHT_CYRILLIC_QUOTES_RE.exec(sanitizedForQuotes);
      if (quoteMatch && !seenRuleOnLine.has("ru-straight-quotes")) {
        seenRuleOnLine.add("ru-straight-quotes");
        issues.push({
          ruleId: "ru-straight-quotes",
          entryId: "ru-text/ru-typography-and-plurals",
          severity: "warning",
          category: "ru-text",
          file: fileLabel,
          line: lineNum,
          snippet,
          message: `\u041F\u0440\u044F\u043C\u044B\u0435 \u043A\u0430\u0432\u044B\u0447\u043A\u0438 \u0432\u043C\u0435\u0441\u0442\u043E \xAB\u0451\u043B\u043E\u0447\u0435\u043A\xBB (\xAB${quoteMatch[1].slice(0, 48)}\xBB)`,
          suggestion: "\u0417\u0430\u043C\u0435\u043D\u0438 \u043F\u0440\u044F\u043C\u044B\u0435 \u043A\u0430\u0432\u044B\u0447\u043A\u0438 \u0432\u043E\u043A\u0440\u0443\u0433 \u0440\u0443\u0441\u0441\u043A\u0438\u0445 \u0441\u043B\u043E\u0432 \u043D\u0430 \xAB\u0451\u043B\u043E\u0447\u043A\u0438\xBB"
        });
      }
    }
  }
}
function checkContent(content, filePath) {
  const issues = [];
  const fileLabel = filePath?.trim() || "snippet";
  const ext = filePath ? path5.extname(filePath).toLowerCase() : "";
  const isCssLike = ext === ".css" || ext === ".scss" || ext === ".sass" || ext === ".less";
  const isMarkupUi = ext === ".tsx" || ext === ".jsx" || ext === ".html" || ext === ".htm" || ext === ".vue" || ext === ".svelte";
  const isUnknownFile = !filePath || !ext;
  if (isCssLike || isMarkupUi || isUnknownFile) {
    const stripped = stripBlockCommentsPreservingLines(content);
    checkUiLines(stripped, fileLabel, isMarkupUi || isUnknownFile, issues);
  }
  if (!isCssLike) {
    const treatAsPlain = isUnknownFile || ext === ".txt" || ext === ".md";
    checkRuTextLines(content, fileLabel, treatAsPlain, issues);
  }
  return issues;
}
function checkCommitMessage(msg) {
  const issues = [];
  const lines = String(msg || "").split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    for (const rule of AI_COMMIT_RULES) {
      if (rule.re.test(line)) {
        issues.push({
          ruleId: "no-ai-attribution",
          entryId: "engineering-qa/git-and-release-hygiene",
          severity: "error",
          category: "git",
          file: "COMMIT_MSG",
          line: i + 1,
          snippet: line.trim().slice(0, 140),
          message: rule.message,
          suggestion: "\u041E\u0441\u0442\u0430\u0432\u044C \u0432 \u043A\u043E\u043C\u043C\u0438\u0442\u0435 \u0442\u043E\u043B\u044C\u043A\u043E \u0441\u0443\u0442\u044C \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u044F (\u043D\u0430\u043F\u0440\u0438\u043C\u0435\u0440: feat(ui): \u2026)"
        });
        break;
      }
    }
  }
  return issues;
}
function expandFileTargets(targets) {
  const files = [];
  for (const target of targets) {
    const abs = path5.resolve(target);
    if (!fs5.existsSync(abs)) continue;
    const stat = fs5.statSync(abs);
    if (stat.isFile()) {
      files.push(abs);
      continue;
    }
    if (stat.isDirectory()) {
      const stack = [abs];
      while (stack.length > 0) {
        const dir = stack.pop();
        let entries;
        try {
          entries = fs5.readdirSync(dir, { withFileTypes: true });
        } catch {
          continue;
        }
        for (const item of entries) {
          if (item.isDirectory()) {
            if (!IGNORED_DIRS.has(item.name)) {
              stack.push(path5.join(dir, item.name));
            }
          } else if (item.isFile() && (isUiFile(item.name) || isTextCheckableFile(item.name))) {
            files.push(path5.join(dir, item.name));
          }
        }
      }
    }
  }
  return files;
}
function summarizeIssues(filesChecked, issues) {
  let errors = 0;
  let warnings = 0;
  let infos = 0;
  for (const issue of issues) {
    if (issue.severity === "error") errors += 1;
    else if (issue.severity === "warning") warnings += 1;
    else infos += 1;
  }
  return {
    filesChecked,
    issues,
    summary: {
      errors,
      warnings,
      infos
    }
  };
}
function checkFiles(filePaths) {
  const expanded = expandFileTargets(filePaths);
  const allIssues = [];
  for (const absPath of expanded) {
    const content = fs5.readFileSync(absPath, "utf8");
    const rel = path5.relative(process.cwd(), absPath) || absPath;
    allIssues.push(...checkContent(content, rel));
  }
  return summarizeIssues(expanded.length, allIssues);
}

// src/core/search.ts
var FIELD_WEIGHTS = {
  title: 4,
  tags: 3,
  id: 2.5,
  summary: 2,
  body: 1
};
var SEVERITY_RANK = {
  critical: 4,
  high: 3,
  medium: 2,
  tip: 1
};
var BM25_K1 = 1.2;
var BM25_B = 0.5;
function normalizeSearchText(text) {
  return text.toLowerCase().replace(/ё/g, "\u0435");
}
function tokenize(text) {
  const norm = normalizeSearchText(text);
  const rawTokens = norm.match(/[a-zа-я0-9]+/g);
  if (!rawTokens) return [];
  const filtered = rawTokens.filter((tok) => tok.length >= 2 || /^\d+$/.test(tok));
  return filtered.length > 0 ? filtered : rawTokens;
}
function commonPrefixLen(a, b) {
  const max = Math.min(a.length, b.length);
  let i = 0;
  while (i < max && a.charCodeAt(i) === b.charCodeAt(i)) {
    i += 1;
  }
  return i;
}
function tokenMatchWeight(queryTerm, docToken) {
  if (queryTerm === docToken) return 1;
  if (queryTerm.length >= 4 && docToken.length >= 4) {
    if (docToken.startsWith(queryTerm) || queryTerm.startsWith(docToken)) {
      return 0.85;
    }
    const prefix = commonPrefixLen(queryTerm, docToken);
    const minLen = Math.min(queryTerm.length, docToken.length);
    if (prefix >= 5 || prefix >= 4 && prefix >= minLen - 2) {
      return 0.72;
    }
  }
  return 0;
}
function tokenizeEntry(entry) {
  return {
    entry,
    fields: {
      title: tokenize(entry.title),
      tags: tokenize(entry.tags.join(" ")),
      id: tokenize(entry.id),
      summary: tokenize(entry.summary),
      body: tokenize(entry.body)
    },
    fullNormTitle: normalizeSearchText(entry.title),
    fullNormId: normalizeSearchText(entry.id),
    fullNormSummary: normalizeSearchText(entry.summary)
  };
}
function matchesFacetFilters(entry, filter) {
  if (filter.kind && entry.kind !== filter.kind) {
    return false;
  }
  if (filter.domain && entry.domain !== filter.domain) {
    return false;
  }
  if (filter.platform) {
    const hasPlatform = entry.platforms.includes(filter.platform) || entry.platforms.includes("all");
    if (!hasPlatform) {
      return false;
    }
  }
  if (filter.severity && entry.severity !== filter.severity) {
    return false;
  }
  if (filter.tag && filter.tag.trim()) {
    const wantedTag = normalizeSearchText(filter.tag.trim());
    const hasTag = entry.tags.some((t) => normalizeSearchText(t) === wantedTag);
    if (!hasTag) {
      return false;
    }
  }
  return true;
}
function fieldMatchScore(queryTerm, tokens) {
  let sum = 0;
  for (const tok of tokens) {
    const w = tokenMatchWeight(queryTerm, tok);
    if (w > 0) sum += w;
  }
  return sum;
}
function searchEntries(index, filter = {}) {
  const candidates = index.entries.filter((entry) => matchesFacetFilters(entry, filter));
  const rawQuery = filter.query?.trim() ?? "";
  if (!rawQuery) {
    const sorted = [...candidates].sort((a, b) => {
      const sevDiff = SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity];
      if (sevDiff !== 0) return sevDiff;
      return a.id.localeCompare(b.id);
    });
    const limited = filter.limit !== void 0 ? sorted.slice(0, Math.max(0, filter.limit)) : sorted;
    return limited.map((entry) => ({
      entry,
      score: SEVERITY_RANK[entry.severity],
      matchedTerms: []
    }));
  }
  const queryTerms = Array.from(new Set(tokenize(rawQuery)));
  if (queryTerms.length === 0) {
    return [];
  }
  const allDocs = index.entries.map(tokenizeEntry);
  const totalDocs = allDocs.length;
  if (totalDocs === 0) {
    return [];
  }
  const fieldKeys = Object.keys(FIELD_WEIGHTS);
  const avgLengths = {
    title: 1,
    tags: 1,
    id: 1,
    summary: 1,
    body: 1
  };
  for (const key of fieldKeys) {
    let totalLen = 0;
    for (const doc of allDocs) {
      totalLen += doc.fields[key].length;
    }
    avgLengths[key] = Math.max(1, totalLen / totalDocs);
  }
  const dfMap = /* @__PURE__ */ new Map();
  for (const term of queryTerms) {
    let df = 0;
    for (const doc of allDocs) {
      let matched = false;
      for (const key of fieldKeys) {
        if (doc.fields[key].some((tok) => tokenMatchWeight(term, tok) > 0)) {
          matched = true;
          break;
        }
      }
      if (matched) df += 1;
    }
    dfMap.set(term, df);
  }
  const docById = /* @__PURE__ */ new Map();
  for (const doc of allDocs) {
    docById.set(doc.entry.id, doc);
  }
  const normQuery = normalizeSearchText(rawQuery);
  const hits = [];
  for (const entry of candidates) {
    const doc = docById.get(entry.id) ?? tokenizeEntry(entry);
    let score = 0;
    const matchedTerms = [];
    for (const term of queryTerms) {
      const df = dfMap.get(term) ?? 0;
      if (df === 0) continue;
      let pseudoTf = 0;
      for (const key of fieldKeys) {
        const tokens = doc.fields[key];
        const rawMatch = fieldMatchScore(term, tokens);
        if (rawMatch > 0) {
          const normFactor = 1 - BM25_B + BM25_B * (tokens.length / avgLengths[key]);
          pseudoTf += FIELD_WEIGHTS[key] * (rawMatch / Math.max(0.25, normFactor));
        }
      }
      if (pseudoTf > 0) {
        matchedTerms.push(term);
        const idf = Math.log((totalDocs - df + 0.5) / (df + 0.5) + 1);
        score += idf * (pseudoTf * (BM25_K1 + 1) / (pseudoTf + BM25_K1));
      }
    }
    if (score <= 0) continue;
    const coverageBonus = matchedTerms.length / queryTerms.length * 1.5;
    let phraseBonus = 0;
    if (normQuery.length >= 3) {
      if (doc.fullNormId.includes(normQuery)) phraseBonus += 2.5;
      if (doc.fullNormTitle.includes(normQuery)) phraseBonus += 2;
      if (doc.fullNormSummary.includes(normQuery)) phraseBonus += 0.8;
    }
    hits.push({
      entry,
      score: Number((score + coverageBonus + phraseBonus).toFixed(4)),
      matchedTerms
    });
  }
  hits.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const sevDiff = SEVERITY_RANK[b.entry.severity] - SEVERITY_RANK[a.entry.severity];
    if (sevDiff !== 0) return sevDiff;
    return a.entry.id.localeCompare(b.entry.id);
  });
  const limit = filter.limit !== void 0 ? Math.max(0, filter.limit) : 20;
  return hits.slice(0, limit);
}

// src/ui-server.ts
import { execFileSync } from "node:child_process";
import fs6 from "node:fs";
import http from "node:http";
import path6 from "node:path";
import { fileURLToPath as fileURLToPath2 } from "node:url";
var DEFAULT_PORT = 4177;
var MAX_BODY_BYTES = 2 * 1024 * 1024;
var SAFE_FONT_NAME_RE = /^[A-Za-z0-9._-]+\.woff2$/;
var ALLOWED_LOCAL_HOSTS = /* @__PURE__ */ new Set(["127.0.0.1", "localhost"]);
var HttpError = class extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
    this.name = "HttpError";
  }
};
function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(body);
}
function sendError(res, statusCode, message, details) {
  sendJson(res, statusCode, {
    ok: false,
    error: message,
    ...details !== void 0 ? { details } : {}
  });
}
function resolveBoundPort(req, getBoundPort) {
  const fromProvider = getBoundPort?.();
  if (typeof fromProvider === "number" && fromProvider > 0) {
    return fromProvider;
  }
  const localPort = req.socket?.localPort;
  return typeof localPort === "number" && localPort > 0 ? localPort : void 0;
}
function isHostAllowed(req, boundPort) {
  const rawHost = req.headers.host;
  if (!rawHost || Array.isArray(rawHost)) return false;
  const trimmed = rawHost.trim().toLowerCase();
  if (!trimmed || /[\s/@\\]/.test(trimmed)) return false;
  try {
    const parsed = new URL(`http://${trimmed}`);
    if (parsed.username || parsed.password || parsed.pathname !== "/" || parsed.search || parsed.hash) {
      return false;
    }
    if (!ALLOWED_LOCAL_HOSTS.has(parsed.hostname.toLowerCase())) {
      return false;
    }
    if (boundPort && boundPort > 0) {
      const effectivePort = parsed.port || "80";
      if (effectivePort !== String(boundPort)) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}
function isOriginAllowed(req, boundPort) {
  for (const headerName of ["origin", "referer"]) {
    const raw = req.headers[headerName];
    if (!raw) continue;
    if (Array.isArray(raw)) return false;
    const val = raw.trim();
    if (!val || val === "null") return false;
    try {
      const parsed = new URL(val);
      if (parsed.protocol !== "http:") return false;
      if (parsed.username || parsed.password) return false;
      if (!ALLOWED_LOCAL_HOSTS.has(parsed.hostname.toLowerCase())) {
        return false;
      }
      if (boundPort && boundPort > 0) {
        const effectivePort = parsed.port || "80";
        if (effectivePort !== String(boundPort)) {
          return false;
        }
      }
    } catch {
      return false;
    }
  }
  return true;
}
async function readJsonBody(req) {
  const rawContentType = req.headers["content-type"];
  const contentType = (Array.isArray(rawContentType) ? rawContentType[0] : rawContentType ?? "").toLowerCase();
  const mediaType = contentType.split(";")[0]?.trim() ?? "";
  if (mediaType !== "application/json") {
    throw new HttpError(415, "\u041E\u0436\u0438\u0434\u0430\u0435\u0442\u0441\u044F Content-Type: application/json");
  }
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error("\u041F\u0440\u0435\u0432\u044B\u0448\u0435\u043D \u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u044B\u0439 \u0440\u0430\u0437\u043C\u0435\u0440 \u0442\u0435\u043B\u0430 \u0437\u0430\u043F\u0440\u043E\u0441\u0430 (2 \u041C\u0411)"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      const text = Buffer.concat(chunks).toString("utf8").trim();
      if (!text) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(text);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          reject(new Error("\u041E\u0436\u0438\u0434\u0430\u0435\u0442\u0441\u044F JSON-\u043E\u0431\u044A\u0435\u043A\u0442"));
          return;
        }
        resolve(parsed);
      } catch {
        reject(new Error("\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0439 JSON \u0432 \u0442\u0435\u043B\u0435 \u0437\u0430\u043F\u0440\u043E\u0441\u0430"));
      }
    });
    req.on("error", (err) => {
      reject(err);
    });
  });
}
function getGitStatus(rootDir) {
  try {
    const inside = execFileSync("git", ["-C", rootDir, "rev-parse", "--is-inside-work-tree"], {
      encoding: "utf8",
      timeout: 3e3,
      stdio: ["ignore", "pipe", "ignore"]
    }).trim();
    if (inside !== "true") {
      return { isGitRepo: false, branch: "", files: [], clean: true };
    }
    let branch = "main";
    try {
      branch = execFileSync("git", ["-C", rootDir, "rev-parse", "--abbrev-ref", "HEAD"], {
        encoding: "utf8",
        timeout: 3e3,
        stdio: ["ignore", "pipe", "ignore"]
      }).trim() || "HEAD";
    } catch {
    }
    const rawStatus = execFileSync("git", ["-C", rootDir, "status", "--porcelain"], {
      encoding: "utf8",
      timeout: 4e3,
      stdio: ["ignore", "pipe", "ignore"]
    });
    const files = rawStatus.split(/\r?\n/).filter((line) => line.length >= 4).map((line) => ({
      status: line.slice(0, 2).trim() || "?",
      path: line.slice(3).trim()
    }));
    return {
      isGitRepo: true,
      branch,
      files,
      clean: files.length === 0
    };
  } catch {
    return { isGitRepo: false, branch: "", files: [], clean: true };
  }
}
function withMergedProjects(rootDir, baseIndex) {
  const projects = loadAllProjects(rootDir);
  return {
    ...baseIndex,
    projects,
    counts: {
      ...baseIndex.counts,
      projects: projects.length
    }
  };
}
function loadMergedUiIndex(rootDir) {
  const writable = fs6.existsSync(path6.join(rootDir, "knowledge"));
  const rawIndex = writable ? loadKnowledge(rootDir, { strict: false }).index : loadIndexFromDiskOrDist(rootDir);
  return {
    writable,
    index: withMergedProjects(rootDir, rawIndex)
  };
}
function createUiRequestHandler(rootDir, getBoundPort, options = {}) {
  const agentationEnabled = Boolean(options.agentation) || process.env.KOCKERS_CRAFT_AGENTATION === "1";
  const agentationBundlePath = path6.join(rootDir, ".tmp", "agentation-overlay.js");
  return async (req, res) => {
    const boundPort = resolveBoundPort(req, getBoundPort);
    if (!isHostAllowed(req, boundPort)) {
      sendError(res, 403, "\u0417\u0430\u043F\u0440\u043E\u0441 \u043E\u0442\u043A\u043B\u043E\u043D\u0451\u043D: \u043D\u0435\u0440\u0430\u0437\u0440\u0435\u0448\u0451\u043D\u043D\u044B\u0439 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043E\u043A Host");
      return;
    }
    const method = (req.method ?? "GET").toUpperCase();
    const parsedUrl = new URL(req.url ?? "/", "http://127.0.0.1");
    const pathname = parsedUrl.pathname;
    if (method === "POST" || method === "PUT" || method === "DELETE" || method === "PATCH") {
      if (!isOriginAllowed(req, boundPort)) {
        sendError(res, 403, "\u0417\u0430\u043F\u0440\u043E\u0441 \u043E\u0442\u043A\u043B\u043E\u043D\u0451\u043D: \u043D\u0435\u0440\u0430\u0437\u0440\u0435\u0448\u0451\u043D\u043D\u044B\u0439 Origin/Referer");
        return;
      }
    }
    try {
      if (method === "GET" && (pathname === "/" || pathname === "/index.html")) {
        const htmlPath = path6.join(rootDir, "dist", "app.html");
        if (!fs6.existsSync(htmlPath)) {
          res.writeHead(503, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
          res.end(
            '<!doctype html><meta charset="utf-8"><title>Kockers Craft</title><body><h1>UI \u043D\u0435 \u0441\u043E\u0431\u0440\u0430\u043D</h1><p>\u0417\u0430\u043F\u0443\u0441\u0442\u0438 <code>pnpm run build:ui</code> \u0432 \u043A\u043E\u0440\u043D\u0435 \u0440\u0435\u043F\u043E\u0437\u0438\u0442\u043E\u0440\u0438\u044F.</p></body>'
          );
          return;
        }
        let html = fs6.readFileSync(htmlPath, "utf8");
        if (agentationEnabled && fs6.existsSync(agentationBundlePath)) {
          html = html.replace(
            "</body>",
            '<script src="/__dev/agentation.js"></script></body>'
          );
        }
        res.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store"
        });
        res.end(html);
        return;
      }
      if (method === "GET" && pathname === "/__dev/agentation.js") {
        if (!agentationEnabled || !fs6.existsSync(agentationBundlePath)) {
          sendError(res, 404, "Agentation dev-\u043E\u0432\u0435\u0440\u043B\u0435\u0439 \u043E\u0442\u043A\u043B\u044E\u0447\u0451\u043D");
          return;
        }
        res.writeHead(200, {
          "Content-Type": "application/javascript; charset=utf-8",
          "Cache-Control": "no-store"
        });
        res.end(fs6.readFileSync(agentationBundlePath));
        return;
      }
      if (method === "GET" && pathname.startsWith("/fonts/")) {
        const fontName = decodeURIComponent(pathname.slice("/fonts/".length));
        if (!SAFE_FONT_NAME_RE.test(fontName)) {
          sendError(res, 400, "\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u043E\u0435 \u0438\u043C\u044F \u0448\u0440\u0438\u0444\u0442\u0430");
          return;
        }
        const fontPath = path6.join(rootDir, "assets", "fonts", fontName);
        if (!fs6.existsSync(fontPath)) {
          sendError(res, 404, "\u0428\u0440\u0438\u0444\u0442 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D");
          return;
        }
        const buf = fs6.readFileSync(fontPath);
        res.writeHead(200, {
          "Content-Type": "font/woff2",
          "Cache-Control": "public, max-age=86400"
        });
        res.end(buf);
        return;
      }
      if (method === "GET" && pathname === "/assets/logo.svg") {
        const logoPath = path6.join(rootDir, "assets", "logo.svg");
        if (!fs6.existsSync(logoPath)) {
          sendError(res, 404, "\u041B\u043E\u0433\u043E\u0442\u0438\u043F \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D");
          return;
        }
        res.writeHead(200, {
          "Content-Type": "image/svg+xml; charset=utf-8",
          "Cache-Control": "public, max-age=3600"
        });
        res.end(fs6.readFileSync(logoPath));
        return;
      }
      if (method === "GET" && pathname === "/api/data") {
        const { writable, index } = loadMergedUiIndex(rootDir);
        sendJson(res, 200, {
          ...index,
          localProjectsHint: LOCAL_PROJECTS_HINT,
          mode: "local",
          writable,
          repoName: path6.basename(rootDir)
        });
        return;
      }
      if ((method === "POST" || method === "PUT") && pathname === "/api/entries") {
        const body = await readJsonBody(req);
        const result = upsertEntry(rootDir, body);
        sendJson(res, 200, {
          ok: true,
          filePath: result.filePath,
          entry: result.entry,
          index: withMergedProjects(rootDir, result.index)
        });
        return;
      }
      if (method === "DELETE" && pathname === "/api/entries") {
        const id = parsedUrl.searchParams.get("id") ?? "";
        if (!id.trim()) {
          sendError(res, 400, "\u041F\u0435\u0440\u0435\u0434\u0430\u0439 \u043F\u0430\u0440\u0430\u043C\u0435\u0442\u0440 ?id=...");
          return;
        }
        const result = deleteEntry(rootDir, id);
        sendJson(res, 200, {
          ok: true,
          deletedFile: result.deletedFile,
          index: withMergedProjects(rootDir, result.index)
        });
        return;
      }
      if (method === "POST" && pathname === "/api/styles") {
        const body = await readJsonBody(req);
        const result = upsertStyle(rootDir, body);
        sendJson(res, 200, {
          ok: true,
          dirPath: result.dirPath,
          style: result.style,
          index: withMergedProjects(rootDir, result.index)
        });
        return;
      }
      if (method === "GET" && pathname === "/api/projects") {
        sendJson(res, 200, {
          projects: loadAllProjects(rootDir),
          localProjectsHint: LOCAL_PROJECTS_HINT
        });
        return;
      }
      if (method === "POST" && pathname === "/api/projects") {
        const body = await readJsonBody(req);
        const result = upsertProject(rootDir, body);
        const index = result.index ? withMergedProjects(rootDir, result.index) : loadMergedUiIndex(rootDir).index;
        sendJson(res, 200, {
          ok: true,
          project: result.project,
          projects: result.projects,
          index
        });
        return;
      }
      if (method === "DELETE" && pathname === "/api/projects") {
        const id = parsedUrl.searchParams.get("id") ?? "";
        const scope = parsedUrl.searchParams.get("scope") ?? "";
        if (!id.trim()) {
          sendError(res, 400, "\u041F\u0435\u0440\u0435\u0434\u0430\u0439 \u043F\u0430\u0440\u0430\u043C\u0435\u0442\u0440 ?id=...");
          return;
        }
        if (scope !== "org" && scope !== "local") {
          sendError(res, 400, "\u041F\u0435\u0440\u0435\u0434\u0430\u0439 \u043F\u0430\u0440\u0430\u043C\u0435\u0442\u0440 ?scope=org \u0438\u043B\u0438 ?scope=local");
          return;
        }
        const result = deleteProject(rootDir, id, scope);
        const index = result.index ? withMergedProjects(rootDir, result.index) : loadMergedUiIndex(rootDir).index;
        sendJson(res, 200, {
          ok: true,
          projects: result.projects,
          index
        });
        return;
      }
      if (method === "POST" && pathname === "/api/check") {
        const body = await readJsonBody(req);
        const issues = [];
        let filesChecked = 0;
        if (typeof body.commitMessage === "string" && body.commitMessage.trim()) {
          filesChecked += 1;
          issues.push(...checkCommitMessage(body.commitMessage));
        }
        if (typeof body.content === "string") {
          filesChecked += 1;
          const filePath = typeof body.filePath === "string" ? body.filePath : void 0;
          issues.push(...checkContent(body.content, filePath));
        }
        if (filesChecked === 0) {
          sendError(res, 400, "\u041F\u0435\u0440\u0435\u0434\u0430\u0439 content \u0438\u043B\u0438 commitMessage \u0434\u043B\u044F \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u0438");
          return;
        }
        sendJson(res, 200, summarizeIssues(filesChecked, issues));
        return;
      }
      if (method === "GET" && pathname === "/api/git/status") {
        sendJson(res, 200, getGitStatus(rootDir));
        return;
      }
      if (method === "POST" && pathname === "/api/git/commit") {
        const body = await readJsonBody(req);
        const message = typeof body.message === "string" ? body.message.trim() : "";
        if (!message) {
          sendError(res, 400, "\u0421\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0435 \u043A\u043E\u043C\u043C\u0438\u0442\u0430 \u043D\u0435 \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043F\u0443\u0441\u0442\u044B\u043C");
          return;
        }
        const commitIssues = checkCommitMessage(message);
        if (commitIssues.some((i) => i.severity === "error")) {
          sendError(
            res,
            400,
            commitIssues.map((i) => i.message).join("; "),
            commitIssues
          );
          return;
        }
        const stageTargets = [];
        if (fs6.existsSync(path6.join(rootDir, "knowledge"))) {
          stageTargets.push("knowledge");
        }
        if (fs6.existsSync(path6.join(rootDir, "dist", "index.json"))) {
          stageTargets.push("dist/index.json");
        }
        if (stageTargets.length === 0) {
          sendError(res, 400, "\u0412 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0435 \u043D\u0435\u0442 knowledge/ \u0438\u043B\u0438 dist/index.json \u0434\u043B\u044F \u043A\u043E\u043C\u043C\u0438\u0442\u0430");
          return;
        }
        execFileSync("git", ["-C", rootDir, "add", "--", ...stageTargets], {
          encoding: "utf8",
          timeout: 5e3,
          stdio: ["ignore", "pipe", "pipe"]
        });
        const staged = execFileSync(
          "git",
          ["-C", rootDir, "diff", "--cached", "--name-only", "--", ...stageTargets],
          {
            encoding: "utf8",
            timeout: 4e3,
            stdio: ["ignore", "pipe", "pipe"]
          }
        ).trim();
        if (!staged) {
          sendError(res, 400, "\u0412 knowledge/ \u0438 dist/index.json \u043D\u0435\u0442 \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u0439 \u0434\u043B\u044F \u043A\u043E\u043C\u043C\u0438\u0442\u0430");
          return;
        }
        execFileSync(
          "git",
          ["-C", rootDir, "commit", "-m", message, "--", ...stageTargets],
          {
            encoding: "utf8",
            timeout: 5e3,
            stdio: ["ignore", "pipe", "pipe"]
          }
        );
        const hash = execFileSync("git", ["-C", rootDir, "rev-parse", "--short", "HEAD"], {
          encoding: "utf8",
          timeout: 3e3,
          stdio: ["ignore", "pipe", "ignore"]
        }).trim();
        sendJson(res, 200, {
          ok: true,
          commit: hash,
          message,
          files: staged.split(/\r?\n/).filter(Boolean),
          git: getGitStatus(rootDir)
        });
        return;
      }
      sendError(res, 404, `\u041C\u0430\u0440\u0448\u0440\u0443\u0442 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D: ${method} ${pathname}`);
    } catch (err) {
      if (err instanceof HttpError) {
        sendError(res, err.statusCode, err.message);
        return;
      }
      if (err instanceof KnowledgeValidationError) {
        sendError(res, 400, err.message, err.issues);
        return;
      }
      const message = err instanceof Error ? err.message : String(err);
      sendError(res, 400, message);
    }
  };
}
function listenWithFallback(server, requestedPort, strictPort) {
  const maxAttempts = strictPort ? 1 : 25;
  return new Promise((resolve, reject) => {
    let attempt = 0;
    const tryPort = (port) => {
      const onError = (err) => {
        server.off("listening", onListening);
        if (err.code === "EADDRINUSE" && attempt + 1 < maxAttempts) {
          attempt += 1;
          tryPort(port + 1);
          return;
        }
        reject(err);
      };
      const onListening = () => {
        server.off("error", onError);
        const addr = server.address();
        const boundPort = typeof addr === "object" && addr ? addr.port : port;
        resolve(boundPort);
      };
      server.once("error", onError);
      server.once("listening", onListening);
      server.listen(port, "127.0.0.1");
    };
    tryPort(requestedPort);
  });
}
async function startUiServer(options = {}) {
  const rootDir = resolveRootDir(options.rootDir);
  const requestedPort = options.port ?? DEFAULT_PORT;
  let boundPort = 0;
  const server = http.createServer(
    createUiRequestHandler(rootDir, () => boundPort, {
      agentation: options.agentation
    })
  );
  boundPort = await listenWithFallback(
    server,
    requestedPort,
    Boolean(options.strictPort)
  );
  const url = `http://127.0.0.1:${boundPort}`;
  return {
    server,
    port: boundPort,
    url,
    rootDir,
    close: () => new Promise((resolve, reject) => {
      server.close((err) => err ? reject(err) : resolve());
    })
  };
}
function isExecutedDirectly() {
  const entry = process.argv[1];
  if (!entry) return false;
  if (!/^ui-server\.(?:ts|js|mjs)$/i.test(path6.basename(entry))) return false;
  try {
    return fs6.realpathSync(entry) === fs6.realpathSync(fileURLToPath2(import.meta.url));
  } catch {
    return path6.resolve(entry) === path6.resolve(fileURLToPath2(import.meta.url));
  }
}
if (isExecutedDirectly()) {
  const portArgIdx = process.argv.indexOf("--port");
  const parsedPort = portArgIdx !== -1 && process.argv[portArgIdx + 1] ? Number.parseInt(process.argv[portArgIdx + 1], 10) : DEFAULT_PORT;
  const port = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : DEFAULT_PORT;
  startUiServer({ port }).then((started) => {
    process.stdout.write(`Kockers Craft UI \u0437\u0430\u043F\u0443\u0449\u0435\u043D: ${started.url}
`);
  }).catch((err) => {
    process.stderr.write(
      `[kockers-craft] \u043E\u0448\u0438\u0431\u043A\u0430 \u0437\u0430\u043F\u0443\u0441\u043A\u0430 UI-\u0441\u0435\u0440\u0432\u0435\u0440\u0430: ${err instanceof Error ? err.message : String(err)}
`
    );
    process.exit(1);
  });
}

// src/cli.ts
function parseArgs(argv) {
  const positionals = [];
  const flags = {};
  const booleanFlags = /* @__PURE__ */ new Set(["json", "help", "h", "version", "v", "install", "dry-run", "agentation", "no-open", "icons", "force"]);
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--") {
      positionals.push(...argv.slice(i + 1));
      break;
    }
    if (token.startsWith("--")) {
      const eqIdx = token.indexOf("=");
      if (eqIdx !== -1) {
        const key = token.slice(2, eqIdx);
        const val = token.slice(eqIdx + 1);
        flags[key] = val;
      } else {
        const key = token.slice(2);
        const next = argv[i + 1];
        if (!booleanFlags.has(key) && next !== void 0 && !next.startsWith("--")) {
          flags[key] = next;
          i += 1;
        } else {
          flags[key] = true;
        }
      }
      continue;
    }
    if (token === "-h") {
      flags.help = true;
      continue;
    }
    if (token === "-v") {
      flags.version = true;
      continue;
    }
    positionals.push(token);
  }
  return { positionals, flags };
}
function getStringFlag(flags, ...names) {
  for (const name of names) {
    const val = flags[name];
    if (typeof val === "string" && val.trim()) {
      return val.trim();
    }
  }
  return void 0;
}
function printJson(payload) {
  process.stdout.write(`${JSON.stringify(payload, null, 2)}
`);
}
function printHelp() {
  const lines = [
    "Kockers Craft CLI (craft)",
    "",
    "\u041A\u043E\u043C\u0430\u043D\u0434\u044B:",
    "  craft search <\u0437\u0430\u043F\u0440\u043E\u0441> [--kind ...] [--platform ...] [--domain ...] [--severity ...] [--tag ...] [--limit N] [--json]",
    "  craft get <id...> [--json]",
    "  craft brief --platform <p1,p2> [--task new-app|redesign|feature|bugfix|audit|copy] [--style <id>] [--project <id>] [--cwd <dir>] [--topics sqlite] [--json]",
    "  craft style list | show <id> [--json]",
    "  craft projects list [--scope org|local] [--json]",
    "  craft projects resolve [--cwd <dir>] [--id <id>] [--file <path>] [--json]",
    '  craft projects set --id <id> --name <name> --scope org|local --mode preserve|audit-only|adopt-style|extract-style|redesign --status approved|in-progress|needs-cleanup|frozen [--style <id>] [--platforms <p1,p2>] [--repo <owner/repo>] [--dir <name>] [--path <prefix>] [--ignore <r1,r2>] [--notes "..."] [--json]',
    "  craft projects remove --id <id> --scope org|local [--json]",
    "  craft init --style <id> --stack html|react [--dir ./src/kockers] [--accent amber|sand|cobalt|gold] [--icons] [--force] [--json]",
    "  craft component list --style <id> [--json]",
    "  craft component add <\u0438\u043C\u0435\u043D\u0430...> --style <id> [--stack react|html] [--dir ./src/components/ui] [--force] [--json]",
    '  craft check <files...> [--commit-msg "..."] [--json]',
    '  craft add --id ... --title ... --kind ... --domain ... --platforms ... --severity ... --summary ... [--body "..."] [--json]',
    "  craft validate [--json]",
    "  craft ui [--port 4177]",
    "  craft sync-adapters [--dry-run] [--json]"
  ];
  process.stdout.write(`${lines.join("\n")}
`);
}
async function run() {
  const rootDir = resolveRootDir();
  const rawArgs = process.argv.slice(2);
  const { positionals, flags } = parseArgs(rawArgs);
  const asJson = Boolean(flags.json);
  if (flags.version) {
    const idx = loadIndexFromDiskOrDist(rootDir);
    if (asJson) printJson({ version: idx.version });
    else process.stdout.write(`${idx.version}
`);
    return;
  }
  const command = positionals[0];
  if (!command || flags.help) {
    printHelp();
    return;
  }
  if (command === "search") {
    const query = positionals.slice(1).join(" ").trim() || getStringFlag(flags, "query") || "";
    const limitStr = getStringFlag(flags, "limit");
    const limit = limitStr ? Number.parseInt(limitStr, 10) : void 0;
    const index = loadIndexFromDiskOrDist(rootDir);
    const hits = searchEntries(index, {
      query: query || void 0,
      kind: getStringFlag(flags, "kind"),
      domain: getStringFlag(flags, "domain"),
      platform: getStringFlag(flags, "platform"),
      severity: getStringFlag(flags, "severity"),
      tag: getStringFlag(flags, "tag"),
      limit: Number.isFinite(limit) ? limit : void 0
    });
    if (asJson) {
      printJson({ totalHits: hits.length, hits });
      return;
    }
    if (hits.length === 0) {
      process.stdout.write("\u041D\u0438\u0447\u0435\u0433\u043E \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u043E.\n");
      return;
    }
    for (const hit of hits) {
      process.stdout.write(
        `[${hit.entry.severity}] ${hit.entry.id} (${hit.score}) \u2014 ${hit.entry.title}
  ${hit.entry.summary}
`
      );
    }
    return;
  }
  if (command === "get") {
    const ids = positionals.slice(1);
    if (ids.length === 0) {
      throw new Error("\u0423\u043A\u0430\u0436\u0438 \u0445\u043E\u0442\u044F \u0431\u044B \u043E\u0434\u0438\u043D id: craft get <id>");
    }
    const index = loadIndexFromDiskOrDist(rootDir);
    const byId = new Map(index.entries.map((e) => [e.id, e]));
    const entries = [];
    const missing = [];
    for (const id of ids) {
      const found = byId.get(id);
      if (found) entries.push(found);
      else missing.push(id);
    }
    if (asJson) {
      printJson({ entries, missing });
      if (missing.length > 0 && entries.length === 0) process.exitCode = 1;
      return;
    }
    for (const entry of entries) {
      process.stdout.write(
        `# ${entry.title}
id: ${entry.id} | ${entry.kind} | ${entry.domain} | ${entry.severity}
platforms: ${entry.platforms.join(", ")}
tags: ${entry.tags.join(", ")}

${entry.summary}

${entry.body}

`
      );
    }
    if (missing.length > 0) {
      process.stderr.write(`\u041D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u044B: ${missing.join(", ")}
`);
      process.exitCode = 1;
    }
    return;
  }
  if (command === "brief") {
    const rawPlat = getStringFlag(flags, "platform", "platforms") ?? "all";
    const platforms = rawPlat.split(",").map((s) => s.trim()).filter(Boolean);
    const taskType = getStringFlag(flags, "task", "task-type", "taskType") ?? "feature";
    const styleId = getStringFlag(flags, "style", "styleId");
    const projectId = getStringFlag(flags, "project");
    const cwd = getStringFlag(flags, "cwd");
    const resolvedProject = projectId || cwd ? resolveProject(rootDir, { projectId, cwd }) : null;
    const index = loadIndexFromDiskOrDist(rootDir);
    const brief = buildBrief(index, {
      platforms,
      taskType,
      styleId,
      project: projectId,
      cwd,
      topics: getStringFlag(flags, "topics")?.split(","),
      resolvedProject
    });
    if (asJson) {
      printJson(brief);
      return;
    }
    process.stdout.write(`${brief.markdown}
`);
    return;
  }
  if (command === "style" || command === "styles") {
    const sub = positionals[1] ?? "list";
    const index = loadIndexFromDiskOrDist(rootDir);
    if (sub === "list") {
      if (asJson) {
        printJson({ styles: index.styles });
        return;
      }
      if (index.styles.length === 0) {
        process.stdout.write("\u041F\u043E\u0434\u0441\u0442\u0438\u043B\u0438 \u0434\u0438\u0437\u0430\u0439\u043D\u0430 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u044B.\n");
        return;
      }
      for (const s of index.styles) {
        process.stdout.write(
          `- ${s.id} (\xAB${s.name}\xBB, ${s.status}): ${s.tagline}
  \u041F\u043E\u0434\u0445\u043E\u0434\u0438\u0442: ${s.bestFor.join("; ")}
`
        );
      }
      return;
    }
    if (sub === "show") {
      const styleId = positionals[2] ?? getStringFlag(flags, "id");
      if (!styleId) {
        throw new Error("\u0423\u043A\u0430\u0436\u0438 id \u0441\u0442\u0438\u043B\u044F: craft style show <id>");
      }
      const style = index.styles.find((s) => s.id.toLowerCase() === styleId.toLowerCase());
      if (!style) {
        const available = index.styles.map((s) => s.id).join(", ");
        throw new Error(`\u0421\u0442\u0438\u043B\u044C "${styleId}" \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D (\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u044B: ${available || "\u043D\u0435\u0442"})`);
      }
      if (asJson) {
        printJson({ style });
        return;
      }
      process.stdout.write(
        `# ${style.name} (${style.id})
${style.tagline}

${style.guide}

## CSS-\u0442\u043E\u043A\u0435\u043D\u044B
${style.tokensCss}
`
      );
      return;
    }
    throw new Error(`\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u0430\u044F \u043F\u043E\u0434\u043A\u043E\u043C\u0430\u043D\u0434\u0430 style: ${sub} (\u0438\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0439 list \u0438\u043B\u0438 show <id>)`);
  }
  if (command === "projects" || command === "project") {
    const sub = positionals[1] ?? "list";
    if (sub === "list") {
      const scopeFlag = getStringFlag(flags, "scope");
      let projects = loadAllProjects(rootDir);
      if (scopeFlag) {
        if (scopeFlag !== "org" && scopeFlag !== "local") {
          throw new Error(`\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u044B\u0439 scope "${scopeFlag}" (\u0438\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0439 org \u0438\u043B\u0438 local)`);
        }
        projects = projects.filter((p) => p.scope === scopeFlag);
      }
      if (asJson) {
        printJson({ projects, localProjectsHint: LOCAL_PROJECTS_HINT });
        return;
      }
      if (projects.length === 0) {
        process.stdout.write("\u041F\u0440\u043E\u0435\u043A\u0442\u044B \u0432 \u0440\u0435\u0435\u0441\u0442\u0440\u0435 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u044B.\n");
        return;
      }
      for (const p of projects) {
        process.stdout.write(
          `[${p.scope}] ${p.id} \u2014 ${p.name} | mode: ${p.designMode} | status: ${p.designStatus}${p.styleId ? ` | style: ${p.styleId}` : ""}
`
        );
      }
      return;
    }
    if (sub === "resolve") {
      const id = getStringFlag(flags, "id");
      const filePath = getStringFlag(flags, "file", "filePath", "file-path");
      const cwd = getStringFlag(flags, "cwd") ?? (!id && !filePath ? process.cwd() : void 0);
      const project = resolveProject(rootDir, { projectId: id, cwd, filePath });
      if (asJson) {
        printJson({ found: Boolean(project), project });
        return;
      }
      if (!project) {
        process.stdout.write(
          "\u041F\u0440\u043E\u0435\u043A\u0442 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D \u0432 \u0440\u0435\u0435\u0441\u0442\u0440\u0435. \u0421\u043E\u0445\u0440\u0430\u043D\u0438 \u0440\u0435\u0436\u0438\u043C \u0447\u0435\u0440\u0435\u0437: craft projects set ...\n"
        );
        return;
      }
      process.stdout.write(
        `${project.id} (${project.name})
  scope: ${project.scope} | mode: ${project.designMode} | status: ${project.designStatus}${project.styleId ? ` | style: ${project.styleId}` : ""}
  platforms: ${project.platforms.join(", ")}
${project.notes ? `  notes: ${project.notes}
` : ""}`
      );
      return;
    }
    if (sub === "set") {
      const id = getStringFlag(flags, "id") ?? "";
      const name = getStringFlag(flags, "name") ?? "";
      const scope = getStringFlag(flags, "scope") ?? "";
      const designMode = getStringFlag(flags, "mode", "design-mode", "designMode") ?? "";
      const designStatus = getStringFlag(flags, "status", "design-status", "designStatus") ?? "";
      const styleId = getStringFlag(flags, "style", "style-id", "styleId");
      const platformsRaw = getStringFlag(flags, "platforms", "platform") ?? "all";
      const repo = getStringFlag(flags, "repo");
      const dirName = getStringFlag(flags, "dir", "dir-name", "dirName");
      const pathPrefix = getStringFlag(flags, "path", "path-prefix", "pathPrefix");
      const ignoreRaw = getStringFlag(flags, "ignore", "ignore-rules", "ignoreRules");
      const notes = getStringFlag(flags, "notes");
      const res = upsertProject(rootDir, {
        id,
        name,
        scope,
        designMode,
        designStatus,
        ...styleId ? { styleId } : {},
        platforms: platformsRaw.split(",").map((p) => p.trim()).filter(Boolean),
        match: {
          ...repo ? { repo } : {},
          ...dirName ? { dirName } : {},
          ...pathPrefix ? { pathPrefix } : {}
        },
        ...ignoreRaw ? {
          ignoreRules: ignoreRaw.split(",").map((r) => r.trim()).filter(Boolean)
        } : {},
        ...notes ? { notes } : {}
      });
      if (asJson) {
        printJson(res);
      } else {
        process.stdout.write(
          `\u041F\u0440\u043E\u0435\u043A\u0442 ${res.project.id} (${res.scope}) \u0441\u043E\u0445\u0440\u0430\u043D\u0451\u043D: ${res.filePath}
`
        );
      }
      return;
    }
    if (sub === "remove") {
      const id = getStringFlag(flags, "id") ?? positionals[2] ?? "";
      const scope = getStringFlag(flags, "scope") ?? "";
      const res = deleteProject(rootDir, id, scope);
      if (asJson) {
        printJson(res);
      } else {
        process.stdout.write(`\u041F\u0440\u043E\u0435\u043A\u0442 ${res.deletedId} \u0443\u0434\u0430\u043B\u0451\u043D \u0438\u0437 \u0441\u043B\u043E\u044F ${res.scope}.
`);
      }
      return;
    }
    throw new Error(
      `\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u0430\u044F \u043F\u043E\u0434\u043A\u043E\u043C\u0430\u043D\u0434\u0430 projects: ${sub} (\u0438\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0439 list, resolve, set \u0438\u043B\u0438 remove)`
    );
  }
  if (command === "init" || command === "component" || command === "components") {
    const style = getStringFlag(flags, "style") ?? "kockers-soft-minimal";
    const stackRaw = getStringFlag(flags, "stack") ?? (command === "init" ? void 0 : "react");
    if (stackRaw !== "html" && stackRaw !== "react") {
      throw new Error("\u0423\u043A\u0430\u0436\u0438 --stack html \u0438\u043B\u0438 --stack react.");
    }
    const stack = stackRaw;
    const cwd = process.cwd();
    const dir = getStringFlag(flags, "dir");
    const force = Boolean(flags.force);
    const printFiles = (files) => {
      for (const f of files) {
        const note = f.status === "skipped" ? " (\u0443\u0436\u0435 \u0435\u0441\u0442\u044C, \u043F\u0440\u043E\u043F\u0443\u0449\u0435\u043D; --force \u043F\u0435\u0440\u0435\u0437\u0430\u043F\u0438\u0448\u0435\u0442)" : "";
        process.stdout.write(`  ${f.status === "written" ? "+" : "="} ${f.path}${note}
`);
      }
    };
    if (command === "init") {
      const res = initKit(rootDir, { style, stack, cwd, dir, accent: getStringFlag(flags, "accent"), icons: Boolean(flags.icons), force });
      if (asJson) {
        printJson(res);
        return;
      }
      process.stdout.write(`\u041D\u0430\u0431\u043E\u0440 \u0441\u0442\u0438\u043B\u044F ${res.style} \u0441\u043A\u043E\u043F\u0438\u0440\u043E\u0432\u0430\u043D \u0432 ${res.dir}:
`);
      printFiles(res.files);
      process.stdout.write(`
\u041F\u043E\u0434\u043A\u043B\u044E\u0447\u0438 \u0432 ${stack === "react" ? "\u0442\u043E\u0447\u043A\u0435 \u0432\u0445\u043E\u0434\u0430 \u043F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u044F" : "<head>"}:
${res.imports.map((l) => `  ${l}`).join("\n")}
`);
      process.stdout.write(`
\u0421 Tailwind v4 \u2014 \u0432 \u0433\u043B\u0430\u0432\u043D\u043E\u043C CSS:
${res.tailwind.map((l) => `  ${l}`).join("\n")}
`);
      return;
    }
    const sub = positionals[1] ?? "list";
    if (sub === "list") {
      const list = listKitComponents(rootDir, style);
      if (asJson) {
        printJson({ style, components: list });
        return;
      }
      for (const c of list) {
        const peers = c.peerDependencies.length ? ` \xB7 ${c.peerDependencies.join(", ")}` : "";
        process.stdout.write(`- ${c.name.padEnd(14)} ${c.stacks.join("/")}${peers}
`);
      }
      return;
    }
    if (sub === "add") {
      const res = addKitComponents(rootDir, { style, stack, names: positionals.slice(2), cwd, dir, force });
      if (asJson) {
        printJson(res);
        return;
      }
      process.stdout.write(`\u041A\u043E\u043C\u043F\u043E\u043D\u0435\u043D\u0442\u044B (${res.components.join(", ")}) \u0434\u043E\u0431\u0430\u0432\u043B\u0435\u043D\u044B \u0432 ${res.dir}:
`);
      printFiles(res.files);
      if (res.peerDependencies.length) {
        process.stdout.write(`
\u041D\u0443\u0436\u043D\u044B \u0437\u0430\u0432\u0438\u0441\u0438\u043C\u043E\u0441\u0442\u0438: pnpm add ${res.peerDependencies.join(" ")}
`);
      }
      for (const u of res.usage) {
        process.stdout.write(`
${u.name}:
${u.usage.split("\n").map((l) => `  ${l}`).join("\n")}
`);
      }
      return;
    }
    throw new Error(`\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u0430\u044F \u043F\u043E\u0434\u043A\u043E\u043C\u0430\u043D\u0434\u0430 "${sub}" (\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u044B: list, add).`);
  }
  if (command === "check") {
    const targets = positionals.slice(1);
    const commitMsg = getStringFlag(flags, "commit-msg", "commitMsg");
    const issues = [];
    let filesChecked = 0;
    if (commitMsg) {
      filesChecked += 1;
      issues.push(...checkCommitMessage(commitMsg));
    }
    const fileTargets = targets.filter((t) => t !== "-");
    if (targets.includes("-")) {
      const stdinText = fs7.readFileSync(0, "utf8");
      filesChecked += 1;
      issues.push(...checkContent(stdinText));
    }
    if (fileTargets.length > 0) {
      const res = checkFiles(fileTargets);
      filesChecked += res.filesChecked;
      issues.push(...res.issues);
    }
    if (filesChecked === 0) {
      throw new Error('\u0423\u043A\u0430\u0436\u0438 \u0444\u0430\u0439\u043B\u044B/\u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0438 \u0438\u043B\u0438 --commit-msg "..." \u0434\u043B\u044F \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u0438');
    }
    const result = summarizeIssues(filesChecked, issues);
    if (asJson) {
      printJson(result);
    } else if (result.issues.length === 0) {
      process.stdout.write(`\u041F\u0440\u043E\u0432\u0435\u0440\u0435\u043D\u043E (${result.filesChecked}): \u0437\u0430\u043C\u0435\u0447\u0430\u043D\u0438\u0439 \u043D\u0435\u0442.
`);
    } else {
      for (const issue of result.issues) {
        process.stdout.write(
          `[${issue.severity}] ${issue.file}:${issue.line} (${issue.ruleId} -> ${issue.entryId})
  ${issue.message}
  \u0421\u043E\u0432\u0435\u0442: ${issue.suggestion}
`
        );
      }
      process.stdout.write(
        `
\u0418\u0442\u043E\u0433\u043E: \u043E\u0448\u0438\u0431\u043E\u043A ${result.summary.errors}, \u043F\u0440\u0435\u0434\u0443\u043F\u0440\u0435\u0436\u0434\u0435\u043D\u0438\u0439 ${result.summary.warnings}, \u0437\u0430\u043C\u0435\u0442\u043E\u043A ${result.summary.infos}.
`
      );
    }
    if (result.summary.errors > 0) {
      process.exitCode = 1;
    }
    return;
  }
  if (command === "add") {
    const id = getStringFlag(flags, "id") ?? "";
    const title = getStringFlag(flags, "title") ?? "";
    const kind = getStringFlag(flags, "kind");
    const domain = getStringFlag(flags, "domain");
    const platformsRaw = getStringFlag(flags, "platforms", "platform") ?? "all";
    const severity = getStringFlag(flags, "severity") ?? "medium";
    const summary = getStringFlag(flags, "summary") ?? "";
    const bodyArg = getStringFlag(flags, "body");
    const tagsRaw = getStringFlag(flags, "tags") ?? "";
    const body = bodyArg ?? `## \u0421\u0443\u0442\u044C

${summary}

## \u0420\u0435\u0448\u0435\u043D\u0438\u0435

\u0417\u0430\u043F\u043E\u043B\u043D\u0438 \u043F\u0440\u0430\u043A\u0442\u0438\u0447\u0435\u0441\u043A\u0438\u0435 \u0448\u0430\u0433\u0438.
`;
    const result = upsertEntry(rootDir, {
      id,
      title,
      kind,
      domain,
      platforms: platformsRaw.split(",").map((p) => p.trim()).filter(Boolean),
      severity,
      tags: tagsRaw.split(",").map((t) => t.trim()).filter(Boolean),
      summary,
      body,
      demoId: getStringFlag(flags, "demo-id", "demoId"),
      ruleId: getStringFlag(flags, "rule-id", "ruleId"),
      source: getStringFlag(flags, "source"),
      avoid: getStringFlag(flags, "avoid"),
      instead: getStringFlag(flags, "instead")
    });
    if (asJson) {
      printJson(result);
    } else {
      process.stdout.write(
        `\u041A\u0430\u0440\u0442\u043E\u0447\u043A\u0430 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0430: ${result.filePath} (\u0432\u0441\u0435\u0433\u043E \u0432 \u0431\u0430\u0437\u0435: ${result.index.counts.total})
`
      );
    }
    return;
  }
  if (command === "validate") {
    const res = loadKnowledge(rootDir, { strict: false });
    if (asJson) {
      printJson({
        valid: res.errors.length === 0,
        counts: res.index.counts,
        errors: res.errors,
        warnings: res.warnings
      });
    } else {
      for (const w of res.warnings) {
        process.stdout.write(`[warning] ${w.file}: ${w.message}
`);
      }
      if (res.errors.length === 0) {
        process.stdout.write(
          `\u0411\u0430\u0437\u0430 \u0437\u043D\u0430\u043D\u0438\u0439 \u0432\u0430\u043B\u0438\u0434\u043D\u0430: ${res.index.counts.total} \u043A\u0430\u0440\u0442\u043E\u0447\u0435\u043A, ${res.index.counts.styles} \u0441\u0442\u0438\u043B\u0435\u0439, ${res.index.counts.projects ?? 0} \u043F\u0440\u043E\u0435\u043A\u0442\u043E\u0432.
`
        );
      } else {
        for (const err of res.errors) {
          process.stderr.write(`[error] ${err.file}: ${err.message}
`);
        }
        process.stderr.write(`\u041D\u0430\u0439\u0434\u0435\u043D\u043E \u043E\u0448\u0438\u0431\u043E\u043A \u0432\u0430\u043B\u0438\u0434\u0430\u0446\u0438\u0438: ${res.errors.length}
`);
      }
    }
    if (res.errors.length > 0) {
      process.exitCode = 1;
    }
    return;
  }
  if (command === "ui") {
    const portStr = getStringFlag(flags, "port");
    const parsedPort = portStr ? Number.parseInt(portStr, 10) : 4177;
    const port = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 4177;
    const started = await startUiServer({
      rootDir,
      port,
      agentation: Boolean(flags.agentation)
    });
    if (asJson) {
      printJson({ url: started.url, port: started.port, rootDir: started.rootDir });
    } else {
      process.stdout.write(`Kockers Craft UI \u0437\u0430\u043F\u0443\u0449\u0435\u043D: ${started.url}
\u041D\u0430\u0436\u043C\u0438 Ctrl+C \u0434\u043B\u044F \u043E\u0441\u0442\u0430\u043D\u043E\u0432\u043A\u0438.
`);
    }
    const shutdown = () => {
      void started.close().then(() => process.exit(0));
    };
    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
    return;
  }
  if (command === "sync-adapters") {
    const srcSkill = path7.join(rootDir, "skills", "kockers-craft", "SKILL.md");
    const destSkillDir = path7.join(os2.homedir(), ".agents", "skills", "kockers-craft");
    const destSkill = path7.join(destSkillDir, "SKILL.md");
    const serverPath = path7.join(rootDir, "dist", "server.mjs").split(path7.sep).join("/");
    const cliPath = path7.join(rootDir, "dist", "cli.mjs").split(path7.sep).join("/");
    let copiedSkill = false;
    if (!flags["dry-run"] && fs7.existsSync(srcSkill)) {
      fs7.mkdirSync(destSkillDir, { recursive: true });
      fs7.copyFileSync(srcSkill, destSkill);
      copiedSkill = true;
    }
    const adapters = {
      skillSource: srcSkill,
      skillTarget: destSkill,
      copiedSkill,
      mcp: {
        claudeCode: `claude mcp add kockers-craft -- node "${serverPath}"`,
        cursorMcpJson: {
          mcpServers: {
            "kockers-craft": {
              command: "node",
              args: [serverPath]
            }
          }
        },
        codexConfigToml: `[mcp_servers.kockers-craft]
command = "node"
args = ["${serverPath}"]`,
        cliFallback: `node "${cliPath}" brief --platform windows-tauri --task new-app`
      }
    };
    if (asJson) {
      printJson(adapters);
      return;
    }
    process.stdout.write(
      copiedSkill ? `\u0421\u043A\u0438\u043B\u043B \u0441\u043A\u043E\u043F\u0438\u0440\u043E\u0432\u0430\u043D \u0432 ${destSkill}

` : `\u0421\u043A\u0438\u043B\u043B: ${srcSkill} -> ${destSkill} (\u043D\u0435 \u0441\u043A\u043E\u043F\u0438\u0440\u043E\u0432\u0430\u043D)

`
    );
    process.stdout.write(`Claude Code:
  ${adapters.mcp.claudeCode}

`);
    process.stdout.write(
      `Cursor (.cursor/mcp.json):
${JSON.stringify(adapters.mcp.cursorMcpJson, null, 2)}

`
    );
    process.stdout.write(`Codex (~/.codex/config.toml):
${adapters.mcp.codexConfigToml}

`);
    process.stdout.write(`CLI \u0434\u043B\u044F \u0430\u0433\u0435\u043D\u0442\u043E\u0432 \u0431\u0435\u0437 MCP:
  ${adapters.mcp.cliFallback}
`);
    return;
  }
  throw new Error(`\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u0430\u044F \u043A\u043E\u043C\u0430\u043D\u0434\u0430: ${command}. \u0417\u0430\u043F\u0443\u0441\u0442\u0438 craft --help \u0434\u043B\u044F \u0441\u043F\u0440\u0430\u0432\u043A\u0438.`);
}
run().catch((err) => {
  process.stderr.write(
    `[craft] ${err instanceof Error ? err.message : String(err)}
`
  );
  process.exit(1);
});
