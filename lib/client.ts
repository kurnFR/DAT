export type Person = {
  id: string;
  name: string;
  manager: string;
  managerName: string;
};
export type Item = {
  templatesEnabled?: boolean;
  id: string;
  number: string;
  title: string;
  category: string;
  revision: string;
  revision_no: number;
  snapshot_no: number;
  reason: string | null;
  pic: string;
  manager: string;
  channel: string;
  owner: string;
  manager_name: string;
  verified: boolean;
  received: boolean;
  forwarded: boolean;
  outcome: string | null;
  released_at?: string;
  completed_at?: string;
  held?: boolean;
  reminder?: boolean;
  failed?: boolean;
  alerted: boolean;
  clarification_count?: number;
  file_count: number;
  created_at: string;
  seq: string;
  sender: string;
};
export type Doc = {
  id: string;
  filename: string;
  ordinal: number;
  scan: string;
  size: number;
  hash: string;
};
export type Fields = {
  title: string;
  number: string;
  category: string;
  pic: string;
  manager: string;
  evidence: string;
  resubmission?: {
    proposal: string;
    revision: string;
    next: number;
    note: string;
  };
  correction?: { proposal: string; revision: string };
};
export type Draft = {
  id: string;
  version: number;
  fields: Fields;
  files: Doc[];
};
export type State = {
  departments?: { id: string; name: string }[];
  worklist?: import("./queue").Worklist;
  consent: boolean;
  preferences: import("./appearance").Preferences;
  reporting: boolean;
  user: {
    id: string;
    role: string;
    dept: string;
    department: string;
    name: string;
  };
  items: Item[];
  drafts: Draft[];
  people: Person[];
};
export type Detail = Item & {
  overview?: {
    book: boolean;
    reason?: string;
    events?: { event: string; actor: string; at: string }[];
  };
  distribution?: {
    decision_id: string;
    version: number;
    settings: { mode: string };
    decided_at: string;
    held: boolean;
    hold_version: string;
    reminder_at?: string;
    due_at?: string;
    released_at?: string;
    releaser?: string;
    stamped: boolean;
    assigned: boolean;
    events?: {
      id: string;
      action: string;
      actor: string;
      reason: string;
      happened_at: string;
    }[];
  };
  results: {
    revision: string;
    revision_no: number;
    outcome: string;
    completed_at: string;
    release_reason: string;
    hash: string;
  }[];
  jobs?: {
    id: string;
    revision: string;
    revision_no: number;
    kind: string;
    recipient: string;
    state: string;
    attempt: number;
    owner: string;
    next_at?: string;
  }[];
  versions: {
    id: string;
    revision_no: number;
    snapshot_no: number;
    source_record?: string;
    note?: string;
    reason?: string;
    uploader: string;
  }[];
  history: {
    actor: string;
    name: string;
    event: string;
    book_hash: string | null;
    happened_at: string;
  }[];
  files: Doc[];
  evidence: {
    reference?: string;
    approvalChain?: { actorId: string; status: string; evidenceRef: string }[];
  };
};
export const blank = {
  title: "",
  number: "",
  category: "Pengadaan",
  pic: "",
  manager: "",
  evidence: "",
};
export const roles: Record<string, string> = {
  SECRETARY: "Sekretaris",
  LEAD: "Kepala departemen",
  AUDITOR: "Auditor",
  MANAGER: "Manajer",
  DIRECTOR: "Direktur pribadi",
  RECORDER: "Akun kelolaan · pencatat kertas",
  CONTROL: "Pengendali bukti",
  PIC: "PIC",
};
export const date = (t: string) =>
  new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(t)) + " WIB";
export const errorText = (e: unknown) =>
  e instanceof Error ? e.message : "Terjadi kesalahan";
export const label = (item: Item) => "DAT-" + String(item.seq).padStart(5, "0");
export async function api<T>(
  path: string,
  data?: object,
  key?: string,
): Promise<T> {
  const form = data instanceof FormData;
  const res = await fetch("/api/" + path, {
    method: data ? "POST" : "GET",
    cache: "no-store",
    headers: {
      ...(!form && data ? { "Content-Type": "application/json" } : {}),
      ...(key ? { "Idempotency-Key": key } : {}),
    },
    body: form ? data : JSON.stringify(data),
  });
  const value = await res.json();
  if (!res.ok) {
    if (res.status === 401 && path !== "login")
      window.dispatchEvent(new Event("expired"));
    throw Error(value.error || "Permintaan gagal");
  }
  return value;
}
