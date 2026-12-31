import { z } from "zod";
import type { DB } from "./db.ts";
import { check, type Actor } from "./intake.ts";
import { reasons, incomplete } from "./reasons.ts";
import { reviewSettings } from "./v2-settings.ts";
export const templateId = z.string().min(1).max(48).optional();
export async function recordTemplate(
  db: DB,
  user: Actor,
  revision: string,
  purpose: string,
  id: string | undefined,
  text: string,
) {
  if (!id) return;
  const template = reasons.find((r) => r.id === id && r.purpose === purpose);
  check(
    template && text.trim() && !incomplete(text),
    422,
    "Periksa templat dan lengkapi rincian.",
  );
  check(
    user.role ===
      (["ASK", "REJECTED", "REVISION_REQUIRED"].includes(purpose)
        ? "DIRECTOR"
        : "SECRETARY"),
  );
  const policy = await reviewSettings(db, user);
  check(policy.flags.templates, 409, "Templat nonaktif. Buka ulang proposal.");
  await db.query(
    "INSERT INTO review_events(revision,actor,role,event,payload) VALUES($1,$2,$3,'REASON_TEMPLATE',$4)",
    [
      revision,
      user.id,
      user.role,
      { ...template, settingsVersion: policy.version, final: text },
    ],
  );
}
