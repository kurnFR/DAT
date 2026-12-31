"use client";
import { useEffect, useRef, useState, Fragment } from "react";
import {
  Activity,
  ArrowDownUp,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Download,
  FileCheck2,
  Inbox,
  LayoutList,
  MoreHorizontal,
  RefreshCw,
  Timer,
} from "lucide-react";
import { type Cycle, type Report, monthWib, sla } from "../lib/metrics";
import { date, errorText } from "../lib/client";
const fmt = (n: number | null) =>
  n === null
    ? "N/A"
    : n.toLocaleString("id-ID", { maximumFractionDigits: 1 }) + "%";
const duration = (ms: number | null) =>
  ms === null
    ? "N/A"
    : ms < 60000
      ? Math.round(ms / 1000) + " dtk"
      : ms < 3600000
        ? Math.round(ms / 60000) + " mnt"
        : (ms / 3600000).toFixed(1) + " jam";
const outcome = {
  APPROVED: "Disetujui",
  REJECTED: "Ditolak",
  REVISION_REQUIRED: "Perlu revisi",
};
const status = (r: Cycle) =>
  r.revoked
    ? "Dicabut"
    : r.held
      ? "Hold"
      : r.released && !r.completed
        ? "Menunggu ACK"
        : r.outcome
          ? outcome[r.outcome as keyof typeof outcome] +
            (!r.released ? " · belum dirilis" : "")
          : r.forwarded
            ? "Ditinjau"
            : r.received
              ? "Diterima"
              : "Diajukan";
const id = (r: Cycle) =>
  "DAT-" + r.seq.padStart(5, "0") + (r.rev ? "." + r.rev : "");
const channel = (r: Cycle) => (r.channel === "SOURCE" ? "Pusat" : "Manual");
const labels = {
  met: "Tepat waktu",
  late: "Terlambat",
  open: "Berjalan",
  unknown: "N/A",
};
const monthLabel = (m: string) =>
  new Date(m + "-01T12:00:00Z").toLocaleDateString("id-ID", {
    month: "short",
    year: "2-digit",
    timeZone: "Asia/Jakarta",
  });
const metrics = [
  ["received", "Proposal diterima", Inbox],
  ["decisions", "Keputusan", FileCheck2],
  ["approved", "Disetujui", CheckCircle2],
  ["completed", "Selesai", Activity],
] as const;
const disabled = () => window.dispatchEvent(new Event("expired"));

