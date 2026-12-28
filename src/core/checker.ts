import fs from "node:fs";
import path from "node:path";
import type { CheckIssue, CheckResult } from "./types.js";

const UI_EXTENSIONS = new Set([
  ".css",
  ".scss",
  ".sass",
  ".less",
  ".tsx",
  ".jsx",
  ".html",
  ".htm",
  ".vue",
  ".svelte",
]);

const TEXT_EXTENSIONS = new Set([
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
  ".txt",
]);

const IGNORED_DIRS = new Set([
  ".git",
  "node_modules",
  "dist",
  "build",
  "target",
  ".next",
  "out",
  "coverage",
]);

const CYRILLIC_RE = /[А-Яа-яЁё]/;
const B = "(?=[^А-Яа-яЁёA-Za-z0-9]|$)";
const A = "(?:^|[^А-Яа-яЁёA-Za-z0-9])";

const SPACING_CSS_RE =
  /\b(padding(?:-(?:top|right|bottom|left|inline|block|inline-start|inline-end|block-start|block-end))?|margin(?:-(?:top|right|bottom|left|inline|block|inline-start|inline-end|block-start|block-end))?|(?:row-|column-)?gap)\s*:(?!\s*["'`])\s*([^;},\n]+)/gi;

const SPACING_JS_RE =
  /\b(padding(?:Top|Right|Bottom|Left|Inline|Block)?|margin(?:Top|Right|Bottom|Left|Inline|Block)?|(?:row|column)?[Gg]ap)\s*:\s*["'`]([^"'`]+)["'`]/g;

const PX_TOKEN_RE = /(-?\d+(?:\.\d+)?)px\b/gi;

const SIDE_BORDER_CSS_RE =
  /\b(border-(?:left|right|inline-start|inline-end))\s*:(?!\s*["'`])\s*([^;},\n]+)/gi;

