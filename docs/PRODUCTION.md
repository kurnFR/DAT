# DAT production configuration and integration agreement

Draft for the owners in [PRD §6.4](../DAT_MASTER_PRD.md#64-decision-register) · 29 December 2026 · **Live traffic blocked**

Follow the [DAT release lifecycle](RELEASE-LIFECYCLE.md) for the transition from paired local releases to separately authorized production deployments. The local release commands must never target production.

The [server installation](SERVER.md) runs G1–G5 with synthetic data. The [configuration template](../deploy/production.example.json) is an inventory for a future live deployment. No application code consumes it yet. Empty references identify missing decisions, secret locations or services. Keep the completed copy, tenant details, addresses, evidence and keys in controlled storage outside Git. Never copy pilot identities, passwords, signing keys, sample records, volumes or delivery queues into production.

The [standalone test server](STANDALONE.md) runs a separate manual workflow at 127.0.0.1 on port 3210. It uses local accounts with authenticator codes, updated ClamAV definitions, CPU OCR and manual release. A restricted SMTP test mailbox captures messages addressed only to test aliases. The worker checks access before sending and retries temporary failures. Corporate delivery remains disabled. This installation cannot authorize production or accept CORE traffic.

## Current decisions and dependencies

| Area | Current position | Action before live use |
|---|---|---|
| CORE | Separate internal application, limited browser access, no integration API. Framework and database unconfirmed | CORE owner reviews the [IT request and worked example](core/README.md) and provides a sandbox. No direct database connection or automated use of a personal session |
| Accounts | One DAT user with DAT, Microsoft 365 and CORE sign-in options | Agree a stable employee mapping and an approved CORE sign-in flow. If CORE uses Entra, confirm whether shared sign-in meets the business need. Directory synchronization alone cannot authenticate a user |
| Access and devices | Localhost only. No domain selected. LAN and VPN access undecided | Approve an HTTPS test route before testing on physical iPads, laptops and phones. Check touch input, zoom, signing, draft recovery and cancel/confirm behavior |
| AI | CPU-only testing here. Existing Ollama excluded | Deploy the agent on the planned GPU host. Repeat commissioning with redacted documents and record performance on that host |
| Messages | Corporate email is the first proposed provider. IT has yet to supply a sender. No WhatsApp gateway | Confirm sender permissions, test recipients, retries and who sends each message. Retain FR-11 as an open requirement until accepted or formally revised |

## Proposed deployment

Use a dedicated HTTPS origin with an approved DNS name and certificate. Route only that host to the web tier. Strip untrusted forwarding headers, enforce exact origin checks, secure host-only cookies, request and login limits, and disable buffering on the dashboard event stream. Keep the database, scanner, worker and model off public networks. Allow outbound traffic only to approved destinations. Operate the web process and delivery worker without schema ownership. Use a separate migration identity, private encrypted storage and a secrets manager. Record UTC events and display WIB.

The live startup check must reject missing mandatory references, synthetic adapters or data, unknown issuer or source mappings, missing calendar, invalid credentials, stale scanner signatures and incompatible migrations. Keep message delivery and external AI disabled by default. Fail closed on unavailable policy or access checks. A future live implementation needs its own startup path. Changing the pilot environment to production is deliberately rejected.

## D1 · Source owner and IT

Use the draft [OpenAPI 3.1 contract](production.openapi.yaml). Replace the two reserved origins in private configuration only. Approve one mapped source, department set and proposal type matrix first. The example assumes PIC and Manager approval followed by a pending President Director. CORE must confirm the actual chain. Any longer chain requires a reviewed mapping and schema revision.

1. The source freezes the record, approval evidence and ordered document versions before sending. Authenticate both peers with mutual TLS. Bind the client identity to the registered source and scope. Validate IDs, department, Manager relationship, timestamps, methods and fresh evidence. The sender attests to the immutable approval references and retains them for audit.
2. Sign the exact body bytes. Use distinct vault-managed HMAC-SHA-256 keys for INTAKE, CALLBACK and ACK. The input is the UTF-8 string formed by joining the following fields with one LF and no trailing LF. Use `DAT/v1`, direction, HTTP method or `200` for ACK, exact path, Idempotency-Key, X-DAT-Time and the lowercase hex SHA-256 of the raw body, in that order. X-DAT-Time uses Unix seconds within ±300 seconds. Send lowercase hex in X-DAT-Signature. For ACK, reuse the callback key identifier (event UUID) and path, and sign with the separate ACK secret. Reject unknown peers, invalid signatures or stale timestamps. Rotate with controlled overlap and audit key versions only. The demo signature format is separate.
3. Fetch only opaque version IDs through the registered document route, without redirects. Check length, MIME, SHA-256, contiguous ordering and scan results. Convert source HTML offline with active content and resource loading disabled. Preserve originals and sealed manifests. Reject incomplete books. Avoid keeping database locks during retrieval.
4. Commit only after validation and a fresh scope and lineage check. At revision zero the current and root IDs match. A later submission requires the same DAT parent, the latest predecessor, the next integer, a change note and renewed approval evidence after a completed negative result. For example, records 9, 35 and 48 share root 9 and use revisions 0, 1 and 2. A pre-decision content correction requires reconciliation until a replacement protocol is agreed.
5. Reply 201 on commit and 200 on identical replay. Bind the UUID to caller, operation and payload digest. Reject conflicts with 409. Use 400 for invalid shape, 401 for bad credentials, 403 for wrong scope, 413 for size and 422 for an invalid chain or manifest. Return a request ID without sensitive contents. Retry timeouts, 429 and 5xx with the same ID and bytes, refreshing the transport timestamp and signature. Reconcile ambiguous outcomes before unlocking the source.
6. Commit the final outbox event with release. The worker posts it to the source with the event UUID as the idempotency key. The receiver applies it once and returns a signed APPLIED body after durable commit. Verify matching event, revision and source before publication. A duplicate repeats the receipt. Retry after 30 and 60 seconds, then flag for operator reconciliation. A 2xx without a valid receipt leaves the result private. A negative result unlocks editing at the source only after application. DAT waits for the matching receipt before accepting a revision. Never send a pending decision.

**Acceptance evidence** includes redacted samples, a sandbox trace across three revisions, duplicate and stale requests, denied scope, changed file, lost ACK, mismatched ACK, key rotation and reconciliation. Replace the simulated receiver, its database dependencies and hardcoded source/department mappings before connecting a real source.

## D2–D4 · Intake, decisions and release

- **D2, Secretary and product owner.** Start with PDF, JPEG and PNG for manual intake, five files of at most 2 MiB each and a proposed 100-page book limit. Confirm the main document, order, proposal number, PIC, active Manager, department, upstream approval references and times. Block incomplete evidence and unresolved assignments. A Secretary may upload and verify in separate audited actions. Preserve superseded versions. Test both uploader roles.
- **Scanning.** A proposed isolated [ClamAV daemon](https://docs.clamav.net/manual/Usage/Scanning.html) receives bytes via a private socket with maintained signatures. Quarantine malware, unsupported, encrypted or malformed files, policy limit breaches, stale signatures, scanner errors and timeouts. Block access, rendering and forwarding while quarantined. Record engine, signature version, digest and verdict. Verify the failure paths and clean samples with security before replacing the fixture allowlist.
- **D3, Secretary and Director delegate.** Propose weekdays 09:00–17:00 WIB and an approved holiday calendar. Snapshot policy per submission. HYBRID reminds after four working hours and releases eligible approvals after 24 elapsed hours. Hold blocks automatic release only and leaves deadlines intact. Confirm SLA exclusions and AUTOMATIC timing. Rejection and revision require manual release and a reason.
- **D4, Director delegate and Legal.** Approve named electronic decision makers and paper recorders separately. Require reauthentication for the decision, bind it to the verified revision and book hash, preserve paper evidence, and block release until a valid final artifact exists. Agree stamp wording, retention, revocation authority and recipients. Limit QR checks to authorized users and compare uploaded bytes with the final digest. Keep private annotations out of published copies. A simulated stamp has no live authority.

## D5–D7 · Identity, AI and messages

- **D5, IT security.** Register one tenant and exact HTTPS callback. Use [OIDC authorization code with PKCE](https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-auth-code-flow), state and nonce. Validate the [ID token](https://learn.microsoft.com/en-us/entra/identity-platform/id-tokens) against tenant metadata, signature, issuer, audience, time and nonce, then enforce the approved MFA policy. Bind issuer and subject to a verified DAT account. Never link by email alone. Source sync may provision scoped PIC and Manager profiles without credentials. Privileged roles require explicit grants. Test deactivation, active-session revocation, provider outage, certificate rotation and audited recovery with independent MFA. Replace demo assertions and console-issued codes.
- **D6, data owners and security.** Commission the local model against 100 labeled redacted documents, with 50 digital PDFs, 30 scans, 20 JPEGs and 20 complex or bilingual cases across them. Proposed exact field target is 95%. Verify confidence, source citation, access denial and absence of external fallback. Approve each read-only view with scope, row and time limits. Keep web and external providers off until authorized. Runtime AI outages permit warned human review of a complete book.
- **D7, operations and source owner.** Keep optional outbound messages disabled until an owner, provider, consent records, template and quiet hours are approved. Prefer SOURCE_ONLY for integrated proposals if available. Manual uses DAT_ONLY or DISABLED. BOTH needs a shared deduplication ID per event, recipient and channel. Recheck consent and assignment at send time. Send a generic update and authenticated link only. Store provider ID and delivery state. Manual publication needs no source connectivity. Integrated notifications wait for the matching ACK.

## D8–D9 · Cutover record

Infrastructure and the sponsor must confirm capacity, GPU tests, quotations, cost and storage sizing. Establish independent nightly PBS copies, offsite retention and PostgreSQL base backups with [continuous WAL archiving](https://www.postgresql.org/docs/16/continuous-archiving.html). Demonstrate isolated point-in-time recovery, evidence hashes, invalidated sessions and a reconciled outbox before enabling delivery. Measure the proposed 15-minute RPO and four-hour RTO monthly. Alert on unhealthy services, backup age, storage, scanner health, failed deliveries and overdue ACKs. Assign an operator and escalation contact.

Record the release image digest, source commit, configuration version, evidence references, remaining defects, decision, reviewer and UTC timestamp in a controlled release record. Each row is open.

| Reviewer | Evidence required | Decision |
|---|---|---|
| Source owner | D1 sandbox transcript and D7 delivery ownership | Pending |
| Secretary lead and product owner | D2, D3, both intake paths, 12 outcomes, correction and calendar tests | Pending |
| Director delegate and Legal | D3 and D4 authority, artifact, revocation and retention | Pending |
| IT security and data owners | D5, D6, scanner, access review and recovery | Pending |
| Audit | Evidence reconciliation, negative access tests and immutable history | Pending |
| Infrastructure and operations | D8, load, monitoring, backup, restore and rollback drill | Pending |
| Sponsor and product owner | D9 named users, support, schedule, acceptance and release authorization | Pending |

Require all P0 and AT-58 through AT-79 passes, physical-device checks and closure of critical and high defects. Freeze the approved scope and take a verified backup. Start with workers paused, smoke-test access and reconcile preexisting events. Enable intake and delivery in the signed window only. On an integrity failure, stop intake and workers, retain logs and reconcile with the source before rollback. Never replay releases automatically after restore.