function useReport(query: string, refresh: number) {
  const [report, set] = useState<Report>(),
    [connection, connect] = useState("Menghubungkan"),
    [error, fail] = useState("");
  useEffect(() => {
    let stopped = false,
      stream: EventSource | undefined,
      timer: ReturnType<typeof setTimeout> | undefined,
      serial = 0;
    set(undefined);
    fail("");
    connect("Menghubungkan");
    const fallback = () => {
      if (stopped) return;
      stream?.close();
      stream = undefined;
      clearTimeout(timer);
      connect("Pembaruan berkala");
      timer = setTimeout(() => void load(), 5000);
    };
    async function load() {
      const n = ++serial;
      try {
        const res = await fetch("/api/dashboard?" + query, {
          cache: "no-store",
        });
        if (stopped || n !== serial) return;
        if ([401, 403].includes(res.status)) {
          set(undefined);
          disabled();
          return;
        }
        if (!res.ok) throw Error();
        const data: Report = await res.json();
        if (stopped || n !== serial) return;
        set(data);
        fail("");
        if (!stream) {
          if (!window.EventSource) {
            fallback();
            return;
          }
          stream = new EventSource(
            "/api/dashboard/stream?since=" + data.version,
          );
          stream.onopen = () => {
            if (!stopped) connect("Langsung");
          };
          stream.addEventListener("refresh", () => {
            if (!stopped) void load();
          });
          stream.addEventListener("denied", () => {
            if (!stopped) {
              stream?.close();
              set(undefined);
              disabled();
            }
          });
          stream.onerror = fallback;
        }
      } catch {
        if (!stopped && n === serial) {
          set(undefined);
          fail("Koneksi terputus. Mencoba kembali…");
          fallback();
        }
      }
    }
    void load();
    return () => {
      stopped = true;
      stream?.close();
      clearTimeout(timer);
    };
  }, [query, refresh]);
  return { report, connection, error };
}
function Summary({ report }: { report: Report }) {
  const { period, ytd, mom, yoy, trend, backlog, totals, average } =
    report.metrics;
  const max = Math.max(1, ...trend.flatMap((p) => [p.received, p.decisions]));
  return (
    <>
      <section className="kpis" aria-label="Indikator bulanan">
        {metrics.map(([key, name, Icon]) => (
          <article className="panel" key={key}>
            <div className="row">
              <Icon />
              {name}
            </div>
            <b key={period[key]}>{period[key]}</b>
            <span>YTD {ytd[key]}</span>
            <small>
              MoM {fmt(mom[key])} · YoY {fmt(yoy[key])}
            </small>
          </article>
        ))}
      </section>
      <div className="charts">
        <section className="panel">
          <h3>Volume enam bulan</h3>
          <div className="row key">
            <span>Proposal diterima</span>
            <span>Keputusan</span>
          </div>
          <div className="bars">
            {trend.map((p) => (
              <div key={p.month}>
                <div
                  className="barpair"
                  aria-label={
                    monthLabel(p.month) +
                    ", " +
                    p.received +
                    " proposal, " +
                    p.decisions +
                    " keputusan"
                  }
                >
                  {[p.received, p.decisions].map((n, i) => (
                    <div key={i} style={{ height: (100 * n) / max + "%" }}>
                      <span>{n}</span>
                    </div>
                  ))}
                </div>
                <small>{monthLabel(p.month)}</small>
              </div>
            ))}
          </div>
        </section>
        <section className="panel">
          <h3>Kepatuhan SLA</h3>
          <div className="score">
            <div
              className="sla-ring"
              style={{
                background:
                  "conic-gradient(var(--accent) " +
                  (period.sla ?? 0) +
                  "%,var(--line) 0)",
              }}
            >
              <b>{fmt(period.sla)}</b>
            </div>
            <div>
              <strong>
                {period.met} dari {period.eligible}
              </strong>
              <p>selesai tepat waktu</p>
              <small>YTD {fmt(ytd.sla)}</small>
            </div>
          </div>
          <div className="facts">
            <span>
              Ditolak <b>{period.rejected}</b>
            </span>
            <span>
              Perlu revisi <b>{period.revisions}</b>
            </span>
          </div>
        </section>
      </div>
      <p className="flow-count">
        {period.receipts} penerimaan · {period.forwards} penerusan (
        {period.forwarded} proposal) · {period.decisions} keputusan (
        {period.decided} proposal) · Proposal unik menurut hasil —{" "}
        {period.approvedProposals} disetujui, {period.rejectedProposals}{" "}
        ditolak, {period.revisionProposals} perlu revisi
      </p>
      {report.internal && (
        <section className="queue panel">
          <h3>Antrean saat ini</h3>
          <div className="facts">
            <span>
              Disetujui, belum dirilis <b>{backlog.unreleased}</b>
            </span>
            <span>
              Hold <b>{backlog.held}</b>
            </span>
            <span>
              Menunggu ACK <b>{backlog.ack}</b>
            </span>
            <span>
              Notifikasi gagal <b>{backlog.failed}</b>
            </span>
          </div>
        </section>
      )}
      <details className="timing panel" id="timing">
        <summary>
          <Timer /> Waktu proses
        </summary>
        <div className="facts">
          <span>
            Pengajuan awal → setuju <b>{duration(average.approval)}</b>
          </span>
          <span>
            Persetujuan → rilis <b>{duration(average.release)}</b>
          </span>
          <span>
            Rilis → ACK <b>{duration(average.ack)}</b>
          </span>
        </div>
        <p>Rata-rata per tahap yang berakhir pada bulan pilihan.</p>
        <div className="facts">
          {(
            [
              ["secretary", "Sekretaris"],
              ["director", "Direktur"],
              ["release", "Rilis"],
              ["ack", "Integrasi"],
              ["revision", "Revisi"],
              ["hold", "Hold"],
            ] as const
          ).map(([k, l]) => (
            <span key={k}>
              {l}
              <b>{duration(totals[k])}</b>
            </span>
          ))}
        </div>
        <p>
          Akumulasi waktu per tahap. Hold sudah termasuk dalam waktu rilis. N/A
          berarti belum ada pembagi.
        </p>
      </details>
    </>
  );
}

const columns = {
  title: "Proposal",
  channel: "Jalur",
  owner: "PIC",
  submitted: "Dikirim",
  state: "Status",
  sla: "SLA",
};
type Key = keyof typeof columns;
const order = Object.keys(columns) as Key[];
const toKey = (r: Cycle, k: Key) =>
  k === "state" ? status(r) : k === "sla" ? labels[sla(r)] : r[k];
