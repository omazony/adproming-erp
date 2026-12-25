import fs from "node:fs";
import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
fs.mkdirSync(".local", { recursive: true });
if (!fs.existsSync(".local/dbpass"))
  fs.writeFileSync(".local/dbpass", randomBytes(32).toString("hex"), {
    flag: "wx",
  });
export const config = {
  host: "127.0.0.1",
  port: 55478,
  user: "adlocal",
  password: fs.readFileSync(".local/dbpass", "utf8"),
  database: "adproming_demo",
};
export function run(name, args, optional = false) {
  const result = spawnSync(
    "C:/Program Files/PostgreSQL/17/bin/" + name + ".exe",
    args,
    {
      windowsHide: true,
      stdio: "inherit",
      env: {
        ...process.env,
        PGPASSWORD: config.password,
        PGHOST: config.host,
        PGPORT: "55478",
        PGUSER: config.user,
      },
    },
  );
  if ((result.status && !optional) || result.error) throw Error(name);
  return result.status;
}
const data = ["-D", ".local/db"];
if (process.argv[2] === "stop") run("pg_ctl", ["stop", ...data]);
else {
  if (!fs.existsSync(".local/db/PG_VERSION"))
    run("initdb", [
      ...data,
      "-U",
      "adlocal",
      "-A",
      "scram-sha-256",
      "--pwfile=.local/dbpass",
      "-E",
      "UTF8",
      "--locale=C",
    ]);
  if (run("pg_ctl", ["status", ...data], true))
    run("pg_ctl", [
      "start",
      "-w",
      ...data,
      "-l",
      ".local/postgres.log",
      "-o",
      "-h 127.0.0.1 -p 55478",
    ]);
}
