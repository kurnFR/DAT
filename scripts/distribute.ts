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
    console.log("DAT synthetic distribution", result);
    if (result.ERROR && !watch) process.exitCode = 1;
    if (watch) await sleep(15000);
  } while (watch);
} finally {
  await pool().end();
}
