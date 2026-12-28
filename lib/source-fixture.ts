import { fixtures } from "./fixtures.ts";
import { digest } from "./db.ts";

export async function registeredFiles(revision: number) {
  const version = [9, 35, 48][revision];
  if (!version) throw Error("Unregistered fixture");
  const html = Buffer.from(
    "<h1>Program etalase toko</h1><p>Demo DAT / " +
      (12 + revision) +
      " unit</p>",
  );
  return [
    {
      name: "utama.html",
      mime: "text/html",
      ref: "demo-" + version + "-html",
      data: html,
    },
    { ...(await fixtures())[1], ref: "demo-" + version + "-jpg" },
  ];
}
export async function documents(revision: number) {
  return (await registeredFiles(revision)).map((f, i) => ({
    order: i + 1,
    kind: i ? "ATTACHMENT" : "MAIN",
    type: f.mime,
    versionRef: f.ref,
    sha256: digest(f.data),
  }));
}
