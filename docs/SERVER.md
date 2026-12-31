# DAT private server runbook

**Scope on 29 December 2026** — Private G1–G5 training environment. Use synthetic proposals only. The [production agreement](PRODUCTION.md) lists open integrations and authorizations. The optimized Next.js build still enforces synthetic mode.

## Access and routine operations

Open [DAT](http://127.0.0.1:3200) or [localhost](http://localhost:3200) **in a browser on this server**. Use the same address throughout a session. On **Pilih peran demo**, choose **Komersial A → Sekretaris** to view the twelve initial training cases. **Ganti peran** ends the session and returns to the picker. Select **Operasional B** to try another department. **Panduan interaktif** on the picker runs a browser-only preview.

Anyone who can reach this local demo can use any of its 18 synthetic accounts without a password or MFA. The separate [Administrator demo](THEMES.md) simulator can change shared theme policies only. Changes to training cases are shared. Keep the demo on loopback and do not forward or proxy it. The picker requires `DAT_DEMO_PICKER=1` on the synthetic server pilot. Standalone keeps its own login. To restore credential-based demo access, set `DAT_DEMO_PICKER` to `"0"` under `web` in `deploy/server/compose.yaml` and recreate that service.

```bash
docker compose -p dat-server -f deploy/server/compose.yaml up -d --no-deps --no-build --force-recreate --wait web
```

New installations provision the two demo theme tables during setup. For an existing pilot that predates the theme simulator, run the additive script once as the pilot owner before publishing this version. It checks the database and cluster first. Backups omit simulator sessions.

```bash
deploy/server/dat backup
docker compose -p dat-server -f deploy/server/compose.yaml exec -T db psql -X -1 -v ON_ERROR_STOP=1 -U dat_owner -d dat_pilot < deploy/server/demo-themes.sql
```

With the picker disabled, use the corresponding private account password from `~/.config/dat-server/accounts.env`. For roles requiring training MFA, the operator can issue a ten-minute single-use code with a command such as `deploy/server/dat mfa DIRECTOR-A`. Keep credentials and terminal output private.

Follow the [scenario list](PILOT_LOCAL.md) using this server's commands and address. The worker checks reminders, automatic release and simulated deliveries every 15 seconds. No real messages go out. When both local applications are running, follow the [paired release procedure](RELEASE.md) for updates. With both applications up and the picker enabled, run `node --experimental-strip-types tests/demo-picker.mjs` to verify every account and standalone isolation. Set `CHROMIUM_PATH` if needed.

Run these commands from the checkout as the installing user.

| Command | Effect |
|---|---|
| `deploy/server/dat check` | Inspect all three service health checks, HTTP, tools, schema checksums, app role, cases and workflow consistency |
| `deploy/server/dat evidence` | Create a private 66-row worksheet and sibling image digest under `.pilot/`. The Git column describes the current checkout. All reviewer decisions start at NOT_RUN |
| `deploy/server/dat backup` | Encrypt a database dump and restore it to an isolated scratch database for verification |
| `deploy/server/dat schedule` | Install the user timer, enable it and run an immediate backup |
| `deploy/server/dat stop` | Stop the worker, web and database while retaining data. The nightly job needs the database running |
| `deploy/server/dat up` | Run the paired release if both web services are running. Otherwise provision or start the individual pilot |
| `docker compose -f deploy/server/compose.yaml logs --tail 80 web worker` | Inspect app startup and delivery errors |
| `systemctl --user status dat-pilot-backup.timer dat-pilot-backup.service` | Inspect the next scheduled run and the last backup result |

The health endpoint checks web and database availability. Check service health and the audit separately. Review incidents, unacknowledged results and pending jobs even when the audit is consistent. Stop the worker on an integrity failure. Investigate against the release and callback IDs before any replay. The worker health check becomes unhealthy if successful cycles stop updating its heartbeat. Docker restarts exited services under `unless-stopped`. An unhealthy process that remains running needs operator attention.

## Installation and updates

Use Linux, Node 24.10+ within major 24, npm, Git, a local Docker daemon and Compose v2, curl, Bash, flock, GnuPG and a systemd user session. Reserve loopback port 3200. For a fresh checkout, run `npm ci`, `deploy/server/dat up`, `deploy/server/dat check` and `deploy/server/dat schedule`. Confirm Docker starts at boot and check `loginctl show-user "$USER" -p Linger` for unattended timers. Keep the checkout in place because the timer uses a private symlink to its backup script.

- The Docker project is `dat-server`. The PostgreSQL 16 volume is `dat-server_data`, cluster identifier `dat-pilot`, database `dat_pilot`. The database has no published host port. The existing system PostgreSQL installation and ports 3000, 80 and 443 are separate.
- DAT generates credentials once under `~/.config/dat-server/`. Keep the directory at 0700 and files at 0600. The owner performs migrations, grants and operator tasks. The unprivileged app connects as dat_app without schema creation rights. Docker administrators can inspect container settings. Never share a resolved Compose config, container environment, private key or account file.
- The web and worker use the same image, read-only filesystems and bounded temporary storage. The worker and database use a private network. This server limits memory but reported no separate container swap ceiling. Monitor memory before increasing load.
- Before updates, record the image ID, tag it locally for rollback, back up and verify the current database, and preserve the matching configuration separately. Stop web and worker for schema changes. Run `deploy/server/dat up` and `deploy/server/dat check`. Review any checksum, account or UAT number conflict before proceeding. Never delete the volume or regenerate credentials to resolve a mismatch.
- If an update fails and the previous image remains schema-compatible, retag it as `dat-server:local`, then run `docker compose -f deploy/server/compose.yaml up -d --no-build --wait web worker`. Recheck health. For an incompatible schema, recover to isolation and reconcile later writes first. Keep the original volume intact.

## Backup and recovery

The timer runs daily at 02:15 Asia/Jakarta. Each run uses pg_dump, excludes sessions, challenges and one-time codes, encrypts the stream with GnuPG AES-256, restores into a fresh scratch database, and checks the schema, workflows and evidence hashes. A successful run publishes the file under `~/.local/share/dat-server/backups/` and rotates verified files at 14 days. The scratch database is removed. The key is `~/.config/dat-server/backup.key`. This local copy shares the host's failure domain. Secure a separate copy of the matching configuration and key outside that failure domain before relying on disaster recovery.

For an isolated rehearsal, use a **fresh** Compose project and a selected verified archive. These commands do not start the web listener or worker. The verification command runs the application image once with the limited runtime role.

```bash
set -euo pipefail
archive="$HOME/.local/share/dat-server/backups/dat-YYYYMMDDTHHMMSSZ.dump.gpg"
test -s "$archive"
project="dat-recovery-$(date +%s)-$$"
recovery() { docker compose -p "$project" -f deploy/server/compose.yaml "$@"; }
recovery up -d --wait db
export GNUPGHOME="$HOME/.config/dat-server/gnupg"
gpg --batch --quiet --pinentry-mode loopback --no-symkey-cache \
  --passphrase-file "$HOME/.config/dat-server/backup.key" --decrypt "$archive" |
  recovery exec -T db pg_restore --single-transaction --exit-on-error \
    --no-owner --no-privileges -U dat_owner -d dat_pilot
recovery exec -T db psql -X -v ON_ERROR_STOP=1 -U dat_owner -d dat_pilot < deploy/server/grants.sql
recovery run --rm --no-deps -T web node deploy/server/check.ts
recovery stop db
```

Compare case states, snapshots, decisions and outstanding callbacks with the expected recovery point. Preserve a recovery copy until reconciliation. For a drill, remove only the disposable project and its volume after checking the project name. Never connect an unreviewed restore to a worker.

## Verification record

Tested the working tree based on `794d6a2` with local changes. The runtime image ID was `sha256:89663df923c6d1c7c522c9ac7c7cdb8162901b7f3e3ba395b2406d8c8c087321`. Tool versions included Node 24.24.0, Next.js 16.5.3, PostgreSQL 16.16, Tesseract 5.3.0 and Poppler 22.12.0.

| Automated check | Observation |
|---|---|
| Build, type check, regression, dependency audit | Build and type checks passed. 62 tests passed. npm audit reported zero known production dependency vulnerabilities |
| Browser and role scope | Chromium workflow passed on disposable data. On the server, Secretary A saw 12 records and Secretary B saw zero. Both signed out successfully |
| Disposable rehearsal with the server image | 10 identities, all 12 expected outcomes, 12 publications, six matching ACKs, zero pending deliveries |
| Report workload | 100 concurrent role-scoped reads over 1,000 synthetic proposals, p95 283 ms including pool waits and serialization. This excludes the browser and network |
| Server OCR | 300 of 300 exact fields on 100 generated documents after adding Liberation fonts. Redacted business-document evaluation remains open |
| Isolated regression restore | 46 tables checked, 121 books, 31 artifacts, no missing snapshot rows or hash mismatches in 1,781 ms. Four pending jobs and two outstanding ACKs were preserved |
| Server restart | All services healthy after stop and restart. Seven migration hashes matched, 12 submissions retained, no decisions seeded |

The rehearsal and restore used disposable targets. All acceptance decisions remain with the reviewers in [PRD §6](../DAT_MASTER_PRD.md#6-project-management).
