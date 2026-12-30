"use client";
import { useState } from "react";
import qr from "qrcode-generator";
import { Layers, ArrowRight, ShieldCheck } from "lucide-react";
import { api, errorText } from "../lib/client";

type Enrollment = { uri: string; secret: string };
export function LocalLogin({ reload }: { reload: () => Promise<void> }) {
  const [activate, setActivate] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [ticket, setTicket] = useState<{ id: string; code: string }>();
  const [setup, setSetup] = useState<Enrollment>();
  const code = qr(0, "M");
  if (setup) {
    code.addData(setup.uri);
    code.make();
  }
  return (
    <main className="login">
      <section>
        <div className="brand row">
          <span>
            <Layers />
          </span>
          DAT
        </div>
        <div className="eyebrow">Director Approval Tracker</div>
        <h1>
          {setup
            ? "Hubungkan autentikator"
            : activate
              ? "Aktivasi akun"
              : "Masuk ke ruang kerja"}
        </h1>
        <p>
          {setup
            ? "Pindai kode QR melalui aplikasi autentikator, lalu buat kata sandi."
            : activate
              ? "Gunakan kode satu kali dari administrator."
              : "Gunakan ID pegawai dan kode dari aplikasi autentikator."}
        </p>
        <form
          key={setup ? "otp" : activate ? "activate" : "login"}
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            const fields = Object.fromEntries(
              new FormData(e.currentTarget),
            ) as Record<string, string>;
            try {
              if (setup) {
                await api("activate", { ...ticket, ...fields });
              } else if (activate) {
                const token = {
                  id: fields.id.trim().toUpperCase(),
                  code: fields.code.trim(),
                };
                setSetup(await api<Enrollment>("enroll", token));
                setTicket(token);
                return;
              } else {
                await api("login", {
                  ...fields,
                  id: fields.id.trim().toUpperCase(),
                });
              }
              await reload();
            } catch (e) {
              setError(errorText(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          {!setup ? (
            <label>
              ID pegawai
              <input
                autoComplete="username"
                name="id"
                maxLength={30}
                required
                placeholder="ID akun DAT"
              />
            </label>
          ) : (
            <div className="local-qr">
              <img alt="Kode QR autentikator" src={code.createDataURL(4, 16)} />
              <details>
                <summary>Masukkan kunci secara manual</summary>
                <code>{setup.secret}</code>
              </details>
            </div>
          )}
          {activate && !setup ? (
            <label>
              Kode aktivasi
              <input
                type="password"
                name="code"
                required
                autoComplete="off"
                maxLength={64}
                minLength={64}
              />
            </label>
          ) : (
            <>
              <label>
                Kata sandi{setup ? " baru (minimal 15 karakter)" : ""}
                <input
                  name="password"
                  autoComplete={setup ? "new-password" : "current-password"}
                  required
                  type="password"
                  minLength={setup ? 15 : 1}
                  maxLength={150}
                />
              </label>
              <label>
                Kode autentikator
                <input
                  name="mfa"
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  type="text"
                  pattern="[0-9]{6}"
                  placeholder="6 digit"
                  required
                  maxLength={6}
                />
              </label>
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            {busy
              ? "Memeriksa…"
              : setup
                ? "Aktifkan dan masuk"
                : activate
                  ? "Lanjutkan"
                  : "Masuk"}{" "}
            <ArrowRight />
          </button>
        </form>
        <button
          className="local-link"
          disabled={busy}
          onClick={() => {
            setActivate(!activate);
            setSetup(undefined);
            setTicket(undefined);
            setError("");
          }}
        >
          {activate ? "Kembali masuk" : "Aktivasi akun"}
        </button>
        <p className="hint row mt-6">
          <ShieldCheck />
          Uji lokal · Gunakan dokumen uji saja
        </p>
      </section>
    </main>
  );
}