function Monitor({
  director,
  rows,
  open,
}: {
  rows: Cycle[];
  director?: boolean;
  open?: (id: string) => void;
}) {
  const [expanded, expand] = useState<string[]>([]),
    [term, search] = useState(""),
    [filter, select] = useState("all"),
    [menu, pick] = useState("");
  const [sort, by] = useState<{ key: Key; dir: number }>({
    key: "submitted",
    dir: -1,
  });
  const groups = new Map<string, Cycle[]>();
  for (const r of rows) {
    if (!groups.has(r.id)) groups.set(r.id, []);
    groups.get(r.id)!.push(r);
  }
  const visible = [...groups.values()]
    .filter(
      ([r]) =>
        (filter === "all" || filter === sla(r)) &&
        [id(r), r.number, r.title, r.owner, status(r)]
          .join(" ")
          .toLowerCase()
          .includes(term.trim().toLowerCase()),
    )
    .sort(
      ([a], [b]) =>
        sort.dir *
        toKey(a, sort.key).localeCompare(toKey(b, sort.key), "id", {
          numeric: true,
        }),
    );
  return (
    <section className="panel monitor" id="monitor">
      <div className="row justify-between">
        <h3>
          Monitoring <small>{visible.length} proposal · semua periode</small>
        </h3>
        <input
          type="search"
          aria-label="Cari di monitoring"
          placeholder="Cari nomor, judul, PIC"
          value={term}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      <div className="segments">
        {[["all", "Semua"], ...Object.entries(labels)].map(([k, l]) => (
          <button key={k} aria-pressed={filter === k} onClick={() => select(k)}>
            {l}
          </button>
        ))}
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {order.map((k) => (
                <th
                  key={k}
                  scope="col"
                  aria-sort={
                    sort.key === k
                      ? sort.dir === 1
                        ? "ascending"
                        : "descending"
                      : "none"
                  }
                >
                  <button
                    onClick={() =>
                      by({ key: k, dir: sort.key === k ? -sort.dir : 1 })
                    }
                  >
                    {columns[k]}
                    <ArrowDownUp />
                  </button>
                </th>
              ))}
              <th scope="col">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((group) => {
              const r = group[0],
                shown = expanded.includes(r.id),
                direct = director && open && r.current;
              const toggle = () =>
                expand(
                  shown
                    ? expanded.filter((i) => i !== r.id)
                    : [...expanded, r.id],
                );
              return (
                <Fragment key={r.id}>
                  <tr>
                    <td>
                      <button
                        className="subject-button"
                        aria-expanded={direct ? undefined : shown}
                        onClick={direct ? () => open(r.id) : toggle}
                      >
                        {!direct && <ChevronDown />}
                        <span>
                          {r.title}
                          <small>
                            {id(r)} · {r.number}
                          </small>
                        </span>
                      </button>
                    </td>
                    <td>{channel(r)}</td>
                    <td>{r.owner}</td>
                    <td>{date(r.submitted)}</td>
                    <td>
                      <span
                        className={
                          "pill " +
                          (r.completed && !r.revoked ? "done" : "pending")
                        }
                      >
                        {status(r)}
                      </span>
                    </td>
                    <td>{labels[sla(r)]}</td>
                    <td>
                      <button
                        className="action-toggle"
                        aria-label={"Aksi " + id(r)}
                        aria-expanded={menu === r.id}
                        onClick={() => pick(menu === r.id ? "" : r.id)}
                      >
                        <MoreHorizontal />
                      </button>
                      <div
                        className={
                          "row-actions " + (menu === r.id ? "shown" : "")
                        }
                      >
                        {open && r.current ? (
                          <>
                            <button onClick={() => open(r.id)}>
                              Buka <ArrowUpRight />
                            </button>
                            {direct && (
                              <button aria-expanded={shown} onClick={toggle}>
                                Riwayat
                              </button>
                            )}
                          </>
                        ) : (
                          <button onClick={toggle}>Riwayat</button>
                        )}
                      </div>
                    </td>
                  </tr>
                  {shown &&
                    group.map((v) => (
                      <tr className="child" key={v.revision}>
                        <td colSpan={7}>
                          <strong>
                            {id(v)} · Versi {v.snapshot + 1} · {status(v)}
                          </strong>
                          <p>
                            {v.method === "ELECTRONIC"
                              ? "Elektronik · "
                              : v.method === "PAPER"
                                ? "Kertas · "
                                : ""}
                            Kebijakan v{v.version} · Target {v.target} jam
                          </p>
                          <div className="history-line">
                            {(
                              [
                                ["Masuk", v.submitted],
                                ["Diterima", v.received],
                                ["Diteruskan", v.forwarded],
                                ["Diputuskan", v.decided],
                                ["Rilis", v.released],
                                ["Selesai", v.completed],
                              ] as const
                            ).map(
                              ([label, value]) =>
                                value && (
                                  <div key={label}>
                                    <small>{label}</small>
                                    {date(value)}
                                  </div>
                                ),
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      {!visible.length && (
        <p className="no-results">Belum ada proposal yang sesuai.</p>
      )}
    </section>
  );
}
export function Dashboard({
  director,
  open,
  refresh,
}: {
  director?: boolean;
  open?: (id: string) => void;
  refresh: number;
}) {
  const [month, setMonth] = useState(() => monthWib(new Date())),
    [channel, setChannel] = useState(""),
    [method, setMethod] = useState(""),
    [pic, setPic] = useState("");
  const [count, update] = useState(0),
    [error, fail] = useState("");
  const params = new URLSearchParams({ month });
  if (channel) params.set("channel", channel);
  if (method) params.set("method", method);
  if (pic) params.set("pic", pic);
  const {
    report,
    connection,
    error: network,
  } = useReport(params.toString(), refresh + count);
  const exporting = useRef<AbortController | null>(null);
  useEffect(() => () => exporting.current?.abort(), []);
  async function download() {
    if (exporting.current) return;
    const controller = new AbortController();
    exporting.current = controller;
    try {
      const r = await fetch("/api/dashboard/export?" + params, {
        signal: controller.signal,
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmed: true }),
      });
      if (r.status === 401 || r.status === 403) {
        disabled();
        return;
      }
      if (!r.ok) throw Error("Ekspor tidak tersedia");
      const a = document.createElement("a");
      const file = await r.blob();
      if (controller.signal.aborted) return;
      a.href = URL.createObjectURL(file);
      a.download = "DAT-" + month + ".json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    } catch (e) {
      if (!controller.signal.aborted) fail(errorText(e));
    } finally {
      exporting.current = null;
    }
  }
  return (
    <div className="dashboard">
      <aside>
        <a href="#summary" aria-label="Ringkasan">
          <BarChart3 />
          <span>Ringkasan</span>
        </a>
        <a href="#monitor" aria-label="Monitoring">
          <LayoutList />
          <span>Monitoring</span>
        </a>
        <a
          href="#timing"
          aria-label="Waktu proses"
          onClick={() =>
            document.querySelector("#timing")?.setAttribute("open", "")
          }
        >
          <Clock3 />
          <span>Waktu proses</span>
        </a>
        <button aria-label="Ekspor JSON" onClick={download} disabled={!report}>
          <Download />
          <span>Ekspor JSON</span>
        </button>
      </aside>
      <div className="report-main" id="summary">
        <div className="report-controls">
          <input
            aria-label="Bulan laporan"
            type="month"
            min="2000-01"
            max="2099-12"
            value={month}
            onChange={(e) => {
              if (/^20\d\d-\d\d$/.test(e.target.value))
                setMonth(e.target.value);
            }}
          />
          <select
            aria-label="Jalur laporan"
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
          >
            <option value="">Semua jalur</option>
            <option value="SOURCE">Pusat</option>
            <option value="MANUAL">Manual</option>
          </select>
          <select
            aria-label="Metode keputusan"
            value={method}
            onChange={(e) => setMethod(e.target.value)}
          >
            <option value="">Semua metode</option>
            <option value="ELECTRONIC">Elektronik</option>
            <option value="PAPER">Kertas</option>
          </select>
          <select
            aria-label="Pemilik proposal"
            value={pic}
            onChange={(e) => setPic(e.target.value)}
          >
            <option value="">Semua PIC</option>
            {report?.owners.map((o) => (
              <option key={o.pic} value={o.pic}>
                {o.name}
              </option>
            ))}
          </select>
          <button
            title="Segarkan laporan"
            aria-label="Segarkan laporan"
            onClick={() => update((n) => n + 1)}
          >
            <RefreshCw />
          </button>
        </div>
        <p className="connection" role="status">
          <i className={connection === "Langsung" ? "online" : ""} />
          {connection} {report && "· " + date(report.generated)}
        </p>
        {(error || network) && <p role="alert">{error || network}</p>}
        {report && (
          <>
            <Summary report={report} />
            <Monitor director={director} rows={report.rows} open={open} />
          </>
        )}
      </div>
    </div>
  );
}
