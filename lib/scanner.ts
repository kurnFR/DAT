import { inspectStream } from "./clamd.ts";
import { execFile } from "node:child_process";

// This harmless marker is also the only test signature in the offline ClamAV database.
export const marker = "DAT-SIMULATED-UNSAFE-ATTACHMENT";
const worker = `
let size=0;
const parts=[];
process.stdin.on("data",part=>{
 size+=part.length;
 if(size>2097152)process.exit(2);
 parts.push(part);
});
process.stdin.on("end",()=>process.exit(!size?2:Buffer.concat(parts).includes("${marker}")?1:0));
`;

export async function scan(bytes: Buffer) {
  const mode = process.env.DAT_SCAN_MODE ?? "isolated";
  if (process.env.DAT_TARGET === "standalone")
    return mode === "clamd" && inspectStream(bytes);
  if (
    !["isolated", "clamav"].includes(mode) ||
    !bytes.length ||
    bytes.length > 2097152
  )
    return false;
  const clam = mode === "clamav";
  return new Promise<boolean>((resolve) => {
    const child = execFile(
      clam ? "/usr/bin/clamscan" : process.execPath,
      clam
        ? ["--no-summary", "--database=tests/fixtures/demo.ndb", "-"]
        : [
            "--permission",
            "--no-addons",
            "--max-old-space-size=32",
            "-e",
            worker,
          ],
      {
        timeout: 4000,
        killSignal: "SIGKILL",
        maxBuffer: 8192,
        env: { LANG: "C", NODE_ENV: "production" },
      },
      (error) => resolve(!error),
    );
    child.stdin!.on("error", () => resolve(false));
    child.stdin!.end(bytes);
  });
}
