import { execFileSync } from "node:child_process";
import { mkdirSync, renameSync } from "node:fs";
import { join, isAbsolute } from "node:path";
const dir = process.env.BACKUP_DIR;
if (
  !dir ||
  !isAbsolute(dir) ||
  !process.env.PGUSER ||
  !process.env.PGHOST ||
  !process.env.PGPORT
)
  throw Error("Provjerite BACKUP_DIR, PGHOST, PGPORT i PGUSER");
process.umask(0o077);
mkdirSync(dir, { recursive: true, mode: 0o700 });
const file = join(dir, "demo-" + Date.now() + ".dump");
execFileSync(
  "pg_dump",
  ["--no-password", "-Fc", "-f", file + ".partial", "adproming_demo"],
  { stdio: "inherit" },
);
execFileSync("pg_restore", ["--list", file + ".partial"], {
  stdio: ["ignore", "ignore", "inherit"],
});
renameSync(file + ".partial", file);
console.log("Kopija je spremna", file);
