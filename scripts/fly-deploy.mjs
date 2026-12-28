// Publishes Aurelia on Fly.io. It needs the publishable Supabase key, which the build puts
// into the pages, in a file named .env.fly that is never committed:
//   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const NAME = "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY";

const stop = (message) => {
  console.error(message);
  process.exit(1);
};

const file = join(root, ".env.fly");
if (!existsSync(file)) stop(`Create .env.fly first, with one line: ${NAME}=your publishable key`);

const line = readFileSync(file, "utf8")
  .replace(/^\uFEFF/, "")
  .split(/\r?\n/)
  .find((row) => row.trim().startsWith(`${NAME}=`));
const key = line?.trim().slice(NAME.length + 1).trim().replace(/^(["'])(.*)\1$/, "$2") ?? "";

// This key ends up in every visitor's browser, so a secret one must never get this far.
if (!/^sb_publishable_[A-Za-z0-9_-]{20,}$/.test(key)) {
  stop("The key in .env.fly is not a publishable key. It must start with sb_publishable_. Nothing was sent.");
}

const installed = join(homedir(), ".fly", "bin", process.platform === "win32" ? "flyctl.exe" : "flyctl");
const { status, error } = spawnSync(
  existsSync(installed) ? installed : "flyctl",
  // One machine: Fly.io starts two by default, which would double the cost.
  ["deploy", "--remote-only", "--ha=false", "--build-arg", `${NAME}=${key}`, ...process.argv.slice(2)],
  { cwd: root, stdio: "inherit" },
);
if (error) stop("Fly.io's program (flyctl) was not found.");
process.exit(status ?? 1);
