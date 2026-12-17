import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { buildBrief } from "../src/core/brief.js";
import { checkContent } from "../src/core/checker.js";
import { addKitComponents, initKit, listKitComponents, listKitStyles, loadKitRegistry } from "../src/core/kit.js";
import { loadKnowledge } from "../src/core/loader.js";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const STYLES = ["kockers-soft-minimal", "material-3-expressive"];
const SHARED = ["Theme.kt", "KButton.kt", "KCard.kt", "KField.kt", "KChip.kt", "KDialog.kt", "KEmptyState.kt"];
const tmpRoots: string[] = [];

function tmpProject(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kc-compose-"));
  tmpRoots.push(dir);
  return dir;
}

function composeDir(style: string): string {
  return path.join(REPO_ROOT, "knowledge", "styles", style, "kit", "android-compose");
}

function balanced(src: string): boolean {
  const pairs: Record<string, string> = { ")": "(", "]": "[", "}": "{" };
  const stack: string[] = [];
  const code = src.replace(/"(?:\\.|[^"\\])*"/g, '""');
  for (const ch of code) {
    if ("([{".includes(ch)) stack.push(ch);
    else if (ch in pairs && stack.pop() !== pairs[ch]) return false;
  }
  return stack.length === 0;
}

after(() => {
  for (const dir of tmpRoots) fs.rmSync(dir, { recursive: true, force: true });
});

describe("android-compose kit", () => {
  it("оба стиля отдают набор, общие файлы совпадают байт в байт", () => {
    const kitStyles = listKitStyles(REPO_ROOT);
    for (const s of STYLES) assert.ok(kitStyles.includes(s), s);
    for (const file of SHARED) {
      assert.equal(fs.readFileSync(path.join(composeDir(STYLES[0]), file), "utf8"), fs.readFileSync(path.join(composeDir(STYLES[1]), file), "utf8"), file);
    }
  });

  for (const style of STYLES) {
    it(`${style}: init и add пишут валидные .kt в пакет`, () => {
      const cwd = tmpProject();
      const pkg = "com.example.wish.ui.kockers";
      const res = initKit(REPO_ROOT, { style, stack: "android-compose", cwd, package: pkg });
      const dir = path.join(cwd, "app", "src", "main", "java", ...pkg.split("."));
      assert.deepEqual(res.files.map((f) => path.basename(f.path)).sort(), ["Shapes.kt", "Theme.kt", "Tokens.kt", "Typography.kt"]);
      assert.ok(res.imports.includes(`import ${pkg}.KockersTheme`));
      assert.deepEqual(res.tailwind, []);

      const added = addKitComponents(REPO_ROOT, { style, stack: "android-compose", cwd, package: pkg, names: ["dialog", "chip", "field", "card", "empty-state"] });
      assert.deepEqual(added.components, ["button", "dialog", "chip", "field", "card", "empty-state"]);
      assert.ok(added.usage.every((u) => u.usage.startsWith("K")));

      for (const file of fs.readdirSync(dir)) {
        const src = fs.readFileSync(path.join(dir, file), "utf8");
        assert.ok(src.startsWith(`package ${pkg}\n`), file);
        assert.ok(!src.includes("__PACKAGE__"), file);
        assert.ok(balanced(src), `${file}: скобки`);
        const issues = checkContent(src, file, { styleId: style }).filter((i) => i.severity === "error");
        assert.deepEqual(issues, [], file);
      }

      const registry = loadKitRegistry(REPO_ROOT, style);
      for (const rel of registry.core.compose?.files ?? []) assert.ok(fs.existsSync(path.join(REPO_ROOT, "knowledge", "styles", style, "kit", rel)), rel);
      const composeNames = listKitComponents(REPO_ROOT, style).filter((c) => c.stacks.includes("android-compose")).map((c) => c.name);
      assert.deepEqual(composeNames.sort(), ["button", "card", "chip", "dialog", "empty-state", "field"]);
    });
  }

  it("ошибки: веб-стек у M3, кривой пакет, акцент", () => {
    const cwd = tmpProject();
    assert.throws(() => initKit(REPO_ROOT, { style: "material-3-expressive", stack: "react", cwd }), /android-compose/);
    assert.throws(() => addKitComponents(REPO_ROOT, { style: "material-3-expressive", stack: "html", cwd, names: ["button"] }), /android-compose/);
    assert.throws(() => initKit(REPO_ROOT, { style: STYLES[0], stack: "android-compose", cwd, package: "Com.Bad-Name" }), /пакет/);
    assert.throws(() => initKit(REPO_ROOT, { style: STYLES[0], stack: "android-compose", cwd, accent: "cobalt" }), /Tokens\.kt/);
    const def = initKit(REPO_ROOT, { style: STYLES[0], stack: "android-compose", cwd });
    assert.equal(def.dir, "./app/src/main/java/ui/kockers");
  });

  it("brief для Android предлагает --stack android-compose", () => {
    const { index } = loadKnowledge(REPO_ROOT);
    const brief = buildBrief(index, { platforms: ["android-compose"], taskType: "new-app", styleId: "material-3-expressive" });
    const text = JSON.stringify(brief);
    assert.ok(text.includes("--stack android-compose"), "android");
    const web = JSON.stringify(buildBrief(index, { platforms: ["web"], taskType: "new-app", styleId: "kockers-soft-minimal" }));
    assert.ok(web.includes("--stack react|html"), "web");
  });
});

describe("checker: Compose", () => {
  it("ловит полоску сбоку у скруглённой карточки", () => {
    const src = [
      "Row(Modifier.clip(RoundedCornerShape(16.dp))) {",
      "    Box(Modifier.width(4.dp).fillMaxHeight().background(Color.Red))",
      "}",
    ].join("\n");
    const issues = checkContent(src, "Card.kt", { styleId: "kockers-soft-minimal" });
    assert.ok(issues.some((i) => i.ruleId === "compose-side-stripe" && i.severity === "error"));
  });

  it("ловит мелкую зону касания и пропускает minimumInteractiveComponentSize", () => {
    const bad = "Box(Modifier.size(32.dp).clip(CircleShape).clickable { close() })";
    assert.ok(checkContent(bad, "Close.kt").some((i) => i.ruleId === "compose-touch-target"));
    const good = "Box(Modifier.minimumInteractiveComponentSize().size(32.dp).clickable { close() })";
    assert.ok(!checkContent(good, "Close.kt").some((i) => i.ruleId === "compose-touch-target"));
    const big = "Box(Modifier.height(56.dp).clickable { open() })";
    assert.ok(!checkContent(big, "Row.kt").some((i) => i.ruleId === "compose-touch-target"));
  });
});
