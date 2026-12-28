import { randomBytes } from "node:crypto";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
const secret = () => randomBytes(24).toString("hex");
const extra = ["A", "B"].flatMap((team) =>
  ["DIRECTOR", "RECORDER", "CONTROL", "LEAD", "AUDITOR"].map(
    (r) => "DAT_PASSWORD_" + r + "_" + team,
  ),
);
const keys = [
  ...extra,
  "DAT_SIGN_INTAKE",
  "DAT_SIGN_ENTRA",
  "DAT_SIGN_SOURCE",
  "DAT_SIGN_CALLBACK",
  "DAT_SIGN_ACK",
];
if (process.argv[2] === "--upgrade") {
  const current = readFileSync(".env.local", "utf8");
  if (!/^DAT_MODE=synthetic$/m.test(current))
    throw Error("Expected synthetic mode");
  const missing = keys.filter(
    (k) => !current.split("\n").some((line) => line.startsWith(k + "=")),
  );
  if (missing.length)
    appendFileSync(
      ".env.local",
      "\n" + missing.map((k) => k + "=" + secret()).join("\n") + "\n",
    );
  console.log("Checked synthetic signing keys");
  process.exit(0);
}
const password = secret();
writeFileSync(
  ".env.local",
  [
    "DAT_MODE=synthetic",
    "DAT_ORIGIN=http://127.0.0.1:3000",
    "POSTGRES_PASSWORD=" + password,
    "DATABASE_URL=postgres://dat:" + password + "@127.0.0.1:55432/dat_g1",
    ...["A", "B"].flatMap((team) =>
      ["SECRETARY", "MANAGER", "PIC", "PIC2"].map(
        (role) => "DAT_PASSWORD_" + role + "_" + team + "=" + secret(),
      ),
    ),
    ...keys.map((k) => k + "=" + secret()),
    "DAT_SOURCE_TOKEN=" + secret(),
    "",
  ].join("\n"),
  { mode: 0o600, flag: "wx" },
);
console.log(
  "Created private .env.local. Use the corresponding DAT_PASSWORD_* value locally for demo sign-in.",
);
