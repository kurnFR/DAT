import { digest, type DB } from "./db.ts";
import { check, detail, inbox, type Actor } from "./intake.ts";
import { label, type Item } from "./client.ts";

// Only use fields already visible to the current inbox role. Never distinguish
// a pending decision from an undecided proposal for a business recipient.
function eventFor(role: Actor["role"], item: Item) {
  if (item.outcome === "REVOKED") return;
  if (role === "PIC" || role === "MANAGER") {
    if (item.completed_at && item.outcome) return "PUBLISHED";
    if (role === "PIC" && item.reason) return "CORRECTION";
    // Only routed threads are counted for a recipient. Closing a thread as a
    // side effect of a private decision must not remove this history link.
    if (item.clarification_count) return "CLARIFICATION";
  }
  if (role === "DIRECTOR" && item.forwarded && !item.outcome)
    return "FORWARDED";
  if (role === "SECRETARY") {
    if (item.failed) return "DELIVERY";
    if (item.reminder) return "REMINDER";
    if (item.outcome && !item.released_at) return "DECIDED";
    if (!item.forwarded && !item.reason) return "SUBMITTED";
    if (!item.outcome && item.clarification_count) return "CLARIFICATION";
  }
}

function card(user: Actor, item: Item) {
  const event = eventFor(user.role, item);
  if (!event) return;
  // The locator is not a bearer credential. It also keeps event names,
  // account identifiers and revision IDs out of links and browser history.
  const key = digest(
    JSON.stringify([user.id, user.role, item.revision, event]),
  );
  return {
    key,
    event,
    number: label(item),
    revision: item.revision_no,
  } as const;
}
export type Notice = NonNullable<ReturnType<typeof card>>;

export async function notices(db: DB, user: Actor, key?: string) {
  check(["SECRETARY", "DIRECTOR", "PIC", "MANAGER"].includes(user.role));
  const items: Item[] = await inbox(db, user);
  const cards: Notice[] = [];
  const unavailable = "Tautan tidak berlaku atau akses tidak tersedia.";
  for (const item of items) {
    const preview = card(user, item);
    if (!preview) continue;
    if (!key) cards.push(preview);
    else if (preview.key === key) {
      const current = await detail(db, user, item.id);
      check(card(user, current)?.key === key, 404, unavailable);
      return current;
    }
  }
  check(!key, 404, unavailable);
  return cards;
}
