"use client";
import { Dashboard } from "../components/dashboard";
import { AppearancePanel, useAppearance } from "../components/appearance";
import { ChartColumn, Palette } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import {
  Archive,
  BriefcaseBusiness,
  ChevronRight,
  CheckCircle2,
  FileText,
  Inbox,
  Plus,
  Clock3,
  RefreshCw,
  Search,
  LogOut,
  CloudUpload,
  FolderOpen,
  Building2,
  ChevronDown,
  Layers,
  FlaskConical,
} from "lucide-react";
import {
  Draft,
  State,
  Detail,
  blank,
  roles,
  date,
  errorText,
  label,
  api,
} from "../lib/client";
import { Editor } from "../components/editor";
import { EvidenceCheck } from "../components/workspace";
import { Review, Status } from "../components/review";
function Logo() {
  return (
    <div className="brand row">
      <span>
        <Layers size={23} />
      </span>
      DAT
    </div>
  );
}
function Login({ reload }: { reload: () => Promise<void> }) {
  const [error, setError] = useState("");
  const [purpose, setPurpose] = useState("LOGIN");
  const [custom, setCustom] = useState(false);
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <main className="login">
      <section>
        <Logo />
        <div className="eyebrow">Director Approval Tracker</div>
        <h1>Masuk ke ruang kerja</h1>
        <p>Gunakan akun simulasi dari departemen Anda.</p>
        <form
          key={purpose}
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              const data = Object.fromEntries(new FormData(e.currentTarget));
              setError("");
              setSuccess("");
              if (purpose !== "LOGIN") {
                await api("credential", { ...data, purpose });
                setPurpose("LOGIN");
                setSuccess("Kata sandi tersimpan. Silakan masuk.");
                return;
              }
              await api("login", data);
              await reload();
            } catch (e) {
              setError(errorText(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            Akun
            {custom ? (
              <input
                name="id"
                required
                maxLength={30}
                placeholder="ID hasil sinkronisasi"
              />
            ) : (
              <select
                aria-label="Akun"
                name="id"
                onChange={(e) => {
                  if (e.target.value === "other") setCustom(true);
                }}
              >
                {["A", "B"].map((team) => (
                  <optgroup
                    label={team === "A" ? "Komersial" : "Operasional"}
                    key={team}
                  >
                    {[
                      "SECRETARY",
                      "PIC",
                      "PIC2",
                      "MANAGER",
                      "DIRECTOR",
                      "RECORDER",
                      "CONTROL",
                      "LEAD",
                      "AUDITOR",
                    ].map((id) => (
                      <option key={id}>
                        {id}-{team}
                      </option>
                    ))}
                  </optgroup>
                ))}
                <option value="other">Akun sinkronisasi…</option>
              </select>
            )}
          </label>
          {custom && (
            <button type="button" onClick={() => setCustom(false)}>
              Gunakan akun bawaan
            </button>
          )}
          <label>
            {purpose === "LOGIN"
              ? "Kata sandi"
              : "Kata sandi baru (minimal 15 karakter)"}
            <input
              name="password"
              type="password"
              required
              autoComplete={
                purpose === "LOGIN" ? "current-password" : "new-password"
              }
            />
          </label>
          {purpose === "LOGIN" ? (
            <details>
              <summary>Kode MFA jika diwajibkan</summary>
              <input
                aria-label="Kode MFA"
                type="password"
                maxLength={64}
                name="mfa"
              />
            </details>
          ) : (
            <label>
              Kode sekali pakai
              <input name="code" type="password" maxLength={64} required />
            </label>
          )}
          {success && <p role="status">{success}</p>}
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            {busy
              ? "Memeriksa…"
              : purpose === "LOGIN"
                ? "Masuk"
                : "Simpan kata sandi"}
            <ChevronRight />
          </button>
        </form>
        <div className="row gap-4 mt-4 text-sm">
          {["LOGIN", "ACTIVATE", "RESET"]
            .filter((v) => v !== purpose)
            .map((v) => (
              <button
                key={v}
                disabled={busy}
                onClick={() => {
                  setPurpose(v);
                  setError("");
                  setSuccess("");
                }}
              >
                {v === "LOGIN"
                  ? "Kembali masuk"
                  : v === "ACTIVATE"
                    ? "Aktivasi akun"
                    : "Atur ulang"}
              </button>
            ))}
        </div>
        <p className="row hint">
          <FlaskConical />
          Lingkungan uji dengan data sintetis
        </p>
      </section>
    </main>
  );
}
export default function Home() {
  const [data, setData] = useState<State | null>(),
    [error, setError] = useState(""),
    [note, setNote] = useState("");
  const [draft, setDraft] = useState<Draft>(),
    [item, setItem] = useState<Detail>();
  const [tab, setTab] = useState("inbox"),
    [search, setSearch] = useState(""),
    [filter, setFilter] = useState("all"),
    [channel, setChannel] = useState("all");
  const [busy, setBusy] = useState(false);
  const [personalize, settings] = useState(false),
    [revision, refresh] = useState(0);
  useAppearance(data?.preferences.settings);
  const reset = () => {
    settings(false);
    setDraft(undefined);
    setItem(undefined);
    setSearch("");
    setFilter("all");
    setChannel("all");
    setTab("inbox");
    setNote("");
    setError("");
  };
  // Invalidate in-flight data when the current session ends, even if its
  // response was authorized before logout. New logins must start clean.
  const sessionEpoch = useRef(0);
  const tabs = useRef<BroadcastChannel | null>(null);
  const endSession = () => {
    sessionEpoch.current++;
    reset();
    setBusy(false);
    setData(null);
  };
  const reload = async () => {
    const epoch = sessionEpoch.current;
    setBusy(true);
    setError("");
    try {
      const inbox = await api<State>("inbox");
      if (epoch === sessionEpoch.current) setData(inbox);
    } catch (e) {
      if (epoch !== sessionEpoch.current) return;
      endSession();
      setError(errorText(e));
    } finally {
      if (epoch === sessionEpoch.current) setBusy(false);
    }
  };
  useEffect(() => {
    window.addEventListener("expired", endSession);
    if (typeof BroadcastChannel !== "undefined") {
      tabs.current = new BroadcastChannel("dat-session");
      tabs.current.onmessage = endSession;
    }
    void reload();
    return () => {
      tabs.current?.close();
      tabs.current = null;
      window.removeEventListener("expired", endSession);
    };
  }, []);
  if (data === undefined)
    return <main className="login">Membuka ruang kerja…</main>;
  if (!data)
    return (
      <Login
        reload={async () => {
          tabs.current?.postMessage("changed");
          await reload();
        }}
      />
    );
  const { user, items, drafts, people } = data;
  const observer = ["LEAD", "AUDITOR"].includes(user.role);
  const dashboard = (observer || tab === "dashboard") && data.reporting;
  const edit = people.length > 0;
  const finish = (message: string) => {
    reset();
    if (dashboard) {
      setTab("dashboard");
      refresh((n) => n + 1);
    }
    setNote(message);
    void reload();
  };
  const open = async (id: string) => {
    const epoch = sessionEpoch.current;
    try {
      setError("");
      const detail = await api<Detail>("proposals/" + id);
      if (epoch === sessionEpoch.current) setItem(detail);
    } catch (e) {
      if (epoch === sessionEpoch.current) setError(errorText(e));
    }
  };
  const reviewer = ["DIRECTOR", "RECORDER", "CONTROL"].includes(user.role);
  const verifyToken = new URLSearchParams(window.location.search).get("verify");
  const done = (item: (typeof items)[number]) =>
    reviewer ? !!item.outcome : item.verified;
  const visible = items.filter(
    (p) =>
      (filter === "all" || done(p) === (filter === "done")) &&
      (channel === "all" || p.channel === channel) &&
      [p.title, p.number, p.owner, label(p)]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const verified = items.filter(done).length;
  const stats = [
    { name: "Semua proposal", value: items.length, id: "all", icon: Archive },
    {
      name: reviewer ? "Perlu keputusan" : "Perlu verifikasi",
      value: items.length - verified,
      id: "wait",
      icon: Clock3,
    },
    {
      name: reviewer ? "Sudah diputuskan" : "Terverifikasi",
      value: verified,
      id: "done",
      icon: CheckCircle2,
    },
  ];
  return (
    <>
      <nav>
        <div className="wrap row justify-between">
          <Logo />
          <div className="tabs row">
            {data.reporting && (
              <button
                aria-pressed={dashboard}
                onClick={() => setTab("dashboard")}
              >
                <ChartColumn />
                Dashboard
              </button>
            )}
            {!observer && (
              <button
                aria-pressed={tab === "inbox"}
                onClick={() => setTab("inbox")}
              >
                <Inbox />
                Kotak masuk
              </button>
            )}
            {edit && (
              <button
                aria-pressed={tab === "draft"}
                onClick={() => setTab("draft")}
              >
                <FolderOpen />
                Draf saya <small>{drafts.length}</small>
              </button>
            )}
          </div>
          <div className="profile row">
            <button
              className="icon"
              aria-label="Tampilan"
              onClick={() => settings(true)}
            >
              <Palette />
            </button>
            <span className="avatar">
              {user.name
                .split(" ")
                .map((w) => w[0])
                .join("")}
            </span>
            <div>
              <strong>{user.name}</strong>
              <p>
                {roles[user.role]} · {user.department}
              </p>
            </div>
            <button
              className="icon"
              aria-label="Keluar"
              title="Keluar"
              onClick={async () => {
                try {
                  await api("logout", {});
                  tabs.current?.postMessage("changed");
                  endSession();
                } catch (e) {
                  setError(errorText(e));
                }
              }}
            >
              <LogOut />
            </button>
          </div>
        </div>
      </nav>
      <main className="wrap">
        <div className="title row justify-between">
          <div>
            <div className="eyebrow row">
              <span className="dot" />
              Simulasi · {user.department}
            </div>
            <h1>
              {dashboard
                ? "Dashboard"
                : observer
                  ? "Akses laporan dinonaktifkan"
                  : tab === "inbox"
                    ? "Kotak masuk"
                    : "Draf saya"}
            </h1>
          </div>
          {edit && !dashboard && (
            <button
              className="primary"
              onClick={() =>
                setDraft({
                  id: crypto.randomUUID(),
                  version: 0,
                  fields: {
                    ...blank,
                    pic: people[0].id,
                    manager: people[0].manager,
                  },
                  files: [],
                })
              }
            >
              <Plus />
              Proposal baru
            </button>
          )}
        </div>
        {verifyToken && /^[a-f0-9]{48}$/.test(verifyToken) && (
          <EvidenceCheck token={verifyToken} />
        )}
        {note && <p role="status">{note}</p>}
        {error && (
          <p role="alert">
            {error} <button onClick={reload}>Coba lagi</button>
          </p>
        )}
        {dashboard ? (
          <Dashboard open={observer ? undefined : open} refresh={revision} />
        ) : observer ? null : tab === "inbox" ? (
          <>
            <section className="stats">
              {stats.map((s) => (
                <button
                  key={s.id}
                  aria-pressed={filter === s.id}
                  className={"stat " + s.id}
                  onClick={() => setFilter(s.id)}
                >
                  <span>
                    <s.icon />
                  </span>
                  {s.name}
                  <b>{s.value}</b>
                </button>
              ))}
            </section>
            {["SECRETARY", "DIRECTOR"].includes(user.role) && (
              <p className="release-summary">
                Disetujui dan belum dirilis{" "}
                <strong>
                  {
                    items.filter(
                      (i) => i.outcome === "APPROVED" && !i.released_at,
                    ).length
                  }
                </strong>
                {user.role === "SECRETARY" && (
                  <>
                    {" "}
                    · Pengingat{" "}
                    <strong>{items.filter((i) => i.reminder).length}</strong> ·
                    Pengiriman tertunda{" "}
                    <strong>{items.filter((i) => i.failed).length}</strong>
                  </>
                )}
              </p>
            )}
            <section className="panel">
              <div className="tools row">
                <div className="search">
                  <Search />
                  <input
                    aria-label="Cari proposal"
                    placeholder="Cari judul, nomor, atau PIC"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <div className="select">
                  <select
                    aria-label="Jalur masuk"
                    value={channel}
                    onChange={(e) => setChannel(e.target.value)}
                  >
                    <option value="all">Semua jalur</option>
                    <option value="MANUAL">Manual</option>
                    <option value="SOURCE">Aplikasi pusat</option>
                  </select>
                  <ChevronDown />
                </div>
                <button
                  disabled={busy}
                  onClick={() => {
                    setNote("");
                    void reload();
                  }}
                  aria-label="Muat ulang"
                  title="Muat ulang"
                  className="secondary"
                >
                  <RefreshCw className={busy ? "animate-spin" : ""} />
                </button>
              </div>
              <div className="gridrow head">
                <span>Proposal</span>
                <span>Jalur masuk</span>
                <span>PIC</span>
                <span>Dikirim</span>
                <span>Status</span>
              </div>
              {visible.map((i) => (
                <button
                  className="gridrow record"
                  key={i.id}
                  onClick={() => open(i.id)}
                >
                  <span className="row subject">
                    <span className="paper">
                      <FileText />
                    </span>
                    <span>
                      <strong>{i.title}</strong>
                      <small>
                        {label(i)} · R{i.revision_no} · {i.number}
                      </small>
                    </span>
                  </span>
                  <span className="row source">
                    {i.channel === "MANUAL" ? <CloudUpload /> : <Building2 />}
                    {i.channel === "MANUAL" ? "Manual" : "Aplikasi pusat"}
                  </span>
                  <span className="owner">{i.owner}</span>
                  <span className="time">{date(i.created_at)}</span>
                  <span className="row-status">
                    <Status
                      done={i.verified}
                      correcting={!!i.reason}
                      item={i}
                    />
                    {i.failed && (
                      <small className="failure">Pengiriman tertunda</small>
                    )}
                  </span>
                  <ChevronRight className="go" />
                </button>
              ))}
              {!visible.length && (
                <div className="empty">
                  <Inbox />
                  <h3>
                    {items.length ? "Tidak ada hasil" : "Belum ada proposal"}
                  </h3>
                  {items.length ? (
                    <button
                      onClick={() => {
                        setFilter("all");
                        setChannel("all");
                        setSearch("");
                      }}
                    >
                      Hapus filter
                    </button>
                  ) : (
                    <p>Proposal yang dikirim akan muncul di sini.</p>
                  )}
                </div>
              )}
              <footer>
                {visible.length} dari {items.length} proposal
              </footer>
            </section>
          </>
        ) : (
          <section className="panel">
            {drafts.map((d) => (
              <button
                className="draft row"
                key={d.id}
                onClick={() => setDraft(d)}
              >
                <BriefcaseBusiness />
                <span className="grow">
                  {d.fields.title}
                  <small>
                    {d.fields.number} · {d.files.length} berkas
                  </small>
                </span>
                {d.files.some((f) => f.scan !== "CLEAN") && "Karantina"}
                <ChevronRight />
              </button>
            ))}
            {!drafts.length && (
              <p className="empty">Belum ada draf tersimpan.</p>
            )}
          </section>
        )}
        {!dashboard && ["PIC", "MANAGER"].includes(user.role) && (
          <button
            className="secondary mt-4"
            aria-pressed={data.consent}
            disabled={busy}
            onClick={async () => {
              const epoch = sessionEpoch.current;
              setBusy(true);
              try {
                await api("consent", { enabled: !data.consent });
                if (epoch === sessionEpoch.current) await reload();
              } catch (e) {
                if (epoch === sessionEpoch.current) setError(errorText(e));
              } finally {
                if (epoch === sessionEpoch.current) setBusy(false);
              }
            }}
          >
            {data.consent ? "Nonaktifkan" : "Aktifkan"} notifikasi WhatsApp
            simulasi
          </button>
        )}
        <p className="hint row bottom">
          <FlaskConical />
          Data sintetis · G5 · Semua pengiriman disimulasikan secara lokal.
        </p>
      </main>
      {personalize && (
        <AppearancePanel
          initial={data.preferences}
          save={(preferences) => {
            settings(false);
            setData((last) => (last ? { ...last, preferences } : last));
          }}
          close={() => settings(false)}
        />
      )}
      {draft && (
        <Editor
          draft={draft}
          people={people}
          close={() => {
            setDraft(undefined);
            void reload();
          }}
          finish={finish}
          refresh={reload}
        />
      )}
      {item && (
        <Review
          key={item.revision}
          item={item}
          user={user}
          canVerify={user.role === "SECRETARY"}
          correct={
            edit
              ? () => {
                  setDraft({
                    id: crypto.randomUUID(),
                    version: 0,
                    files: [],
                    fields: {
                      title: item.title,
                      number: item.number,
                      category: item.category,
                      pic: item.pic,
                      manager: item.manager,
                      evidence: "",
                      ...(item.completed_at
                        ? {
                            resubmission: {
                              proposal: item.id,
                              revision: item.revision,
                              next: item.revision_no + 1,
                              note: "",
                            },
                          }
                        : {
                            correction: {
                              proposal: item.id,
                              revision: item.revision,
                            },
                          }),
                    },
                  });
                  setItem(undefined);
                }
              : undefined
          }
          close={() => setItem(undefined)}
          finish={finish}
        />
      )}
    </>
  );
}
