export type Cycle = {
  id: string;
  seq: string;
  title: string;
  number: string;
  owner: string;
  pic: string;
  channel: "SOURCE" | "MANUAL";
  revision: string;
  rev: number;
  snapshot: number;
  submitted: string;
  received: string | null;
  forwarded: string | null;
  decided: string | null;
  released: string | null;
  completed: string | null;
  method: string | null;
  outcome: string | null;
  revoked: boolean;
  held: boolean;
  holdMs: number;
  failed: number;
  target: number;
  version: number;
  current: boolean;
};
export const monthWib = (date: Date) =>
  new Date(date.getTime() + 7 * 3600000).toISOString().slice(0, 7);
function monthIndex(date: string) {
  const d = new Date(Date.parse(date) + 7 * 3600000);
  return d.getUTCFullYear() * 12 + d.getUTCMonth();
}
const span = (a: string | null, b: string | null) =>
  a && b ? Math.max(0, Date.parse(b) - Date.parse(a)) : null;
export function sla(c: Cycle) {
  const elapsed = span(c.received, c.completed);
  if (elapsed === null) return c.completed ? "unknown" : "open";
  return elapsed <= c.target * 3600000 ? "met" : "late";
}
export function summarize(rows: Cycle[], month: string, history = rows) {
  const end = monthIndex(month + "-01T00:00:00+07:00");
  const january = end - (end % 12);
  const within = (date: string | null, from = end, to = end) =>
    !!date && monthIndex(date) >= from && monthIndex(date) <= to;
  const count = (a: Cycle[]) => new Set(a.map((c) => c.id)).size;
  function metrics(from: number, to = from) {
    const receipts = rows.filter((c) => within(c.received, from, to));
    const forwarded = rows.filter((c) => within(c.forwarded, from, to));
    const decisions = rows.filter((c) => within(c.decided, from, to));
    const completed = rows.filter((c) => within(c.completed, from, to));
    const eligible = completed.filter((c) => c.received);
    const met = eligible.filter((c) => sla(c) === "met").length;
    return {
      received: count(receipts),
      receipts: receipts.length,
      forwarded: count(forwarded),
      forwards: forwarded.length,
      decisions: decisions.length,
      decided: count(decisions),
      approvedProposals: count(
        decisions.filter((c) => c.outcome === "APPROVED"),
      ),
      rejectedProposals: count(
        decisions.filter((c) => c.outcome === "REJECTED"),
      ),
      revisionProposals: count(
        decisions.filter((c) => c.outcome === "REVISION_REQUIRED"),
      ),
      approved: decisions.filter((c) => c.outcome === "APPROVED").length,
      rejected: decisions.filter((c) => c.outcome === "REJECTED").length,
      revisions: decisions.filter((c) => c.outcome === "REVISION_REQUIRED")
        .length,
      completed: completed.length,
      eligible: eligible.length,
      met,
      sla: eligible.length ? (100 * met) / eligible.length : null,
    };
  }
  const period = metrics(end);
  const percent = (n: number, base: number) =>
    base === 0 ? null : (100 * (n - base)) / base;
  const previous = metrics(end - 1),
    yearAgo = metrics(end - 12);
  const compare = (base: typeof period) => ({
    received: percent(period.received, base.received),
    decisions: percent(period.decisions, base.decisions),
    approved: percent(period.approved, base.approved),
    completed: percent(period.completed, base.completed),
  });
  const pending = rows.filter((c) => c.current && !c.revoked);
  const initial = new Map<string, string>();
  for (const c of history)
    if (!initial.has(c.id) || c.submitted < initial.get(c.id)!)
      initial.set(c.id, c.submitted);
  const totals = {
    secretary: 0,
    director: 0,
    release: 0,
    ack: 0,
    revision: 0,
    hold: 0,
  };
  const averages = {
    approval: { sum: 0, n: 0 },
    release: { sum: 0, n: 0 },
    ack: { sum: 0, n: 0 },
  };
  const add = (key: keyof typeof averages, value: number | null) => {
    if (value !== null) {
      averages[key].sum += value;
      averages[key].n++;
    }
  };
  const prior = new Map(
    history.filter((c) => c.completed).map((c) => [c.id + "/" + c.rev, c]),
  );
  for (const c of rows) {
    if (within(c.forwarded))
      totals.secretary += span(c.received, c.forwarded) ?? 0;
    if (within(c.decided)) {
      totals.director += span(c.forwarded, c.decided) ?? 0;
      if (c.outcome === "APPROVED")
        add("approval", span(initial.get(c.id)!, c.decided));
    }
    if (within(c.released)) {
      const duration = span(c.decided, c.released);
      totals.release += duration ?? 0;
      totals.hold += c.holdMs;
      if (c.outcome === "APPROVED") add("release", duration);
    }
    if (within(c.completed) && c.channel === "SOURCE") {
      const lag = span(c.released, c.completed);
      totals.ack += lag ?? 0;
      add("ack", lag);
    }
    if (within(c.submitted) && c.rev > 0 && c.snapshot === 0) {
      const prev = prior.get(c.id + "/" + (c.rev - 1));
      if (prev) totals.revision += span(prev.completed, c.submitted) ?? 0;
    }
  }
  const avg = (v: { sum: number; n: number }) => (v.n ? v.sum / v.n : null);
  return {
    period,
    ytd: metrics(january, end),
    mom: compare(previous),
    yoy: compare(yearAgo),
    trend: Array.from({ length: 6 }, (_, i) => {
      const n = end - 5 + i;
      return {
        month: new Date(Date.UTC(Math.floor(n / 12), n % 12, 1))
          .toISOString()
          .slice(0, 7),
        ...metrics(n),
      };
    }),
    backlog: {
      unreleased: pending.filter((c) => c.outcome === "APPROVED" && !c.released)
        .length,
      held: pending.filter((c) => c.held).length,
      ack: pending.filter(
        (c) => c.channel === "SOURCE" && c.released && !c.completed,
      ).length,
      failed: rows.reduce((n, c) => n + c.failed, 0),
    },
    totals,
    average: {
      approval: avg(averages.approval),
      release: avg(averages.release),
      ack: avg(averages.ack),
    },
  };
}
export type Report = {
  month: string;
  generated: string;
  internal: boolean;
  owners: { pic: string; name: string }[];
  rows: Cycle[];
  metrics: ReturnType<typeof summarize>;
  version: string;
};
