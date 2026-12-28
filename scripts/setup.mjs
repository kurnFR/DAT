import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
const secret = () => randomBytes(24).toString("hex");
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
    "DAT_SOURCE_TOKEN=" + secret(),
    "",
  ].join("\n"),
  { mode: 0o600, flag: "wx" },
);
console.log(
  "Created private .env.local. Use the corresponding DAT_PASSWORD_* value locally for demo sign-in.",
);
