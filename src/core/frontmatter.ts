export interface ParsedFrontmatter {
  data: Record<string, unknown>;
  body: string;
  hasFrontmatter: boolean;
}

export interface MarkdownSection {
  heading: string;
  level: number;
  content: string;
}

const DEFAULT_KEY_ORDER = [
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
  "instead",
];

function stripInlineComment(raw: string): string {
  let quote: string | null = null;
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

function unquoteScalar(raw: string): string {
  const s = raw.trim();
  if (s.length >= 2 && s.startsWith('"') && s.endsWith('"')) {
    let out = "";
    for (let i = 1; i < s.length - 1; i += 1) {
      const ch = s[i];
      if (ch === "\\" && i + 1 < s.length - 1) {
        const next = s[i + 1];
        if (next === "n") out += "\n";
        else if (next === "r") out += "\r";
        else if (next === "t") out += "\t";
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

function parseScalar(raw: string): unknown {
  const cleaned = stripInlineComment(raw).trim();
  if (!cleaned) return "";
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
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

function parseInlineArray(raw: string): unknown[] {
  const inner = raw.slice(1, -1).trim();
  if (!inner) return [];
  const items: unknown[] = [];
  let current = "";
  let quote: string | null = null;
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

function consumeBlockScalar(
  lines: string[],
  startIdx: number,
  style: "|" | ">",
): { value: string; nextIdx: number } {
  const collected: string[] = [];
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
  const folded: string[] = [];
  let paragraph: string[] = [];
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

export function parseFrontmatter(raw: string): ParsedFrontmatter {
  const text = raw.replace(/^\uFEFF/, "");
  const lines = text.split(/\r?\n/);
  if (lines.length === 0 || lines[0].trimEnd() !== "---") {
    return { data: {}, body: text, hasFrontmatter: false };
  }

  let endIdx = -1;
  for (let i = 1; i < lines.length; i += 1) {
    const line = lines[i].trimEnd();
    if (line === "---" || line === "...") {
      endIdx = i;
      break;
    }
  }

  if (endIdx === -1) {
    throw new Error("Не закрыт блок YAML frontmatter (отсутствует закрывающий ---)");
  }

  const fmLines = lines.slice(1, endIdx);
  const data: Record<string, unknown> = {};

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
      throw new Error(`Некорректная строка YAML frontmatter (строка ${i + 2}): ${trimmed}`);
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
      const items: unknown[] = [];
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

function needsQuotes(val: string): boolean {
  if (val === "") return true;
  if (/^\s|\s$/.test(val)) return true;
  if (val === "true" || val === "false" || val === "null" || val === "~") return true;
  if (/^-?\d+(?:\.\d+)?$/.test(val)) return true;
  if (/^[-?:,[\]{}#&*!|>'"%@`]/.test(val)) return true;
  if (/[:#,"\n\r\t[\]{}]/.test(val)) return true;
  return false;
}

function serializeScalar(val: unknown): string {
  if (val === null) return "null";
  if (typeof val === "boolean" || typeof val === "number") return String(val);
  const str = String(val);
  return needsQuotes(str) ? JSON.stringify(str) : str;
}

export function serializeFrontmatter(
  data: Record<string, unknown>,
  body: string,
  keyOrder: string[] = DEFAULT_KEY_ORDER,
): string {
  const keys = Object.keys(data).filter((k) => data[k] !== undefined);
  const ordered: string[] = [];
  for (const k of keyOrder) {
    if (keys.includes(k)) ordered.push(k);
  }
  for (const k of keys) {
    if (!ordered.includes(k)) ordered.push(k);
  }

  const yamlLines: string[] = ["---"];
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
  return `${yamlLines.join("\n")}\n\n${cleanBody}\n`;
}

export function parseMarkdownSections(markdown: string): MarkdownSection[] {
  const lines = markdown.split(/\r?\n/);
  const sections: MarkdownSection[] = [];
  let current: { heading: string; level: number; lines: string[] } | null = null;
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
            content: current.lines.join("\n").trim(),
          });
        }
        current = {
          heading: headingMatch[2].trim(),
          level: headingMatch[1].length,
          lines: [],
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
      content: current.lines.join("\n").trim(),
    });
  }

  return sections;
}

export function extractSectionText(markdown: string, headings: string[]): string | undefined {
  const wanted = new Set(headings.map((h) => h.trim().toLowerCase()));
  const sections = parseMarkdownSections(markdown);
  for (const sec of sections) {
    if (wanted.has(sec.heading.toLowerCase()) && sec.content) {
      return sec.content;
    }
  }
  return undefined;
}
