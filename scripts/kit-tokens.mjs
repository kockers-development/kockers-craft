function tokenValue(tok, theme, first) {
  return typeof tok.value === "string" ? tok.value : (tok.value[theme] ?? tok.value[first]);
}

function cssRef(raw) {
  const m = /^\{(.+)\}$/.exec(raw);
  return m ? `var(--${m[1]})` : raw;
}

export function renderKitCss(tokens) {
  const themes = tokens.color.themes.map((t) => t.id);
  const [first, second] = themes;
  const themeBlock = (selector, theme, indent = "") => {
    const lines = [`${indent}${selector} {`];
    for (const tok of tokens.color.tokens) lines.push(`${indent}  --${tok.name}: ${cssRef(tokenValue(tok, theme, first))};`);
    for (const tok of tokens.shadow?.tokens ?? []) lines.push(`${indent}  --${tok.name}: ${tokenValue(tok, theme, first)};`);
    lines.push(`${indent}  color-scheme: ${theme};`, `${indent}}`);
    return lines.join("\n");
  };
  const out = [
    themeBlock(`:root, [data-theme="${first}"]`, first),
    `@media (prefers-color-scheme: ${second}) {\n${themeBlock(`:root:not([data-theme="${first}"])`, second, "  ")}\n}`,
    themeBlock(`[data-theme="${second}"]`, second),
  ];
  const stat = [":root {"];
  for (const [family, block] of Object.entries(tokens)) {
    if (block && typeof block === "object" && Array.isArray(block.tokens) && family !== "color" && family !== "shadow") {
      for (const tok of block.tokens) stat.push(`  --${tok.name}: ${tok.value};`);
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
  const tokensCss = `${out.join("\n")}\n`;

  const radiusNames = { "radius-6": "key", "radius-12": "mini", "radius-16": "tile", "radius-20": "pocket", "radius-28": "card", "radius-full": "pill" };
  const tw = ['@import "./tokens.css";', "", "@theme inline {"];
  tw.push(...tokens.color.tokens.map((t) => `  --color-${t.name}: var(--${t.name});`), "");
  tw.push(...tokens.radius.tokens.filter((t) => radiusNames[t.name]).map((t) => `  --radius-${radiusNames[t.name]}: ${t.value};`), "");
  tw.push(`  --font-sans: ${tokens.type.families.sans};`, `  --font-mono: ${tokens.type.families.mono};`, "");
  tw.push(...tokens.shadow.tokens.map((t) => `  --shadow-${t.name.replace(/^sh-/, "")}: var(--${t.name});`), "");
  tw.push(...tokens.easing.tokens.map((t) => `  --ease-${t.name === "ease" ? "trail" : t.name.replace(/^ease-/, "")}: ${t.value};`), "");
  for (const group of tokens.type.groups) {
    for (const s of group.styles) {
      tw.push(`  --text-${s.name}: ${s.fontSize};`, `  --text-${s.name}--line-height: ${s.lineHeight};`, `  --text-${s.name}--font-weight: ${s.fontWeight};`);
      if (s.letterSpacing) tw.push(`  --text-${s.name}--letter-spacing: ${s.letterSpacing};`);
    }
  }
  tw.push("}");
  return { tokensCss, tailwindCss: `${tw.join("\n")}\n` };
}
