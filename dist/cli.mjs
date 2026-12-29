#!/usr/bin/env node
import { createRequire as __kcCreateRequire } from "node:module"; const require = __kcCreateRequire(import.meta.url);

// src/cli.ts
import fs10 from "node:fs";
import path10 from "node:path";
import { pathToFileURL } from "node:url";

// src/core/brief.ts
import fs3 from "node:fs";
import path3 from "node:path";

// src/core/loader.ts
import fs2 from "node:fs";
import path2 from "node:path";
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
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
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
function todayIsoDate() {
  return (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
}
function isPlainObject(val) {
  return Boolean(val) && typeof val === "object" && !Array.isArray(val);
}
function isNonEmptyString(val) {
  return typeof val === "string" && val.trim().length > 0;
}
function normalizePath(targetPath) {
  const resolved = path.resolve(targetPath).replace(/\\/g, "/").replace(/\/+$/, "");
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
  return envDir ? path.resolve(envDir) : path.join(os.homedir(), ".kockers-craft");
}
function getLocalProjectsFile() {
  return path.join(getLocalProjectsDir(), "projects.local.json");
}
function blocksAiAttribution() {
  const file = path.join(getLocalProjectsDir(), "settings.json");
  if (!fs.existsSync(file)) return false;
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
    return parsed?.blockAiAttribution === true;
  } catch {
    process.stderr.write(`[kockers-craft] ${file} \u043D\u0435 \u0440\u0430\u0437\u043E\u0431\u0440\u0430\u043D \u043A\u0430\u043A JSON, \u043B\u0438\u0447\u043D\u044B\u0435 \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 \u043D\u0435 \u043F\u0440\u0438\u043C\u0435\u043D\u0435\u043D\u044B
`);
    return false;
  }
}
function getOrgProjectsFile(rootDir) {
  return path.join(resolveRootDir(rootDir), "knowledge", "projects.json");
}
function validateProjectRecord(raw, fileLabel, options = {}) {
  const errors = [];
  const pushErr = (message) => errors.push({ file: fileLabel, message });
  if (!isPlainObject(raw)) {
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
  if (!isPlainObject(raw.match)) {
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
  if (raw.folderIcon !== void 0 && raw.folderIcon !== "declined") {
    pushErr('\u041F\u043E\u043B\u0435 folderIcon \u043C\u043E\u0436\u0435\u0442 \u0431\u044B\u0442\u044C \u0442\u043E\u043B\u044C\u043A\u043E "declined"');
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
    ...raw.folderIcon === "declined" ? { folderIcon: "declined" } : {},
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
  if (!isPlainObject(parsed)) {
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
  if (!fs.existsSync(filePath)) {
    return { projects: [], errors: [] };
  }
  const raw = fs.readFileSync(filePath, "utf8");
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
  if (!fs.existsSync(filePath)) {
    return [];
  }
  const raw = fs.readFileSync(filePath, "utf8");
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
  let dir = path.resolve(startDir.trim());
  try {
    if (fs.existsSync(dir) && fs.statSync(dir).isFile()) {
      dir = path.dirname(dir);
    }
  } catch {
  }
  for (let depth = 0; depth < 6; depth += 1) {
    const markerPath = path.join(dir, ".kockers-craft.json");
    try {
      if (fs.existsSync(markerPath) && fs.statSync(markerPath).isFile()) {
        const parsed = JSON.parse(fs.readFileSync(markerPath, "utf8"));
        if (!isPlainObject(parsed)) return null;
        const folderName = path.basename(dir) || "local-project";
        const candidate = {
          id: isNonEmptyString(parsed.id) ? parsed.id.trim() : slugifyId(folderName),
          name: isNonEmptyString(parsed.name) ? parsed.name.trim() : folderName,
          scope: "local",
          designMode: isNonEmptyString(parsed.designMode) ? parsed.designMode.trim() : isNonEmptyString(parsed.styleId) ? "adopt-style" : "preserve",
          designStatus: isNonEmptyString(parsed.designStatus) ? parsed.designStatus.trim() : "approved",
          ...parsed.styleId !== void 0 ? { styleId: parsed.styleId } : {},
          platforms: parsed.platforms !== void 0 ? parsed.platforms : ["all"],
          match: isPlainObject(parsed.match) ? parsed.match : { dirName: folderName, pathPrefix: dir },
          ...parsed.ignoreRules !== void 0 ? { ignoreRules: parsed.ignoreRules } : {},
          ...parsed.notes !== void 0 ? { notes: parsed.notes } : {},
          ...parsed.folderIcon !== void 0 ? { folderIcon: parsed.folderIcon } : {},
          updated: isNonEmptyString(parsed.updated) ? parsed.updated.trim() : todayIsoDate()
        };
        const validated = validateProjectRecord(candidate, markerPath, {
          forceLocalScope: true
        });
        return validated.project ?? null;
      }
    } catch {
      return null;
    }
    if (fs.existsSync(path.join(dir, ".git"))) {
      break;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return null;
}
function readGitRemoteUrl(dotGitPath) {
  try {
    let configPath = "";
    const stat = fs.statSync(dotGitPath);
    if (stat.isDirectory()) {
      configPath = path.join(dotGitPath, "config");
    } else if (stat.isFile()) {
      const text = fs.readFileSync(dotGitPath, "utf8");
      const m = text.match(/^gitdir:\s*(.+)$/im);
      if (m) {
        const gitDir = path.resolve(path.dirname(dotGitPath), m[1].trim());
        configPath = path.join(gitDir, "config");
      }
    }
    if (!configPath || !fs.existsSync(configPath)) return null;
    const rawConfig = fs.readFileSync(configPath, "utf8");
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
  let dir = path.resolve(startDir);
  for (let depth = 0; depth < 6; depth += 1) {
    const dotGitPath = path.join(dir, ".git");
    if (fs.existsSync(dotGitPath)) {
      return {
        gitRoot: dir,
        repo: readGitRemoteUrl(dotGitPath)
      };
    }
    const parent = path.dirname(dir);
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
function strictStyleOf(project) {
  return project?.designMode === "adopt-style" && project.styleId ? project.styleId : void 0;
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
    if (path.isAbsolute(rawFile)) {
      const fileDir = path.dirname(path.resolve(rawFile));
      searchDir = fileDir;
      if (rawCwd) {
        const resolvedCwd = path.resolve(rawCwd);
        if (isSubPath(fileDir, resolvedCwd)) {
          explicitCwd = resolvedCwd;
        }
      }
    } else if (rawCwd) {
      explicitCwd = path.resolve(rawCwd);
      searchDir = path.dirname(path.resolve(explicitCwd, rawFile));
    } else {
      searchDir = path.dirname(path.resolve(rawFile));
    }
  } else if (rawCwd) {
    explicitCwd = path.resolve(rawCwd);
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
    candidateDirNames.push(path.basename(gitCtx.gitRoot));
  }
  if (explicitCwd) {
    candidateDirNames.push(path.basename(explicitCwd));
  }
  if (!gitCtx.gitRoot && !explicitCwd) {
    candidateDirNames.push(path.basename(searchDir));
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
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(payload, null, 2)}
`, "utf8");
}
function upsertProject(rootDir, input) {
  if (!isPlainObject(input)) {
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
    if (!isPlainObject(input.match)) {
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
  if (input.folderIcon !== void 0 && input.folderIcon !== "declined") {
    throw new Error('\u041F\u043E\u043B\u0435 folderIcon \u043C\u043E\u0436\u0435\u0442 \u0431\u044B\u0442\u044C \u0442\u043E\u043B\u044C\u043A\u043E "declined"');
  }
  if (input.updated !== void 0 && typeof input.updated !== "string") {
    throw new Error("\u041F\u043E\u043B\u0435 updated \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u0441\u0442\u0440\u043E\u043A\u043E\u0439");
  }
  const updated = typeof input.updated === "string" && input.updated.trim() ? input.updated.trim() : todayIsoDate();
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
    ...input.folderIcon ? { folderIcon: input.folderIcon } : {},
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
    const existedBefore = fs.existsSync(orgFile);
    const prevContent = existedBefore ? fs.readFileSync(orgFile) : null;
    try {
      writeProjectsFile(orgFile, next);
      const rebuilt = loadKnowledge(resolvedRoot, { strict: true });
      return {
        project: validation2.project,
        filePath: "knowledge/projects.json",
        scope,
        projects: loadAllProjects(resolvedRoot),
        index: rebuilt.index
      };
    } catch (err) {
      if (prevContent !== null) {
        fs.writeFileSync(orgFile, prevContent);
      } else if (fs.existsSync(orgFile)) {
        fs.unlinkSync(orgFile);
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
  const prevContent = fs.existsSync(orgFile) ? fs.readFileSync(orgFile) : null;
  try {
    writeProjectsFile(orgFile, next);
    const rebuilt = loadKnowledge(resolvedRoot, { strict: true });
    return {
      deletedId: cleanId,
      scope,
      filePath: "knowledge/projects.json",
      projects: loadAllProjects(resolvedRoot),
      index: rebuilt.index
    };
  } catch (err) {
    if (prevContent !== null) {
      fs.writeFileSync(orgFile, prevContent);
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
    return path2.resolve(hintDir.trim());
  }
  if (process.env.KOCKERS_CRAFT_ROOT && process.env.KOCKERS_CRAFT_ROOT.trim()) {
    return path2.resolve(process.env.KOCKERS_CRAFT_ROOT.trim());
  }
  const starts = [
    path2.dirname(fileURLToPath(import.meta.url)),
    process.cwd()
  ];
  for (const start of starts) {
    let dir = path2.resolve(start);
    for (let depth = 0; depth < 6; depth += 1) {
      if (fs2.existsSync(path2.join(dir, "plugin.json")) || fs2.existsSync(path2.join(dir, "knowledge")) || fs2.existsSync(path2.join(dir, "dist", "index.json"))) {
        return dir;
      }
      const parent = path2.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }
  return path2.resolve(process.cwd());
}
function toPosixRelative(rootDir, targetPath) {
  return path2.relative(rootDir, targetPath).split(path2.sep).join("/");
}
function readPackageVersion(rootDir) {
  try {
    const pkgPath = path2.join(rootDir, "package.json");
    if (fs2.existsSync(pkgPath)) {
      const parsed = JSON.parse(fs2.readFileSync(pkgPath, "utf8"));
      if (typeof parsed.version === "string" && parsed.version.trim()) {
        return parsed.version.trim();
      }
    }
  } catch {
  }
  try {
    const pluginPath = path2.join(rootDir, "plugin.json");
    if (fs2.existsSync(pluginPath)) {
      const parsed = JSON.parse(fs2.readFileSync(pluginPath, "utf8"));
      if (typeof parsed.version === "string" && parsed.version.trim()) {
        return parsed.version.trim();
      }
    }
  } catch {
  }
  return "3.0.0";
}
function buildEmptyIndex(version = "3.0.0") {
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
function isPlainObject2(val) {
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
  if (!isPlainObject2(raw)) {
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
  if (!isPlainObject2(raw)) {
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
  if (!isPlainObject2(styleJson)) {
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
  for (const key of ["law", "boundary"]) {
    if (styleJson[key] !== void 0 && !isNonEmptyString2(styleJson[key])) {
      errors.push({ file: styleFile, message: `\u041F\u043E\u043B\u0435 ${key} \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043D\u0435\u043F\u0443\u0441\u0442\u043E\u0439 \u0441\u0442\u0440\u043E\u043A\u043E\u0439` });
    }
  }
  if (styleJson.signature !== void 0 && (!isStringArray(styleJson.signature) || styleJson.signature.length === 0)) {
    errors.push({ file: styleFile, message: "\u041F\u043E\u043B\u0435 signature \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043D\u0435\u043F\u0443\u0441\u0442\u044B\u043C \u043C\u0430\u0441\u0441\u0438\u0432\u043E\u043C \u0441\u0442\u0440\u043E\u043A" });
  }
  if (styleJson.coverTone !== void 0 && styleJson.coverTone !== "dark" && styleJson.coverTone !== "light") {
    errors.push({ file: styleFile, message: "coverTone \u0434\u043E\u043B\u0436\u0435\u043D \u0431\u044B\u0442\u044C dark \u0438\u043B\u0438 light" });
  }
  let darkPalette;
  let lightPalette;
  if (!isPlainObject2(styleJson.palette)) {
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
  if (!isPlainObject2(styleJson.motion)) {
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
  if (!isPlainObject2(styleJson.typography)) {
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
  if (!isPlainObject2(tokensJson)) {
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
      dirPath,
      ...styleJson.law !== void 0 ? { law: styleJson.law.trim() } : {},
      ...styleJson.boundary !== void 0 ? { boundary: styleJson.boundary.trim() } : {},
      ...styleJson.signature !== void 0 ? { signature: styleJson.signature.map((s) => s.trim()) } : {},
      ...styleJson.coverTone !== void 0 ? { coverTone: styleJson.coverTone } : {}
    }
  };
}
function styleTokensCssPath(styleAbsDir) {
  const kitPath = path2.join(styleAbsDir, "kit", "tokens.css");
  return fs2.existsSync(kitPath) ? kitPath : path2.join(styleAbsDir, "tokens.css");
}
function collectMarkdownFiles(dir, stylesRoot) {
  const result = [];
  if (!fs2.existsSync(dir)) return result;
  const items = fs2.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const item of items) {
    const fullPath = path2.join(dir, item.name);
    if (item.isDirectory()) {
      if (path2.resolve(fullPath) === path2.resolve(stylesRoot)) {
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
  const knowledgeDir = path2.join(resolvedRoot, "knowledge");
  const stylesDir = path2.join(knowledgeDir, "styles");
  const version = readPackageVersion(resolvedRoot);
  const errors = [];
  const warnings = [];
  if (!fs2.existsSync(knowledgeDir)) {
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
    const raw = fs2.readFileSync(absPath, "utf8");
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
  if (fs2.existsSync(stylesDir)) {
    const dirs = fs2.readdirSync(stylesDir, { withFileTypes: true }).filter((d) => d.isDirectory()).sort((a, b) => a.name.localeCompare(b.name));
    for (const dirEntry of dirs) {
      const styleAbsDir = path2.join(stylesDir, dirEntry.name);
      const styleRelDir = toPosixRelative(resolvedRoot, styleAbsDir);
      const styleJsonPath = path2.join(styleAbsDir, "style.json");
      const guidePath = path2.join(styleAbsDir, "GUIDE.md");
      const tokensJsonPath = path2.join(styleAbsDir, "tokens.json");
      const tokensCssPath = styleTokensCssPath(styleAbsDir);
      const missingFiles = [];
      for (const [fname, fpath] of [
        ["style.json", styleJsonPath],
        ["GUIDE.md", guidePath],
        ["tokens.json", tokensJsonPath],
        ["tokens.css", tokensCssPath]
      ]) {
        if (!fs2.existsSync(fpath)) {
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
      const rawStyleJson = fs2.readFileSync(styleJsonPath, "utf8");
      const rawGuide = fs2.readFileSync(guidePath, "utf8");
      const rawTokensJson = fs2.readFileSync(tokensJsonPath, "utf8");
      const rawTokensCss = fs2.readFileSync(tokensCssPath, "utf8");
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
          if (fs2.existsSync(path2.join(styleAbsDir, "cover.webp"))) validatedStyle.style.cover = true;
          if (fs2.existsSync(path2.join(styleAbsDir, "book", "index.html"))) validatedStyle.style.book = true;
          const registryPath = path2.join(styleAbsDir, "kit", "registry.json");
          if (fs2.existsSync(registryPath)) {
            const { core, components } = JSON.parse(fs2.readFileSync(registryPath, "utf8"));
            validatedStyle.style.kit = true;
            validatedStyle.style.kitStacks = [
              ...core?.files?.length && components?.some((c) => c.react) ? ["react"] : [],
              ...core?.files?.length ? ["html"] : [],
              ...core?.compose ? ["android-compose"] : []
            ];
          }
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
function readDistIndex(distIndexPath) {
  try {
    if (!fs2.existsSync(distIndexPath)) return null;
    const parsed = JSON.parse(fs2.readFileSync(distIndexPath, "utf8"));
    if (parsed && Array.isArray(parsed.entries) && Array.isArray(parsed.styles)) {
      return parsed;
    }
  } catch {
  }
  return null;
}
function loadIndexFromDiskOrDist(rootDir) {
  const resolvedRoot = resolveRootDir(rootDir);
  const knowledgeDir = path2.join(resolvedRoot, "knowledge");
  const distIndexPath = path2.join(resolvedRoot, "dist", "index.json");
  const hasKnowledge = fs2.existsSync(knowledgeDir);
  if (!hasKnowledge) {
    const prebuilt = readDistIndex(distIndexPath);
    if (prebuilt) return prebuilt;
    return buildEmptyIndex(readPackageVersion(resolvedRoot));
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
function styleLawLines(style) {
  return [
    ...style.law ? [`- \u0417\u0430\u043A\u043E\u043D: ${style.law}`] : [],
    ...style.boundary ? [`- \u0413\u0440\u0430\u043D\u0438\u0446\u0430: ${style.boundary}`] : [],
    ...style.signature?.length ? [`- \u0423\u0437\u043D\u0430\u0451\u0442\u0441\u044F \u043F\u043E: ${style.signature.join("; ")}`] : []
  ];
}
function buildStyleCard(style) {
  const d = style.palette.dark;
  const l = style.palette.light;
  const px = (v) => v.replace(/px$/, "");
  const lines = [
    ...styleLawLines(style),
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
  if (brief.folderIconHint) section("\u0418\u043A\u043E\u043D\u043A\u0430 \u043F\u0430\u043F\u043A\u0438 \u043F\u0440\u043E\u0435\u043A\u0442\u0430 \u2014 \u0441\u043F\u0440\u043E\u0441\u0438 \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044F \u0434\u043E \u043D\u0430\u0447\u0430\u043B\u0430 \u0440\u0430\u0431\u043E\u0442\u044B", [brief.folderIconHint]);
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
  const topicBoost = (e) => e.tags.some((t) => topics.has(t)) ? 1 : 0;
  const principles = scoped.filter((e) => e.kind === "principle").sort((a, b) => {
    if (topicBoost(a) !== topicBoost(b)) return topicBoost(b) - topicBoost(a);
    const sevDiff = SEVERITY_WEIGHT[b.severity] - SEVERITY_WEIGHT[a.severity];
    if (sevDiff !== 0) return sevDiff;
    return a.id.localeCompare(b.id);
  }).slice(0, 6).map(toBriefItem);
  const antiPatterns = scoped.filter(
    (e) => e.kind === "anti-pattern" && (e.severity === "critical" || e.severity === "high")
  ).sort((a, b) => {
    if (topicBoost(a) !== topicBoost(b)) return topicBoost(b) - topicBoost(a);
    const sevDiff = SEVERITY_WEIGHT[b.severity] - SEVERITY_WEIGHT[a.severity];
    if (sevDiff !== 0) return sevDiff;
    const domDiff = domainScore(b.domain, taskType) - domainScore(a.domain, taskType);
    if (domDiff !== 0) return domDiff;
    return a.id.localeCompare(b.id);
  }).slice(0, 10).map(toBriefItem);
  const rules = scoped.filter((e) => e.kind === "rule").sort((a, b) => {
    if (topicBoost(a) !== topicBoost(b)) return topicBoost(b) - topicBoost(a);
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
      kitStacks: found.kitStacks ?? [],
      card: buildStyleCard(found)
    };
  }
  const styleFrozen = suppressStyleSelection && !selectedStyle;
  const kitStacks = selectedStyle?.kitStacks ?? [];
  const composeKit = platforms.includes("android-compose") && kitStacks.includes("android-compose");
  const webStacks = kitStacks.filter((s) => s !== "android-compose").join("|");
  const kitInit = composeKit ? `craft init --style ${selectedStyle?.id} --stack android-compose --package <\u043F\u0430\u043A\u0435\u0442>` : webStacks ? `craft init --style ${selectedStyle?.id} --stack ${webStacks}` : "";
  const kitAdd = composeKit ? "craft component add button card field --stack android-compose --package <\u043F\u0430\u043A\u0435\u0442>" : `craft component add select dialog card --stack ${webStacks || "react"} (\u0442\u043E\u0442 \u0436\u0435, \u0447\u0442\u043E \u0432 init)`;
  const pipeline = styleFrozen ? [
    "\u0421\u043E\u0445\u0440\u0430\u043D\u044F\u0439 \u0434\u0438\u0437\u0430\u0439\u043D \u043F\u0440\u043E\u0435\u043A\u0442\u0430: \u043F\u0440\u0430\u0432\u044C \u0442\u043E\u043B\u044C\u043A\u043E \u0442\u043E, \u0447\u0442\u043E \u043F\u0440\u043E\u0441\u0438\u0442 \u0437\u0430\u0434\u0430\u0447\u0430, \u0438 \u0443\u0441\u0442\u0440\u0430\u043D\u044F\u0439 \u0430\u043D\u0442\u0438-\u043F\u0430\u0442\u0442\u0435\u0440\u043D\u044B \u043D\u0438\u0436\u0435.",
    "\u041F\u0435\u0440\u0435\u0434 \u0441\u0434\u0430\u0447\u0435\u0439 \u2014 `craft_check` \u043F\u043E \u0438\u0437\u043C\u0435\u043D\u0451\u043D\u043D\u044B\u043C \u0444\u0430\u0439\u043B\u0430\u043C \u0434\u043E 0 \u043E\u0448\u0438\u0431\u043E\u043A."
  ] : [
    selectedStyle?.kit && kitInit ? `\u041F\u043E\u0434\u043A\u043B\u044E\u0447\u0438 \u043D\u0430\u0431\u043E\u0440: \`${kitInit}\` (MCP: \`craft_kit\` action init), \u043A\u043E\u043C\u043F\u043E\u043D\u0435\u043D\u0442\u044B \u2014 \`${kitAdd}\`.` : selectedStyle ? `\u0412\u043E\u0437\u044C\u043C\u0438 \u0442\u043E\u043A\u0435\u043D\u044B \u0438 \u0433\u0430\u0439\u0434: \`craft_styles({ styleId: "${selectedStyle.id}" })\`.` : "\u0421\u043E\u0433\u043B\u0430\u0441\u0443\u0439 \u0441\u0442\u0438\u043B\u044C \u0441 \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u0435\u043C (\u0432\u044B\u0431\u043E\u0440 \u0432\u044B\u0448\u0435), \u0437\u0430\u0442\u0435\u043C \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0438 \u0435\u0433\u043E \u043D\u0430\u0431\u043E\u0440 \u0447\u0435\u0440\u0435\u0437 `craft init`.",
    "\u0421\u043E\u0431\u0438\u0440\u0430\u0439 \u044D\u043A\u0440\u0430\u043D \u043F\u043E \u043F\u043E\u0434\u0445\u043E\u0434\u044F\u0449\u0435\u043C\u0443 \u0440\u0435\u0446\u0435\u043F\u0442\u0443 \u0442\u043E\u043B\u044C\u043A\u043E \u0438\u0437 \u043A\u043B\u0430\u0441\u0441\u043E\u0432 \u0438 \u043A\u043E\u043C\u043F\u043E\u043D\u0435\u043D\u0442\u043E\u0432 \u043D\u0430\u0431\u043E\u0440\u0430: \u043D\u0438\u043A\u0430\u043A\u0438\u0445 \u0441\u0432\u043E\u0438\u0445 \u043A\u043E\u043D\u0442\u0440\u043E\u043B\u043E\u0432, \u043D\u0430\u0442\u0438\u0432\u043D\u044B\u0445 select \u0438 \u0434\u0430\u0442, \u0441\u043B\u0443\u0447\u0430\u0439\u043D\u044B\u0445 \u043E\u0442\u0441\u0442\u0443\u043F\u043E\u0432 \u0438 \u0446\u0432\u0435\u0442\u043E\u0432.",
    `\u041F\u0435\u0440\u0435\u0434 \u0441\u0434\u0430\u0447\u0435\u0439 \u2014 \`craft_check\` \u043F\u043E \u0438\u0437\u043C\u0435\u043D\u0451\u043D\u043D\u044B\u043C \u0444\u0430\u0439\u043B\u0430\u043C \u0438 \`craft_audit\` \u043F\u043E \u0436\u0438\u0432\u043E\u0439 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0435, \u043E\u0431\u0430 ${selectedStyle ? `\u0441\u043E \`styleId: "${selectedStyle.id}"\` ` : ""}\u0434\u043E 0 \u043E\u0448\u0438\u0431\u043E\u043A.`
  ];
  const iconDir = options.cwd?.trim();
  const folderIconHint = iconDir && process.platform === "win32" && resolvedProject?.folderIcon !== "declined" && !hasFolderIcon(iconDir) ? `\u0423 \u043F\u0430\u043F\u043A\u0438 \u043F\u0440\u043E\u0435\u043A\u0442\u0430 \u043D\u0435\u0442 \u0438\u043A\u043E\u043D\u043A\u0438. \u041E\u0434\u0438\u043D \u0440\u0430\u0437 \u043F\u0440\u0435\u0434\u043B\u043E\u0436\u0438 \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044E \u0441\u0433\u0435\u043D\u0435\u0440\u0438\u0440\u043E\u0432\u0430\u0442\u044C \u0435\u0451 (\u0441\u043A\u0438\u043B\u043B \`folder-icon\`). \u041E\u0442\u043A\u0430\u0436\u0435\u0442\u0441\u044F \u2014 \`craft projects set --id ${resolvedProject?.id ?? "<id>"} --folder-icon declined\`, \u0438 \u0431\u0440\u0438\u0444 \u0431\u043E\u043B\u044C\u0448\u0435 \u043D\u0435 \u043D\u0430\u043F\u043E\u043C\u043D\u0438\u0442.` : void 0;
  const data = {
    platforms,
    taskType,
    ...resolvedProject ? { resolvedProject } : {},
    ...projectNotice ? { projectNotice } : {},
    ...folderIconHint ? { folderIconHint } : {},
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
function hasFolderIcon(dir) {
  const ini = path3.join(dir, "desktop.ini");
  if (!fs3.existsSync(ini)) return false;
  const buf = fs3.readFileSync(ini);
  const text = buf[0] === 255 && buf[1] === 254 ? buf.toString("utf16le") : buf.toString("utf8");
  return /^\s*Icon(?:Resource|File)\s*=/im.test(text);
}

// src/core/adapters.ts
import fs4 from "node:fs";
import os2 from "node:os";
import path4 from "node:path";
var SERVER_ID = "kockers-craft";
function agentsSnippet(styleId = "kockers-soft-minimal") {
  return [
    "## Kockers Craft",
    "- \u041F\u0435\u0440\u0435\u0434 UI-\u0437\u0430\u0434\u0430\u0447\u0435\u0439: `craft brief --platform web --task <\u0442\u0438\u043F> --cwd .` \u0438 \u0440\u0435\u0446\u0435\u043F\u0442 \u044D\u043A\u0440\u0430\u043D\u0430 \u0438\u0437 \u0431\u0440\u0438\u0444\u0430.",
    "- \u041A\u043D\u043E\u043F\u043A\u0438, \u043F\u043E\u043B\u044F, \u0441\u0435\u043B\u0435\u043A\u0442\u044B, \u0447\u0438\u043F\u044B, \u043A\u0430\u0440\u0442\u043E\u0447\u043A\u0438 \u0438 \u0441\u043A\u0440\u043E\u043B\u043B\u0431\u0430\u0440\u044B \u2014 \u0442\u043E\u043B\u044C\u043A\u043E \u0438\u0437 kit (`craft component add ...`), \u043D\u0435 \u0441 \u043D\u0443\u043B\u044F.",
    `- \u041F\u0435\u0440\u0435\u0434 \u0441\u0434\u0430\u0447\u0435\u0439: \`craft check <\u0444\u0430\u0439\u043B\u044B> --style ${styleId}\` \u0438 \`craft audit <url> --style ${styleId}\` \u0434\u043E 0 \u043E\u0448\u0438\u0431\u043E\u043A (\u043C\u0430\u043A\u0441\u0438\u043C\u0443\u043C 3 \u043A\u0440\u0443\u0433\u0430).`,
    "- \u0412 \u043E\u0442\u0447\u0451\u0442\u0435 \u2014 \u0438\u0442\u043E\u0433 \u043E\u0431\u0435\u0438\u0445 \u043F\u0440\u043E\u0432\u0435\u0440\u043E\u043A \u0438 \u0447\u0442\u043E \u043D\u0435 \u043F\u0440\u043E\u0432\u0435\u0440\u0435\u043D\u043E."
  ].join("\n");
}
var slash = (p) => p.split(path4.sep).join("/");
function readText(file) {
  return fs4.existsSync(file) ? fs4.readFileSync(file, "utf8") : null;
}
function parseJson(raw) {
  return JSON.parse(raw.charCodeAt(0) === 65279 ? raw.slice(1) : raw);
}
function cmdShim(cliFile, home) {
  const prefix = home.endsWith("\\") ? home : `${home}\\`;
  const win = cliFile.replaceAll("/", "\\");
  const rel = win.toLowerCase().startsWith(prefix.toLowerCase()) ? `%USERPROFILE%\\${win.slice(prefix.length).replaceAll("%", "%%")}` : win.replaceAll("%", "%%");
  const utf8 = /[^\x00-\x7f]/.test(rel) ? "chcp 65001 >nul\r\n" : "";
  return `@echo off\r
${utf8}node "${rel}" %*\r
`;
}
function writeText(file, content, apply, mode) {
  if (!apply) return;
  fs4.mkdirSync(path4.dirname(file), { recursive: true });
  const prev = readText(file);
  if (prev !== null && !fs4.existsSync(`${file}.kockers.bak`)) {
    fs4.writeFileSync(`${file}.kockers.bak`, prev);
  }
  fs4.writeFileSync(file, content, mode ? { mode } : void 0);
}
function syncFile(agent, file, content, apply, mode) {
  if (readText(file) === content) return { agent, target: file, status: "ok" };
  writeText(file, content, apply, mode);
  return { agent, target: file, status: "update" };
}
function syncJson(agent, file, mutate, fresh = {}, apply) {
  const raw = readText(file);
  let data;
  try {
    data = raw === null || !raw.trim() ? fresh : parseJson(raw);
  } catch {
    return { agent, target: file, status: "manual", note: "\u0444\u0430\u0439\u043B \u043D\u0435 \u0440\u0430\u0437\u043E\u0431\u0440\u0430\u043D \u043A\u0430\u043A JSON \u2014 \u0434\u043E\u0431\u0430\u0432\u044C \u0441\u0435\u0440\u0432\u0435\u0440 \u0432\u0440\u0443\u0447\u043D\u0443\u044E" };
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { agent, target: file, status: "manual", note: "\u043E\u0436\u0438\u0434\u0430\u043B\u0441\u044F JSON-\u043E\u0431\u044A\u0435\u043A\u0442" };
  }
  const before = JSON.stringify(data);
  if (!mutate(data)) {
    return { agent, target: file, status: "manual", note: "\u043A\u043B\u044E\u0447 \u0434\u043B\u044F \u0441\u0435\u0440\u0432\u0435\u0440\u043E\u0432 \u0437\u0430\u043D\u044F\u0442 \u043D\u0435 \u043E\u0431\u044A\u0435\u043A\u0442\u043E\u043C \u2014 \u0434\u043E\u0431\u0430\u0432\u044C \u0441\u0435\u0440\u0432\u0435\u0440 \u0432\u0440\u0443\u0447\u043D\u0443\u044E" };
  }
  if (raw !== null && JSON.stringify(data) === before) return { agent, target: file, status: "ok" };
  writeText(file, `${JSON.stringify(data, null, 2)}
`, apply);
  return { agent, target: file, status: "update" };
}
function setServer(data, key, value) {
  const cur = data[key] ?? (data[key] = {});
  if (!cur || typeof cur !== "object" || Array.isArray(cur)) return false;
  cur[SERVER_ID] = value;
  return true;
}
function syncSkillDir(agent, srcDir, destDir, apply) {
  const files = fs4.readdirSync(srcDir, { recursive: true, withFileTypes: true }).filter((d) => d.isFile());
  let changed = false;
  for (const d of files) {
    const src = path4.join(d.parentPath, d.name);
    const dest = path4.join(destDir, path4.relative(srcDir, src));
    const content = fs4.readFileSync(src, "utf8");
    if (readText(dest) === content) continue;
    changed = true;
    if (apply) {
      fs4.mkdirSync(path4.dirname(dest), { recursive: true });
      fs4.writeFileSync(dest, content);
    }
  }
  return { agent, target: destDir, status: changed ? "update" : "ok" };
}
function setupAgents(options) {
  const home = options.home ?? os2.homedir();
  const apply = Boolean(options.apply);
  const isWin = (options.platform ?? process.platform) === "win32";
  const serverPath = slash(path4.join(options.rootDir, "dist", "server.mjs"));
  const cliPath = slash(path4.join(options.rootDir, "dist", "cli.mjs"));
  const skillSrc = path4.join(options.rootDir, "skills", "kockers-craft");
  const binDir = path4.join(home, ".local", "bin");
  const at = (...parts) => path4.join(home, ...parts);
  const has = (...parts) => fs4.existsSync(at(...parts));
  const actions = [];
  actions.push(syncFile("craft", path4.join(binDir, "craft"), `#!/bin/sh
exec node "${cliPath}" "$@"
`, apply, 493));
  if (isWin) {
    actions.push(syncFile("craft", path4.join(binDir, "craft.cmd"), cmdShim(path4.join(options.rootDir, "dist", "cli.mjs"), home), apply));
  }
  actions.push(syncSkillDir("agents", skillSrc, at(".agents", "skills", SERVER_ID), apply));
  if (has(".claude")) {
    actions.push(syncSkillDir("claude-code", skillSrc, at(".claude", "skills", SERVER_ID), apply));
  } else {
    actions.push({ agent: "claude-code", target: at(".claude"), status: "skip", note: "\u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D" });
  }
  if (has(".config", "opencode")) {
    actions.push(syncSkillDir("opencode", skillSrc, at(".config", "opencode", "skills", SERVER_ID), apply));
    actions.push(
      syncJson(
        "opencode",
        at(".config", "opencode", "opencode.json"),
        (data) => setServer(data, "mcp", { type: "local", command: ["node", serverPath], enabled: true }),
        { $schema: "https://opencode.ai/config.json" },
        apply
      )
    );
  } else {
    actions.push({ agent: "opencode", target: at(".config", "opencode"), status: "skip", note: "\u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D" });
  }
  const kimiDir = has(".kimi-code") ? ".kimi-code" : ".kimi";
  for (const [agent, dir, file] of [
    ["cursor", ".cursor", "mcp.json"],
    ["kimi", kimiDir, "mcp.json"]
  ]) {
    if (!has(dir)) {
      actions.push({ agent, target: at(dir), status: "skip", note: "\u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D" });
      continue;
    }
    if (dir === ".kimi-code") actions.push(syncSkillDir(agent, skillSrc, at(dir, "skills", SERVER_ID), apply));
    actions.push(
      syncJson(agent, at(dir, file), (data) => setServer(data, "mcpServers", { command: "node", args: [serverPath] }), {}, apply)
    );
  }
  const codexFile = at(".codex", "config.toml");
  if (!has(".codex")) {
    actions.push({ agent: "codex", target: at(".codex"), status: "skip", note: "\u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D" });
  } else {
    const toml = readText(codexFile) ?? "";
    const section = `[mcp_servers.${SERVER_ID}]
command = "node"
args = ["${serverPath}"]
`;
    if (new RegExp(`^\\s*\\[mcp_servers\\.(?:"${SERVER_ID}"|'${SERVER_ID}'|${SERVER_ID})\\]`, "m").test(toml)) {
      actions.push(
        toml.includes(`args = ["${serverPath}"]`) ? { agent: "codex", target: codexFile, status: "ok" } : { agent: "codex", target: codexFile, status: "manual", note: `\u043F\u043E\u043F\u0440\u0430\u0432\u044C args \u043D\u0430 ["${serverPath}"]` }
      );
    } else {
      const sep = toml && !toml.endsWith("\n") ? "\n\n" : toml ? "\n" : "";
      writeText(codexFile, `${toml}${sep}${section}`, apply);
      actions.push({ agent: "codex", target: codexFile, status: "update" });
    }
  }
  const claudeCommand = `claude mcp add --scope user ${SERVER_ID} -- node "${serverPath}"`;
  if (has(".claude")) {
    let registered = false;
    try {
      const cfg = parseJson(readText(at(".claude.json")) ?? "{}");
      registered = Boolean(cfg?.mcpServers?.[SERVER_ID]);
    } catch {
      registered = false;
    }
    actions.push(
      registered ? { agent: "claude-code", target: at(".claude.json"), status: "ok" } : { agent: "claude-code", target: at(".claude.json"), status: "manual", note: claudeCommand }
    );
  }
  return { applied: apply, binDir, serverPath, cliPath, actions, claudeCommand, agentsSnippet: agentsSnippet() };
}
var STATUS_LABEL = {
  update: "\u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u043E",
  ok: "\u0443\u0436\u0435 \u0430\u043A\u0442\u0443\u0430\u043B\u044C\u043D\u043E",
  skip: "\u043F\u0440\u043E\u043F\u0443\u0449\u0435\u043D\u043E",
  manual: "\u0432\u0440\u0443\u0447\u043D\u0443\u044E"
};
function formatSetupReport(result) {
  const label = (s) => s === "update" && !result.applied ? "\u0431\u0443\u0434\u0435\u0442 \u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u043E" : STATUS_LABEL[s];
  const lines = result.actions.map(
    (a) => `${label(a.status).padEnd(16)} ${a.agent.padEnd(12)} ${a.target}${a.note ? ` \u2014 ${a.note}` : ""}`
  );
  if (!result.applied) lines.push("", "\u042D\u0442\u043E \u043F\u043B\u0430\u043D. \u0417\u0430\u043F\u0443\u0441\u0442\u0438 \u0441 --apply, \u0447\u0442\u043E\u0431\u044B \u0437\u0430\u043F\u0438\u0441\u0430\u0442\u044C \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u044F.");
  lines.push("", `\u0414\u043E\u0431\u0430\u0432\u044C ${result.binDir} \u0432 PATH, \u0435\u0441\u043B\u0438 \u043A\u043E\u043C\u0430\u043D\u0434\u0430 craft \u043D\u0435 \u043D\u0430\u0445\u043E\u0434\u0438\u0442\u0441\u044F.`);
  lines.push("", "\u0412\u0441\u0442\u0430\u0432\u043A\u0430 \u0434\u043B\u044F AGENTS.md \u0438\u043B\u0438 CLAUDE.md \u043F\u0440\u043E\u0435\u043A\u0442\u0430:", result.agentsSnippet);
  return lines.join("\n");
}

// src/core/auditor.ts
import { spawn, spawnSync } from "node:child_process";
import fs5 from "node:fs";
import http from "node:http";
import os3 from "node:os";
import path5 from "node:path";
import { fileURLToPath as fileURLToPath2 } from "node:url";
var AUDIT_CONTROLS = { button: "\u043A\u043D\u043E\u043F\u043E\u043A", field: "\u043F\u043E\u043B\u0435\u0439", chip: "\u0447\u0438\u043F\u043E\u0432" };
var SOFT_MINIMAL = {
  font: "Kockers",
  button: { sizes: [32, 40, 48], radii: [999] },
  field: { sizes: [44], radii: [999] },
  chip: { sizes: [22, 28], radii: [] }
};
function auditMeasures(style) {
  if (!style || style.id === "kockers-soft-minimal") return SOFT_MINIMAL;
  const { size, radius, type } = style.tokensJson;
  const pick = (control) => {
    const values = (family) => (family?.tokens ?? []).filter((t) => t.audit?.includes(control)).map((t) => parseFloat(t.value)).sort((a, b) => a - b);
    return { sizes: values(size), radii: values(radius) };
  };
  const font = type?.families?.sans?.split(",")[0].replace(/["']/g, "").trim();
  return { styleId: style.id, ...font ? { font } : {}, button: pick("button"), field: pick("field"), chip: pick("chip") };
}
function skippedChecks(m) {
  const names = Object.entries(AUDIT_CONTROLS);
  return [
    ...m.font ? [] : ["\u0448\u0440\u0438\u0444\u0442"],
    ...names.filter(([k]) => !m[k].sizes.length).map(([, name]) => `\u0432\u044B\u0441\u043E\u0442\u0430 ${name}`),
    ...names.filter(([k]) => k !== "chip" && !m[k].radii.length).map(([, name]) => `\u0441\u043A\u0440\u0443\u0433\u043B\u0435\u043D\u0438\u0435 ${name}`),
    "\u043D\u0430\u0447\u0435\u0440\u0442\u0430\u043D\u0438\u0435 \u0447\u0438\u043F\u043E\u0432",
    "\u0440\u0430\u0437\u043C\u0435\u0440 \u0438\u043A\u043E\u043D\u043E\u043A",
    "\u0440\u0430\u043C\u043A\u0438 \u043F\u043E\u043B\u0435\u0439",
    "\u0440\u0430\u043C\u043A\u0438 \u0438 \u0442\u0435\u043D\u0438 \u043A\u0430\u0440\u0442\u043E\u0447\u0435\u043A",
    "\u043A\u043E\u043D\u0442\u0440\u0430\u0441\u0442 \u043D\u0430\u0434 \u0441\u043D\u0438\u043C\u043A\u0430\u043C\u0438, \u0445\u043E\u043B\u0441\u0442\u043E\u043C \u0438 \u0433\u0440\u0430\u0434\u0438\u0435\u043D\u0442\u043E\u043C"
  ];
}
var AUDIT_VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 }
];
var clickStep = (selector) => `(async () => {
  const el = document.querySelector(${JSON.stringify(selector)});
  if (!el) return { missing: true, over: 0 };
  el.scrollIntoView({ block: "center" });
  el.click();
  let over = 0;
  const end = performance.now() + 700;
  while (performance.now() < end) {
    const d = document.documentElement;
    over = Math.max(over, d.scrollWidth - d.clientWidth);
    await new Promise((r) => { requestAnimationFrame(r); setTimeout(r, 40); });
  }
  await new Promise((r) => setTimeout(r, 200));
  return { missing: false, over };
})()`;
var PAGE_AUDIT = String.raw`(async (M) => {
  const styled = Boolean(M.styleId);
  const fix = (soft, other) => styled ? other : soft;
  const out = [];
  const add = (ruleId, severity, el, fact, fix) => out.push({ ruleId, severity, selector: typeof el === "string" ? el : sel(el), fact, fix });
  const sel = (el) => {
    const parts = [];
    for (let n = el, depth = 0; n && n.nodeType === 1 && depth < 4; n = n.parentElement, depth++) {
      if (n.id) { parts.unshift("#" + CSS.escape(n.id)); break; }
      let p = n.tagName.toLowerCase();
      const cls = [...n.classList].filter((c) => !c.startsWith("is-")).slice(0, 2);
      if (cls.length) p += "." + cls.map((c) => CSS.escape(c)).join(".");
      const sibs = n.parentElement ? [...n.parentElement.children].filter((s) => s.tagName === n.tagName) : [];
      if (sibs.length > 1) p += ":nth-of-type(" + (sibs.indexOf(n) + 1) + ")";
      parts.unshift(p);
      if (n.tagName === "BODY") break;
    }
    return parts.join(" > ");
  };
  const cs = (el) => getComputedStyle(el);
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = cs(el);
    return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0.01 && !el.closest("[aria-hidden=true],[hidden],[inert]");
  };
  const all = (q) => [...document.querySelectorAll(q)].filter(visible);
  const px = (v) => parseFloat(v) || 0;
  const near = (v, set, tol) => set.some((t) => Math.abs(v - t) <= tol);
  const ignored = (el) => el.closest("[data-audit-ignore]");
  const ink = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
  const rgba = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) {
      ink.clearRect(0, 0, 1, 1);
      ink.fillStyle = "transparent";
      ink.fillStyle = c;
      ink.fillRect(0, 0, 1, 1);
      const d = ink.getImageData(0, 0, 1, 1).data;
      return [d[0], d[1], d[2], d[3] / 255];
    }
    const p = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number);
    return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
  };
  const lum = ([r, g, b]) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const image = (s) => /^0(px|%)?( |$)/.test(s.backgroundSize) ? "none" : s.backgroundImage;
  const solid = (s) => {
    const flat = /^(auto|100%( 100%)?)$/.test(s.backgroundSize) && s.backgroundImage.match(/^linear-gradient\((\w+\([^()]*\)), \1\)$/);
    return rgba(flat ? flat[1] : s.backgroundColor);
  };
  const bgOf = (el) => {
    for (let n = el; n; n = n.parentElement) {
      const c = solid(cs(n));
      if (c[3] > 0.5) return c;
      if (image(cs(n)) !== "none") return null;
    }
    return rgba(cs(document.documentElement).backgroundColor)[3] > 0.5 ? rgba(cs(document.documentElement).backgroundColor) : [255, 255, 255, 1];
  };
  const ownText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const lineRects = (el, own) => {
    const rects = [];
    const range = document.createRange();
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const host = w.currentNode.parentElement;
      if (!w.currentNode.textContent.trim() || !visible(host) || (own && host !== el)) continue;
      range.selectNodeContents(w.currentNode);
      const line = px(cs(host).lineHeight);
      for (const r of range.getClientRects()) {
        const trim = line ? Math.max(0, (r.height - line) / 2) : 0;
        rects.push({ x: r.left + Math.min(r.width / 2, 6), top: r.top + trim, bottom: r.bottom - trim });
      }
    }
    return rects;
  };
  const bare = (s) => rgba(s.backgroundColor)[3] < 0.05 && s.backgroundImage === "none" && s.boxShadow === "none" && !(px(s.borderTopWidth) > 0 && s.borderTopStyle !== "none" && rgba(s.borderTopColor)[3] > 0.05);
  const opacityOf = (n, el) => {
    let value = 1;
    for (; n && !(el && n.contains(el)); n = n.parentElement) value *= Number(cs(n).opacity);
    return value;
  };
  const stacks = (n) => {
    const s = cs(n);
    return n === document.documentElement || s.isolation === "isolate" || /fixed|sticky/.test(s.position) || (s.zIndex !== "auto" && (s.position !== "static" || /flex|grid/.test(cs(n.parentElement).display)))
      || [s.transform, s.translate, s.rotate, s.scale, s.filter, s.backdropFilter, s.clipPath, s.perspective].some((v) => v && v !== "none") || Number(s.opacity) < 1 || s.mixBlendMode !== "normal" || /paint|layout|strict|content/.test(s.contain) || /transform|opacity|filter/.test(s.willChange);
  };
  const buried = (n) => {
    for (let k = n; k && !stacks(k); k = k.parentElement) if (rgba(cs(k).backgroundColor)[3] > 0.5 || cs(k).backgroundImage !== "none") return true;
    return false;
  };
  const painted = (n, el, x, y) => {
    for (const side of ["::after", "::before"]) {
      const s = getComputedStyle(n, side);
      if (s.content === "none" || s.content === "normal" || s.position !== "absolute" || s.display === "none" || s.visibility !== "visible" || Number(s.opacity) < 0.5 || s.clipPath !== "none" || s.scale.split(" ").includes("0")) continue;
      const c = rgba(s.backgroundColor);
      if (c[3] <= 0.5) continue;
      const below = Number(s.zIndex) < 0;
      if (below && buried(n)) continue;
      let raised = below;
      for (let k = el; !raised && k && k !== n; k = k.parentElement) raised = cs(k).position !== "static";
      if (!raised) continue;
      let box = n;
      while (box.parentElement && cs(box).position === "static" && cs(box).transform === "none") box = box.parentElement;
      const b = box.getBoundingClientRect();
      const [ox, oy] = s.transformOrigin.split(" ").map(px);
      const left = b.left + px(cs(box).borderLeftWidth) + px(s.left) + px(s.marginLeft);
      const top = b.top + px(cs(box).borderTopWidth) + px(s.top) + px(s.marginTop);
      const at = new DOMMatrix(s.transform === "none" ? "" : s.transform).inverse().transformPoint({ x: x - left - ox, y: y - top - oy });
      const grow = s.boxSizing === "border-box" ? 0 : 1;
      const w = px(s.width) + grow * (px(s.paddingLeft) + px(s.paddingRight) + px(s.borderLeftWidth) + px(s.borderRightWidth));
      const h = px(s.height) + grow * (px(s.paddingTop) + px(s.paddingBottom) + px(s.borderTopWidth) + px(s.borderBottomWidth));
      if (at.x >= -ox && at.x <= w - ox && at.y >= -oy && at.y <= h - oy) return c;
    }
    return null;
  };
  let movedAt = -Infinity;
  const layerUnder = (el) => {
    if (opacityOf(el) < 0.1) return null;
    let line;
    const stackAt = () => {
      [line] = lineRects(el, true);
      const stack = line ? document.elementsFromPoint(line.x, (line.top + line.bottom) / 2) : [];
      return stack.includes(el) ? stack.slice(stack.indexOf(el)) : [];
    };
    let stack = stackAt();
    if (!stack.length && M.roam) {
      el.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
      movedAt = performance.now();
      stack = stackAt();
    }
    for (const n of stack) {
      const seen = opacityOf(n, el);
      if (seen < 0.1) continue;
      if (n.matches("img, video, canvas, iframe, svg, svg *") || n.shadowRoot?.querySelector("img, video, canvas")) return null;
      const layer = n.contains(el) && painted(n, el, line.x, (line.top + line.bottom) / 2);
      if (layer) return layer;
      const c = solid(cs(n));
      if (c[3] * seen > 0.5) return c;
      if (image(cs(n)) !== "none") return null;
    }
    return stack.length ? bgOf(document.body) : null;
  };

  const doc = document.documentElement;
  if (doc.scrollWidth > innerWidth + 1) {
    const over = [...document.body.querySelectorAll("*")].filter((el) => visible(el) && el.getBoundingClientRect().right > innerWidth + 1 && !el.parentElement.closest(".t-scroll, .t-scrollbox"));
    const roots = over.filter((el) => !over.includes(el.parentElement)).slice(0, 3);
    add("dom-overflow-x", "error", roots[0] || "html", "документ шире окна: " + doc.scrollWidth + " > " + innerWidth + " px", "Найди элемент с фиксированной шириной, добавь min-width: 0 / flex-wrap или обрезку текста");
    for (const el of roots.slice(1)) add("dom-overflow-x", "error", el, "выходит за правый край на " + Math.round(el.getBoundingClientRect().right - innerWidth) + " px", "Ограничь ширину блока контейнером");
  }
  for (const el of all("body *")) {
    if (ignored(el) || !ownText(el) || el.closest(".t-scroll, .t-scrollbox, input, textarea, select, option")) continue;
    const s = cs(el);
    if (!/hidden|clip/.test(s.overflowX)) continue;
    if (el.scrollWidth > el.clientWidth + 1 && s.textOverflow !== "ellipsis") add("dom-overflow-x", "error", el, "текст обрезан без многоточия (" + el.scrollWidth + " > " + el.clientWidth + " px)", "Дай блоку white-space: nowrap; text-overflow: ellipsis или разреши перенос");
  }
  for (const el of all("body *")) {
    if (ignored(el) || !ownText(el) || el.closest(".t-scroll, .t-scrollbox, input, textarea, select, option")) continue;
    const s = cs(el);
    if (s.display === "inline" || s.overflowY !== "visible" || el.clientHeight === 0 || !/^(none)?$/.test(s.getPropertyValue("text-box-trim"))) continue;
    if (el.scrollHeight <= el.clientHeight + 2) continue;
    if (!styled || lineRects(el).some((r) => r.bottom > el.getBoundingClientRect().bottom + 2)) add("dom-overflow-y", "error", el, "текст вылезает за блок по высоте (" + el.scrollHeight + " > " + el.clientHeight + " px)", "Запрети перенос (white-space: nowrap + многоточие) или убери фиксированную высоту");
  }

  for (const el of all("select")) if (!styled || cs(el).appearance !== "base-select") add("dom-native-controls", "error", el, "нативный <select>", fix("Замени на .t-select / <Select> из набора", "Возьми список с выбором из набора стиля или оформи select через appearance: base-select"));
  for (const el of all("input[type=date], input[type=time], input[type=datetime-local], input[type=month], input[type=week]")) add("dom-native-controls", "error", el, "нативный пикер " + el.type, "Используй свой пикер или текстовое поле с маской");
  for (const el of all("button[title], [role=button][title]")) add("dom-native-controls", "error", el, "title на кнопке вызывает системный тултип", fix("Замени на aria-label и data-tip / <Tooltip>", "Замени на aria-label и подсказку из набора стиля"));

  let webkitBar = false;
  const walk = (rules) => { for (const r of rules) { if (r.selectorText && r.selectorText.includes("::-webkit-scrollbar")) webkitBar = true; if (r.cssRules) walk(r.cssRules); } };
  for (const sh of document.styleSheets) { try { walk(sh.cssRules); } catch (e) {} }
  if (!webkitBar) add("dom-scrollbar", "error", "html", "нет правила ::-webkit-scrollbar — виден системный скроллбар", "Подключи kockers.css или оформи ::-webkit-scrollbar");
  for (const el of [doc, ...document.body.querySelectorAll("*")]) {
    const s = cs(el);
    if (!/auto|scroll/.test(s.overflowY + s.overflowX) && el !== doc) continue;
    if (s.scrollbarWidth === "thin" || (s.scrollbarColor && s.scrollbarColor !== "auto")) {
      if (!ignored(el)) add("dom-scrollbar", "error", el === doc ? "html" : el, "scrollbar-width/scrollbar-color отключают ::-webkit-scrollbar", "Убери scrollbar-width и scrollbar-color");
    }
  }

  await document.fonts.ready;
  const faces = M.font ? [...document.fonts].filter((f) => f.family.toLowerCase().includes(M.font.toLowerCase())) : [];
  if (M.font && !faces.length) add("dom-fonts", "error", "html", "шрифт " + M.font + " не подключён", "Подключи fonts из набора (craft init)");
  else if (M.font && !faces.some((f) => f.status === "loaded")) add("dom-fonts", "error", "html", "шрифт " + M.font + " объявлен, но не загрузился", "Проверь пути к woff2 в @font-face");

  const corner = (s, r) => styled && s.borderTopLeftRadius.endsWith("%") ? px(s.borderTopLeftRadius) / 100 * Math.min(r.height, r.width) : px(s.borderTopLeftRadius);
  const fits = (v, radii, half) => radii.some((t) => v >= Math.min(t, half) - 1 && Math.min(v, half) <= Math.min(t, half) + 1);
  const shape = (radii) => radii.map((t) => t >= 999 ? "капсулы" : t + " px").join(" / ");
  const notBtn = ".t-field, .t-dropzone, .t-tg, .t-chip, .t-chip button, .t-seg button, th button, summary, [role=switch], [role=tab], [role=option], [role=menuitem], [role=checkbox], [role=radio]";
  for (const el of all("button, [role=button], a.t-btn")) {
    if (ignored(el) || el.matches(notBtn) || el.closest(".t-seg, .t-menu") || (styled && el.matches("[role=menu] *, [popover]:has(> button ~ button) > button"))) continue;
    const r = el.getBoundingClientRect();
    const s = cs(el);
    if (styled && ((el.style.height && s.position === "absolute") || (r.height >= 64 && [...el.querySelectorAll("img, video, canvas, svg")].some((n) => n.tagName !== "svg" || n.getBoundingClientRect().height >= 64)))) continue;
    if (r.height >= 64 && (el.querySelector("h1, h2, h3, h4, h5, h6, p") || ((s.flexDirection.startsWith("column") || (styled && /grid/.test(s.display) && s.whiteSpace !== "nowrap")) && el.children.length >= 2))) continue;
    const { sizes, radii } = M.button;
    if (sizes.length && r.height > Math.max(...sizes) + 2) add("dom-style-buttons", "error", el, "высота " + Math.round(r.height) + " px — текст переносится или кнопка раздута", "Кнопка " + sizes.join("/") + " с white-space: nowrap; длинную подпись сократи");
    else if (sizes.length && !near(r.height, sizes, 2)) add("dom-style-buttons", "error", el, "высота " + Math.round(r.height) + " px вне " + sizes.join("/"), fix("Используй .t-btn и модификаторы s32 / s48", "Возьми кнопку из набора стиля"));
    if (radii.length && !(styled && bare(s)) && !fits(corner(s, r), radii, Math.min(r.height, r.width) / 2)) add("dom-style-buttons", "error", el, "радиус " + s.borderTopLeftRadius + fix(" — не капсула", " вместо " + shape(radii)), fix("border-radius: 999px (капсула) или круг", "Возьми токен радиуса кнопки из tokens.css"));
    if (s.whiteSpace !== "nowrap" && ownText(el) && (!styled || new Set(lineRects(el).map((x) => Math.round(x.top))).size > 1)) add("dom-style-buttons", "warning", el, "white-space: " + s.whiteSpace, "Добавь white-space: nowrap");
  }

  for (const input of all("input:not([type]), input[type=text], input[type=search], input[type=email], input[type=password], input[type=number], input[type=tel], input[type=url]")) {
    if (ignored(input)) continue;
    const el = input.closest(".t-field") || input;
    const r = el.getBoundingClientRect();
    const s = cs(el);
    const { sizes, radii } = M.field;
    if (sizes.length && !near(r.height, sizes, 2)) add("dom-style-inputs", "error", el, "высота поля " + Math.round(r.height) + " px" + fix("", " вне " + sizes.join("/")), fix("Поле ввода — .t-field высотой 44", "Возьми поле из набора стиля"));
    if (radii.length && !(styled && bare(s)) && !fits(corner(s, r), radii, fix(21, Math.min(r.height, r.width) / 2))) add("dom-style-inputs", "error", el, "радиус " + s.borderTopLeftRadius + " вместо " + shape(radii), fix("border-radius: 999px", "Возьми токен радиуса поля из tokens.css"));
    if (!styled && px(s.borderTopWidth) > 0 && s.borderTopStyle !== "none" && rgba(s.borderTopColor)[3] > 0) add("dom-style-inputs", "error", el, "рамка " + s.borderTopWidth + " " + s.borderTopColor, "Убери рамку, фон var(--raised)");
  }

  for (const el of all(".t-chip, [class*=chip], [class*=badge]")) {
    if (ignored(el) || el.closest(".t-chip, [class*=chip], [class*=badge]") !== el || el.querySelector(".t-chip, [class*=chip]")) continue;
    const r = el.getBoundingClientRect();
    const s = cs(el);
    const { sizes } = M.chip;
    const tall = s.transform === "none" ? r.height : el.offsetHeight;
    if (sizes.length && !near(tall, sizes, 2)) add("dom-style-chips", "error", el, "высота чипа " + Math.round(tall) + " px" + fix("", " вне " + sizes.join("/")), fix("Чип 28 (или 22 в плотных местах): .t-chip", "Возьми чип из набора стиля"));
    if (!styled && Number(s.fontWeight) < 500) add("dom-style-chips", "error", el, "font-weight " + s.fontWeight, "Чипы — 500 или 700");
  }

  const cards = all(".t-card, [class*=card]").filter((el) => !ignored(el) && !el.parentElement.closest(".t-card, [class*=card]") && px(cs(el).borderTopLeftRadius) >= 12);
  if (!styled) for (const el of cards) {
    const s = cs(el);
    const colored = ["Top", "Right", "Bottom", "Left"].some((side) => px(s["border" + side + "Width"]) > 0 && s["border" + side + "Style"] !== "none" && rgba(s["border" + side + "Color"])[3] > 0.15);
    if (colored) add("dom-style-cards", "error", el, "рамка на карточке: " + s.borderTopWidth + " " + s.borderTopStyle + " " + s.borderTopColor, "Убери рамку, отдели карточку тоном поверхности");
    if (s.boxShadow !== "none" && !/fixed|absolute|sticky/.test(s.position)) add("dom-style-cards", "warning", el, "тень у карточки в потоке", "Карточки в потоке без теней, только тон surface");
  }
  const rows = new Map();
  for (const el of cards) {
    const parent = el.parentElement;
    if (!/grid/.test(cs(parent).display)) continue;
    const key = sel(parent) + "@" + Math.round(el.getBoundingClientRect().top);
    if (!rows.has(key)) rows.set(key, []);
    rows.get(key).push(el);
  }
  for (const group of rows.values()) {
    const hs = group.map((el) => el.getBoundingClientRect().height);
    if (group.length > 1 && Math.max(...hs) - Math.min(...hs) > 2) add("dom-style-cards", "error", group[hs.indexOf(Math.min(...hs))], "карточки одного ряда разной высоты: " + hs.map(Math.round).join(" / ") + " px", "align-items: stretch у сетки, футер карточки — margin-top: auto");
  }

  for (const el of all("img, picture, video, .ph, .t-pocket, [class*=pocket], [class*=thumb]")) {
    const rIn = px(cs(el).borderTopLeftRadius);
    if (!rIn || rIn >= 999 || ignored(el)) continue;
    let host = null;
    for (let n = el.parentElement, d = 0; n && d < 3; n = n.parentElement, d++) { if (px(cs(n).borderTopLeftRadius) >= 12) { host = n; break; } }
    if (!host) continue;
    const rOut = px(cs(host).borderTopLeftRadius);
    if (rOut >= 999) continue;
    const a = host.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    const padL = b.left - a.left;
    const padT = b.top - a.top;
    if (padL < 0 || padL > 32 || Math.abs(padL - padT) > 2) continue;
    if (Math.abs(rOut - padL - rIn) > 4) add("dom-concentric-radius", "warning", el, "радиус " + rIn + " при внешнем " + rOut + " и отступе " + Math.round(padL) + " (нужно ≈" + Math.max(0, Math.round(rOut - padL)) + ")", "Внутренний радиус = внешний − отступ");
  }

  const iconLink = document.querySelector("link[rel~=icon]");
  const iconFix = "Нарисуй знак продукта: плитка со скруглением и цельная цветная фигура, SVG — recipes/favicon";
  if (/^https?:/.test(location.protocol) || iconLink) {
    const href = iconLink ? iconLink.getAttribute("href") || "" : "/favicon.ico";
    if (/^data:,?$/.test(href) || !href) add("dom-favicon", "error", "head", "favicon — пустая заглушка", iconFix);
    else if (/\/(vite|react|next|vue|svelte|tauri|logo192)\.(svg|png|ico)(\?|$)/i.test(href)) add("dom-favicon", "error", "head", "favicon осталась от шаблона: " + href.slice(0, 80), iconFix);
    else {
      let res = null;
      let unread = false;
      try { res = await fetch(new URL(href, document.baseURI)); } catch (e) { unread = true; }
      const type = res ? res.headers.get("content-type") || "" : "";
      if (!unread && (!res.ok || /text\/(html|plain)/.test(type))) add("dom-favicon", "error", "head", iconLink ? "favicon не открывается: " + href.slice(0, 80) : "нет favicon", iconFix);
      else if (!unread && /svg/.test(type + href)) {
        const svg = new DOMParser().parseFromString(await res.text(), "image/svg+xml").documentElement;
        const shapes = [...svg.querySelectorAll("path, rect, circle, ellipse, polygon, polyline, line")];
        const outline = (n) => { for (let e = n; e && e.getAttribute; e = e.parentElement) { const f = e.getAttribute("fill"); if (f) return f === "none"; } return false; };
        if (/lucide|tabler|feather|heroicon/i.test(svg.getAttribute("class") || "") || (shapes.length && shapes.every(outline))) add("dom-favicon", "error", "head", "favicon — контурная иконка интерфейса, а не знак продукта", iconFix);
      }
    }
  }

  const title = all("h1").find((el) => !el.closest("dialog"));
  if (title) {
    const a = title.getBoundingClientRect();
    const second = all("h2").find((el) => {
      const b = el.getBoundingClientRect();
      return !el.closest("dialog, article, .t-card") && b.top >= a.bottom && b.top - a.bottom < 64 && Math.abs(b.left - a.left) < 8 && px(cs(el).fontSize) >= 20;
    });
    if (second && a.top + scrollY < 160) add("dom-double-header", "error", second, "двойная шапка: заголовок «" + second.textContent.trim().slice(0, 40) + "» сразу под «" + title.textContent.trim().slice(0, 40) + "»", "Оставь один h1 экрана, действия из шапки перенеси в его строку — anti-patterns/double-header");
  }
  if (!styled) for (const el of all("button, a.t-btn")) {
    const r = el.getBoundingClientRect();
    const svg = el.querySelector("svg");
    if (ignored(el) || !svg || el.textContent.trim() || r.width < 38 || Math.abs(r.width - r.height) > 2) continue;
    const size = Math.round(svg.getBoundingClientRect().width);
    if (size < 18) add("dom-style-icons", "warning", el, "иконка " + size + " px в кнопке " + Math.round(r.width) + " px — теряется", "Иконка 20 в кнопке 40/48, 16 только в 32");
  }

  for (const el of all("input[type=checkbox], input[type=radio], [role=checkbox], [role=radio], .t-ck, .t-rd")) {
    if (ignored(el) || el.closest("td, th") || el.querySelector(".t-ck, .t-rd, input[type=checkbox], input[type=radio]")) continue;
    const r = el.getBoundingClientRect();
    if (r.width > 40 || r.height > 40) continue;
    const forLbl = el.id ? document.querySelector('label[for="' + CSS.escape(el.id) + '"]') : null;
    const wrapLbl = el.closest("label, .t-choice");
    const scope = forLbl || wrapLbl || el.nextElementSibling || el.previousElementSibling;
    if (!scope || !visible(scope)) continue;
    const w = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    let node = null;
    while (w.nextNode()) {
      const n = w.currentNode;
      if (n.textContent.trim() && !el.contains(n) && n.parentElement && visible(n.parentElement)) { node = n; break; }
    }
    if (!node) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const line = [...range.getClientRects()].find((x) => x.width > 1 && x.height > 1);
    if (!line) continue;
    const gapX = line.left >= r.right - 2 ? line.left - r.right : r.left >= line.right - 2 ? r.left - line.right : -1;
    if (gapX < 0 || gapX > 40) continue;
    const host = node.parentElement.getBoundingClientRect();
    const cy = (r.top + r.bottom) / 2;
    const dy = Math.min(Math.abs(cy - (line.top + line.bottom) / 2), Math.abs(cy - (host.top + host.bottom) / 2));
    if (dy > 3) add("dom-choice-align", "error", el, "чекбокс смещён от подписи на " + Math.round(dy) + " px по вертикали", "Поставь чекбокс и подпись в один flex-ряд с align-items: center (.t-choice)");
  }

  for (const img of document.images) if (img.complete && img.getAttribute("src") && img.naturalWidth === 0) add("dom-health", "error", img, "картинка не загрузилась: " + img.getAttribute("src").slice(0, 80), "Проверь путь или покажи заглушку");
  let low = 0;
  const scrolls = styled ? [doc, ...document.querySelectorAll("body, body *")].map((n) => [n, n.scrollLeft, n.scrollTop]) : [];
  const reach = new CSSStyleSheet();
  reach.replaceSync("* { pointer-events: auto !important }");
  if (styled) document.adoptedStyleSheets.push(reach);
  for (const el of all("body *")) {
    if (!ownText(el) || ignored(el) || el.closest("[disabled], [aria-disabled=true]") || low >= 15) continue;
    const s = cs(el);
    const large = px(s.fontSize) >= 24 || (px(s.fontSize) >= 18.66 && Number(s.fontWeight) >= 700);
    const need = large ? 3 : 4.5;
    const measure = () => {
      const color = cs(el).color;
      const fg = rgba(color);
      const bg = styled ? layerUnder(el) : bgOf(el);
      if (!bg || fg[3] < 0.1) return null;
      const mix = fg.slice(0, 3).map((v, i) => v * fg[3] + bg[i] * (1 - fg[3]));
      const l1 = lum(mix), l2 = lum(bg);
      return { color, bg, ratio: (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05) };
    };
    let got = measure();
    const until = movedAt + 1000;
    while (got && got.ratio < need && performance.now() < until) {
      await new Promise((r) => setTimeout(r, 100));
      got = measure();
    }
    if (got && got.ratio < need) { low++; add("dom-health", "error", el, "контраст " + got.ratio.toFixed(2) + ":1 (" + got.color + " на rgb(" + got.bg.slice(0, 3).join(", ") + "))", "Возьми fg / dim из палитры стиля"); }
  }
  if (styled) {
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((x) => x !== reach);
    for (const [n, left, top] of scrolls) if (n.scrollLeft !== left || n.scrollTop !== top) n.scrollTo({ left, top, behavior: "instant" });
  }
  return out;
})`;
var MAC_BROWSERS = [
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium"
];
var LINUX_BROWSERS = ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge", "microsoft-edge-stable"];
function findBrowser() {
  const env = process.env.KOCKERS_BROWSER?.trim();
  if (env && fs5.existsSync(env)) return env;
  if (process.platform === "win32") {
    const roots = [process.env["ProgramFiles(x86)"], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean);
    for (const root of roots) {
      for (const rel of ["Microsoft\\Edge\\Application\\msedge.exe", "Google\\Chrome\\Application\\chrome.exe"]) {
        const p = path5.join(root, rel);
        if (fs5.existsSync(p)) return p;
      }
    }
    return null;
  }
  if (process.platform === "darwin") return MAC_BROWSERS.find((p) => fs5.existsSync(p)) ?? null;
  for (const name of LINUX_BROWSERS) {
    const r = spawnSync("which", [name], { encoding: "utf8" });
    if (r.status === 0 && r.stdout.trim()) return r.stdout.trim();
  }
  return null;
}
var Cdp = class _Cdp {
  constructor(ws) {
    this.ws = ws;
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id !== void 0) {
        const p = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) p?.reject(new Error(`${msg.error.message}`));
        else p?.resolve(msg.result);
      } else {
        for (const l of this.listeners) l(msg);
      }
    });
  }
  id = 0;
  pending = /* @__PURE__ */ new Map();
  listeners = [];
  static connect(url) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      ws.addEventListener("open", () => resolve(new _Cdp(ws)), { once: true });
      ws.addEventListener("error", () => reject(new Error("\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0438\u0442\u044C\u0441\u044F \u043A \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0443 \u043F\u043E CDP")), { once: true });
    });
  }
  send(method, params = {}, sessionId) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params, ...sessionId ? { sessionId } : {} }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
  on(listener) {
    this.listeners.push(listener);
  }
  waitFor(method, sessionId, timeoutMs) {
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, timeoutMs);
      this.on((e) => {
        if (e.method === method && e.sessionId === sessionId) {
          clearTimeout(timer);
          resolve();
        }
      });
    });
  }
  close() {
    this.ws.close();
  }
};
function launch(browser, profileDir, timeoutMs) {
  const proc = spawn(
    browser,
    [
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${profileDir}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--disable-background-networking",
      "--disable-sync",
      "--mute-audio",
      "about:blank"
    ],
    { stdio: ["ignore", "ignore", "pipe"] }
  );
  return new Promise((resolve, reject) => {
    let buf = "";
    const timer = setTimeout(() => reject(new Error("\u0411\u0440\u0430\u0443\u0437\u0435\u0440 \u043D\u0435 \u043E\u0442\u0432\u0435\u0442\u0438\u043B \u0437\u0430 \u043E\u0442\u0432\u0435\u0434\u0451\u043D\u043D\u043E\u0435 \u0432\u0440\u0435\u043C\u044F")), timeoutMs);
    proc.on("error", (e) => {
      clearTimeout(timer);
      reject(e);
    });
    proc.stderr.on("data", (chunk) => {
      buf += chunk.toString();
      const m = /DevTools listening on (ws:\/\/\S+)/.exec(buf);
      if (m) {
        clearTimeout(timer);
        resolve({ proc, wsUrl: m[1] });
      }
    });
  });
}
async function killTree(proc) {
  if (proc.exitCode !== null || proc.signalCode !== null || !proc.pid) return;
  const exited = new Promise((resolve) => {
    proc.once("exit", resolve);
    setTimeout(resolve, 5e3);
  });
  if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(proc.pid), "/T", "/F"], { stdio: "ignore" });
  else proc.kill("SIGKILL");
  await exited;
}
async function removeDir(dir) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    try {
      fs5.rmSync(dir, { recursive: true, force: true });
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 250));
    }
  }
}
var PAGE_TYPES = {
  ".html": "text/html",
  ".htm": "text/html",
  ".xhtml": "application/xhtml+xml",
  ".css": "text/css",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".wasm": "application/wasm"
};
async function servePage(fileUrl) {
  const source = new URL(fileUrl);
  const pagePath = fileURLToPath2(source);
  if (!fs5.existsSync(pagePath) || !fs5.statSync(pagePath).isFile()) throw new Error(`\u0421\u0442\u0440\u0430\u043D\u0438\u0446\u0430 \u043D\u0435 \u043E\u0442\u043A\u0440\u044B\u043B\u0430\u0441\u044C: \u0444\u0430\u0439\u043B \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D (${pagePath})`);
  const page = fs5.realpathSync.native(pagePath);
  const root = path5.dirname(page);
  const server = http.createServer((req, res) => {
    try {
      const file = fs5.realpathSync.native(path5.join(root, decodeURIComponent(new URL(req.url ?? "/", "http://127.0.0.1").pathname)));
      const rel = path5.relative(root, file);
      if (path5.isAbsolute(rel) || rel.split(path5.sep).some((part) => part.startsWith("."))) throw new Error("outside");
      const body = fs5.readFileSync(file);
      const type = PAGE_TYPES[path5.extname(file).toLowerCase()];
      res.writeHead(200, { "Cache-Control": "no-store", ...type ? { "Content-Type": type } : {} }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const { port } = server.address();
  return {
    url: `http://127.0.0.1:${port}/${encodeURIComponent(path5.basename(page))}${source.search}${source.hash}`,
    close: () => {
      server.close();
      server.closeAllConnections();
    }
  };
}
async function runAudit(options) {
  if (typeof WebSocket === "undefined") throw new Error("craft audit \u0442\u0440\u0435\u0431\u0443\u0435\u0442 Node.js 22+ (\u0432\u0441\u0442\u0440\u043E\u0435\u043D\u043D\u044B\u0439 WebSocket)");
  if (!/^(?:https?|file):\/\//i.test(options.url)) throw new Error(`\u0410\u0434\u0440\u0435\u0441 \u0434\u043E\u043B\u0436\u0435\u043D \u043D\u0430\u0447\u0438\u043D\u0430\u0442\u044C\u0441\u044F \u0441 http://, https:// \u0438\u043B\u0438 file:// (\u043F\u043E\u043B\u0443\u0447\u0435\u043D\u043E: ${options.url})`);
  const browser = options.browserPath ?? findBrowser();
  if (!browser) throw new Error("\u041D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D Edge, Chrome \u0438\u043B\u0438 Chromium. \u0423\u043A\u0430\u0436\u0438 \u043F\u0443\u0442\u044C \u0432 KOCKERS_BROWSER");
  const measures = auditMeasures(options.style);
  const viewports = options.viewports ?? AUDIT_VIEWPORTS;
  const themes = options.themes ?? ["dark", "light"];
  const timeoutMs = options.timeoutMs ?? 2e4;
  const outDir = path5.resolve(options.outDir ?? path5.join(os3.tmpdir(), `kockers-audit-${Date.now()}`));
  const profileDir = fs5.mkdtempSync(path5.join(os3.tmpdir(), "kockers-audit-profile-"));
  let proc = null;
  let cdp = null;
  let local = null;
  const merged = /* @__PURE__ */ new Map();
  const screenshots = [];
  try {
    if (/^file:/i.test(options.url)) local = await servePage(options.url);
    const pageUrl = local?.url ?? options.url;
    const launched = await launch(browser, profileDir, timeoutMs);
    proc = launched.proc;
    cdp = await Cdp.connect(launched.wsUrl);
    const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
    const s = (method, params = {}) => cdp.send(method, params, sessionId);
    let healthLog = [];
    cdp.on((e) => {
      if (e.sessionId !== sessionId) return;
      if (e.method === "Runtime.exceptionThrown") {
        const d = e.params.exceptionDetails;
        healthLog.push(`pageerror: ${(d.exception?.description ?? d.text ?? "").split("\n")[0].slice(0, 140)}`);
      } else if (e.method === "Runtime.consoleAPICalled" && e.params.type === "error") {
        const args = e.params.args;
        healthLog.push(`console.error: ${args.map((a) => String(a.value ?? a.description ?? "")).join(" ").slice(0, 140)}`);
      } else if (e.method === "Log.entryAdded") {
        const entry = e.params.entry;
        if (entry.level === "error" && !/favicon\.ico/.test(entry.url ?? "")) healthLog.push(`console.error: ${entry.text.slice(0, 140)}`);
      }
    });
    await s("Page.enable");
    await s("Runtime.enable");
    await s("Log.enable");
    fs5.mkdirSync(outDir, { recursive: true });
    for (const vp of viewports) {
      for (const theme of themes) {
        const ctx = `${vp.width} ${theme}`;
        healthLog = [];
        await s("Emulation.setDeviceMetricsOverride", { width: vp.width, height: vp.height, deviceScaleFactor: 1, mobile: vp.width < 768 });
        await s("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: theme }] });
        const open = async () => {
          const loaded = cdp.waitFor("Page.loadEventFired", sessionId, timeoutMs);
          const nav = await s("Page.navigate", { url: pageUrl });
          if (nav.errorText) throw new Error(`\u0421\u0442\u0440\u0430\u043D\u0438\u0446\u0430 \u043D\u0435 \u043E\u0442\u043A\u0440\u044B\u043B\u0430\u0441\u044C: ${nav.errorText}`);
          await loaded;
        };
        await open();
        if (options.seed) {
          const seeded = await s("Runtime.evaluate", { expression: options.seed, awaitPromise: true });
          if (seeded.exceptionDetails) throw new Error(`\u0421\u043A\u0440\u0438\u043F\u0442 \u0434\u0430\u043D\u043D\u044B\u0445 \u0443\u043F\u0430\u043B: ${JSON.stringify(seeded.exceptionDetails).slice(0, 300)}`);
          await open();
        }
        await s("Runtime.evaluate", {
          expression: `document.documentElement.dataset.theme = ${JSON.stringify(theme)}; ${measures.styleId ? "dispatchEvent(new Event('resize')); document.fonts.ready.then(() => " : "("}new Promise((r) => setTimeout(r, 400)))`,
          awaitPromise: true
        });
        const record = (found, where) => {
          for (const f of found) {
            const key = `${f.ruleId}|${f.selector}|${f.fact.replace(/[\d.]+/g, "#")}`;
            const prev = merged.get(key);
            if (prev) prev.contexts.push(where);
            else merged.set(key, { ...f, contexts: [where] });
          }
        };
        const shoot = async (name) => {
          const shot = await s("Page.captureScreenshot", { format: "png" });
          const file = path5.join(outDir, `${name}.png`);
          fs5.writeFileSync(file, Buffer.from(String(shot.data), "base64"));
          screenshots.push(file);
        };
        const check = async (where, shotName, roam) => {
          if (measures.styleId) await shoot(shotName);
          const res = await s("Runtime.evaluate", { expression: `${PAGE_AUDIT}(${JSON.stringify({ ...measures, roam })})`, awaitPromise: true, returnByValue: true });
          if (res.exceptionDetails) throw new Error(`\u0410\u0443\u0434\u0438\u0442 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u044B \u0443\u043F\u0430\u043B: ${JSON.stringify(res.exceptionDetails).slice(0, 300)}`);
          const found = res.result.value ?? [];
          for (const line of healthLog) found.push({ ruleId: "dom-health", severity: "error", selector: "page", fact: line, fix: "\u0418\u0441\u043F\u0440\u0430\u0432\u044C \u043E\u0448\u0438\u0431\u043A\u0443 \u0432 \u043A\u043E\u043D\u0441\u043E\u043B\u0438" });
          healthLog = [];
          record(found, where);
          if (!measures.styleId) await shoot(shotName);
        };
        const base = vp === viewports[0] ? theme : `${theme}-${vp.width}`;
        await check(ctx, base, true);
        for (const [i, selector] of (options.clicks ?? []).entries()) {
          const where = `${ctx} \u2192 ${selector}`;
          const step = await s("Runtime.evaluate", { expression: clickStep(selector), awaitPromise: true, returnByValue: true });
          const r = step.result.value ?? { missing: true, over: 0 };
          if (r.missing) {
            record([{ ruleId: "dom-step", severity: "error", selector, fact: "\u044D\u043B\u0435\u043C\u0435\u043D\u0442 \u0434\u043B\u044F \u043A\u043B\u0438\u043A\u0430 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D", fix: "\u041F\u0440\u043E\u0432\u0435\u0440\u044C \u0441\u0435\u043B\u0435\u043A\u0442\u043E\u0440 \u0432 --click \u0438\u043B\u0438 \u0434\u0430\u043D\u043D\u044B\u0435 \u0438\u0437 --seed" }], where);
            break;
          }
          if (r.over > 1) {
            record([{ ruleId: "dom-step-overflow", severity: "error", selector, fact: `\u0432\u043E \u0432\u0440\u0435\u043C\u044F \u043F\u0435\u0440\u0435\u0445\u043E\u0434\u0430 \u043F\u043E\u0441\u043B\u0435 \u043A\u043B\u0438\u043A\u0430 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0430 \u0448\u0438\u0440\u0435 \u043E\u043A\u043D\u0430 \u043D\u0430 ${r.over} px`, fix: "\u0423\u043A\u043E\u0440\u043E\u0442\u0438 \u0438\u043B\u0438 \u043E\u0433\u0440\u0430\u043D\u0438\u0447\u044C \u043F\u0435\u0440\u0435\u0445\u043E\u0434 (view transition, \u0430\u043D\u0438\u043C\u0430\u0446\u0438\u044F), \u0443\u0431\u0435\u0440\u0438 \u0438\u0441\u0442\u043E\u0447\u043D\u0438\u043A \u0433\u043E\u0440\u0438\u0437\u043E\u043D\u0442\u0430\u043B\u044C\u043D\u043E\u0433\u043E \u043F\u0435\u0440\u0435\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u044F" }], where);
          }
          await check(where, `${base}-${i + 1}`, i + 1 === options.clicks?.length);
        }
      }
    }
  } finally {
    cdp?.close();
    if (proc) await killTree(proc);
    local?.close();
    await removeDir(profileDir);
  }
  const issues = [...merged.values()].sort((a, b) => a.severity === b.severity ? a.ruleId.localeCompare(b.ruleId) : a.severity === "error" ? -1 : 1);
  return {
    url: options.url,
    browser,
    issues,
    summary: {
      errors: issues.filter((i) => i.severity === "error").length,
      warnings: issues.filter((i) => i.severity === "warning").length
    },
    screenshots,
    ...measures.styleId ? { style: { id: measures.styleId, skipped: skippedChecks(measures) } } : {}
  };
}
function formatAuditReport(result) {
  const lines = result.issues.map(
    (i) => `${i.severity === "error" ? "FAIL" : "WARN"} [${i.ruleId}] ${i.selector} \u2014 ${i.fact} \u2192 ${i.fix} (${i.contexts.join(", ")})`
  );
  lines.push("", `\u0418\u0442\u043E\u0433\u043E: \u043E\u0448\u0438\u0431\u043E\u043A ${result.summary.errors}, \u043F\u0440\u0435\u0434\u0443\u043F\u0440\u0435\u0436\u0434\u0435\u043D\u0438\u0439 ${result.summary.warnings}.`);
  if (result.style) lines.push(`\u041C\u0435\u0440\u043A\u0438 \u0432\u0437\u044F\u0442\u044B \u0438\u0437 \u0441\u0442\u0438\u043B\u044F ${result.style.id}. \u041D\u0435 \u043F\u0440\u043E\u0432\u0435\u0440\u0435\u043D\u043E: ${result.style.skipped.join(", ")}.`);
  if (result.screenshots.length) lines.push(`\u0421\u043A\u0440\u0438\u043D\u0448\u043E\u0442\u044B: ${result.screenshots.join(", ")}`);
  return lines.join("\n");
}

// src/core/kit.ts
import fs6 from "node:fs";
import path6 from "node:path";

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
  if (tokens.tiers?.items?.length) {
    const tierBlock = (selector, tierTokens, theme, indent = "") => {
      const lines = [`${indent}${selector} {`];
      for (const [name, val] of Object.entries(tierTokens)) {
        const resolved = val[theme] ?? val[first];
        if (resolved !== void 0) lines.push(`${indent}  --${name}: ${cssRef(resolved)};`);
      }
      lines.push(`${indent}}`);
      return lines.join("\n");
    };
    for (const item of tokens.tiers.items) {
      const sel = `[data-tier="${item.id}"]`;
      out.push(
        tierBlock(`${sel}, [data-theme="${first}"]${sel}, [data-theme="${first}"] ${sel}`, item.tokens, first),
        `@media (prefers-color-scheme: ${second}) {
${tierBlock(`:root:not([data-theme="${first}"]) ${sel}, :root:not([data-theme="${first}"])${sel}`, item.tokens, second, "  ")}
}`,
        tierBlock(`[data-theme="${second}"]${sel}, [data-theme="${second}"] ${sel}`, item.tokens, second)
      );
    }
  }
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
      const fs11 = s.fontStretch ? ` font-stretch: ${s.fontStretch};` : "";
      const tt = s.textTransform ? ` text-transform: ${s.textTransform};` : "";
      out.push(`.${s.name} { font-family: var(--font-${s.family ?? group.family}); font-size: ${s.fontSize}; line-height: ${s.lineHeight}; font-weight: ${s.fontWeight};${fs11}${ls}${tt} }`);
    }
  }
  for (const f of tokens.type.fonts) {
    const ur = f.unicodeRange ? ` unicode-range: ${f.unicodeRange};` : "";
    const st = f.stretch ? ` font-stretch: ${f.stretch};` : "";
    out.push(`@font-face { font-family: "${f.family}"; src: url("${f.file}") format("woff2"); font-weight: ${f.weight};${st} font-style: normal; font-display: swap;${ur} }`);
  }
  const hasCard24 = tokens.radius.tokens.some((t) => t.name === "radius-24");
  const radiusNames = hasCard24 ? { "radius-12": "mini", "radius-20": "block", "radius-24": "card", "radius-28": "sheet", "radius-full": "pill" } : { "radius-5": "key", "radius-6": "key", "radius-8": "slot", "radius-12": "mini", "radius-16": "tile", "radius-20": "pocket", "radius-28": "card", "radius-full": "pill" };
  const tw = ['@import "./tokens.css";', "", "@theme inline {"];
  tw.push(...tokens.color.tokens.map((t) => `  --color-${t.name}: var(--${t.name});`), "");
  tw.push(...tokens.radius.tokens.filter((t) => radiusNames[t.name]).map((t) => `  --radius-${radiusNames[t.name]}: ${String(t.value)};`), "");
  if (tokens.type.families.display) tw.push(`  --font-display: ${tokens.type.families.display};`);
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
var KIT_STACKS = ["html", "react", "android-compose"];
var PACKAGE_RE = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)*$/;
var DEFAULT_PACKAGE = "ui.kockers";
var STYLE_ID_RE2 = /^[a-z0-9][a-z0-9-]*$/;
function kitRoot(rootDir, styleId) {
  if (!STYLE_ID_RE2.test(styleId)) throw new Error(`\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0439 id \u0441\u0442\u0438\u043B\u044F: "${styleId}".`);
  const dir = path6.join(rootDir, "knowledge", "styles", styleId, "kit");
  if (!fs6.existsSync(path6.join(dir, "registry.json"))) {
    throw new Error(`\u0423 \u0441\u0442\u0438\u043B\u044F "${styleId}" \u043D\u0435\u0442 \u0433\u043E\u0442\u043E\u0432\u043E\u0433\u043E \u043D\u0430\u0431\u043E\u0440\u0430 kit/registry.json.`);
  }
  return dir;
}
function insideOf(base, rel) {
  const abs = path6.resolve(base, rel);
  const relBack = path6.relative(base, abs);
  if (relBack.startsWith("..") || path6.isAbsolute(relBack)) {
    throw new Error(`\u041F\u0443\u0442\u044C "${rel}" \u0432\u044B\u0445\u043E\u0434\u0438\u0442 \u0437\u0430 \u043F\u0440\u0435\u0434\u0435\u043B\u044B "${base}".`);
  }
  return abs;
}
function loadKitRegistry(rootDir, styleId) {
  return JSON.parse(fs6.readFileSync(path6.join(kitRoot(rootDir, styleId), "registry.json"), "utf8"));
}
function listKitComponents(rootDir, styleId) {
  return loadKitRegistry(rootDir, styleId).components.map((c) => ({
    name: c.name,
    title: c.title,
    stacks: KIT_STACKS.filter((s) => componentFiles(c, s).length > 0),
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
    if (componentFiles(comp, stack).length === 0) {
      const other = KIT_STACKS.filter((s) => componentFiles(comp, s).length > 0).join(" \u0438\u043B\u0438 ");
      throw new Error(`\u0423 \u043A\u043E\u043C\u043F\u043E\u043D\u0435\u043D\u0442\u0430 "${comp.name}" \u043D\u0435\u0442 \u0432\u0435\u0440\u0441\u0438\u0438 \u0434\u043B\u044F ${stack}${other ? `, \u0432\u043E\u0437\u044C\u043C\u0438 --stack ${other}` : ""}.`);
    }
    const deps = stack === "react" ? comp.react?.registryDeps : stack === "android-compose" ? comp.compose?.registryDeps : [];
    for (const dep of deps ?? []) visit(dep, comp.name);
    ordered.push(comp);
  };
  for (const n of names) visit(n);
  return ordered;
}
function componentFiles(comp, stack) {
  if (stack === "react") return comp.react?.files ?? [];
  if (stack === "android-compose") return comp.compose?.files ?? [];
  return comp.html ? [comp.html] : [];
}
function composePackage(pkg) {
  const value = pkg?.trim() || DEFAULT_PACKAGE;
  if (!PACKAGE_RE.test(value)) throw new Error(`\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0439 \u043F\u0430\u043A\u0435\u0442 Kotlin: "${value}" (\u043D\u0430\u043F\u0440\u0438\u043C\u0435\u0440, com.example.app.ui.kockers).`);
  return value;
}
function composeDir(pkg) {
  return `app/src/main/java/${pkg.replaceAll(".", "/")}`;
}
function readKitFile(abs, pkg) {
  return pkg === null ? fs6.readFileSync(abs) : fs6.readFileSync(abs, "utf8").replaceAll("__PACKAGE__", pkg);
}
function usageOf(base, comp, stack) {
  if (stack === "android-compose") return comp.compose?.usage ?? comp.usage;
  return stack === "html" && comp.html ? fs6.readFileSync(insideOf(base, comp.html), "utf8").trim() : comp.usage;
}
function writeFile(target, content, force, results, cwd) {
  const rel = path6.relative(cwd, target).split(path6.sep).join("/");
  if (fs6.existsSync(target) && !force) {
    results.push({ path: rel, status: "skipped" });
    return;
  }
  fs6.mkdirSync(path6.dirname(target), { recursive: true });
  fs6.writeFileSync(target, content);
  results.push({ path: rel, status: "written" });
}
function importDir(cwd, abs) {
  const rel = path6.relative(cwd, abs).split(path6.sep).join("/");
  return rel.startsWith(".") ? rel : `./${rel}`;
}
function initKit(rootDir, opts) {
  const base = kitRoot(rootDir, opts.style);
  const registry = loadKitRegistry(rootDir, opts.style);
  if (opts.accent !== void 0 && !KIT_ACCENTS.includes(opts.accent)) {
    throw new Error(`\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u044B\u0439 \u0430\u043A\u0446\u0435\u043D\u0442 "${opts.accent}". \u0414\u043E\u0441\u0442\u0443\u043F\u043D\u044B: ${KIT_ACCENTS.join(", ")}.`);
  }
  if (opts.stack === "android-compose") return initComposeKit(base, registry, opts);
  if (registry.core.files.length === 0) {
    throw new Error(`\u0423 \u0441\u0442\u0438\u043B\u044F "${opts.style}" \u043D\u0435\u0442 \u0432\u0435\u0431-\u043D\u0430\u0431\u043E\u0440\u0430, \u0432\u043E\u0437\u044C\u043C\u0438 --stack android-compose.`);
  }
  const iconsDir = path6.join(base, "icons");
  if (opts.icons && !fs6.existsSync(iconsDir)) throw new Error(`\u0423 \u0441\u0442\u0438\u043B\u044F "${opts.style}" \u043D\u0435\u0442 \u043E\u0442\u0434\u0435\u043B\u044C\u043D\u044B\u0445 \u0444\u0430\u0439\u043B\u043E\u0432 \u0438\u043A\u043E\u043D\u043E\u043A, \u0443\u0431\u0435\u0440\u0438 --icons.`);
  const target = insideOf(opts.cwd, opts.dir ?? (opts.stack === "react" ? "src/kockers" : "kockers"));
  const results = [];
  for (const rel of registry.core.files) {
    let content = fs6.readFileSync(insideOf(base, rel));
    if (rel === "tokens.css" && opts.accent) {
      const tokens = JSON.parse(fs6.readFileSync(path6.join(base, "..", "tokens.json"), "utf8"));
      if (!tokens.color.tokens.some((t) => t.name === `acc-${opts.accent}`)) throw new Error(`\u0423 \u0441\u0442\u0438\u043B\u044F "${opts.style}" \u043E\u0434\u0438\u043D \u0430\u043A\u0446\u0435\u043D\u0442, --accent \u0434\u043B\u044F \u043D\u0435\u0433\u043E \u043D\u0435 \u0437\u0430\u0434\u0430\u0451\u0442\u0441\u044F.`);
      content = renderKitCss(withAccent(tokens, opts.accent)).tokensCss;
    }
    writeFile(insideOf(target, rel), content, Boolean(opts.force), results, opts.cwd);
  }
  if (opts.icons) {
    for (const f of fs6.readdirSync(iconsDir).filter((n) => n.endsWith(".svg"))) {
      writeFile(insideOf(target, `icons/${f}`), fs6.readFileSync(path6.join(iconsDir, f)), Boolean(opts.force), results, opts.cwd);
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
function initComposeKit(base, registry, opts) {
  const core = registry.core.compose;
  if (!core) throw new Error(`\u0423 \u0441\u0442\u0438\u043B\u044F "${opts.style}" \u043D\u0435\u0442 \u043D\u0430\u0431\u043E\u0440\u0430 \u0434\u043B\u044F android-compose.`);
  if (opts.accent !== void 0) throw new Error("\u0410\u043A\u0446\u0435\u043D\u0442 \u0434\u043B\u044F android-compose \u0437\u0430\u0434\u0430\u0451\u0442\u0441\u044F \u0432 Tokens.kt \u043F\u043E\u0441\u043B\u0435 init.");
  const pkg = composePackage(opts.package);
  const target = insideOf(opts.cwd, opts.dir ?? composeDir(pkg));
  const results = [];
  for (const rel of core.files) {
    writeFile(insideOf(target, path6.basename(rel)), readKitFile(insideOf(base, rel), pkg), Boolean(opts.force), results, opts.cwd);
  }
  return {
    style: opts.style,
    stack: opts.stack,
    dir: importDir(opts.cwd, target),
    package: pkg,
    accent: null,
    files: results,
    imports: core.setup.map((l) => l.replaceAll("{package}", pkg)),
    tailwind: []
  };
}
function addKitComponents(rootDir, opts) {
  if (opts.names.length === 0) throw new Error("\u0423\u043A\u0430\u0436\u0438 \u0445\u043E\u0442\u044F \u0431\u044B \u043E\u0434\u0438\u043D \u043A\u043E\u043C\u043F\u043E\u043D\u0435\u043D\u0442.");
  const base = kitRoot(rootDir, opts.style);
  const registry = loadKitRegistry(rootDir, opts.style);
  const comps = resolveComponents(registry, opts.names, opts.stack);
  const compose = opts.stack === "android-compose";
  const pkg = compose ? composePackage(opts.package) : null;
  const defaultDir = pkg !== null ? composeDir(pkg) : opts.stack === "react" ? "src/components/ui" : "kockers/components";
  const target = insideOf(opts.cwd, opts.dir ?? defaultDir);
  const results = [];
  const done = /* @__PURE__ */ new Set();
  for (const comp of comps) {
    for (const rel of componentFiles(comp, opts.stack)) {
      if (done.has(rel)) continue;
      done.add(rel);
      writeFile(insideOf(target, path6.basename(rel)), readKitFile(insideOf(base, rel), pkg), Boolean(opts.force), results, opts.cwd);
    }
  }
  const requested = new Set(opts.names.map((n) => n.trim().toLowerCase()));
  return {
    style: opts.style,
    stack: opts.stack,
    dir: importDir(opts.cwd, target),
    components: comps.map((c) => c.name),
    files: results,
    peerDependencies: compose ? [] : [...new Set(comps.flatMap((c) => c.react?.peerDependencies ?? []))],
    usage: comps.filter((c) => requested.has(c.name)).map((c) => ({ name: c.name, usage: usageOf(base, c, opts.stack) }))
  };
}

// src/core/checker.ts
import fs7 from "node:fs";
import path7 from "node:path";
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
  return UI_EXTENSIONS.has(path7.extname(filePath).toLowerCase());
}
function isTextCheckableFile(filePath) {
  if (!filePath) return false;
  return TEXT_EXTENSIONS.has(path7.extname(filePath).toLowerCase());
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
function blankBetween(text, open, close) {
  let out = "";
  let pos = 0;
  for (; ; ) {
    const start = text.indexOf(open, pos);
    const end = start < 0 ? -1 : text.indexOf(close, start + open.length);
    if (end < 0) return out + text.slice(pos);
    const next = end + close.length;
    out += text.slice(pos, start) + text.slice(start, next).replace(/[^\r\n]/g, " ");
    pos = next;
  }
}
function stripBlockCommentsPreservingLines(content) {
  return blankBetween(blankBetween(content, "/*", "*/"), "<!--", "-->");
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
  return RADIUS_NONZERO_RE.test(enclosingBlock(lines, lineIndex));
}
function enclosingBlock(lines, lineIndex) {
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
    return lines.slice(Math.max(0, lineIndex - 8), Math.min(lines.length, lineIndex + 9)).join("\n");
  }
  depth = 0;
  for (let i = start; i < lines.length; i += 1) {
    for (const ch of lines[i]) {
      if (ch === "{") depth += 1;
      else if (ch === "}") {
        depth -= 1;
        if (depth <= 0) {
          end = i;
          return lines.slice(start, end + 1).join("\n");
        }
      }
    }
  }
  return lines.slice(start).join("\n");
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
var lastLine = { text: "", index: 0, line: 1 };
function lineNumberAt(text, index) {
  const resume = lastLine.text === text && lastLine.index <= index;
  let line = resume ? lastLine.line : 1;
  for (let i = resume ? lastLine.index : 0; i < index && i < text.length; i += 1) {
    if (text.charCodeAt(i) === 10) line += 1;
  }
  lastLine = { text, index, line };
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
function checkUiLines(strippedContent, fileLabel, allowHtmlTags, issues, styleId) {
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
    if (styleId !== "kockers-premium-street") {
      HARD_SHADOW_RE.lastIndex = 0;
      let shMatch;
      while ((shMatch = HARD_SHADOW_RE.exec(clean)) !== null) {
        const val = styleId === "kockers-lacuna" ? shMatch[2].replace(/\binset\s[^,]*/g, "") : shMatch[2];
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
      if (styleId === "kockers-lacuna" && /^<select\b[^<]*?\bclass(?:Name)?\s*=\s*["'{][^<]{0,200}?\bl-select\b/i.test(strippedContent.slice(m.index, m.index + 500))) continue;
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
    const nativeInputRe = /<input\b[^>]{0,5000}\btype\s*=\s*["'](?:date|time|datetime-local|month|week)["'][^>]*>/gi;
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
    const btnTitleRe = /<button\b[^>]{0,5000}?(?<![-\w])title\s*=\s*["'{][^>]*>/gi;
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
var STRICT_STYLE_RULES = /* @__PURE__ */ new Set([
  "no-native-pickers",
  "no-side-border-radius",
  "card-colored-border",
  "input-not-pill",
  "light-weight-control",
  "missing-custom-scrollbar",
  "compose-side-stripe"
]);
var RADIUS_SCALE = /* @__PURE__ */ new Set([0, 6, 12, 16, 20, 28, 999]);
var STREET_RADIUS_SCALE = /* @__PURE__ */ new Set([0, 8, 12, 20, 24, 28, 999]);
var RADIUS_TOKENS = { kbd: 6, mini: 12, tile: 16, pocket: 20, block: 20, card: 28, sheet: 28, control: 999, full: 999 };
var STREET_RADIUS_TOKENS = { mini: 12, block: 20, card: 24, sheet: 28, control: 999, full: 999 };
var LACUNA_RADIUS_SCALE = /* @__PURE__ */ new Set([0, 5, 8, 12, 999]);
var LACUNA_RADIUS_TOKENS = { "5": 5, "8": 8, "12": 12 };
var M3_RADIUS_SCALE = /* @__PURE__ */ new Set([0, 2, 4, 8, 12, 16, 20, 28, 32, 48, 999]);
var M3_RADIUS_TOKENS = { none: 0, "4": 4, "8": 8, "12": 12, "16": 16, "20": 20, "28": 28, "32": 32, "48": 48, full: 999 };
var CSS_BODY_RE = /\{([^{}]*)\}/g;
var INPUT_SELECTOR_RE = /(?:^|[\s,>+~(])input\b(?![\w-])|\.[\w-]*(?:input|field|search)\b(?![\w-])/i;
var NON_TEXT_INPUT_RE = /type\s*=\s*["']?(?:checkbox|radio|range|color|file|submit|button)|label|wrap/i;
var CONTROL_SELECTOR_RE = /(?:^|[\s,>+~(])(?:h[1-6]|button|input|label|select)\b(?![\w-])|\.[\w-]*(?:btn|button|chip|badge|tag|pill|title|heading|label|input|field|seg|tab)[\w-]*/i;
function radiusValues(value, tokenMap = RADIUS_TOKENS) {
  const v = value.trim().toLowerCase();
  if (/calc\(|clamp\(|min\(|max\(|inherit|initial|unset/.test(v)) return null;
  const out = [];
  for (const part of v.split(/\s+|\//).filter(Boolean)) {
    const tok = /^var\(--radius-([\w-]+)/.exec(part);
    if (tok) {
      if (tokenMap[tok[1]] === void 0) return null;
      out.push(tokenMap[tok[1]]);
    } else if (part === "50%" || part === "9999px") out.push(999);
    else if (/^0(?:px)?$/.test(part)) out.push(0);
    else if (/^\d+(?:\.\d+)?px$/.test(part)) out.push(Number.parseFloat(part));
    else if (/^\d+(?:\.\d+)?rem$/.test(part)) out.push(Number.parseFloat(part) * 16);
    else return null;
  }
  return out.length ? out : null;
}
function borderIsVisible(value) {
  const v = value.trim().toLowerCase();
  if (/^(?:none|0|0px|transparent)\b/.test(v) || /transparent|var\(--(?:line|hairline)/.test(v)) return false;
  return /\b(?:solid|dashed|dotted|double)\b/.test(v) && !/^0(?:px)?\s/.test(v);
}
function declarations(body) {
  return body.split(";").map((d) => d.split(":")).filter((p) => p.length >= 2).map((p) => [p[0].trim().toLowerCase(), p.slice(1).join(":").trim()]);
}
function checkStyleRules(stripped, fileLabel, isMarkup, issues, styleId) {
  const isStreet = styleId === "kockers-premium-street";
  const isLacuna = styleId === "kockers-lacuna";
  const isM3 = styleId === "material-3-expressive";
  const scale = isM3 ? M3_RADIUS_SCALE : isLacuna ? LACUNA_RADIUS_SCALE : isStreet ? STREET_RADIUS_SCALE : RADIUS_SCALE;
  const scaleLabel = [...scale].join(", ");
  const tokenMap = isM3 ? M3_RADIUS_TOKENS : isLacuna ? LACUNA_RADIUS_TOKENS : isStreet ? STREET_RADIUS_TOKENS : RADIUS_TOKENS;
  const lines = stripped.split(/\r?\n/);
  const push = (ruleId, entryId, severity, index, message, suggestion) => {
    const line = lineNumberAt(stripped, index);
    issues.push({ ruleId, entryId, severity, category: "anti-slop", file: fileLabel, line, snippet: (lines[line - 1] ?? "").trim().slice(0, 140), message, suggestion });
  };
  for (const m of stripped.matchAll(CSS_BODY_RE)) {
    const at = m.index;
    let start = at;
    while (start > 0 && !"{};".includes(stripped[start - 1])) start -= 1;
    const selector = stripped.slice(start, at).trim().split(/\n/).pop().trim();
    if (!selector || selector.startsWith("@") || /^(?:from|to|\d+%)/.test(selector) || /=>|\bfunction\b|\breturn\b/.test(selector)) continue;
    const decls = declarations(m[1]);
    const radii = decls.filter(([p]) => /^border(?:-(?:top|bottom|start|end)-(?:left|right|start|end))?-radius$/.test(p));
    const radius = Math.max(-1, ...radii.flatMap(([, v]) => radiusValues(v, tokenMap) ?? []));
    const border = decls.find(([p, v]) => p === "border" && borderIsVisible(v));
    const isInput = INPUT_SELECTOR_RE.test(selector) && !NON_TEXT_INPUT_RE.test(selector) && !/:focus/.test(selector);
    for (const [, v] of radii) {
      const vals = radiusValues(v, tokenMap);
      const bad = vals?.find((n) => !scale.has(n));
      if (bad !== void 0) {
        push("non-scale-radius", "principles/spacing-and-keylines", "warning", at, `\u0420\u0430\u0434\u0438\u0443\u0441 ${bad}px \u0432\u043D\u0435 \u0448\u043A\u0430\u043B\u044B \u0441\u0442\u0438\u043B\u044F (${scaleLabel})`, "\u0412\u043E\u0437\u044C\u043C\u0438 \u0431\u043B\u0438\u0436\u0430\u0439\u0448\u0438\u0439 \u0442\u043E\u043A\u0435\u043D --radius-* \u0438\u0437 \u0448\u043A\u0430\u043B\u044B");
      }
    }
    const isWall = isLacuna && border !== void 0 && border[1].includes("var(--wall)");
    if (isLacuna && isInput && radius > 8) {
      push("input-not-pill", "principles/typography-and-form-rhythm", "error", at, `\u041F\u043E\u043B\u0435 \u0432\u0432\u043E\u0434\u0430 \u0441\u043E \u0441\u043A\u0440\u0443\u0433\u043B\u0435\u043D\u0438\u0435\u043C ${radius}px \u0432\u043C\u0435\u0441\u0442\u043E \u0433\u043D\u0435\u0437\u0434\u0430`, "\u0418\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0439 .l-input: \u0432\u044B\u0441\u043E\u0442\u0430 var(--h), border-radius 8px, \u0444\u043E\u043D var(--slot) \u0441\u043E \u0441\u0442\u0435\u043D\u043A\u043E\u0439");
    } else if (!isLacuna && !isM3 && isInput && (radius >= 0 && radius < 20 || !isStreet && border)) {
      push(
        "input-not-pill",
        "principles/typography-and-form-rhythm",
        "error",
        at,
        !isStreet && border ? `\u041F\u043E\u043B\u0435 \u0432\u0432\u043E\u0434\u0430 \u0441 \u0440\u0430\u043C\u043A\u043E\u0439 (border: ${border[1]}) \u0432\u043C\u0435\u0441\u0442\u043E \u0444\u043E\u043D\u0430 raised` : `\u041F\u043E\u043B\u0435 \u0432\u0432\u043E\u0434\u0430 \u0441\u043E \u0441\u043A\u0440\u0443\u0433\u043B\u0435\u043D\u0438\u0435\u043C ${radius}px \u0432\u043C\u0435\u0441\u0442\u043E \u043A\u0430\u043F\u0441\u0443\u043B\u044B`,
        isStreet ? "\u0418\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0439 .t-field / .input-street: border-radius 999px \u0434\u043B\u044F \u043E\u0434\u043D\u043E\u0441\u0442\u0440\u043E\u0447\u043D\u044B\u0445 \u043F\u043E\u043B\u0435\u0439 \u0438 20px \u0434\u043B\u044F textarea" : "\u0418\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0439 .t-field: \u0432\u044B\u0441\u043E\u0442\u0430 44, border-radius 999px, \u0444\u043E\u043D var(--raised), \u0431\u0435\u0437 \u0440\u0430\u043C\u043A\u0438"
      );
    } else if (!isStreet && !isWall && !isM3 && border && radius >= 12 && !/:focus/.test(selector) && !(radius >= 999 && [1, 2].includes(decls.filter(([p, v]) => /^border-(?:top|right|bottom|left)-color$/.test(p) && v === "transparent").length))) {
      push("card-colored-border", "anti-patterns/side-border-on-rounded-card", "error", at, `\u0412\u0438\u0434\u0438\u043C\u0430\u044F \u0440\u0430\u043C\u043A\u0430 (border: ${border[1]}) \u043D\u0430 \u0441\u043A\u0440\u0443\u0433\u043B\u0451\u043D\u043D\u043E\u043C \u0431\u043B\u043E\u043A\u0435 ${radius}px`, "\u0423\u0431\u0435\u0440\u0438 \u0440\u0430\u043C\u043A\u0443: \u043E\u0442\u0434\u0435\u043B\u0438 \u0431\u043B\u043E\u043A \u0442\u043E\u043D\u043E\u043C \u043F\u043E\u0432\u0435\u0440\u0445\u043D\u043E\u0441\u0442\u0438 (surface/raised), \u043A\u0430\u043A .t-card");
    }
    const light = decls.find(([p, v]) => p === "font-weight" && /^(?:100|200|300|lighter)\b/.test(v));
    if (light && CONTROL_SELECTOR_RE.test(selector)) {
      push("light-weight-control", "principles/typography-and-form-rhythm", "error", at, `font-weight: ${light[1]} \u043D\u0430 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u0435 \u0438\u043B\u0438 \u043A\u043E\u043D\u0442\u0440\u043E\u043B\u0435 (${selector.slice(0, 60)})`, "\u0417\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u0438 \u0438 \u043A\u043D\u043E\u043F\u043A\u0438 \u2014 700, \u0447\u0438\u043F\u044B, \u043F\u043E\u043B\u044F \u0438 \u043F\u043E\u0434\u043F\u0438\u0441\u0438 \u2014 500");
    }
  }
  let next = 0;
  for (let idx = 0; idx < lines.length; idx += 1) {
    const base = next;
    next = stripped.indexOf("\n", base) + 1 || stripped.length;
    const clean = stripLineComments(lines[idx]);
    for (const r of clean.matchAll(/\bborder(?:\w*)Radius\s*:\s*["'`]?([\d.]+)(?:px)?["'`]?/g)) {
      const n = Number(r[1]);
      if (!scale.has(n)) push("non-scale-radius", "principles/spacing-and-keylines", "warning", base + (r.index ?? 0), `\u0420\u0430\u0434\u0438\u0443\u0441 ${n}px \u0432\u043D\u0435 \u0448\u043A\u0430\u043B\u044B \u0441\u0442\u0438\u043B\u044F (${scaleLabel})`, "\u0412\u043E\u0437\u044C\u043C\u0438 \u0431\u043B\u0438\u0436\u0430\u0439\u0448\u0438\u0439 \u0442\u043E\u043A\u0435\u043D --radius-* \u0438\u0437 \u0448\u043A\u0430\u043B\u044B");
    }
    for (const r of clean.matchAll(/\brounded(?:-[trbl]{1,2})?-\[(\d+(?:\.\d+)?)px\]/g)) {
      const n = Number(r[1]);
      if (!scale.has(n)) push("non-scale-radius", "principles/spacing-and-keylines", "warning", base + (r.index ?? 0), `\u0420\u0430\u0434\u0438\u0443\u0441 ${n}px \u0432\u043D\u0435 \u0448\u043A\u0430\u043B\u044B \u0441\u0442\u0438\u043B\u044F (${scaleLabel})`, "\u0412\u043E\u0437\u044C\u043C\u0438 \u0431\u043B\u0438\u0436\u0430\u0439\u0448\u0438\u0439 \u0442\u043E\u043A\u0435\u043D --radius-* \u0438\u0437 \u0448\u043A\u0430\u043B\u044B");
    }
    if (isStreet && isMarkup) {
      for (const r of clean.matchAll(/\brounded(?:-(?:sm|md|lg|xl))\b/g)) {
        push("non-scale-radius", "principles/spacing-and-keylines", "warning", base + (r.index ?? 0), `\u041A\u043B\u0430\u0441\u0441 ${r[0]} \u0437\u0430\u043F\u0440\u0435\u0449\u0451\u043D \u0432 kockers-premium-street`, "\u0418\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0439 rounded-full \u0434\u043B\u044F \u043A\u043E\u043D\u0442\u0440\u043E\u043B\u043E\u0432 \u0438\u043B\u0438 rounded-[20px]/rounded-[24px]/rounded-[28px] \u0434\u043B\u044F \u0431\u043B\u043E\u043A\u043E\u0432");
      }
    }
    if (isMarkup && /\bfont-(?:thin|extralight|light)\b/.test(clean) && /<(?:h[1-6]|button|input|label)\b|chip|badge|btn/i.test(clean)) {
      push("light-weight-control", "principles/typography-and-form-rhythm", "error", base + clean.search(/\bfont-(?:thin|extralight|light)\b/), "\u0422\u043E\u043D\u043A\u043E\u0435 \u043D\u0430\u0447\u0435\u0440\u0442\u0430\u043D\u0438\u0435 \u043D\u0430 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u0435 \u0438\u043B\u0438 \u043A\u043E\u043D\u0442\u0440\u043E\u043B\u0435", "\u0417\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u0438 \u0438 \u043A\u043D\u043E\u043F\u043A\u0438 \u2014 700, \u0447\u0438\u043F\u044B, \u043F\u043E\u043B\u044F \u0438 \u043F\u043E\u0434\u043F\u0438\u0441\u0438 \u2014 500");
    }
  }
}
var COMPOSE_STRIPE_RE = /\.width\(\s*[1-6](?:\.\d+)?\.dp\s*\)[^\n]*(?:\n[^\n]*){0,2}?\.fillMaxHeight\(\)|\.fillMaxHeight\(\)[^\n]*(?:\n[^\n]*){0,2}?\.width\(\s*[1-6](?:\.\d+)?\.dp\s*\)/g;
var COMPOSE_CLICK_RE = /\.(?:clickable|combinedClickable|toggleable|selectable)\s*[({]/g;
var COMPOSE_SMALL_SIZE_RE = /\.(?:size|height|requiredSize|requiredHeight)\(\s*(\d+(?:\.\d+)?)\.dp\s*[,)]/g;
function checkComposeLines(stripped, fileLabel, issues) {
  const lines = stripped.split(/\r?\n/);
  const push = (ruleId, entryId, severity, index, message, suggestion) => {
    const line = lineNumberAt(stripped, index);
    issues.push({ ruleId, entryId, severity, category: "anti-slop", file: fileLabel, line, snippet: (lines[line - 1] ?? "").trim().slice(0, 140), message, suggestion });
  };
  const rounded = /RoundedCornerShape|CircleShape|\.clip\(/.test(stripped);
  COMPOSE_STRIPE_RE.lastIndex = 0;
  let m;
  while (rounded && (m = COMPOSE_STRIPE_RE.exec(stripped)) !== null) {
    const window = stripped.slice(m.index, m.index + m[0].length + 160);
    if (!/\.background\(/.test(window)) continue;
    push("compose-side-stripe", "anti-patterns/side-border-on-rounded-card", "error", m.index, "\u0426\u0432\u0435\u0442\u043D\u0430\u044F \u043F\u043E\u043B\u043E\u0441\u043A\u0430 \u0441\u0431\u043E\u043A\u0443 (width \u0434\u043E 6.dp + fillMaxHeight) \u0443 \u0441\u043A\u0440\u0443\u0433\u043B\u0451\u043D\u043D\u043E\u0433\u043E \u0431\u043B\u043E\u043A\u0430", "\u041E\u0442\u0434\u0435\u043B\u0438 \u0431\u043B\u043E\u043A \u0442\u043E\u043D\u043E\u043C \u043F\u043E\u0432\u0435\u0440\u0445\u043D\u043E\u0441\u0442\u0438, \u0430 \u0441\u0442\u0430\u0442\u0443\u0441 \u043F\u043E\u043A\u0430\u0436\u0438 \u0438\u043A\u043E\u043D\u043A\u043E\u0439, \u0431\u0435\u0439\u0434\u0436\u0435\u043C \u0438\u043B\u0438 \u0442\u043E\u0447\u043A\u043E\u0439 \u0432\u043D\u0443\u0442\u0440\u0438 \u043E\u0442\u0441\u0442\u0443\u043F\u0430");
  }
  COMPOSE_CLICK_RE.lastIndex = 0;
  while ((m = COMPOSE_CLICK_RE.exec(stripped)) !== null) {
    const before = stripped.slice(Math.max(0, m.index - 600), m.index);
    const start = Math.max(before.lastIndexOf("Modifier"), before.lastIndexOf("modifier"));
    if (start < 0) continue;
    const chain = before.slice(start);
    if (/minimumInteractiveComponentSize|IconButton/.test(chain)) continue;
    COMPOSE_SMALL_SIZE_RE.lastIndex = 0;
    let s;
    while ((s = COMPOSE_SMALL_SIZE_RE.exec(chain)) !== null) {
      if (Number(s[1]) >= 48) continue;
      push("compose-touch-target", "android-compose/touch-targets-and-safe-area", "warning", m.index, `\u041A\u043B\u0438\u043A\u0430\u0431\u0435\u043B\u044C\u043D\u044B\u0439 \u044D\u043B\u0435\u043C\u0435\u043D\u0442 ${s[1]}.dp \u043C\u0435\u043D\u044C\u0448\u0435 \u0437\u043E\u043D\u044B \u043A\u0430\u0441\u0430\u043D\u0438\u044F 48.dp`, "\u0414\u043E\u0431\u0430\u0432\u044C Modifier.minimumInteractiveComponentSize() \u043F\u0435\u0440\u0435\u0434 \u0440\u0430\u0437\u043C\u0435\u0440\u043E\u043C \u0438\u043B\u0438 \u0443\u0432\u0435\u043B\u0438\u0447\u044C \u044D\u043B\u0435\u043C\u0435\u043D\u0442 \u0434\u043E 48.dp");
      break;
    }
  }
}
var MAX_LINE_LENGTH = 5e3;
function blankLongLines(text) {
  if (text.length <= MAX_LINE_LENGTH) return text;
  return text.split("\n").map((line) => line.length > MAX_LINE_LENGTH ? "" : line).join("\n");
}
function reportLongLines(content, fileLabel, issues) {
  if (content.length <= MAX_LINE_LENGTH) return;
  for (const [idx, line] of content.split("\n").entries()) {
    if (line.length <= MAX_LINE_LENGTH) continue;
    issues.push({
      ruleId: "line-too-long",
      entryId: "engineering-qa/live-cdp-verification",
      severity: "info",
      category: "performance",
      file: fileLabel,
      line: idx + 1,
      snippet: line.trim().slice(0, 140),
      message: `\u0421\u0442\u0440\u043E\u043A\u0430 \u0434\u043B\u0438\u043D\u043E\u0439 ${line.length} \u0437\u043D\u0430\u043A\u043E\u0432 \u043D\u0435 \u043F\u0440\u043E\u0432\u0435\u0440\u0435\u043D\u0430 (\u043F\u0440\u0435\u0434\u0435\u043B \u2014 ${MAX_LINE_LENGTH})`,
      suggestion: "\u041F\u0440\u043E\u0432\u0435\u0440\u044C \u0438\u0441\u0445\u043E\u0434\u043D\u0438\u043A \u0434\u043E \u043C\u0438\u043D\u0438\u0444\u0438\u043A\u0430\u0446\u0438\u0438 \u0438\u043B\u0438 \u0440\u0430\u0437\u0431\u0435\u0439 \u0441\u0442\u0440\u043E\u043A\u0443"
    });
  }
}
function checkContent(content, filePath, options = {}) {
  const issues = [];
  const fileLabel = filePath?.trim() || "snippet";
  reportLongLines(content, fileLabel, issues);
  const ext = filePath ? path7.extname(filePath).toLowerCase() : "";
  const isCssLike = ext === ".css" || ext === ".scss" || ext === ".sass" || ext === ".less";
  const isMarkupUi = ext === ".tsx" || ext === ".jsx" || ext === ".html" || ext === ".htm" || ext === ".vue" || ext === ".svelte";
  const isUnknownFile = !filePath || !ext;
  if (isCssLike || isMarkupUi || isUnknownFile) {
    const stripped = blankLongLines(stripBlockCommentsPreservingLines(content));
    checkUiLines(stripped, fileLabel, isMarkupUi || isUnknownFile, issues, options.styleId);
    if (options.styleId) checkStyleRules(stripped, fileLabel, isMarkupUi || isUnknownFile, issues, options.styleId);
  }
  if (ext === ".kt") checkComposeLines(blankLongLines(stripBlockCommentsPreservingLines(content)), fileLabel, issues);
  if (!isCssLike) {
    const treatAsPlain = isUnknownFile || ext === ".txt" || ext === ".md";
    checkRuTextLines(blankLongLines(content), fileLabel, treatAsPlain, issues);
  }
  if (options.styleId) {
    for (const issue of issues) if (STRICT_STYLE_RULES.has(issue.ruleId)) issue.severity = "error";
  }
  return issues;
}
function checkCommitMessage(msg) {
  const issues = [];
  const lines = String(msg || "").split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].slice(0, MAX_LINE_LENGTH);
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
    const abs = path7.resolve(target);
    if (!fs7.existsSync(abs)) continue;
    const stat = fs7.statSync(abs);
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
          entries = fs7.readdirSync(dir, { withFileTypes: true });
        } catch {
          continue;
        }
        for (const item of entries) {
          if (item.isDirectory()) {
            if (!IGNORED_DIRS.has(item.name)) {
              stack.push(path7.join(dir, item.name));
            }
          } else if (item.isFile() && (isUiFile(item.name) || isTextCheckableFile(item.name))) {
            files.push(path7.join(dir, item.name));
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
function checkFiles(filePaths, options = {}) {
  const expanded = expandFileTargets(filePaths);
  const allIssues = [];
  let hasStyles = false;
  let hasScrollbar = false;
  for (const absPath of expanded) {
    const content = fs7.readFileSync(absPath, "utf8");
    const rel = path7.relative(process.cwd(), absPath) || absPath;
    allIssues.push(...checkContent(content, rel, options));
    if (/\.(?:css|scss|sass|less)$/i.test(absPath) || /<style\b/i.test(content)) hasStyles = true;
    if (/::-webkit-scrollbar|kockers\.css/.test(content)) hasScrollbar = true;
  }
  if (options.styleId && hasStyles && !hasScrollbar) {
    allIssues.push({
      ruleId: "missing-custom-scrollbar",
      entryId: "desktop-tauri/custom-scrollbars-and-gutter",
      severity: "error",
      category: "anti-slop",
      file: filePaths.join(", "),
      line: 1,
      snippet: "",
      message: "\u0412 \u043F\u0440\u043E\u0432\u0435\u0440\u0435\u043D\u043D\u044B\u0445 \u0441\u0442\u0438\u043B\u044F\u0445 \u043D\u0435\u0442 \u043A\u0430\u0441\u0442\u043E\u043C\u043D\u043E\u0433\u043E \u0441\u043A\u0440\u043E\u043B\u043B\u0431\u0430\u0440\u0430 \u0438 \u043D\u0435 \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0451\u043D kockers.css",
      suggestion: "\u041F\u043E\u0434\u043A\u043B\u044E\u0447\u0438 kockers.css (craft init) \u0438\u043B\u0438 \u043E\u0444\u043E\u0440\u043C\u0438 ::-webkit-scrollbar \u0441\u043E scrollbar-gutter: stable"
    });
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

// src/core/writer.ts
import fs8 from "node:fs";
import path8 from "node:path";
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
function todayIsoDate2() {
  return (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
}
function isPlainObject3(val) {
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
  if (!isPlainObject3(val)) {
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
  const base = path8.resolve(knowledgeDir);
  const target = path8.resolve(base, relativePath);
  const rel = path8.relative(base, target);
  if (!rel || rel.startsWith("..") || path8.isAbsolute(rel)) {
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
  const distDir = path8.join(rootDir, "dist");
  if (!fs8.existsSync(distDir)) return;
  const outPath = path8.join(distDir, "index.json");
  fs8.writeFileSync(outPath, `${JSON.stringify(index, null, 2)}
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
  if (!isPlainObject3(input)) {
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
  const knowledgeDir = path8.join(resolvedRoot, "knowledge");
  fs8.mkdirSync(knowledgeDir, { recursive: true });
  const cleanId = assertValidEntryId(rawId);
  const updated = rawUpdated?.trim() || todayIsoDate2();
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
  const targetRelFromRoot = `knowledge/${targetRelFromKnowledge.split(path8.sep).join("/")}`;
  const hadPrevious = fs8.existsSync(targetAbsPath);
  if (hadPrevious) {
    const isSameEntry = Boolean(existingEntry) && path8.resolve(resolvedRoot, existingEntry.filePath) === path8.resolve(targetAbsPath);
    if (!isSameEntry) {
      const occupant = existingLoad.index.entries.find(
        (e) => path8.resolve(resolvedRoot, e.filePath) === path8.resolve(targetAbsPath)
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
  const previousContent = hadPrevious ? fs8.readFileSync(targetAbsPath) : null;
  fs8.mkdirSync(path8.dirname(targetAbsPath), { recursive: true });
  try {
    fs8.writeFileSync(targetAbsPath, markdown, "utf8");
    const rebuilt = loadKnowledge(resolvedRoot, { strict: true });
    const saved = rebuilt.index.entries.find((e) => e.id === cleanId) ?? validation.entry;
    return {
      filePath: targetRelFromRoot,
      entry: saved,
      index: rebuilt.index
    };
  } catch (err) {
    if (previousContent !== null) {
      fs8.writeFileSync(targetAbsPath, previousContent);
    } else if (fs8.existsSync(targetAbsPath)) {
      fs8.unlinkSync(targetAbsPath);
    }
    throw err;
  }
}
function deleteEntry(rootDir, id) {
  const resolvedRoot = resolveRootDir(rootDir);
  const knowledgeDir = path8.join(resolvedRoot, "knowledge");
  const cleanId = assertValidEntryId(id);
  const loaded = loadKnowledge(resolvedRoot, { strict: false });
  const existing = loaded.index.entries.find((e) => e.id === cleanId);
  if (!existing) {
    throw new Error(`\u041A\u0430\u0440\u0442\u043E\u0447\u043A\u0430 "${cleanId}" \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u0430 \u0432 \u0431\u0430\u0437\u0435 \u0437\u043D\u0430\u043D\u0438\u0439`);
  }
  const relFromKnowledge = existing.filePath.replace(/^knowledge\//, "");
  const absPath = resolveInsideKnowledge(knowledgeDir, relFromKnowledge);
  if (!fs8.existsSync(absPath)) {
    throw new Error(`\u0424\u0430\u0439\u043B \u043A\u0430\u0440\u0442\u043E\u0447\u043A\u0438 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D: ${existing.filePath}`);
  }
  const backupContent = fs8.readFileSync(absPath);
  fs8.unlinkSync(absPath);
  try {
    const rebuilt = loadKnowledge(resolvedRoot, { strict: true });
    return {
      deletedFile: existing.filePath,
      index: rebuilt.index
    };
  } catch (err) {
    fs8.writeFileSync(absPath, backupContent);
    throw err;
  }
}
function upsertStyle(rootDir, input) {
  if (!isPlainObject3(input)) {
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
  const law = assertOptionalStringField(input.law, "law")?.trim();
  const boundary = assertOptionalStringField(input.boundary, "boundary")?.trim();
  const signature = input.signature !== void 0 ? assertStringArrayField(input.signature, "signature") : void 0;
  const rawTokensCssInput = assertOptionalStringField(input.tokensCss, "tokensCss");
  const rawGuideInput = assertOptionalStringField(input.guide, "guide");
  const tokensJsonInput = input.tokensJson !== void 0 ? assertObjectField(input.tokensJson, "tokensJson") : void 0;
  const resolvedRoot = resolveRootDir(rootDir);
  const knowledgeDir = path8.join(resolvedRoot, "knowledge");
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
    previewPreset: previewPreset?.trim() || cleanId,
    ...law ? { law } : {},
    ...boundary ? { boundary } : {},
    ...signature?.length ? { signature } : {}
  };
  const kitManaged = fs8.existsSync(path8.join(styleDirAbs, "kit", "tokens.css"));
  const tokensJson = kitManaged ? JSON.parse(fs8.readFileSync(path8.join(styleDirAbs, "tokens.json"), "utf8")) : tokensJsonInput ?? {
    id: cleanId,
    palette: paletteObj,
    radii,
    motion,
    typography
  };
  const tokensCss = kitManaged ? fs8.readFileSync(styleTokensCssPath(styleDirAbs), "utf8") : rawTokensCssInput?.trim() || buildDefaultTokensCss(styleJsonPayload);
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
  const dirExisted = fs8.existsSync(styleDirAbs);
  const backups = /* @__PURE__ */ new Map();
  for (const fname of styleFileNames) {
    const fpath = path8.join(styleDirAbs, fname);
    backups.set(fname, fs8.existsSync(fpath) ? fs8.readFileSync(fpath) : null);
  }
  fs8.mkdirSync(styleDirAbs, { recursive: true });
  try {
    fs8.writeFileSync(path8.join(styleDirAbs, "style.json"), rawStyleJson, "utf8");
    fs8.writeFileSync(path8.join(styleDirAbs, "GUIDE.md"), rawGuide, "utf8");
    if (!kitManaged) {
      fs8.writeFileSync(path8.join(styleDirAbs, "tokens.json"), rawTokensJson, "utf8");
      fs8.writeFileSync(path8.join(styleDirAbs, "tokens.css"), rawTokensCss, "utf8");
    }
    const rebuilt = loadKnowledge(resolvedRoot, { strict: true });
    const saved = rebuilt.index.styles.find((s) => s.id === cleanId) ?? validation.style;
    return {
      dirPath: styleRelDir,
      style: saved,
      index: rebuilt.index
    };
  } catch (err) {
    if (!dirExisted) {
      fs8.rmSync(styleDirAbs, { recursive: true, force: true });
    } else {
      for (const fname of styleFileNames) {
        const fpath = path8.join(styleDirAbs, fname);
        const prev = backups.get(fname) ?? null;
        if (prev !== null) {
          fs8.writeFileSync(fpath, prev);
        } else if (fs8.existsSync(fpath)) {
          fs8.unlinkSync(fpath);
        }
      }
    }
    throw err;
  }
}

// src/ui-server.ts
import { execFileSync } from "node:child_process";
import fs9 from "node:fs";
import http2 from "node:http";
import path9 from "node:path";
import { fileURLToPath as fileURLToPath3 } from "node:url";
var DEFAULT_PORT = 4177;
var MAX_BODY_BYTES = 2 * 1024 * 1024;
var SAFE_FONT_NAME_RE = /^[A-Za-z0-9._-]+\.woff2$/;
var ALLOWED_LOCAL_HOSTS = /* @__PURE__ */ new Set(["127.0.0.1", "localhost"]);
var BOOK_ROUTE_RE = /^\/books\/([^/]+)(\/.*)?$/;
var COVER_ROUTE_RE = /^\/styles\/([^/]+)\/cover\.webp$/;
var BOOK_CONTENT_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml; charset=utf-8",
  ".woff2": "font/woff2",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".mp4": "video/mp4"
};
function resolveFontFile(rootDir, fontName) {
  const direct = path9.join(rootDir, "assets", "fonts", fontName);
  if (fs9.existsSync(direct)) return direct;
  const stylesDir = path9.join(rootDir, "knowledge", "styles");
  if (!fs9.existsSync(stylesDir)) return null;
  for (const entry of fs9.readdirSync(stylesDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const candidate = path9.join(stylesDir, entry.name, "kit", "fonts", fontName);
    if (fs9.existsSync(candidate)) return candidate;
  }
  return null;
}
function resolveInsideDir(baseDir, relPath) {
  const abs = path9.resolve(baseDir, `./${relPath}`);
  return abs.startsWith(path9.resolve(baseDir) + path9.sep) ? abs : null;
}
function resolveBookFile(styleDir, rawPath) {
  const rel = decodeURIComponent(rawPath).replace(/^\/+/, "");
  if (rel.startsWith("kit/")) return resolveInsideDir(path9.join(styleDir, "kit"), rel.slice("kit/".length));
  return resolveInsideDir(path9.join(styleDir, "book"), !rel || rel.endsWith("/") ? `${rel}index.html` : rel);
}
function withAgentation(html) {
  const end = html.lastIndexOf("</body>");
  return end < 0 ? html : `${html.slice(0, end)}<script src="/__dev/agentation.js"></script>${html.slice(end)}`;
}
function sendBookFile(res, filePath, agentation = false) {
  const contentType = filePath ? BOOK_CONTENT_TYPES[path9.extname(filePath).toLowerCase()] : void 0;
  if (!filePath || !contentType || !fs9.statSync(filePath, { throwIfNoEntry: false })?.isFile()) {
    sendError(res, 404, "\u0424\u0430\u0439\u043B \u0441\u0442\u0438\u043B\u044F \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D");
    return;
  }
  res.writeHead(200, {
    "Content-Type": contentType,
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "frame-ancestors 'self'",
    "X-Frame-Options": "SAMEORIGIN"
  });
  const body = fs9.readFileSync(filePath);
  res.end(agentation && contentType.startsWith("text/html") ? withAgentation(body.toString("utf8")) : body);
}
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
  const writable = fs9.existsSync(path9.join(rootDir, "knowledge"));
  const rawIndex = writable ? loadKnowledge(rootDir, { strict: false }).index : loadIndexFromDiskOrDist(rootDir);
  return {
    writable,
    index: withMergedProjects(rootDir, rawIndex)
  };
}
function createUiRequestHandler(rootDir, getBoundPort, options = {}) {
  const agentationEnabled = Boolean(options.agentation) || process.env.KOCKERS_CRAFT_AGENTATION === "1";
  const agentationBundlePath = path9.join(rootDir, ".tmp", "agentation-overlay.js");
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
        const htmlPath = path9.join(rootDir, "dist", "app.html");
        if (!fs9.existsSync(htmlPath)) {
          res.writeHead(503, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
          res.end(
            '<!doctype html><meta charset="utf-8"><title>Kockers Craft</title><body><h1>UI \u043D\u0435 \u0441\u043E\u0431\u0440\u0430\u043D</h1><p>\u0417\u0430\u043F\u0443\u0441\u0442\u0438 <code>pnpm run build:ui</code> \u0432 \u043A\u043E\u0440\u043D\u0435 \u0440\u0435\u043F\u043E\u0437\u0438\u0442\u043E\u0440\u0438\u044F.</p></body>'
          );
          return;
        }
        let html = fs9.readFileSync(htmlPath, "utf8");
        if (agentationEnabled && fs9.existsSync(agentationBundlePath)) {
          html = withAgentation(html);
        }
        res.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
          "Content-Security-Policy": "frame-ancestors 'none'",
          "X-Frame-Options": "DENY"
        });
        res.end(html);
        return;
      }
      if (method === "GET" && pathname === "/__dev/agentation.js") {
        if (!agentationEnabled || !fs9.existsSync(agentationBundlePath)) {
          sendError(res, 404, "Agentation dev-\u043E\u0432\u0435\u0440\u043B\u0435\u0439 \u043E\u0442\u043A\u043B\u044E\u0447\u0451\u043D");
          return;
        }
        res.writeHead(200, {
          "Content-Type": "application/javascript; charset=utf-8",
          "Cache-Control": "no-store"
        });
        res.end(fs9.readFileSync(agentationBundlePath));
        return;
      }
      if (method === "GET" && pathname.startsWith("/fonts/")) {
        const fontName = decodeURIComponent(pathname.slice("/fonts/".length));
        if (!SAFE_FONT_NAME_RE.test(fontName)) {
          sendError(res, 400, "\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u043E\u0435 \u0438\u043C\u044F \u0448\u0440\u0438\u0444\u0442\u0430");
          return;
        }
        const fontPath = resolveFontFile(rootDir, fontName);
        if (!fontPath) {
          sendError(res, 404, "\u0428\u0440\u0438\u0444\u0442 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D");
          return;
        }
        const buf = fs9.readFileSync(fontPath);
        res.writeHead(200, {
          "Content-Type": "font/woff2",
          "Cache-Control": "public, max-age=86400"
        });
        res.end(buf);
        return;
      }
      if (method === "GET" && pathname === "/assets/logo.svg") {
        const logoPath = path9.join(rootDir, "assets", "logo.svg");
        if (!fs9.existsSync(logoPath)) {
          sendError(res, 404, "\u041B\u043E\u0433\u043E\u0442\u0438\u043F \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D");
          return;
        }
        res.writeHead(200, {
          "Content-Type": "image/svg+xml; charset=utf-8",
          "Cache-Control": "public, max-age=3600"
        });
        res.end(fs9.readFileSync(logoPath));
        return;
      }
      const styleRoute = method === "GET" ? COVER_ROUTE_RE.exec(pathname) ?? BOOK_ROUTE_RE.exec(pathname) : null;
      if (styleRoute) {
        const [, styleId, bookPath] = styleRoute;
        if (!STYLE_ID_RE.test(styleId)) {
          sendError(res, 400, "\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u044B\u0439 id \u0441\u0442\u0438\u043B\u044F");
          return;
        }
        const styleDir = path9.join(rootDir, "knowledge", "styles", styleId);
        if (pathname.startsWith("/styles/")) {
          sendBookFile(res, path9.join(styleDir, "cover.webp"));
        } else if (!bookPath) {
          res.writeHead(302, { Location: `/books/${styleId}/${parsedUrl.search}` });
          res.end();
        } else {
          sendBookFile(res, resolveBookFile(styleDir, bookPath), agentationEnabled && fs9.existsSync(agentationBundlePath));
        }
        return;
      }
      if (method === "GET" && pathname === "/api/data") {
        const { writable, index } = loadMergedUiIndex(rootDir);
        sendJson(res, 200, {
          ...index,
          localProjectsHint: LOCAL_PROJECTS_HINT,
          mode: "local",
          writable,
          repoName: path9.basename(rootDir)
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
        const commitIssues = blocksAiAttribution() ? checkCommitMessage(message) : [];
        if (commitIssues.length > 0) {
          sendError(
            res,
            400,
            commitIssues.map((i) => i.message).join("; "),
            commitIssues
          );
          return;
        }
        const stageTargets = [];
        if (fs9.existsSync(path9.join(rootDir, "knowledge"))) {
          stageTargets.push("knowledge");
        }
        if (fs9.existsSync(path9.join(rootDir, "dist", "index.json"))) {
          stageTargets.push("dist/index.json");
        }
        if (stageTargets.length === 0) {
          sendError(res, 400, "\u0412 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0435 \u043D\u0435\u0442 knowledge/ \u0438\u043B\u0438 dist/index.json \u0434\u043B\u044F \u043A\u043E\u043C\u043C\u0438\u0442\u0430");
          return;
        }
        const pending = execFileSync("git", ["-C", rootDir, "status", "--porcelain", "--", ...stageTargets], {
          encoding: "utf8",
          timeout: 4e3,
          stdio: ["ignore", "pipe", "pipe"]
        }).trim();
        if (!pending) {
          sendError(res, 400, "\u0412 knowledge/ \u0438 dist/index.json \u043D\u0435\u0442 \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u0439 \u0434\u043B\u044F \u043A\u043E\u043C\u043C\u0438\u0442\u0430");
          return;
        }
        rebuildDistIndexIfExists(rootDir, loadKnowledge(rootDir, { strict: true }).index);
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
  const server = http2.createServer(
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
  if (!/^ui-server\.(?:ts|js|mjs)$/i.test(path9.basename(entry))) return false;
  try {
    return fs9.realpathSync(entry) === fs9.realpathSync(fileURLToPath3(import.meta.url));
  } catch {
    return path9.resolve(entry) === path9.resolve(fileURLToPath3(import.meta.url));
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
  const booleanFlags = /* @__PURE__ */ new Set(["json", "help", "h", "version", "v", "install", "dry-run", "agentation", "no-open", "icons", "force", "apply"]);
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
function findStrictStyle(rootDir, flags) {
  const styleId = getStringFlag(flags, "style") ?? strictStyleOf(resolveProject(rootDir, { cwd: process.cwd() }));
  if (!styleId) return void 0;
  const style = loadIndexFromDiskOrDist(rootDir).styles.find((st) => st.id === styleId);
  if (!style) throw new Error(`\u0421\u0442\u0438\u043B\u044C "${styleId}" \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D`);
  return style;
}
var PRIMARY_HINT = '\u0410\u043A\u0446\u0435\u043D\u0442 \u043A\u0440\u0430\u0441\u0438\u0442 \u0442\u043E\u043B\u044C\u043A\u043E \u0442\u043E, \u0447\u0442\u043E \u0436\u0434\u0451\u0442 \u0447\u0435\u043B\u043E\u0432\u0435\u043A\u0430: \u0441\u0442\u0430\u0432\u044C data-wait \u043D\u0430 \u0437\u0430\u043F\u0438\u0441\u044C \u0438 \u0435\u0451 \u043A\u043D\u043E\u043F\u043A\u0443. \u041D\u0430 \u043F\u0440\u0435\u0436\u043D\u0438\u0445 \u044D\u043A\u0440\u0430\u043D\u0430\u0445 \u0441 t-btn p \u2014 <html data-primary="accent">.';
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
    '  craft projects set --id <id> --name <name> --scope org|local --mode preserve|audit-only|adopt-style|extract-style|redesign --status approved|in-progress|needs-cleanup|frozen [--style <id>] [--platforms <p1,p2>] [--repo <owner/repo>] [--dir <name>] [--path <prefix>] [--ignore <r1,r2>] [--notes "..."] [--folder-icon declined] [--json]',
    "  craft projects set --id <id> --folder-icon declined   # \u0442\u043E\u043B\u044C\u043A\u043E \u043F\u043E\u043C\u0435\u0442\u0438\u0442\u044C: \u0438\u043A\u043E\u043D\u043A\u0443 \u043F\u0430\u043F\u043A\u0438 \u043D\u0435 \u043F\u0440\u0435\u0434\u043B\u0430\u0433\u0430\u0442\u044C",
    "  craft projects remove --id <id> --scope org|local [--json]",
    "  craft init --style <id> --stack html|react|android-compose [--dir <\u043F\u0430\u043F\u043A\u0430>, \u043F\u043E \u0443\u043C\u043E\u043B\u0447\u0430\u043D\u0438\u044E html \u2014 ./kockers, react \u2014 ./src/kockers] [--package com.example.ui] [--accent amber|sand|cobalt|gold] [--icons] [--force] [--json]",
    "  craft component list --style <id> [--json]",
    "  craft component add <\u0438\u043C\u0435\u043D\u0430...> --style <id> [--stack react|html|android-compose] [--package com.example.ui] [--dir ./src/components/ui] [--force] [--json]",
    '  craft check <files...> [--style <id>] [--commit-msg "..."] [--json]',
    '  craft audit <url|file.html> [--style <id>] [--out <dir>] [--seed data.js] [--click "<\u0441\u0435\u043B\u0435\u043A\u0442\u043E\u0440> | <\u0441\u0435\u043B\u0435\u043A\u0442\u043E\u0440>"] [--json]',
    "    file.html \u043E\u0442\u043A\u0440\u044B\u0432\u0430\u0435\u0442\u0441\u044F \u0447\u0435\u0440\u0435\u0437 \u0432\u0440\u0435\u043C\u0435\u043D\u043D\u044B\u0439 \u0441\u0435\u0440\u0432\u0435\u0440 \u043D\u0430 127.0.0.1: \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0435 \u0432\u0438\u0434\u043D\u0430 \u0442\u043E\u043B\u044C\u043A\u043E \u0435\u0451 \u043F\u0430\u043F\u043A\u0430, \u0431\u0435\u0437 \u0438\u043C\u0451\u043D \u0441 \u0442\u043E\u0447\u043A\u0438",
    "    --seed \u2014 \u0441\u043A\u0440\u0438\u043F\u0442 \u0432 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0435 \u0434\u043E \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u0438 (\u043D\u0430\u043F\u0440\u0438\u043C\u0435\u0440, \u0437\u0430\u043F\u043E\u043B\u043D\u0438\u0442\u044C localStorage), \u043F\u043E\u0441\u043B\u0435 \u043D\u0435\u0433\u043E \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0430 \u043F\u0435\u0440\u0435\u0437\u0430\u0433\u0440\u0443\u0436\u0430\u0435\u0442\u0441\u044F",
    "    --click \u2014 \u043F\u043E \u043E\u0447\u0435\u0440\u0435\u0434\u0438 \u043D\u0430\u0436\u0430\u0442\u044C \u044D\u043B\u0435\u043C\u0435\u043D\u0442\u044B \u0438 \u043F\u0440\u043E\u0432\u0435\u0440\u0438\u0442\u044C \u043A\u0430\u0436\u0434\u043E\u0435 \u0441\u043E\u0441\u0442\u043E\u044F\u043D\u0438\u0435: \u043A\u0430\u0440\u0442\u043E\u0447\u043A\u0438, \u043E\u0442\u043A\u0440\u044B\u0442\u044B\u0435 \u0434\u0438\u0430\u043B\u043E\u0433\u0438, \u043F\u0435\u0440\u0435\u0445\u043E\u0434\u044B",
    '  craft add --id ... --title ... --kind ... --domain ... --platforms ... --severity ... --summary ... [--body "..."] [--json]',
    "  craft validate [--json]",
    "  craft ui [--port 4177]",
    "  craft setup [--apply] [--json]   (\u0448\u0438\u043C craft \u0432 ~/.local/bin, \u0441\u043A\u0438\u043B\u043B \u0438 MCP \u0434\u043B\u044F \u0430\u0433\u0435\u043D\u0442\u043E\u0432; \u0431\u0435\u0437 --apply \u0442\u043E\u043B\u044C\u043A\u043E \u043F\u043B\u0430\u043D)"
  ];
  process.stdout.write(`${lines.join("\n")}
`);
}
async function run() {
  process.env.NoDefaultCurrentDirectoryInExePath = "1";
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
` : ""}${project.folderIcon ? `  folderIcon: ${project.folderIcon}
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
      const folderIconFlag = getStringFlag(flags, "folder-icon", "folderIcon");
      const existing = loadAllProjects(rootDir).find((p) => p.id === id.trim());
      const folderIcon = folderIconFlag ?? existing?.folderIcon;
      const res = !name && existing && folderIconFlag ? upsertProject(rootDir, { ...existing, folderIcon, updated: void 0 }) : upsertProject(rootDir, {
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
        ...notes ? { notes } : {},
        ...folderIcon ? { folderIcon } : {}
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
    const htmlKit = fs10.existsSync(path10.join(process.cwd(), "kockers", "tokens.css")) && !fs10.existsSync(path10.join(process.cwd(), "src", "kockers", "tokens.css"));
    const stackRaw = getStringFlag(flags, "stack") ?? (command === "init" ? void 0 : htmlKit ? "html" : "react");
    if (!KIT_STACKS.includes(stackRaw ?? "")) {
      throw new Error("\u0423\u043A\u0430\u0436\u0438 --stack html, react \u0438\u043B\u0438 android-compose.");
    }
    const stack = stackRaw;
    const pkg = getStringFlag(flags, "package");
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
      const res = initKit(rootDir, { style, stack, cwd, dir, accent: getStringFlag(flags, "accent"), icons: Boolean(flags.icons), force, package: pkg });
      if (asJson) {
        printJson({ ...res, ...res.accent ? { primaryHint: PRIMARY_HINT } : {}, agentsSnippet: agentsSnippet(res.style) });
        return;
      }
      process.stdout.write(`\u041D\u0430\u0431\u043E\u0440 \u0441\u0442\u0438\u043B\u044F ${res.style} \u0441\u043A\u043E\u043F\u0438\u0440\u043E\u0432\u0430\u043D \u0432 ${res.dir}:
`);
      printFiles(res.files);
      const where = stack === "android-compose" ? "build.gradle.kts \u0438 Activity" : stack === "react" ? "\u0442\u043E\u0447\u043A\u0435 \u0432\u0445\u043E\u0434\u0430 \u043F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u044F" : "<head>";
      process.stdout.write(`
\u041F\u043E\u0434\u043A\u043B\u044E\u0447\u0438 \u0432 ${where}:
${res.imports.map((l) => `  ${l}`).join("\n")}
`);
      if (res.tailwind.length) {
        process.stdout.write(`
\u0421 Tailwind v4 \u2014 \u0432 \u0433\u043B\u0430\u0432\u043D\u043E\u043C CSS:
${res.tailwind.map((l) => `  ${l}`).join("\n")}
`);
      }
      if (res.accent) {
        process.stdout.write(`
${PRIMARY_HINT}
`);
      }
      process.stdout.write(`
\u0414\u043E\u043F\u0438\u0448\u0438 \u0432 AGENTS.md \u0438\u043B\u0438 CLAUDE.md \u043F\u0440\u043E\u0435\u043A\u0442\u0430:
${agentsSnippet(res.style)}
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
        const peers = c.peerDependencies.length ? ` \xB7 react: ${c.peerDependencies.join(", ")}` : "";
        process.stdout.write(`- ${c.name.padEnd(14)} ${c.stacks.join("/")}${peers}
`);
      }
      return;
    }
    if (sub === "add") {
      const res = addKitComponents(rootDir, { style, stack, names: positionals.slice(2), cwd, dir, force, package: pkg });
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
  if (command === "audit") {
    const target = positionals[1];
    if (!target) throw new Error("\u0423\u043A\u0430\u0436\u0438 \u0430\u0434\u0440\u0435\u0441 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u044B: craft audit http://localhost:5173");
    const url = /^[a-z]+:\/\//i.test(target) ? target : pathToFileURL(path10.resolve(target)).href;
    const seedFile = getStringFlag(flags, "seed");
    const clicks = getStringFlag(flags, "click")?.split(" | ").map((x) => x.trim()).filter(Boolean);
    const style = findStrictStyle(rootDir, flags);
    const result = await runAudit({
      url,
      ...style ? { style } : {},
      outDir: getStringFlag(flags, "out"),
      ...seedFile ? { seed: fs10.readFileSync(path10.resolve(seedFile), "utf8") } : {},
      ...clicks?.length ? { clicks } : {}
    });
    if (asJson) printJson(result);
    else process.stdout.write(`${formatAuditReport(result)}
`);
    if (result.summary.errors > 0) process.exitCode = 1;
    return;
  }
  if (command === "check") {
    const targets = positionals.slice(1);
    const commitMsg = getStringFlag(flags, "commit-msg", "commitMsg");
    const styleId = findStrictStyle(rootDir, flags)?.id;
    const issues = [];
    let filesChecked = 0;
    if (commitMsg) {
      filesChecked += 1;
      issues.push(...checkCommitMessage(commitMsg));
    }
    const fileTargets = targets.filter((t) => t !== "-");
    if (targets.includes("-")) {
      const stdinText = fs10.readFileSync(0, "utf8");
      filesChecked += 1;
      issues.push(...checkContent(stdinText, void 0, { styleId }));
    }
    if (fileTargets.length > 0) {
      const res = checkFiles(fileTargets, { styleId });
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
  if (command === "setup" || command === "sync-adapters") {
    const result = setupAgents({ rootDir, apply: Boolean(flags.apply) });
    if (asJson) {
      printJson(result);
      return;
    }
    process.stdout.write(`${formatSetupReport(result)}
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