const SIDE_BORDER_JS_RE =
  /\b(border(?:Left|Right|InlineStart|InlineEnd))\s*:\s*["'`]([^"'`]+)["'`]/g;

const RADIUS_NONZERO_RE =
  /\b(?:border(?:-(?:top|bottom)-(?:left|right))?-radius|border(?:TopLeft|TopRight|BottomLeft|BottomRight)?Radius)\s*:\s*["']?(?!0(?:px)?(?:\s*;|\s*$|\s*["'}]))([^;},\n"']+)/i;

const SCROLLBAR_WIDTH_RE =
  /\b(scrollbar-(?:width|color)|scrollbar(?:Width|Color))\s*:\s*([^;},\n]+)/gi;

const GRADIENT_CLIP_CSS_RE =
  /\b(?:-webkit-)?background-clip\s*:\s*["']?text\b/i;

const GRADIENT_CLIP_JS_RE =
  /\bWebkitBackgroundClip\s*:\s*["']text["']/i;

const HARD_SHADOW_RE =
  /\b(box-shadow|boxShadow)\s*:\s*["']?([^;},\n"']+)/gi;

const ANIM_BOTH_CSS_RE =
  /\banimation-fill-mode\s*:\s*(both|forwards)\b|\banimation\s*:[^;}\n]*\b(both|forwards)\b/gi;

const ANIM_BOTH_JS_RE =
  /\banimationFillMode\s*:\s*["'](both|forwards)["']|\banimation\s*:\s*["'][^"']*\b(both|forwards)\b[^"']*["']/gi;

const STATIC_SCALE_ONE_RE =
  /\b(?:transform\s*:\s*["']?[^;},\n"']*\bscale\(\s*1(?:\.0+)?\s*\)|scale\s*:\s*["']?\s*1(?:\.0+)?\s*["']?(?:\s*[;},]|$))/i;

const RU_SLOP_RULES: ReadonlyArray<{ re: RegExp; hint: string }> = [
  {
    re: new RegExp(`${A}(осуществит[ья]|осуществля[а-яё]*|производит(?:ся)?|произвести)${B}`, "i"),
    hint: "Канцелярит: замени «осуществить/производится» прямым глаголом",
  },
  {
    re: new RegExp(`${A}данн(?:ый|ая|ое|ого|ому|ом)\\s+функционал${B}|${A}данный${B}`, "i"),
    hint: "Канцелярит «данный / данный функционал» — назови предмет конкретно",
  },
  {
    re: new RegExp(`${A}в\\s+рамках${B}`, "i"),
    hint: "Канцелярит «в рамках» — перестрой фразу проще",
  },
  {
    re: new RegExp(`${A}(?:нажмите|нажми|кликните|кликни)\\s+(?:здесь|сюда|тут)${B}|${A}(?:нажмите|кликните),\\s*чтобы${B}`, "i"),
    hint: "Инструкция «нажмите здесь/чтобы» — назови действие на самой кнопке",
  },
  {
    re: new RegExp(`${A}успешно\\s+(?:выполнен[оа]?|сохранен[оа]?|добавлен[оа]?|удален[оа]?|загружен[оа]?|обновлен[оа]?)${B}|${A}операция\\s+выполнена\\s+успешно${B}`, "i"),
    hint: "Штамп «успешно выполнено» — сообщи факт коротко («Сохранено»)",
  },
  {
    re: new RegExp(`${A}произошла\\s+ошибка${B}|${A}что-то\\s+пошло\\s+не\\s+так${B}`, "i"),
    hint: "Размытая ошибка — назови причину и что делать дальше",
  },
  {
    re: new RegExp(`${A}вы\\s+уверены(?:,\\s*что\\s+хотите)?${B}`, "i"),
    hint: "Штамп «Вы уверены…» — спроси прямо с последствием («Удалить карточку? Отменить нельзя»)",
  },
  {
    re: new RegExp(`${A}явля(?:ется|ются)${B}`, "i"),
    hint: "Канцелярит «является» — свяжи тире или перестрой глаголом",
  },
  {
    re: new RegExp(`${A}пожалуйста${B}`, "i"),
    hint: "Лишнее «пожалуйста» в интерфейсе — пиши коротко и по делу",
  },
  {
    re: new RegExp(`${A}(?:в\\s+случае\\s+если|при\\s+наличии|в\\s+настоящий\\s+момент)${B}`, "i"),
    hint: "Канцелярит («в случае если / при наличии / в настоящий момент») — замени простыми словами",
  },
];

const AI_COMMIT_RULES: ReadonlyArray<{ re: RegExp; message: string }> = [
  {
    re: /co-authored-by:\s*[^\n]*(claude|anthropic|copilot|openai|chatgpt|gemini|\bai\b)/i,
    message: "Убери Co-Authored-By с упоминанием AI из сообщения коммита",
  },
  {
    re: /generated\s+(?:with|by)\s+(?:claude|anthropic|\bai\b|copilot|cursor|chatgpt|gemini)/i,
    message: "Убери строку «Generated with …» из сообщения коммита",
  },
  {
    re: /\b(?:claude(?:\s+code)?|anthropic)\b/i,
    message: "Упоминания Claude/Anthropic в коммитах запрещены",
  },
  {
    re: /\b(?:written|authored|created)\s+by\s+(?:ai|llm)\b/i,
    message: "Убери упоминание AI-авторства из сообщения коммита",
  },
];

const SKIP_TEXT_LINE_RE =
  /(^|[^\w.])(assert\w*!?|expect|describe|it|test)\s*\(|console\.(log|debug|info|warn|error|trace)|tracing::|println!|eprintln!|^\s*RegExp\(|new\s+RegExp\(/;

export function isUiFile(filePath?: string): boolean {
  if (!filePath) return false;
  return UI_EXTENSIONS.has(path.extname(filePath).toLowerCase());
}

export function isTextCheckableFile(filePath?: string): boolean {
  if (!filePath) return false;
  return TEXT_EXTENSIONS.has(path.extname(filePath).toLowerCase());
}

function stripLineComments(line: string): string {
  let quote: string | null = null;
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

function blankBetween(text: string, open: string, close: string): string {
  let out = "";
  let pos = 0;
  for (;;) {
    const start = text.indexOf(open, pos);
    const end = start < 0 ? -1 : text.indexOf(close, start + open.length);
    if (end < 0) return out + text.slice(pos);
    const next = end + close.length;
    out += text.slice(pos, start) + text.slice(start, next).replace(/[^\r\n]/g, " ");
    pos = next;
  }
}

function stripBlockCommentsPreservingLines(content: string): string {
  return blankBetween(blankBetween(content, "/*", "*/"), "<!--", "-->");
}

function nearestGrid(val: number): number {
  const abs = Math.abs(val);
  const rounded = Math.round(abs / 4) * 4;
  return val < 0 ? -rounded : rounded;
}

function isSideBorderColored(rawValue: string): { colored: boolean; thicknessPx: number } {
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

const SCROLLBAR_FALLBACK_RE = /@supports\s+not\s+selector\(\s*::-webkit-scrollbar\s*\)/;

function insideScrollbarFallback(prefix: string): boolean {
  const stack: string[] = [];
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

function findEnclosingSelectorHeader(lines: string[], lineIndex: number): string {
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

function hasRadiusInBlock(lines: string[], lineIndex: number): boolean {
  return RADIUS_NONZERO_RE.test(enclosingBlock(lines, lineIndex));
}

function enclosingBlock(lines: string[], lineIndex: number): string {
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

function isInsideKeyframes(lines: string[], lineIndex: number): boolean {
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

let lastLine = { text: "", index: 0, line: 1 };

function lineNumberAt(text: string, index: number): number {
  const resume = lastLine.text === text && lastLine.index <= index;
  let line = resume ? lastLine.line : 1;
  for (let i = resume ? lastLine.index : 0; i < index && i < text.length; i += 1) {
    if (text.charCodeAt(i) === 10) line += 1;
  }
  lastLine = { text, index, line };
  return line;
}

const STRAIGHT_CYRILLIC_QUOTES_RE =
  /(?:^|[\s(«—–:,;])"([^"\n]*[А-Яа-яЁё][^"\n]*)"(?=[\s).,;:!?»—–-]|$)/g;

function unescapeStringLiteral(raw: string, quote: string): string {
  let out = raw.replace(/\$\{[^{}]*\}/g, " ").replace(/\\n/g, " ");
  if (quote === '"') out = out.replace(/\\"/g, '"');
  else if (quote === "'") out = out.replace(/\\'/g, "'");
  else if (quote === "`") out = out.replace(/\\`/g, "`");
  return out.trim();
}

function isCodeLikePlainLine(line: string): boolean {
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

function extractRussianUiStrings(
  line: string,
  treatAsPlain: boolean,
): string[] {
  if (!CYRILLIC_RE.test(line)) return [];
  if (SKIP_TEXT_LINE_RE.test(line)) return [];
  if (/^\s*(\/\/|\*|\/\*|--|import\s|export\s+type)/.test(line)) return [];

  const clean = stripLineComments(line);
  if (!CYRILLIC_RE.test(clean)) return [];

  if (treatAsPlain && !isCodeLikePlainLine(clean)) {
    const prose = clean
      .replace(/`[^`]*`/g, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\]\([^)]*\)/g, "]")
      .trim();
    if (CYRILLIC_RE.test(prose) && !/[;{}]/.test(prose)) {
      return [prose];
    }
    return [];
  }

  const results: string[] = [];

  const jsxTextRe = />([^<>]*[А-Яа-яЁё][^<>]*)</g;
  let m: RegExpExecArray | null;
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

