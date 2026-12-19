import { spawn } from "node:child_process";
import { resolve } from "node:path";

process.env.NK_DESKTOP_BUILD = "1";
process.env.NEXT_PUBLIC_NK_DESKTOP = "1";
process.env.NEXT_PUBLIC_TMDB_PROXY_URL ||= "https://nk-tmdb-proxy.neek-tmdb-proxy-2026.workers.dev";

const nextBin = resolve("node_modules/next/dist/bin/next");
const child = spawn(process.execPath, [nextBin, ...process.argv.slice(2)], {
  stdio: "inherit",
  env: process.env,
});

child.on("error", (error) => {
  console.error(error);
  process.exit(1);
});
child.on("exit", (code) => process.exit(code ?? 1));