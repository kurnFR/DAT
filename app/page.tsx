"use client";
import { Cakrawala } from "../components/cakrawala";
import { QueueBar, QueueInfo, useClock } from "../components/queue";
import { defaults, sortInbox, type Filters } from "../lib/queue";
import { Selection } from "../components/ui/selection";
import { ThemeCenter } from "../components/theme-center";
import { Admin } from "../components/admin";
import { LocalLogin } from "../components/local-login";
import { Dashboard } from "../components/dashboard";
import { AppearancePanel, useAppearance } from "../components/appearance";
import { ChartColumn, Palette } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import {
  Archive,
  BriefcaseBusiness,
  ChevronRight,
  CheckCircle2,
  Inbox,
  Clock3,
  RefreshCw,
  Search,
  LogOut,
  FolderOpen,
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
  errorText,
  label,
  api,
} from "../lib/client";
import { Editor } from "../components/editor";
import { EvidenceCheck } from "../components/workspace";
import { Review } from "../components/review";
import { NoticeButton } from "../components/integrations";
import { SettingsCenter } from "../components/v2-settings";
import { Sheet } from "../components/ui/dialog";
import { GuideButton, inboxHint } from "../components/guide";
import { NewProposal, ProposalRow } from "../components/proposal-row";
import { DemoPicker } from "../components/demo-picker";
import { UsersRound } from "lucide-react";
import { useDemoPicker, useStandalone } from "../components/environment";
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
        <GuideButton role="PREVIEW" />
        <p className="row hint">
          <FlaskConical />
          Lingkungan uji dengan data sintetis
        </p>
      </section>
    </main>
  );
}
export default function Home() {
  const localMode = useStandalone();
  const picker = useDemoPicker();
  const [showV2, setShowV2] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [lastTeam, setLastTeam] = useState("A");
  const [data, setData] = useState<State | null>(),
    [error, setError] = useState(""),
    [note, setNote] = useState("");
  const [draft, setDraft] = useState<Draft>(),
    [item, setItem] = useState<Detail>();
  const [tab, setTab] = useState("inbox"),
    [filters, setFilters] = useState<Filters>(defaults);
  const { filter, search, channel } = filters;
  const work = data?.worklist;
  const now = useClock(work?.sla ? work.now : undefined);
  const [busy, setBusy] = useState(false);
  const [personalize, settings] = useState(false),
    [revision, refresh] = useState(0);
  const [savedTheme, setSavedTheme] = useState("");
  useEffect(() => {
    if (!savedTheme) return;
    const id = window.setTimeout(() => setSavedTheme(""), 4000);
    return () => window.clearTimeout(id);
  }, [savedTheme]);
  const [preview, setPreview] = useState<State["preferences"]["settings"]>();
  useAppearance(data ? (preview ?? data.preferences.settings) : undefined);
  const updatePreferences = (preferences: State["preferences"]) =>
    setData((last) => (last ? { ...last, preferences } : last));
  const reset = () => {
    setShowV2(false);
    setSavedTheme("");
    settings(false);
    setDraft(undefined);
    setItem(undefined);
    setFilters(defaults);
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
      if (epoch !== sessionEpoch.current) return;
      const location = new URL(window.location.href);
      const notice = location.searchParams.get("notice");
      if (notice !== null) {
        location.searchParams.delete("notice");
        window.history.replaceState(window.history.state, "", location);
        try {
          if (!/^[a-f0-9]{64}$/.test(notice)) throw Error();
          const target = await api<Detail>("notices/" + notice);
          if (epoch !== sessionEpoch.current) return;
          setItem(target);
        } catch {
          if (epoch !== sessionEpoch.current) return;
          setError("Tautan tidak berlaku atau akses tidak tersedia.");
        }
      }
      setData(inbox);
    } catch (e) {
      if (epoch !== sessionEpoch.current) return;
      endSession();
      if (!(e instanceof Error && e.message === "Silakan masuk kembali"))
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
    return (
      <main className="opening" aria-live="polite">
        <Logo />
        Membuka ruang kerja…
      </main>
    );
  if (!data && picker)
    return (
      <DemoPicker
        initialTeam={lastTeam}
        error={error}
        reload={async () => {
          tabs.current?.postMessage("changed");
          await reload();
        }}
      />
    );
  if (!data && localMode)
    return (
      <LocalLogin
        reload={async () => {
          tabs.current?.postMessage("changed");
          await reload();
        }}
      />
    );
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
  const logout = async () => {
    setSigningOut(true);
    try {
      await api("logout", {});
      if (picker) setLastTeam(user.dept);
      tabs.current?.postMessage("changed");
      endSession();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSigningOut(false);
    }
  };
  if (picker && user.role === "DEMO_ADMIN") {
    return (
      <>
        <nav>
          <div className="wrap row justify-between">
            <Logo />
            <button
              className="secondary"
              disabled={signingOut}
              onClick={logout}
            >
              <UsersRound />
              Ganti peran
            </button>
          </div>
        </nav>
        <main className="wrap local-admin">
          <div className="title">
            <div className="eyebrow">Simulasi · Pengaturan tampilan</div>
            <h1>Administrator demo</h1>
            <p className="hint">
              Pengaturan ini berlaku untuk akun demo saja. Pilih{" "}
              <strong>Kunci tema dan aksen</strong> untuk mencoba tema pada akun
              yang sudah punya pilihan pribadi. Setelah menyimpan, klik{" "}
              <strong>Ganti peran</strong> dan pilih Sekretaris atau Direktur.
            </p>
          </div>
          {error && <p role="alert">{error}</p>}
          <section className="panel">
            <ThemeCenter
              departments={data.departments ?? []}
              preview={setPreview}
              save={updatePreferences}
            />
          </section>
        </main>
      </>
    );
  }
  if (user.role === "ADMIN")
    return (
      <>
        {error && <p role="alert">{error}</p>}
        <Admin
          preview={setPreview}
          save={updatePreferences}
          logout={async () => {
            await api("logout", {});
            tabs.current?.postMessage("changed");
            endSession();
          }}
        />
      </>
    );
  const sky = (preview ?? data.preferences.settings).theme === "Cakrawala";
  const canConfigure =
    !localMode && ["DIRECTOR", "SECRETARY"].includes(user.role);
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
  const visible = sortInbox(
    items.filter(
      (p) =>
        (filter === "all" || done(p) === (filter === "done")) &&
        (channel === "all" || p.channel === channel) &&
        [p.title, p.number, p.owner, label(p)]
          .join(" ")
          .toLowerCase()
          .includes(search.trim().toLowerCase()),
    ),
    filters,
    work,
    now,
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
      <nav className="workspace-nav" aria-label="Navigasi DAT">
        <div className="wrap row justify-between">
          <Logo />
          {sky && (
            <Cakrawala
              key={user.id}
              user={user.id}
              dashboard={data.reporting}
              inbox={!observer}
              drafts={edit}
              items={items}
              navigate={setTab}
              open={open}
              appearance={() => {
                setSavedTheme("");
                settings(true);
              }}
              settings={canConfigure ? () => setShowV2(true) : undefined}
            />
          )}
          <div className="sidebar-label">Ruang kerja</div>
          <div className="tabs row" role="group" aria-label="Ruang kerja">
            <Selection value={dashboard ? "dashboard" : tab} />
            {data.reporting && (
              <button
                data-guide="dashboard"
                title={sky ? "Dashboard" : undefined}
                aria-pressed={dashboard}
                onClick={() => setTab("dashboard")}
              >
                <ChartColumn />
                Dashboard
              </button>
            )}
            {!observer && (
              <button
                data-guide="inbox"
                title={sky ? "Kotak masuk" : undefined}
                aria-pressed={tab === "inbox"}
                onClick={() => setTab("inbox")}
              >
                <Inbox />
                Kotak masuk
              </button>
            )}
            {edit && (
              <button
                data-guide="drafts"
                title={sky ? "Draf saya" : undefined}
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
              title={"Tema aktif · " + data.preferences.settings.theme}
              onClick={() => {
                setSavedTheme("");
                settings(true);
              }}
            >
              <Palette />
              <span>Tampilan · {data.preferences.settings.theme}</span>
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
                {roles[user.role]} · {picker ? user.id : user.department}
              </p>
            </div>
            <button
              className="icon"
              aria-label="Keluar"
              title="Keluar"
              onClick={logout}
              disabled={signingOut}
            >
              <LogOut />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </nav>
      <main className="wrap">
        <div className="title row justify-between">
          <div className={sky ? "sky-heading" : undefined}>
            {sky && (
              <span className="sky-symbol">
                {dashboard ? (
                  <ChartColumn />
                ) : tab === "draft" ? (
                  <FolderOpen />
                ) : (
                  <Inbox />
                )}
              </span>
            )}
            <div className="eyebrow row">
              <span className="dot" />
              {localMode ? "Uji lokal" : "Simulasi"} · {user.department}
            </div>
            <h1 key={dashboard ? "dashboard" : tab}>
              {dashboard
                ? "Dashboard"
                : observer
                  ? "Akses laporan dinonaktifkan"
                  : tab === "inbox"
                    ? "Kotak masuk"
                    : "Draf saya"}
            </h1>
          </div>
          <div className="row flex-wrap guide-actions">
            {picker && (
              <button
                className="secondary"
                title={sky ? "Ganti peran" : undefined}
                disabled={signingOut}
                onClick={logout}
              >
                <UsersRound />
                Ganti peran
              </button>
            )}
            {canConfigure && (
              <>
                <button
                  data-guide="v2"
                  className="secondary"
                  onClick={() => setShowV2(true)}
                >
                  Coba V2
                </button>
                {showV2 && (
                  <Sheet
                    title="Settings Center"
                    subtitle={"Simulasi · " + user.id}
                    className="v2-sheet"
                    close={() => {
                      setShowV2(false);
                      void reload();
                    }}
                  >
                    <SettingsCenter director={user.role === "DIRECTOR"} />
                  </Sheet>
                )}
              </>
            )}
            {!dashboard &&
              tab === "inbox" &&
              ["DIRECTOR", "SECRETARY", "PIC", "MANAGER"].includes(
                user.role,
              ) && <NoticeButton key={user.id} />}
            <GuideButton role={user.role} canUpload={edit} />
            {edit && !dashboard && (
              <NewProposal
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
              />
            )}
          </div>
        </div>
        {localMode &&
          !dashboard &&
          !edit &&
          ["SECRETARY", "PIC"].includes(user.role) && (
            <p className="guide-warning">{inboxHint(user.role, edit)}</p>
          )}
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
          <Dashboard
            director={user.role === "DIRECTOR"}
            open={observer ? undefined : open}
            refresh={revision}
          />
        ) : observer ? null : tab === "inbox" ? (
          <>
            <section className="stats" aria-label="Filter status proposal">
              {stats.map((s) => (
                <button
                  key={s.id}
                  aria-pressed={filter === s.id}
                  className={"stat " + s.id}
                  onClick={() => setFilters({ ...filters, filter: s.id })}
                >
                  <span>
                    <s.icon />
                  </span>
                  <span className="stat-name">{s.name}</span>
                  <b>{s.value}</b>
                </button>
              ))}
            </section>
            {["SECRETARY", "DIRECTOR"].includes(user.role) && (
              <p className="release-summary">
                <span>
                  Disetujui dan belum dirilis{" "}
                  <strong>
                    {
                      items.filter(
                        (i) => i.outcome === "APPROVED" && !i.released_at,
                      ).length
                    }
                  </strong>
                </span>
                {user.role === "SECRETARY" && (
                  <>
                    <span>
                      Pengingat{" "}
                      <strong>{items.filter((i) => i.reminder).length}</strong>
                    </span>
                    <span>
                      Pengiriman tertunda{" "}
                      <strong>{items.filter((i) => i.failed).length}</strong>
                    </span>
                  </>
                )}
              </p>
            )}
            <section className="panel messages">
              {sky && (
                <div className="sky-list-title row justify-between">
                  <h2>Daftar proposal</h2>
                  <span>{visible.length} proposal</span>
                </div>
              )}
              <div className="tools row">
                <div className="search">
                  <Search />
                  <input
                    aria-label="Cari proposal"
                    placeholder="Cari judul, nomor, atau PIC"
                    value={search}
                    onChange={(e) =>
                      setFilters({ ...filters, search: e.target.value })
                    }
                  />
                </div>
                <div className="select">
                  <select
                    aria-label="Jalur masuk"
                    value={channel}
                    onChange={(e) =>
                      setFilters({ ...filters, channel: e.target.value })
                    }
                  >
                    <option value="all">Semua jalur</option>
                    <option value="MANUAL">Manual</option>
                    <option value="SOURCE" disabled={localMode}>
                      {localMode ? "CORE · lihat Panduan" : "Aplikasi pusat"}
                    </option>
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
              {work && (
                <QueueBar
                  key={user.id}
                  work={work}
                  user={user}
                  items={items}
                  filters={filters}
                  update={setFilters}
                  now={now}
                  count={visible.length}
                  save={(personal) =>
                    setData((last) =>
                      last?.user.id === user.id &&
                      last.worklist?.personal &&
                      personal.version > last.worklist.personal.version
                        ? { ...last, worklist: { ...last.worklist, personal } }
                        : last,
                    )
                  }
                />
              )}
              <div className="gridrow head">
                <span>Proposal</span>
                <span>Jalur masuk</span>
                <span>PIC</span>
                <span>Dikirim</span>
                <span>Status</span>
              </div>
              {visible.map((i) => (
                <ProposalRow
                  key={i.id}
                  item={i}
                  open={open}
                  meta={
                    work ? <QueueInfo work={work} item={i} now={now} /> : null
                  }
                />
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
                        setFilters(defaults);
                      }}
                    >
                      Hapus filter
                    </button>
                  ) : (
                    <div className="guide-empty">
                      <p>
                        {!edit && ["SECRETARY", "PIC"].includes(user.role)
                          ? "Pengajuan yang sudah dikirim akan muncul di sini."
                          : inboxHint(user.role, edit)}
                      </p>
                      <GuideButton role={user.role} canUpload={edit} inline />
                    </div>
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
        {!localMode && !dashboard && ["PIC", "MANAGER"].includes(user.role) && (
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
          {localMode
            ? "Uji lokal · Dokumen uji saja · Pengiriman eksternal dinonaktifkan"
            : "Data sintetis · G5 · Semua pengiriman disimulasikan secara lokal."}
        </p>
      </main>
      {savedTheme && (
        <div className="theme-saved" role="status">
          <CheckCircle2 />
          Tampilan tersimpan · {savedTheme}
        </div>
      )}
      {personalize && (
        <AppearancePanel
          preview={setPreview}
          initial={data.preferences}
          save={(preferences) => {
            settings(false);
            updatePreferences(preferences);
            setSavedTheme(preferences.settings.theme);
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
          item={{ ...item, templatesEnabled: work?.templates }}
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
          close={() => {
            setItem(undefined);
            void reload();
          }}
          finish={finish}
        />
      )}
    </>
  );
}