function checkUiLines(
  strippedContent: string,
  fileLabel: string,
  allowHtmlTags: boolean,
  issues: CheckIssue[],
  styleId?: string,
): void {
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
      let m: RegExpExecArray | null;
      while ((m = re.exec(clean)) !== null) {
        const prop = m[1];
        const rawVal = m[2];
        if (/calc\(|clamp\(|var\(|min\(|max\(/i.test(rawVal)) continue;
        PX_TOKEN_RE.lastIndex = 0;
        let pxMatch: RegExpExecArray | null;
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
              message: `${prop}: ${pxMatch[1]}px не кратно сетке 4px/8px`,
              suggestion: `Замени ${pxMatch[1]}px на ${nearestGrid(num)}px`,
            });
          }
        }
      }
    }

    for (const re of [SIDE_BORDER_CSS_RE, SIDE_BORDER_JS_RE]) {
      re.lastIndex = 0;
      let m: RegExpExecArray | null;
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
            message: `Односторонний цветной ${m[1]} рядом со скруглением образует изогнутые «скобки»`,
            suggestion: "Замени боковой border тональной поверхностью или внутренней точкой/бейджем внутри padding",
          });
        }
      }
    }

    if (
      /\brounded(?:-(?:sm|md|lg|xl|2xl|3xl|full))?\b/.test(clean) &&
      !/\brounded-none\b/.test(clean) &&
      /\bborder-[lr]-(?:2|4|8|\[)/.test(clean)
    ) {
      issues.push({
        ruleId: "no-side-border-radius",
        entryId: "anti-patterns/side-border-on-rounded-card",
        severity: "error",
        category: "anti-slop",
        file: fileLabel,
        line: lineNum,
        snippet,
        message: "Классы Tailwind border-l-/border-r- с rounded-* создают боковую полосу на скруглённой карточке",
        suggestion: "Используй тональную заливку или внутренний ведущий индикатор вместо border-l/border-r",
      });
    }

    SCROLLBAR_WIDTH_RE.lastIndex = 0;
    let sbMatch: RegExpExecArray | null;
    while ((sbMatch = SCROLLBAR_WIDTH_RE.exec(clean)) !== null) {
      if (insideScrollbarFallback(`${lines.slice(0, idx).join("\n")}\n${clean.slice(0, sbMatch.index)}`)) continue;
      issues.push({
        ruleId: "no-scrollbar-width",
        entryId: "anti-patterns/native-scrollbar-and-pickers",
        severity: "warning",
        category: "anti-slop",
        file: fileLabel,
        line: lineNum,
        snippet,
        message: `${sbMatch[1]} в WebView2/Chromium отключает кастомный ::-webkit-scrollbar`,
        suggestion: "Удали scrollbar-width и scrollbar-color, оформи скролл через ::-webkit-scrollbar и добавь scrollbar-gutter: stable",
      });
    }

    if (
      (GRADIENT_CLIP_CSS_RE.test(clean) || GRADIENT_CLIP_JS_RE.test(clean)) &&
      fullHasTransparent
    ) {
      issues.push({
        ruleId: "no-gradient-text",
        entryId: "anti-patterns/gradient-text-and-kicker",
        severity: "warning",
        category: "anti-slop",
        file: fileLabel,
        line: lineNum,
        snippet,
        message: "Градиентный текст (background-clip: text + transparent) ухудшает читаемость и выглядит как AI-шаблон",
        suggestion: "Используй цельный контрастный цвет текста из палитры без градиентной заливки",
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
        message: "Градиентный текст (bg-clip-text text-transparent) снижает контраст заголовка",
        suggestion: "Оставь монохромный контрастный текст (fg) и нормальную иерархию размеров",
      });
    }

    if (styleId !== "kockers-premium-street") {
      HARD_SHADOW_RE.lastIndex = 0;
      let shMatch: RegExpExecArray | null;
      while ((shMatch = HARD_SHADOW_RE.exec(clean)) !== null) {
        const val = styleId === "kockers-lacuna" ? shMatch[2].replace(/\binset\s[^,]*/g, "") : shMatch[2];
        const offsetMatch = val.match(
          /(-?\d+(?:\.\d+)?)px\s+(-?\d+(?:\.\d+)?)px\s+0(?:px)?(?:\s|$|[^\d.])/,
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
              message: `Жёсткая сдвинутая тень без размытия (${offsetMatch[0].trim()})`,
              suggestion: "Используй мягкую композитную тень или разделение поверхностей тон в тон",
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
          message: "animation-fill-mode: both/forwards удерживает композитные слои в памяти (layer explosion на списках)",
          suggestion: "Замени both/forwards на backwards для входных анимаций и не держи fill-mode после завершения",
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
          message: "transform: scale(1) в покое создаёт лишний композитный слой при прокрутке",
          suggestion: "Убери scale(1) из состояния покоя и применяй transform только в :active / анимации",
        });
      }
    }
  }

  if (allowHtmlTags) {
    const selectRe = /<select(?:\s|>|\/)/gi;
    let m: RegExpExecArray | null;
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
        message: "Нативный <select> рендерит нестилизованное системное выпадающее меню",
        suggestion: "Сделай кастомный выпадающий список или сегментный переключатель в токенах проекта",
      });
    }

    const nativeInputRe =
      /<input\b[^>]{0,5000}\btype\s*=\s*["'](?:date|time|datetime-local|month|week)["'][^>]*>/gi;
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
        message: "Нативный date/time picker выпадает системным белым попапом ОС",
        suggestion: "Используй кастомный пикер или текстовый ввод с подсказкой формата",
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
        message: "Атрибут title= на <button> вызывает медленный системный серый тултип",
        suggestion: "Замени на aria-label и при необходимости кастомный тултип в стиле приложения",
      });
    }
  }
}

