import { writeFile } from "node:fs/promises";
import { z } from "zod";
import { pool } from "../lib/db.ts";
import { runOnce } from "../lib/distribution.ts";
import { setTimeout as sleep } from "node:timers/promises";
const fault = z
  .enum(["OFFLINE", "LOST_ACK", "BAD_ACK", "PROVIDER_DOWN"])
  .optional()
  .parse(process.env.DAT_DEMO_FAULT);
const watch = process.argv[2] === "--watch";
try {
  do {
    const result = await runOnce(fault);
    if (!watch || Object.keys(result).length)
      console.log("DAT synthetic distribution", result);
    if (watch && !result.ERROR && process.env.DAT_TARGET === "server-pilot")
      await writeFile("/tmp/dat-worker", "", { mode: 0o600 });
    if (result.ERROR && !watch) process.exitCode = 1;
    if (watch) await sleep(15000);
  } while (watch);
} finally {
  await pool().end();
}
