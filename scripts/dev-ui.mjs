import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const uiPort = Number.parseInt(process.env.KOCKERS_CRAFT_PORT || "4177", 10) || 4177;
const agentationPort = Number.parseInt(process.env.AGENTATION_PORT || "4747", 10) || 4747;

function ensureBuilt() {
  const required = [
    path.join(rootDir, "dist", "cli.mjs"),
    path.join(rootDir, "dist", "app.html"),
  ];
  if (required.some((p) => !fs.existsSync(p))) {
    const res = spawnSync(process.execPath, [path.join(rootDir, "scripts", "build.mjs"), "all"], {
      cwd: rootDir,
      stdio: "inherit",
    });
    if (res.status !== 0) process.exit(res.status ?? 1);
  }
  if (!fs.existsSync(path.join(rootDir, ".tmp", "agentation-overlay.js"))) {
    const res = spawnSync(
      process.execPath,
      [path.join(rootDir, "scripts", "build.mjs"), "agentation"],
      { cwd: rootDir, stdio: "inherit" },
    );
    if (res.status !== 0) process.exit(res.status ?? 1);
  }
}

function isPortOpen(port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: "127.0.0.1", port });
    const done = (open) => {
      socket.destroy();
      resolve(open);
    };
    socket.setTimeout(300);
    socket.once("connect", () => done(true));
    socket.once("timeout", () => done(false));
    socket.once("error", () => done(false));
  });
}

async function main() {
  ensureBuilt();

  const children = [];
  let shuttingDown = false;

  const stopAll = (code = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;
    for (const child of children) {
      if (child.exitCode === null && !child.killed) {
        try {
          child.kill("SIGTERM");
        } catch {
        }
      }
    }
    setTimeout(() => process.exit(code), 150).unref();
  };

  process.on("SIGINT", () => stopAll(0));
  process.on("SIGTERM", () => stopAll(0));

  const agentationCli = path.join(rootDir, "node_modules", "agentation-mcp", "dist", "cli.js");
  if (fs.existsSync(agentationCli)) {
    const alreadyUp = await isPortOpen(agentationPort);
    if (alreadyUp) {
      process.stdout.write(`Agentation уже слушает http://127.0.0.1:${agentationPort}\n`);
    } else {
      const mcp = spawn(
        process.execPath,
        [agentationCli, "server", "--port", String(agentationPort)],
        { cwd: rootDir, stdio: "inherit" },
      );
      children.push(mcp);
      mcp.on("exit", (code) => {
        if (!shuttingDown && code && code !== 0) {
          process.stderr.write(`Agentation завершился с кодом ${code}\n`);
        }
      });
    }
  }

  const ui = spawn(
    process.execPath,
    [path.join(rootDir, "dist", "cli.mjs"), "ui", "--port", String(uiPort), "--agentation"],
    { cwd: rootDir, stdio: "inherit" },
  );
  children.push(ui);
  ui.on("exit", (code) => {
    stopAll(code ?? 0);
  });
}

main().catch((err) => {
  process.stderr.write(`[dev-ui] ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
