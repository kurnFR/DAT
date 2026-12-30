import { execFile } from "node:child_process";
export function run(binary: string, args: string[], bytes: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    const proc = execFile(
      binary,
      args,
      {
        encoding: "buffer",
        timeout: 6000,
        maxBuffer: 8 * 1024 * 1024,
        killSignal: "SIGKILL",
        env: { LANG: "C", OMP_THREAD_LIMIT: "1", NODE_ENV: "production" },
      },
      (err, out) => (err ? reject(err) : resolve(out)),
    );
    proc.stdin!.on("error", reject);
    proc.stdin!.end(bytes);
  });
}

export function raster(pdf: Buffer, page: number, size = 1400) {
  return run(
    "/usr/bin/pdftoppm",
    [
      "-png",
      "-singlefile",
      "-scale-to",
      String(size),
      "-f",
      String(page),
      "-l",
      String(page),
      "-",
    ],
    pdf,
  );
}