function checkRuTextLines(
  content: string,
  fileLabel: string,
  treatAsPlain: boolean,
  issues: CheckIssue[],
): void {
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
    const seenRuleOnLine = new Set<string>();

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
            message: `${slop.hint} («${text.slice(0, 64)}»)`,
            suggestion: "Перепиши на живом русском: короткий факт или прямое действие глаголом",
          });
        }
      }

      const trimmed = text.trim();
      if (
        trimmed.length < 80 &&
        CYRILLIC_RE.test(trimmed) &&
        (/(?:[А-Яа-яЁё0-9»)])!\s*$/.test(trimmed) ||
          /^(?:Ошибка|Внимание|Готово|Успех|Ура)!/i.test(trimmed)) &&
        !seenRuleOnLine.has("ru-exclamation")
      ) {
        seenRuleOnLine.add("ru-exclamation");
        issues.push({
          ruleId: "ru-exclamation",
          entryId: "ru-text/ru-ui-voice-and-actions",
          severity: "warning",
          category: "ru-text",
          file: fileLabel,
          line: lineNum,
          snippet,
          message: `Лишний восклицательный знак в короткой UI-строке («${trimmed}»)`,
          suggestion: "Убери восклицательный знак и пиши спокойным информативным тоном",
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
          message: `Прямые кавычки вместо «ёлочек» («${quoteMatch[1].slice(0, 48)}»)`,
          suggestion: "Замени прямые кавычки вокруг русских слов на «ёлочки»",
        });
      }
    }
  }
}

