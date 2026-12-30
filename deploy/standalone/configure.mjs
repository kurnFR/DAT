import { randomBytes } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  lstatSync,
  writeFileSync,
  renameSync,
} from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

process.umask(0o077);
const secret = (n = 24) => randomBytes(n).toString("hex");
const directory = join(homedir(), ".config", "dat-standalone");
if (!existsSync(directory)) {
  const tmp = directory + "-" + secret();
  mkdirSync(tmp, { recursive: true });
  const owner = secret(),
    app = secret();
  const write = (file, lines) =>
    writeFileSync(join(tmp, file), lines.join("\n") + "\n", { flag: "wx" });
  write("db.env", [
    "POSTGRES_DB=dat_local",
    "POSTGRES_PASSWORD=" + secret(),
    "OWNER_PASSWORD=" + owner,
    "APP_PASSWORD=" + app,
  ]);
  const shared = [
    "DAT_TARGET=standalone",
    "DAT_MODE=standalone",
    "DAT_ORIGIN=http://127.0.0.1:3210",
    "DAT_SCAN_MODE=clamd",
    "DAT_MFA_KEY=" + secret(32),
  ];
  write("owner.env", [
    ...shared,
    "DATABASE_URL=postgres://dat_owner:" + owner + "@db:5432/dat_local",
  ]);
  write("runtime.env", [
    ...shared,
    "DATABASE_URL=postgres://dat_app:" + app + "@db:5432/dat_local",
  ]);
  write("backup.key", [secret(48)]);
  renameSync(tmp, directory);
}
for (const file of ["", "db.env", "owner.env", "runtime.env", "backup.key"]) {
  const stat = lstatSync(join(directory, file));
  if (
    stat.mode & 0o077 ||
    stat.uid !== process.getuid() ||
    !(file ? stat.isFile() : stat.isDirectory())
  )
    throw Error("Check private DAT configuration permissions");
}
