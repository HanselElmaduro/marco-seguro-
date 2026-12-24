import { copyFileSync, rmSync, constants } from "node:fs";
import { spawnSync } from "node:child_process";
// Vinext has its own entrypoint. Next only needs this proxy during its build.
copyFileSync("infra/vercel/proxy.ts", "proxy.ts", constants.COPYFILE_EXCL);
try {
  const result = spawnSync(
    process.execPath,
    ["node_modules/next/dist/bin/next", "build", "--webpack"],
    { stdio: "inherit" },
  );
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  rmSync("proxy.ts", { force: true });
}
