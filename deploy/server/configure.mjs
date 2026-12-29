import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { parseEnv } from "node:util";
import { fileURLToPath } from "node:url";

const dir = join(homedir(), ".config", "dat-server");
const secret = () => randomBytes(24).toString("hex");
const files = [
  "db.env",
  "owner.env",
  "runtime.env",
  "accounts.env",
  "backup.key",
];
function privatePath(path, directory = false) {
  const f = lstatSync(path);
  if (
    !(directory ? f.isDirectory() : f.isFile()) ||
    f.uid !== process.getuid() ||
    f.mode & 0o077
  )
    throw Error("Check owner and private permissions of " + path);
}
if (existsSync(dir)) {
  privatePath(dir, true);
  for (const file of files) privatePath(join(dir, file));
} else {
  process.umask(0o077);
  mkdirSync(join(homedir(), ".config"), { recursive: true });
  const tmp = dir + "-" + secret();
  mkdirSync(tmp);
  execFileSync(
    process.execPath,
    [fileURLToPath(new URL("../../scripts/setup.mjs", import.meta.url))],
    { cwd: tmp },
  );
  const values = parseEnv(readFileSync(join(tmp, ".env.local"), "utf8"));
  const save = (file, lines) =>
    writeFileSync(join(tmp, file), lines.join("\n") + "\n", { flag: "wx" });
  const owner = secret(),
    app = secret();
  save("db.env", [
    "POSTGRES_USER=postgres",
    "POSTGRES_DB=dat_pilot",
    "POSTGRES_PASSWORD=" + values.POSTGRES_PASSWORD,
    "OWNER_PASSWORD=" + owner,
    "APP_PASSWORD=" + app,
  ]);
  const shared = [
    "DAT_TARGET=server-pilot",
    "DAT_MODE=synthetic",
    "DAT_ORIGIN=http://127.0.0.1:3200",
    "DAT_SCAN_MODE=isolated",
  ];
  const accounts = [];
  for (const [key, value] of Object.entries(values)) {
    if (key.startsWith("DAT_PASSWORD_")) accounts.push(key + "=" + value);
    if (key.startsWith("DAT_SIGN_") || key === "DAT_SOURCE_TOKEN")
      shared.push(key + "=" + value);
  }
  save("accounts.env", accounts);
  save("owner.env", [
    ...shared,
    "DATABASE_URL=postgres://dat_owner:" + owner + "@db:5432/dat_pilot",
    ...accounts,
  ]);
  save("runtime.env", [
    ...shared,
    "DATABASE_URL=postgres://dat_app:" + app + "@db:5432/dat_pilot",
  ]);
  unlinkSync(join(tmp, ".env.local"));
  save("backup.key", [secret() + secret()]);
  renameSync(tmp, dir);
}
console.log("Private server pilot settings in " + dir);