export interface CheckOptions {
  styleId?: string;
}

export const STRICT_STYLE_RULES = new Set([
  "no-native-pickers",
  "no-side-border-radius",
  "card-colored-border",
  "input-not-pill",
  "light-weight-control",
  "missing-custom-scrollbar",
  "compose-side-stripe",
]);

const RADIUS_SCALE = new Set([0, 6, 12, 16, 20, 28, 999]);
const STREET_RADIUS_SCALE = new Set([0, 8, 12, 20, 24, 28, 999]);
const RADIUS_TOKENS: Record<string, number> = { kbd: 6, mini: 12, tile: 16, pocket: 20, block: 20, card: 28, sheet: 28, control: 999, full: 999 };
const STREET_RADIUS_TOKENS: Record<string, number> = { mini: 12, block: 20, card: 24, sheet: 28, control: 999, full: 999 };
const LACUNA_RADIUS_SCALE = new Set([0, 5, 8, 12, 999]);
const LACUNA_RADIUS_TOKENS: Record<string, number> = { "5": 5, "8": 8, "12": 12 };
const M3_RADIUS_SCALE = new Set([0, 2, 4, 8, 12, 16, 20, 28, 32, 48, 999]);
const M3_RADIUS_TOKENS: Record<string, number> = { none: 0, "4": 4, "8": 8, "12": 12, "16": 16, "20": 20, "28": 28, "32": 32, "48": 48, full: 999 };
const CSS_BODY_RE = /\{([^{}]*)\}/g;
const INPUT_SELECTOR_RE = /(?:^|[\s,>+~(])input\b(?![\w-])|\.[\w-]*(?:input|field|search)\b(?![\w-])/i;
const NON_TEXT_INPUT_RE = /type\s*=\s*["']?(?:checkbox|radio|range|color|file|submit|button)|label|wrap/i;
const CONTROL_SELECTOR_RE = /(?:^|[\s,>+~(])(?:h[1-6]|button|input|label|select)\b(?![\w-])|\.[\w-]*(?:btn|button|chip|badge|tag|pill|title|heading|label|input|field|seg|tab)[\w-]*/i;

function radiusValues(value: string, tokenMap: Record<string, number> = RADIUS_TOKENS): number[] | null {
  const v = value.trim().toLowerCase();
  if (/calc\(|clamp\(|min\(|max\(|inherit|initial|unset/.test(v)) return null;
  const out: number[] = [];
  for (const part of v.split(/\s+|\//).filter(Boolean)) {
    const tok = /^var\(--radius-([\w-]+)/.exec(part);
    if (tok) {
      if (tokenMap[tok[1]] === undefined) return null;
      out.push(tokenMap[tok[1]]);
    } else if (part === "50%" || part === "9999px") out.push(999);
    else if (/^0(?:px)?$/.test(part)) out.push(0);
    else if (/^\d+(?:\.\d+)?px$/.test(part)) out.push(Number.parseFloat(part));
    else if (/^\d+(?:\.\d+)?rem$/.test(part)) out.push(Number.parseFloat(part) * 16);
    else return null;
  }
  return out.length ? out : null;
}

function borderIsVisible(value: string): boolean {
  const v = value.trim().toLowerCase();
  if (/^(?:none|0|0px|transparent)\b/.test(v) || /transparent|var\(--(?:line|hairline)/.test(v)) return false;
  return /\b(?:solid|dashed|dotted|double)\b/.test(v) && !/^0(?:px)?\s/.test(v);
}

function declarations(body: string): [string, string][] {
  return body
    .split(";")
    .map((d) => d.split(":"))
    .filter((p) => p.length >= 2)
    .map((p) => [p[0].trim().toLowerCase(), p.slice(1).join(":").trim()] as [string, string]);
}

function checkStyleRules(stripped: string, fileLabel: string, isMarkup: boolean, issues: CheckIssue[], styleId?: string): void {
  const isStreet = styleId === "kockers-premium-street";
  const isLacuna = styleId === "kockers-lacuna";
  const isM3 = styleId === "material-3-expressive";
  const scale = isM3 ? M3_RADIUS_SCALE : isLacuna ? LACUNA_RADIUS_SCALE : isStreet ? STREET_RADIUS_SCALE : RADIUS_SCALE;
  const scaleLabel = [...scale].join(", ");
  const tokenMap = isM3 ? M3_RADIUS_TOKENS : isLacuna ? LACUNA_RADIUS_TOKENS : isStreet ? STREET_RADIUS_TOKENS : RADIUS_TOKENS;
  const lines = stripped.split(/\r?\n/);
  const push = (ruleId: string, entryId: string, severity: CheckIssue["severity"], index: number, message: string, suggestion: string) => {
    const line = lineNumberAt(stripped, index);
    issues.push({ ruleId, entryId, severity, category: "anti-slop", file: fileLabel, line, snippet: (lines[line - 1] ?? "").trim().slice(0, 140), message, suggestion });
  };

  for (const m of stripped.matchAll(CSS_BODY_RE)) {
    const at = m.index;
    let start = at;
    while (start > 0 && !"{};".includes(stripped[start - 1])) start -= 1;
    const selector = stripped.slice(start, at).trim().split(/\n/).pop()!.trim();
    if (!selector || selector.startsWith("@") || /^(?:from|to|\d+%)/.test(selector) || /=>|\bfunction\b|\breturn\b/.test(selector)) continue;
    const decls = declarations(m[1]);
    const radii = decls.filter(([p]) => /^border(?:-(?:top|bottom|start|end)-(?:left|right|start|end))?-radius$/.test(p));
    const radius = Math.max(-1, ...radii.flatMap(([, v]) => radiusValues(v, tokenMap) ?? []));
    const border = decls.find(([p, v]) => p === "border" && borderIsVisible(v));
    const isInput = INPUT_SELECTOR_RE.test(selector) && !NON_TEXT_INPUT_RE.test(selector) && !/:focus/.test(selector);

    for (const [, v] of radii) {
      const vals = radiusValues(v, tokenMap);
      const bad = vals?.find((n) => !scale.has(n));
      if (bad !== undefined) {
        push("non-scale-radius", "principles/spacing-and-keylines", "warning", at, `Радиус ${bad}px вне шкалы стиля (${scaleLabel})`, "Возьми ближайший токен --radius-* из шкалы");
      }
    }

    const isWall = isLacuna && border !== undefined && border[1].includes("var(--wall)");
    if (isLacuna && isInput && radius > 8) {
      push("input-not-pill", "principles/typography-and-form-rhythm", "error", at, `Поле ввода со скруглением ${radius}px вместо гнезда`, "Используй .l-input: высота var(--h), border-radius 8px, фон var(--slot) со стенкой");
    } else if (!isLacuna && !isM3 && isInput && ((radius >= 0 && radius < 20) || (!isStreet && border))) {
      push(
        "input-not-pill",
        "principles/typography-and-form-rhythm",
        "error",
        at,
        !isStreet && border ? `Поле ввода с рамкой (border: ${border[1]}) вместо фона raised` : `Поле ввода со скруглением ${radius}px вместо капсулы`,
        isStreet ? "Используй .t-field / .input-street: border-radius 999px для однострочных полей и 20px для textarea" : "Используй .t-field: высота 44, border-radius 999px, фон var(--raised), без рамки",
      );
    } else if (!isStreet && !isWall && !isM3 && border && radius >= 12 && !/:focus/.test(selector) && !(radius >= 999 && [1, 2].includes(decls.filter(([p, v]) => /^border-(?:top|right|bottom|left)-color$/.test(p) && v === "transparent").length))) {
      push("card-colored-border", "anti-patterns/side-border-on-rounded-card", "error", at, `Видимая рамка (border: ${border[1]}) на скруглённом блоке ${radius}px`, "Убери рамку: отдели блок тоном поверхности (surface/raised), как .t-card");
    }

    const light = decls.find(([p, v]) => p === "font-weight" && /^(?:100|200|300|lighter)\b/.test(v));
    if (light && CONTROL_SELECTOR_RE.test(selector)) {
      push("light-weight-control", "principles/typography-and-form-rhythm", "error", at, `font-weight: ${light[1]} на заголовке или контроле (${selector.slice(0, 60)})`, "Заголовки и кнопки — 700, чипы, поля и подписи — 500");
    }
  }

  let next = 0;
  for (let idx = 0; idx < lines.length; idx += 1) {
    const base = next;
    next = stripped.indexOf("\n", base) + 1 || stripped.length;
    const clean = stripLineComments(lines[idx]);
    for (const r of clean.matchAll(/\bborder(?:\w*)Radius\s*:\s*["'`]?([\d.]+)(?:px)?["'`]?/g)) {
      const n = Number(r[1]);
      if (!scale.has(n)) push("non-scale-radius", "principles/spacing-and-keylines", "warning", base + (r.index ?? 0), `Радиус ${n}px вне шкалы стиля (${scaleLabel})`, "Возьми ближайший токен --radius-* из шкалы");
    }
    for (const r of clean.matchAll(/\brounded(?:-[trbl]{1,2})?-\[(\d+(?:\.\d+)?)px\]/g)) {
      const n = Number(r[1]);
      if (!scale.has(n)) push("non-scale-radius", "principles/spacing-and-keylines", "warning", base + (r.index ?? 0), `Радиус ${n}px вне шкалы стиля (${scaleLabel})`, "Возьми ближайший токен --radius-* из шкалы");
    }
    if (isStreet && isMarkup) {
      for (const r of clean.matchAll(/\brounded(?:-(?:sm|md|lg|xl))\b/g)) {
        push("non-scale-radius", "principles/spacing-and-keylines", "warning", base + (r.index ?? 0), `Класс ${r[0]} запрещён в kockers-premium-street`, "Используй rounded-full для контролов или rounded-[20px]/rounded-[24px]/rounded-[28px] для блоков");
      }
    }
    if (isMarkup && /\bfont-(?:thin|extralight|light)\b/.test(clean) && /<(?:h[1-6]|button|input|label)\b|chip|badge|btn/i.test(clean)) {
      push("light-weight-control", "principles/typography-and-form-rhythm", "error", base + clean.search(/\bfont-(?:thin|extralight|light)\b/), "Тонкое начертание на заголовке или контроле", "Заголовки и кнопки — 700, чипы, поля и подписи — 500");
    }
  }
}

const COMPOSE_STRIPE_RE =
  /\.width\(\s*[1-6](?:\.\d+)?\.dp\s*\)[^\n]*(?:\n[^\n]*){0,2}?\.fillMaxHeight\(\)|\.fillMaxHeight\(\)[^\n]*(?:\n[^\n]*){0,2}?\.width\(\s*[1-6](?:\.\d+)?\.dp\s*\)/g;
const COMPOSE_CLICK_RE = /\.(?:clickable|combinedClickable|toggleable|selectable)\s*[({]/g;
const COMPOSE_SMALL_SIZE_RE = /\.(?:size|height|requiredSize|requiredHeight)\(\s*(\d+(?:\.\d+)?)\.dp\s*[,)]/g;

function checkComposeLines(stripped: string, fileLabel: string, issues: CheckIssue[]): void {
  const lines = stripped.split(/\r?\n/);
  const push = (ruleId: string, entryId: string, severity: CheckIssue["severity"], index: number, message: string, suggestion: string) => {
    const line = lineNumberAt(stripped, index);
    issues.push({ ruleId, entryId, severity, category: "anti-slop", file: fileLabel, line, snippet: (lines[line - 1] ?? "").trim().slice(0, 140), message, suggestion });
  };
  const rounded = /RoundedCornerShape|CircleShape|\.clip\(/.test(stripped);
  COMPOSE_STRIPE_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while (rounded && (m = COMPOSE_STRIPE_RE.exec(stripped)) !== null) {
    const window = stripped.slice(m.index, m.index + m[0].length + 160);
    if (!/\.background\(/.test(window)) continue;
    push("compose-side-stripe", "anti-patterns/side-border-on-rounded-card", "error", m.index, "Цветная полоска сбоку (width до 6.dp + fillMaxHeight) у скруглённого блока", "Отдели блок тоном поверхности, а статус покажи иконкой, бейджем или точкой внутри отступа");
  }
  COMPOSE_CLICK_RE.lastIndex = 0;
  while ((m = COMPOSE_CLICK_RE.exec(stripped)) !== null) {
    const before = stripped.slice(Math.max(0, m.index - 600), m.index);
    const start = Math.max(before.lastIndexOf("Modifier"), before.lastIndexOf("modifier"));
    if (start < 0) continue;
    const chain = before.slice(start);
    if (/minimumInteractiveComponentSize|IconButton/.test(chain)) continue;
    COMPOSE_SMALL_SIZE_RE.lastIndex = 0;
    let s: RegExpExecArray | null;
    while ((s = COMPOSE_SMALL_SIZE_RE.exec(chain)) !== null) {
      if (Number(s[1]) >= 48) continue;
      push("compose-touch-target", "android-compose/touch-targets-and-safe-area", "warning", m.index, `Кликабельный элемент ${s[1]}.dp меньше зоны касания 48.dp`, "Добавь Modifier.minimumInteractiveComponentSize() перед размером или увеличь элемент до 48.dp");
      break;
    }
  }
}

const MAX_LINE_LENGTH = 5000;

function blankLongLines(text: string): string {
  if (text.length <= MAX_LINE_LENGTH) return text;
  return text
    .split("\n")
    .map((line) => (line.length > MAX_LINE_LENGTH ? "" : line))
    .join("\n");
}

function reportLongLines(content: string, fileLabel: string, issues: CheckIssue[]): void {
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
      message: `Строка длиной ${line.length} знаков не проверена (предел — ${MAX_LINE_LENGTH})`,
      suggestion: "Проверь исходник до минификации или разбей строку",
    });
  }
}

export function checkContent(content: string, filePath?: string, options: CheckOptions = {}): CheckIssue[] {
  const issues: CheckIssue[] = [];
  const fileLabel = filePath?.trim() || "snippet";
  reportLongLines(content, fileLabel, issues);
  const ext = filePath ? path.extname(filePath).toLowerCase() : "";

  const isCssLike = ext === ".css" || ext === ".scss" || ext === ".sass" || ext === ".less";
  const isMarkupUi =
    ext === ".tsx" ||
    ext === ".jsx" ||
    ext === ".html" ||
    ext === ".htm" ||
    ext === ".vue" ||
    ext === ".svelte";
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

export function checkCommitMessage(msg: string): CheckIssue[] {
  const issues: CheckIssue[] = [];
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
          suggestion: "Оставь в коммите только суть изменения (например: feat(ui): …)",
        });
        break;
      }
    }
  }

  return issues;
}

function expandFileTargets(targets: string[]): string[] {
  const files: string[] = [];
  for (const target of targets) {
    const abs = path.resolve(target);
    if (!fs.existsSync(abs)) continue;
    const stat = fs.statSync(abs);
    if (stat.isFile()) {
      files.push(abs);
      continue;
    }
    if (stat.isDirectory()) {
      const stack = [abs];
      while (stack.length > 0) {
        const dir = stack.pop()!;
        let entries: fs.Dirent[];
        try {
          entries = fs.readdirSync(dir, { withFileTypes: true });
        } catch {
          continue;
        }
        for (const item of entries) {
          if (item.isDirectory()) {
            if (!IGNORED_DIRS.has(item.name)) {
              stack.push(path.join(dir, item.name));
            }
          } else if (item.isFile() && (isUiFile(item.name) || isTextCheckableFile(item.name))) {
            files.push(path.join(dir, item.name));
          }
        }
      }
    }
  }
  return files;
}

export function summarizeIssues(filesChecked: number, issues: CheckIssue[]): CheckResult {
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
      infos,
    },
  };
}

export function checkFiles(filePaths: string[], options: CheckOptions = {}): CheckResult {
  const expanded = expandFileTargets(filePaths);
  const allIssues: CheckIssue[] = [];
  let hasStyles = false;
  let hasScrollbar = false;

  for (const absPath of expanded) {
    const content = fs.readFileSync(absPath, "utf8");
    const rel = path.relative(process.cwd(), absPath) || absPath;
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
      message: "В проверенных стилях нет кастомного скроллбара и не подключён kockers.css",
      suggestion: "Подключи kockers.css (craft init) или оформи ::-webkit-scrollbar со scrollbar-gutter: stable",
    });
  }

  return summarizeIssues(expanded.length, allIssues);
}
