import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const extra = path.join(root, ".certs", "extra-ca.pem");
const [script, ...args] = process.argv.slice(2);

if (!script) {
  console.error("Missing the program to run.");
  process.exit(1);
}

const env = { ...process.env };
if (existsSync(extra)) {
  env.NODE_EXTRA_CA_CERTS = extra;
  console.error("Using the local antivirus certificate so Google sign-in can finish.");
}

const child = spawn(process.execPath, [path.resolve(root, script), ...args], {
  cwd: root,
  env,
  stdio: "inherit",
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 1);
});
