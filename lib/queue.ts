import type { Item } from "./client.ts";

export const stages = {
  all: "Semua tahap",
  verify: "Menunggu verifikasi",
  correct: "Menunggu koreksi",
  forward: "Siap diteruskan",
  director: "Menunggu Direktur",
  release: "Menunggu rilis",
  ack: "Menunggu ACK",
  complete: "Selesai",
  revoked: "Dicabut",
};
export type Filters = {
  filter: string;
  channel: string;
  search: string;
  stage: keyof typeof stages;
  order: "new" | "old" | "deadline";
  category: string;
  pic: string;
  timing: "all" | "soon" | "late";
  opened: "all" | "yes" | "no";
};
export const defaults: Filters = {
  filter: "all",
  channel: "all",
  search: "",
  stage: "all",
  order: "new",
  category: "",
  pic: "",
  timing: "all",
  opened: "all",
};
export type Personal = {
  version: number;
  shortcuts: boolean;
  views: { name: string; filters: Filters }[];
};
export type Clock = { opened?: string; deadline?: string; target?: number };
export type Worklist = {
  now: number;
  templates: boolean;
  tracking: boolean;
  sla: boolean;
  personal?: Personal;
  clocks: Record<string, Clock>;
};
export function stage(i: Item): keyof typeof stages {
  if (i.outcome === "REVOKED") return "revoked";
  if (i.completed_at) return "complete";
  if (i.released_at) return "ack";
  if (i.outcome) return "release";
  if (i.forwarded) return "director";
  if (i.reason) return "correct";
  return i.verified ? "forward" : "verify";
}
export function timing(clock: Clock | undefined, now: number) {
  if (!clock?.deadline || !clock.target) return;
  const left = Date.parse(clock.deadline) - now;
  return left < 0
    ? "late"
    : left <= (clock.target * 3600000) / 5
      ? "soon"
      : "active";
}
export function sortInbox(
  items: Item[],
  filters: Filters,
  work: Worklist | undefined,
  now: number,
) {
  if (!work) return items;
  if (!work.personal)
    filters = { ...defaults, opened: filters.opened, timing: filters.timing };
  const rows = items.filter((i) => {
    const clock = work.clocks[i.revision];
    return (
      (filters.stage === "all" || stage(i) === filters.stage) &&
      (!filters.category || i.category === filters.category) &&
      (!filters.pic || i.pic === filters.pic) &&
      (!work.sla ||
        filters.timing === "all" ||
        timing(clock, now) === filters.timing) &&
      (!work.tracking ||
        filters.opened === "all" ||
        (i.forwarded && !!clock?.opened === (filters.opened === "yes")))
    );
  });
  if (filters.order === "old") rows.reverse();
  if (work.sla && filters.order === "deadline") {
    const due = (i: Item) =>
      Date.parse(work.clocks[i.revision]?.deadline ?? "") || Infinity;
    rows.sort((a, b) => due(a) - due(b));
  }
  return rows;
}
