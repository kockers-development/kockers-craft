import { createRequire as __kcCreateRequire } from "node:module"; const require = __kcCreateRequire(import.meta.url);

// src/hook.ts
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs3 from "node:fs";
import os2 from "node:os";
import path4 from "node:path";
import { fileURLToPath as fileURLToPath2 } from "node:url";

// src/core/checker.ts
import path from "node:path";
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
  return UI_EXTENSIONS.has(path.extname(filePath).toLowerCase());
}
function isTextCheckableFile(filePath) {
  if (!filePath) return false;
  return TEXT_EXTENSIONS.has(path.extname(filePath).toLowerCase());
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
  const ext = filePath ? path.extname(filePath).toLowerCase() : "";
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

// src/core/loader.ts
import fs2 from "node:fs";
import path3 from "node:path";
import { fileURLToPath } from "node:url";

// src/core/projects.ts
import fs from "node:fs";
import os from "node:os";
import path2 from "node:path";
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
function blocksAiAttribution() {
  const file = path2.join(getLocalProjectsDir(), "settings.json");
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
  return path2.join(resolveRootDir(rootDir), "knowledge", "projects.json");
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
function readProjectMarker(startDir) {
  if (!startDir || !startDir.trim()) return null;
  let dir = path2.resolve(startDir.trim());
  try {
    if (fs.existsSync(dir) && fs.statSync(dir).isFile()) {
      dir = path2.dirname(dir);
    }
  } catch {
  }
  for (let depth = 0; depth < 6; depth += 1) {
    const markerPath = path2.join(dir, ".kockers-craft.json");
    try {
      if (fs.existsSync(markerPath) && fs.statSync(markerPath).isFile()) {
        const parsed = JSON.parse(fs.readFileSync(markerPath, "utf8"));
        if (!isPlainObject(parsed)) return null;
        const folderName = path2.basename(dir) || "local-project";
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
    if (fs.existsSync(path2.join(dir, ".git"))) {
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
    const stat = fs.statSync(dotGitPath);
    if (stat.isDirectory()) {
      configPath = path2.join(dotGitPath, "config");
    } else if (stat.isFile()) {
      const text = fs.readFileSync(dotGitPath, "utf8");
      const m = text.match(/^gitdir:\s*(.+)$/im);
      if (m) {
        const gitDir = path2.resolve(path2.dirname(dotGitPath), m[1].trim());
        configPath = path2.join(gitDir, "config");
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
  let dir = path2.resolve(startDir);
  for (let depth = 0; depth < 6; depth += 1) {
    const dotGitPath = path2.join(dir, ".git");
    if (fs.existsSync(dotGitPath)) {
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

// src/core/loader.ts
var ENTRY_PLATFORMS = [
  "all",
  "windows-tauri",
  "android-compose",
  "web",
  "browser-ext",
  "desktop"
];
var STYLE_ID_RE = /^[a-z0-9-]+$/;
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
      if (fs2.existsSync(path3.join(dir, "plugin.json")) || fs2.existsSync(path3.join(dir, "knowledge")) || fs2.existsSync(path3.join(dir, "dist", "index.json"))) {
        return dir;
      }
      const parent = path3.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }
  return path3.resolve(process.cwd());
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

// src/hook.ts
var STYLE_ANTI_SLOP_RULES = /* @__PURE__ */ new Set([
  "no-side-border-radius",
  "no-gradient-text",
  "no-hard-offset-shadow"
]);
function filterIssuesForProject(issues, project) {
  issues = issues.filter((issue) => issue.ruleId !== "line-too-long");
  if (!project) return issues;
  const ignored = new Set(project.ignoreRules ?? []);
  const isProtected = project.designMode === "preserve" || project.designStatus === "frozen";
  const isAuditOnly = project.designMode === "audit-only";
  return issues.filter((issue) => {
    if (ignored.has(issue.ruleId)) return false;
    if (isProtected) {
      if (issue.category === "layout") return false;
      if (STYLE_ANTI_SLOP_RULES.has(issue.ruleId)) return false;
    } else if (isAuditOnly) {
      if (issue.ruleId === "spacing-grid") return false;
    }
    return true;
  });
}
var SKIP_PATH_RE = /(?:^|[\\/])(?:\.git|node_modules|dist|build|target|knowledge|tests?|__tests__|coverage|\.agents|\.gemini)(?:[\\/]|$)|\.(?:test|spec|stories)\.[a-z]+$/i;
var FILE_TOOL_RE = /^(?:write_file|edit_file|replace_file_content|multi_replace_file_content|write_to_file|write|edit|multiedit|create_file)$/i;
var SHELL_TOOL_RE = /^(?:run_command|bash|run_terminal_cmd|execute_command|shell)$/i;
function shouldSkipFile(filePath) {
  if (!filePath) return true;
  if (SKIP_PATH_RE.test(filePath)) return true;
  return !isUiFile(filePath) && !isTextCheckableFile(filePath);
}
var GIT_COMMIT_CMD_RE = /\bgit\b(?:\s+(?:-[Cc]\s+(?:"[^"]*"|'[^']*'|\S+)|--(?:git-dir|work-tree)(?:=|\s+)(?:"[^"]*"|'[^']*'|\S+)|--?[A-Za-z0-9-]+(?:=(?:"[^"]*"|'[^']*'|\S+))?))*\s+commit(?:\s|$)/i;
function extractCommitMessageFromCommand(command) {
  if (!GIT_COMMIT_CMD_RE.test(command)) {
    return null;
  }
  const heredocMatch = command.match(
    /<<-?\s*['"]?([A-Za-z0-9_]+)['"]?\s*\r?\n([\s\S]*?)\r?\n\s*\1/
  );
  if (heredocMatch) {
    return heredocMatch[2];
  }
  const msgs = [];
  const doubleRe = /(?:^|\s)(?:-[a-zA-Z]*m\s*|--message(?:=|\s+))"((?:\\.|[^"\\])*)"/g;
  let m;
  while ((m = doubleRe.exec(command)) !== null) {
    msgs.push(m[1].replace(/\\n/g, "\n").replace(/\\"/g, '"'));
  }
  const singleRe = /(?:^|\s)(?:-[a-zA-Z]*m\s*|--message(?:=|\s+))'([^']*)'/g;
  while ((m = singleRe.exec(command)) !== null) {
    msgs.push(m[1]);
  }
  const bareRe = /(?:^|\s)(?:-[a-zA-Z]*m\s+|--message(?:=|\s+))([^\s"'`$;&|<>()]+)/g;
  while ((m = bareRe.exec(command)) !== null) {
    msgs.push(m[1]);
  }
  return msgs.length > 0 ? msgs.join("\n\n") : null;
}
function extractFileEditContent(input) {
  const filePath = String(
    input.Path ?? input.path ?? input.TargetFile ?? input.file_path ?? input.filePath ?? ""
  ).trim();
  const chunks = [];
  for (const key of ["Content", "content", "Replacement", "ReplacementContent", "new_string", "CodeContent"]) {
    if (typeof input[key] === "string" && input[key].trim()) {
      chunks.push(input[key]);
    }
  }
  for (const listKey of ["Edits", "edits", "ReplacementChunks"]) {
    const arr = input[listKey];
    if (Array.isArray(arr)) {
      for (const item of arr) {
        if (item && typeof item === "object") {
          const obj = item;
          for (const k of ["Replacement", "ReplacementContent", "new_string"]) {
            if (typeof obj[k] === "string" && obj[k].trim()) {
              chunks.push(obj[k]);
            }
          }
        }
      }
    }
  }
  return { filePath, chunks };
}
function parseDiffAddedByFile(diffText, root) {
  const files = /* @__PURE__ */ new Map();
  let currentFile = null;
  let addedLines = [];
  const flush = () => {
    if (currentFile && addedLines.length > 0) {
      files.set(currentFile, addedLines.join("\n"));
    }
    addedLines = [];
  };
  for (const line of diffText.split(/\r?\n/)) {
    if (line.startsWith("diff --git ")) {
      flush();
      currentFile = null;
    } else if (line.startsWith("+++ ")) {
      const rel = line.slice(4).replace(/^b\//, "").trim();
      if (rel === "/dev/null") {
        currentFile = null;
      } else {
        const full = path4.join(root, rel);
        currentFile = shouldSkipFile(full) ? null : full;
      }
    } else if (line.startsWith("--- ") || line.startsWith("@@ ")) {
      continue;
    } else if (currentFile && line.startsWith("+")) {
      addedLines.push(line.slice(1));
    }
  }
  flush();
  return files;
}
function runUntrustedGit(cwd, args) {
  return execFileSync("git", ["-C", path4.resolve(cwd), "-c", "core.fsmonitor=false", "-c", "core.hooksPath=/dev/null", ...args], {
    cwd: os2.homedir(),
    encoding: "utf8",
    timeout: 4e3,
    maxBuffer: 8 << 20,
    stdio: ["ignore", "pipe", "ignore"],
    env: { ...process.env, GIT_ALLOW_PROTOCOL: "none", GIT_NO_LAZY_FETCH: "1" }
  });
}
function hasProjectFilters(root) {
  try {
    const found = runUntrustedGit(root, ["config", "--show-scope", "--get-regexp", "^(filter|lfs\\.extension)\\."]);
    return /^(?:local|worktree)\t/m.test(found);
  } catch (err) {
    return err.status !== 1;
  }
}
function getGitAddedLines(cwd) {
  try {
    const root = runUntrustedGit(cwd, ["rev-parse", "--show-toplevel"]).trim();
    if (hasProjectFilters(root)) return /* @__PURE__ */ new Map();
    const diff = runUntrustedGit(root, [
      "diff",
      "HEAD",
      "-U0",
      "--no-color",
      "--no-ext-diff",
      "--no-textconv",
      "--ignore-submodules=all"
    ]);
    return parseDiffAddedByFile(diff, root);
  } catch {
    return /* @__PURE__ */ new Map();
  }
}
function formatSoftNotice(issues, sourceLabel) {
  const mustFix = issues.filter((i) => i.severity === "error" && STRICT_STYLE_RULES.has(i.ruleId));
  const ordered = [...mustFix, ...issues.filter((i) => !mustFix.includes(i))];
  const shown = ordered.slice(0, 5);
  const rest = issues.length - shown.length;
  const lines = [
    ...mustFix.length ? [`kockers-craft: \u0418\u0421\u041F\u0420\u0410\u0412\u042C \u041F\u0415\u0420\u0415\u0414 \u0421\u0414\u0410\u0427\u0415\u0419 \u2014 ${mustFix.length} \u043E\u0448\u0438\u0431\u043E\u043A \u0441\u0442\u0438\u043B\u044F (${[...new Set(mustFix.map((i) => i.ruleId))].join(", ")}). \u0420\u0430\u0431\u043E\u0442\u0430 \u043D\u0435 \u0433\u043E\u0442\u043E\u0432\u0430, \u043F\u043E\u043A\u0430 craft_check \u043D\u0435 \u0432\u0435\u0440\u043D\u0451\u0442 0 \u043E\u0448\u0438\u0431\u043E\u043A.`] : [],
    `kockers-craft: \u043D\u0430\u0439\u0434\u0435\u043D\u043E ${issues.length} \u0437\u0430\u043C\u0435\u0447\u0430\u043D\u0438\u0439 (${sourceLabel}):`,
    ...shown.map(
      (i) => `- [${i.ruleId} | ${i.entryId}] ${path4.basename(i.file)}:${i.line} \u2014 ${i.message} (${i.suggestion})`
    ),
    ...rest > 0 ? [`\u2026\u0438 \u0435\u0449\u0451 ${rest}. \u041F\u043E\u0434\u0440\u043E\u0431\u043D\u043E\u0441\u0442\u0438: craft check`] : []
  ];
  return lines.join("\n");
}
function evaluateHookPayload(payload) {
  const toolName = String(
    payload.toolName ?? payload.tool_name ?? payload.name ?? ""
  ).trim();
  const toolInput = payload.toolInput ?? payload.tool_input ?? payload.arguments ?? payload.args ?? payload.params ?? payload.input ?? {};
  if (toolName && SHELL_TOOL_RE.test(toolName)) {
    const cmd = String(
      toolInput.CommandLine ?? toolInput.command ?? toolInput.cmd ?? ""
    );
    const commitMsg = blocksAiAttribution() ? extractCommitMessageFromCommand(cmd) : null;
    if (commitMsg) {
      const commitIssues = checkCommitMessage(commitMsg);
      const blocking = commitIssues.filter((i) => i.ruleId === "no-ai-attribution");
      if (blocking.length > 0) {
        const reason = `\u041A\u043E\u043C\u043C\u0438\u0442 \u0437\u0430\u0431\u043B\u043E\u043A\u0438\u0440\u043E\u0432\u0430\u043D (${blocking[0].entryId}): ${blocking.map((b) => b.message).join("; ")}. ${blocking[0].suggestion}`;
        return {
          blocked: true,
          reason,
          issues: blocking
        };
      }
    }
    return { blocked: false, issues: [] };
  }
  const explicitCwd = payload.cwd || payload.workspacePath || (Array.isArray(payload.workspacePaths) ? payload.workspacePaths[0] : "") || "";
  const cwd = explicitCwd || process.cwd();
  if (toolName && FILE_TOOL_RE.test(toolName)) {
    const { filePath, chunks } = extractFileEditContent(toolInput);
    if (!filePath || shouldSkipFile(filePath) || chunks.length === 0) {
      return { blocked: false, issues: [] };
    }
    const rootDir2 = resolveRootDir();
    const project = resolveProject(rootDir2, {
      filePath,
      cwd: path4.isAbsolute(filePath) ? explicitCwd || void 0 : cwd
    });
    const rawIssues = [];
    for (const chunk of chunks) {
      rawIssues.push(...checkContent(chunk, filePath, { styleId: strictStyleOf(project) }));
    }
    const issues2 = filterIssuesForProject(rawIssues, project);
    if (issues2.length === 0) {
      return { blocked: false, issues: [] };
    }
    return {
      blocked: false,
      notice: formatSoftNotice(issues2, path4.basename(filePath)),
      issues: issues2
    };
  }
  if (!cwd || payload.isSubagent) {
    return { blocked: false, issues: [] };
  }
  const dedupeKey = `${payload.conversationId || ""}::${path4.resolve(cwd)}`;
  const addedByFile = getGitAddedLines(cwd);
  if (addedByFile.size === 0) {
    return { blocked: false, dedupeKey, issues: [] };
  }
  const rootDir = resolveRootDir();
  const projectByDir = resolveProject(rootDir, { cwd });
  const issues = [];
  for (const [filePath, addedContent] of addedByFile.entries()) {
    const fileProject = resolveProject(rootDir, { filePath, cwd }) ?? projectByDir;
    issues.push(...filterIssuesForProject(checkContent(addedContent, filePath, { styleId: strictStyleOf(fileProject) }), fileProject));
  }
  if (issues.length === 0) {
    return { blocked: false, dedupeKey, issues: [] };
  }
  const touchedFiles = [...addedByFile.keys()].map((f) => path4.basename(f));
  const label = `${touchedFiles.slice(0, 4).join(", ")}${touchedFiles.length > 4 ? "\u2026" : ""}`;
  return {
    blocked: false,
    notice: formatSoftNotice(issues, `git diff: ${label}`),
    dedupeKey,
    issues
  };
}
var HOOK_CACHE_TTL_MS = 24 * 60 * 60 * 1e3;
function resolveHookCachePath() {
  const override = process.env.KOCKERS_CRAFT_HOOK_CACHE?.trim();
  if (override) return override;
  return path4.join(os2.tmpdir(), "kockers-craft-hook-cache.json");
}
function readHookCache(cachePath) {
  try {
    if (!fs3.existsSync(cachePath)) return {};
    const parsed = JSON.parse(fs3.readFileSync(cachePath, "utf8"));
    if (!parsed || typeof parsed !== "object") return {};
    return parsed;
  } catch {
    return {};
  }
}
function writeHookCache(cachePath, data) {
  try {
    const now = Date.now();
    const entries = Object.entries(data).filter(([, v]) => v && typeof v.ts === "number" && now - v.ts < HOOK_CACHE_TTL_MS).sort((a, b) => b[1].ts - a[1].ts).slice(0, 200);
    fs3.mkdirSync(path4.dirname(cachePath), { recursive: true });
    fs3.writeFileSync(cachePath, JSON.stringify(Object.fromEntries(entries)), "utf8");
  } catch {
  }
}
function shouldEmitNotice(evaluation) {
  if (!evaluation.dedupeKey) {
    return Boolean(evaluation.notice);
  }
  const cachePath = resolveHookCachePath();
  const cache = readHookCache(cachePath);
  if (!evaluation.notice) {
    if (evaluation.dedupeKey in cache) {
      delete cache[evaluation.dedupeKey];
      writeHookCache(cachePath, cache);
    }
    return false;
  }
  const hash = crypto.createHash("sha256").update(evaluation.notice).digest("hex").slice(0, 16);
  const prev = cache[evaluation.dedupeKey];
  if (prev && prev.hash === hash && Date.now() - prev.ts < HOOK_CACHE_TTL_MS) {
    return false;
  }
  cache[evaluation.dedupeKey] = { hash, ts: Date.now() };
  writeHookCache(cachePath, cache);
  return true;
}
function readStdinPayload() {
  try {
    const raw = fs3.readFileSync(0, "utf8").trim();
    if (!raw) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
}
function main() {
  const payload = readStdinPayload();
  const evaluation = evaluateHookPayload(payload);
  if (evaluation.blocked) {
    const reason = evaluation.reason ?? "\u0414\u0435\u0439\u0441\u0442\u0432\u0438\u0435 \u0437\u0430\u0431\u043B\u043E\u043A\u0438\u0440\u043E\u0432\u0430\u043D\u043E \u043F\u0440\u0430\u0432\u0438\u043B\u043E\u043C Kockers Craft";
    process.stderr.write(`[kockers-craft] ${reason}
`);
    process.stdout.write(JSON.stringify({ decision: "block", reason }));
    process.exitCode = 2;
    return;
  }
  if (!shouldEmitNotice(evaluation) || !evaluation.notice) {
    process.stdout.write("{}");
    return;
  }
  process.stdout.write(
    JSON.stringify({
      injectSteps: [{ systemMessage: { systemMessage: evaluation.notice } }]
    })
  );
}
function isExecutedDirectly() {
  const entry = process.argv[1];
  if (!entry) return false;
  if (!/^hook\.(?:ts|js|mjs)$/i.test(path4.basename(entry))) return false;
  try {
    return fs3.realpathSync(entry) === fs3.realpathSync(fileURLToPath2(import.meta.url));
  } catch {
    return path4.resolve(entry) === path4.resolve(fileURLToPath2(import.meta.url));
  }
}
if (isExecutedDirectly() && (process.argv[2] === "pre-invocation" || process.argv.length <= 2)) {
  main();
}
export {
  evaluateHookPayload
};
