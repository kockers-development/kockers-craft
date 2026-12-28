import fs from "node:fs";
import path from "node:path";

type TokenValue = string | Record<string, string>;
interface Token {
  name: string;
  value: TokenValue;
}
interface TypeStyle {
  name: string;
  family?: string;
  fontSize: string;
  lineHeight: number | string;
  fontWeight: number;
  letterSpacing?: string;
  fontStretch?: string;
  textTransform?: string;
}
export interface KitTokens {
  color: { themes: { id: string }[]; tokens: Token[]; aliases?: { tokens: Record<string, string> } };
  tiers?: {
    default: string;
    items: {
      id: string;
      name: string;
      range?: string;
      tokens: Record<string, Record<string, string>>;
    }[];
  };
  shadow: { tokens: Token[] };
  radius: { tokens: Token[] };
  easing: { tokens: Token[] };
  type: {
    families: Record<string, string>;
    groups: { family: string; styles: TypeStyle[] }[];
    fonts: { family: string; file: string; weight: string; stretch?: string; unicodeRange?: string }[];
  };
  [family: string]: unknown;
}

export const KIT_ACCENTS = ["amber", "sand", "cobalt", "gold"] as const;
export type KitAccent = (typeof KIT_ACCENTS)[number];

function tokenValue(tok: Token, theme: string, first: string): string {
  return typeof tok.value === "string" ? tok.value : (tok.value[theme] ?? tok.value[first]);
}

function cssRef(raw: string): string {
  const m = /^\{(.+)\}$/.exec(raw);
  return m ? `var(--${m[1]})` : raw;
}

export function withAccent(tokens: KitTokens, accent: KitAccent): KitTokens {
  const color = {
    ...tokens.color,
    tokens: tokens.color.tokens.map((t) => {
      if (t.name === "accent") return { ...t, value: `{acc-${accent}}` };
      if (t.name === "accent-ink") return { ...t, value: `{acc-${accent}-ink}` };
      return t;
    }),
  };
  return { ...tokens, color };
}

