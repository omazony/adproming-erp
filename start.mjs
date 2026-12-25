import { spawn } from "node:child_process";
const hosted = process.env.AD_HOSTED === "mysql-demo";
const child = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "-H",
    hosted ? "0.0.0.0" : "127.0.0.1",
    "-p",
    hosted ? process.env.PORT || "3000" : "3478",
  ],
  { stdio: "inherit" },
);
child.on("exit", (code) => process.exit(code ?? 1));
