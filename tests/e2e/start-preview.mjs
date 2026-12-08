import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

mkdirSync(".migration", { recursive: true });
const stateDirectory = mkdtempSync(resolve(".migration/e2e-state-"));
const wrangler = resolve("node_modules/wrangler/wrangler-dist/cli.js");
const env = {
  ...process.env,
  WRANGLER_SEND_METRICS: "false",
  WRANGLER_LOG_PATH: resolve(".migration/e2e-wrangler.log"),
  WRANGLER_REGISTRY_PATH: resolve(".migration/e2e-registry"),
};
const migrations = spawnSync(process.execPath, [
  wrangler, "d1", "migrations", "apply", "DB", "--local", "--persist-to", stateDirectory,
], { stdio: "inherit", env });
if (migrations.status !== 0) process.exit(migrations.status ?? 1);

const server = spawn(process.execPath, [
  wrangler, "dev", "--port", "4179", "--ip", "127.0.0.1", "--inspector-port", "9241", "--persist-to", stateDirectory,
], { stdio: "inherit", env });
server.on("exit", code => process.exitCode = code ?? 0);
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => server.kill());