export function renderKitCss(tokens: KitTokens): { tokensCss: string; tailwindCss: string } {
  const [first, second] = tokens.color.themes.map((t) => t.id);
  const themeBlock = (selector: string, theme: string, indent = "") => {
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
  if (tokens.tiers?.items?.length) {
    const tierBlock = (selector: string, tierTokens: Record<string, Record<string, string>>, theme: string, indent = "") => {
      const lines = [`${indent}${selector} {`];
      for (const [name, val] of Object.entries(tierTokens)) {
        const resolved = val[theme] ?? val[first];
        if (resolved !== undefined) lines.push(`${indent}  --${name}: ${cssRef(resolved)};`);
      }
      lines.push(`${indent}}`);
      return lines.join("\n");
    };
    for (const item of tokens.tiers.items) {
      const sel = `[data-tier="${item.id}"]`;
      out.push(
        tierBlock(`${sel}, [data-theme="${first}"]${sel}, [data-theme="${first}"] ${sel}`, item.tokens, first),
        `@media (prefers-color-scheme: ${second}) {\n${tierBlock(`:root:not([data-theme="${first}"]) ${sel}, :root:not([data-theme="${first}"])${sel}`, item.tokens, second, "  ")}\n}`,
        tierBlock(`[data-theme="${second}"]${sel}, [data-theme="${second}"] ${sel}`, item.tokens, second),
      );
    }
  }
  const stat = [":root {"];
  for (const [family, block] of Object.entries(tokens)) {
    const tokensList = (block as { tokens?: unknown })?.tokens;
    if (Array.isArray(tokensList) && family !== "color" && family !== "shadow") {
      for (const tok of tokensList as Token[]) stat.push(`  --${tok.name}: ${String(tok.value)};`);
    }
  }
  for (const [k, v] of Object.entries(tokens.type.families)) stat.push(`  --font-${k}: ${v};`);
  for (const [alias, target] of Object.entries(tokens.color.aliases?.tokens ?? {})) stat.push(`  --${alias}: var(--${target});`);
  stat.push("}");
  out.push(stat.join("\n"));
  for (const group of tokens.type.groups) {
    for (const s of group.styles) {
      const ls = s.letterSpacing ? ` letter-spacing: ${s.letterSpacing};` : "";
      const fs = s.fontStretch ? ` font-stretch: ${s.fontStretch};` : "";
      const tt = s.textTransform ? ` text-transform: ${s.textTransform};` : "";
      out.push(`.${s.name} { font-family: var(--font-${s.family ?? group.family}); font-size: ${s.fontSize}; line-height: ${s.lineHeight}; font-weight: ${s.fontWeight};${fs}${ls}${tt} }`);
    }
  }
  for (const f of tokens.type.fonts) {
    const ur = f.unicodeRange ? ` unicode-range: ${f.unicodeRange};` : "";
    const st = f.stretch ? ` font-stretch: ${f.stretch};` : "";
    out.push(`@font-face { font-family: "${f.family}"; src: url("${f.file}") format("woff2"); font-weight: ${f.weight};${st} font-style: normal; font-display: swap;${ur} }`);
  }

  const hasCard24 = tokens.radius.tokens.some((t) => t.name === "radius-24");
  const radiusNames: Record<string, string> = hasCard24
    ? { "radius-12": "mini", "radius-20": "block", "radius-24": "card", "radius-28": "sheet", "radius-full": "pill" }
    : { "radius-5": "key", "radius-6": "key", "radius-8": "slot", "radius-12": "mini", "radius-16": "tile", "radius-20": "pocket", "radius-28": "card", "radius-full": "pill" };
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
  return { tokensCss: `${out.join("\n")}\n`, tailwindCss: `${tw.join("\n")}\n` };
}

export function renderIconTsx(iconsDir: string): string {
  const files = fs.readdirSync(iconsDir).filter((f) => f.endsWith(".svg")).sort();
  const entries = files.map((f) => {
    const svg = fs.readFileSync(path.join(iconsDir, f), "utf8");
    const inner = /<svg[^>]*>([\s\S]*)<\/svg>/.exec(svg)?.[1].trim().replace(/\s+/g, " ") ?? "";
    return `  "${f.replace(/\.svg$/, "")}": ${JSON.stringify(inner)},`;
  });
  return [
    "import type { SVGProps } from \"react\";",
    "",
    "const ICONS = {",
    ...entries,
    "} as const;",
    "",
    "export type IconName = keyof typeof ICONS;",
    "",
    "export interface IconProps extends SVGProps<SVGSVGElement> {",
    "  name: IconName;",
    "  size?: 12 | 14 | 16 | 20;",
    "  label?: string;",
    "}",
    "",
    "export function Icon({ name, size = 16, label, className, children: _children, ...rest }: IconProps) {",
    "  return (",
    "    <svg",
    "      {...rest}",
    "      className={className ? `t-ic ${className}` : \"t-ic\"}",
    "      width={size}",
    "      height={size}",
    "      viewBox=\"0 0 24 24\"",
    "      role={label ? \"img\" : undefined}",
    "      aria-label={label}",
    "      aria-hidden={label ? undefined : true}",
    "      dangerouslySetInnerHTML={{ __html: ICONS[name] }}",
    "    />",
    "  );",
    "}",
    "",
  ].join("\n");
}

export function buildStyleKits(rootDir: string): string[] {
  const stylesDir = path.join(rootDir, "knowledge", "styles");
  const built: string[] = [];
  for (const id of fs.readdirSync(stylesDir)) {
    const kitDir = path.join(stylesDir, id, "kit");
    const tokensPath = path.join(stylesDir, id, "tokens.json");
    const registryPath = path.join(kitDir, "registry.json");
    if (!fs.existsSync(registryPath) || !fs.existsSync(tokensPath)) continue;
    const registry = JSON.parse(fs.readFileSync(registryPath, "utf8")) as { core?: { files?: string[] } };
    if (!registry.core?.files?.includes("tokens.css")) continue;
    const tokens = JSON.parse(fs.readFileSync(tokensPath, "utf8")) as KitTokens;
    if (!Array.isArray(tokens.color?.themes)) continue;
    const { tokensCss, tailwindCss } = renderKitCss(tokens);
    fs.writeFileSync(path.join(kitDir, "tokens.css"), tokensCss, "utf8");
    fs.writeFileSync(path.join(kitDir, "tailwind.css"), tailwindCss, "utf8");
    const iconsDir = path.join(kitDir, "icons");
    const reactDir = path.join(kitDir, "react");
    if (fs.existsSync(iconsDir) && fs.existsSync(reactDir)) {
      fs.writeFileSync(path.join(reactDir, "Icon.tsx"), renderIconTsx(iconsDir), "utf8");
    }
    built.push(id);
  }
  return built;
}
