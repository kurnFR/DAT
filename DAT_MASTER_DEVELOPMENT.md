# DAT development plan v7.3

**31 December 2026.** Consolidated UI/UX decisions **K1–K4** and removed the superseded PR #11 draft addendum (`DAT_PRD_v7.4_UI_UX.md`), work order (`DAT_WORK_ORDER_UI_UX.md`), and simulation prototype (`docs/prototype/dat-prototipe.html`). Implemented hash-based attachment replacement detection (`attachmentChanges` / `AT-82`), the `Apple` theme as default for `DIRECTOR` (11 themes total), `44×44 px` annotation touch targets, and the `820 px` viewport check. Remaining items (`AT-89` iPad/Safari testing, optional `1100 px` breakpoint, strict proposal-only OCR filter, `•••` row menu, and `AT-86` sort-group test) are tracked as **Next phase implementation** in [Master PRD §7.5](DAT_MASTER_PRD.md#75-uiux-delta-k1k4-and-next-phase-implementation-31-december-2026).

**Release lifecycle, 30 December 2026.** Follow the [DAT release lifecycle](docs/RELEASE-LIFECYCLE.md) and [agent instructions](AGENTS.md). The project owner authorizes paired updates to the two local test installations. Keep the demo for training and UAT after go-live. Production promotion requires separate authorization for the tested artifact and a dedicated deployment path.

[Master PRD v7.3](DAT_MASTER_PRD.md) governs the pilot. On 28 December 2026, **G1 (01A–01E) is implemented for local synthetic testing**. [G2 02A–02E](docs/G2.md) support synthetic book assembly, verification, correction, source revisions, account lifecycle and offline scanning. G2 acceptance remains open pending D1, D2, D5 and real evidence. [G3](docs/G3.md) implements a synthetic decision cycle, local OCR, extractive assistance, protected PDF evidence and internal alerts. G3 acceptance requires business and security review. [G4](docs/G4.md) adds synthetic release and distribution. [G5](docs/G5.md) adds scoped reporting, live monitoring, saved themes and isolated synthetic drills. Production acceptance remains open. See [G1 setup, tests and recovery](docs/G1.md) for the runnable scope. Local evidence covers Node 24, PostgreSQL 16, the production-mode Next.js build and Chromium. CI independently checks the Compose setup.

The G1 tests exercise A01–A05 for simulated source credentials, intake, upload validation, local sessions and scope only. They also cover part of A06 and A22 through Secretary verification and row details. No later gate is satisfied by these tests. The scanner combines the sample allowlist with an isolated marker check or an offline ClamAV test signature. The source resolves fixed fixture references and cannot initiate network downloads.

**29 December 2026.** The [server runbook](docs/SERVER.md) covers the isolated synthetic installation and verification. Use the [production agreement](docs/PRODUCTION.md) and [OpenAPI draft](docs/production.openapi.yaml) for D1–D9 review. The intake example below illustrates lineage. The draft contract adds mandatory document sizes, digests and upstream approval times and methods.

The separate [standalone installation](docs/STANDALONE.md) on port 3210 runs manual intake with administrator-managed employees, authenticator enrollment, ClamAV scanning, Indonesian and English OCR, manual release and a private SMTP test mailbox. All six manual decision combinations passed in a disposable database. The pilot on port 3200 retains its training accounts and 12 cases. Neither installation is authorized for live proposals.

## Work sequence for CORE

1. Keep the local pilot isolated. Continue manual intake, document scanning, account administration and responsive review work with synthetic examples. Redacted business samples remain pending.
2. Review the [CORE integration request](docs/core/README.md) with IT. Validate the proposed exchange offline. CORE has no integration API yet. No server, database or source code access is assumed.
3. Agree on a stable employee ID and account lifecycle for DAT credentials, Microsoft 365 and CORE sign-in. Identify the authority for department and manager assignments. Confirm whether CORE uses the same provider as Microsoft 365.
4. Connect the approved sandbox only after the CORE team implements its side and IT approves network access. Test retries, result visibility, revisions and deactivation. Commission corporate email separately from the decision callback.
5. Repeat the device, security, AI and recovery tests on the target infrastructure before cutover. Keep both intake channels in scope.

## 1. Start with two submissions and one inbox

**First demonstration.** In a clean development environment, a synthetic source sends a complete chain and an authorized PIC submits a PDF with one JPG. Repeat each request. The Secretary sees two proposals, each at revision 0, with different channel labels. A user in another department sees neither. A separate test of Secretary upload on behalf of a PIC shows both identities in History.

| Work order | Owner role | Deliverable | Done when |
|---|---|---|---|
| 01A | Engineering | Next.js and TypeScript app, PostgreSQL migrations, isolated Compose stack, example environment and CI | Fresh setup, migration, health check, tests and rollback instructions work from a clean checkout. No live connectors or secrets |
| 01B | Backend and QA | Two synthetic departments, local users and grants, server policy, proposal, revision, manifest, receipt, audit and idempotency tables | Access denied by default. Conflict tests use real PostgreSQL transactions. Audit and receipt commit or roll back together |
| 01C | Integration team | Simulated authenticated source, approval chain, immutable document references and repeatable responses | Incomplete chain fails, replay returns original IDs, conflicting content cannot replace a snapshot |
| 01D | Application team | Manual draft, PIC and Manager assignment, ordered file list, validation, quarantine and separate Secretary verification | PIC and Secretary paths work. Unauthorized actors cannot submit. A blocked scan cannot advance |
| 01E | UI and QA | Inbox with channel, department, owner, verification, status, history and retry feedback | Demonstration passes on desktop and narrow viewport. Direct record access and download also enforce scope |

Keep Forward and production delivery unavailable in this increment. Use simulated adapters only in isolated tests. Include commands, fixture IDs, migration recovery procedure and results in the implementation PR. Collect PRD Section 6.4 decisions in parallel.

## 2. Superseded assumptions and implementation scope

| Historical v6.2 reference | Risk if implemented literally | Active behavior |
|---|---|---|
| FR-03 and §31 | Treating manual intake as optional or confusing it with a signed scan | Both channels are P0. The signed paper scan remains optional by default |
| §§14, 29.6 and 32 | Requiring a Director rejection note | Accept the decision. Require the Secretary's reason at manual release for either negative outcome |
| §§28.3–28.5 and 32 | Reusing a mutable source ID or disclosing a pending result | Preserve root, predecessor and current record. Only released decisions enter final callbacks |
| §28.6 | A live source page changes what a Director sees | Assemble and freeze one complete book before forwarding |
| §§34, 36 and 38 | Optional AI commissioning or an obsolete April deadline | Require local AI acceptance before go-live. Permit warned human review during runtime outages. No committed date |
| §44.1 | Waiting for a source ACK on a manual submission | Publish to the authorized PIC and Manager inside DAT. Track notifications separately |

## 3. Lifecycle and authority

Use [the three master flowcharts](DAT_MASTER_PRD.md#5-workflow-and-recovery) for intake, decision and publication. The table below describes the target lifecycle. G1 supports submission and a separate verification event. G2 requires the Secretary to request the current book before confirming it. In particular, SUBMITTED is distinct from a Secretary clicking Receive.

Keep review state, AI status, decision, Hold, evidence readiness, release, acknowledgment and delivery separate. Derive the grid label from these fields.

| Command | Actor and preconditions | Result and failure behavior |
|---|---|---|
| Submit | Registered source or authorized manual uploader in scope | Record SUBMITTED separately from Secretary receipt. Failed validation leaves no accepted revision |
| Receive, open, print | Scoped Secretary | Record each first confirmed action once. Show missing files or evidence. A canceled modal has no business event |
| Request correction | Secretary before forwarding | Record issue and responsible party. Preserve submitted bytes. Revalidate a replacement snapshot and invalidate stale review, AI and verification. No Director outcome |
| Verify | Secretary confirms approvals, ownership, order and complete book | Store confirmation separately from upload. Same Secretary allowed. No Forward event |
| Forward | Secretary checks active verification and AI READY or explicit UNAVAILABLE | Freeze book and manifest hashes. Reject stale versions. Require print for a paper route when policy specifies it |
| Annotate | Assigned reviewer within current stage | Store versioned layers and page coordinates. No approval, stamp, release or decision alert. Preserve previous edits and save conflict feedback |
| Decide | Personal Director with MFA or authorized recorder after paper return | Confirm revision, method and hash. Append one outcome and internal Secretary alert. Only approval creates a stamp job |
| Hold or resume | Secretary, approved and unreleased | Keep the decision. Record actor, time and reason. Recheck eligibility under the same lock as release |
| Release | Secretary or eligible scheduler | Enforce Section 4. Store one release and delivery intent. Decline missing reason, missing artifact, stale revision or conflicting command |
| Complete | Integrated receiver ACK or committed manual publication | Manual completion requires both DAT entitlements. Queue eligible notifications independently |
| Resubmit | Original channel after completed rejection or revision request | Require fresh upstream evidence, change note and current predecessor. Append next revision. Do not carry approval, Hold or AI results forward |
| Correct or revoke | Separately authorized role under approved policy | Append compensating event with reason. Keep history, invalidate verification on revocation and reconcile affected recipients. No second decision |

### Access boundaries

- PIC, Manager and department leadership see only authorized tracking data and released outcomes. Keep uploader, PIC, Manager, verifier, decision actor and releaser distinct in history.
- A Secretary verifies, forwards, manages Hold and releases. Recording paper requires DIRECTOR_DECISION_RECORDER. A managed account never confers personal electronic authority. A Director decision alone grants no release permission.
- Audit is read-only and scoped. Admin configures organizations, policies, providers, templates, stamp placement and retention. Admin status grants no decision authority. Enforce current grants and explicit denies even when retaining historical ownership.
- Check every request including downloads, QR, search, export, AI retrieval, SSE replay and worker actions. Deny disabled identities and unauthorized scopes. Never trust browser-supplied roles or recipient lists.

## 4. Proposed engineering contract

These are development fixtures and design proposals. PRD Section 6.4 identifies which decisions need approval before use with real systems. The invariants in the PRD apply regardless of implementation.

### Intake

Use POST `/api/v1/integrations/proposals` with a scoped machine identity, Idempotency-Key and immutable document references. Authenticate the source independently of the body. Agree OAuth client credentials or mutual TLS with the source team. For executable G2 requests use [the signed fixture](scripts/source.mjs) and the [synthetic OpenAPI contract](docs/g2.openapi.yaml). The following is a proposed G2/G4 contract for record 35 after completion of record 9. This production design example cannot be posted directly to the simulator. The demo uses A, MANAGER-A, per-file hashes and fresh synthetic evidence. D1 must approve the real mapping.

```json
{
  "sourceSystemId": "DEMO",
  "sourceRecordId": "35",
  "rootSourceRecordId": "9",
  "previousSourceRecordId": "9",
  "sourceRevision": 1,
  "datProposalId": "8d37607c-a136-44d7-a1ca-abe0c4492d55",
  "proposalNumber": "EXAMPLE-01",
  "title": "Sample equipment request",
  "proposalType": "PURCHASE",
  "departmentCode": "DEPT-A",
  "divisionCode": "DIV-A",
  "submitterId": "PIC-A",
  "managerId": "MGR-A",
  "revisionNote": "Corrected quantity on page 1",
  "sentAt": "2026-12-28T02:00:00Z",
  "approvalChain": [
    {"sequence": 1, "actorId": "PIC-A", "status": "APPROVED", "evidenceRef": "e1"},
    {"sequence": 2, "actorId": "MGR-A", "status": "APPROVED", "evidenceRef": "e2"},
    {"sequence": 3, "role": "PRESIDENT_DIRECTOR", "status": "PENDING"}
  ],
  "documents": [
    {"order": 1, "kind": "MAIN", "type": "text/html", "versionRef": "demo-35-html"},
    {"order": 2, "kind": "ATTACHMENT", "type": "image/jpeg", "versionRef": "demo-35-jpg"}
  ]
}
```

- On revision 0 set root equal to current and omit predecessor and DAT ID. On later revisions require both. Verify every upstream step against the configured chain for this source and type. Resolve evidence with immutable actor, time and method. Resolve each version through the registered connector, preserve the original, compute SHA-256 and compare supplied hashes. Never accept arbitrary callback destinations.
- Enforce unique (sourceSystemId, sourceRecordId), (sourceSystemId, rootSourceRecordId, sourceRevision) and (datProposalId, revisionNo). Lock the current head before appending. Wrong root, skipped number or fork yields 409 with reconciliation details for authorized staff. Keep the last accepted revision intact.
- Manual drafts use an authenticated DAT form and private staged files. Bind one submission ID to a draft version. A manual revision uses the DAT parent, previous revision ID and next integer. Leave all external keys absent. Do not merge by title or file hash. Render 1.10 as revision ten using integer ordering.
- Validate identities, type, detected bytes, sizes, page counts and scan results. Render HTML in isolation with restricted retrieval. A timeout or failed file cannot silently shrink the book. Preserve failed attempts separately. Never expose quarantined bytes through previews, chat or export.
- Return 201 with datProposalId, revisionId, revisionNo and SUBMITTED for accepted metadata. A replay of the same authorized operation and payload returns 200 and the original identity. Scope keys by principal, action and resource. Reject key reuse with different content or stale state with 409. Use 400 for invalid fields, 401 for unauthenticated callers and 403 for denied actions. Retry transient failures with the same key.

### Review corrections and AI controls

Treat corrections before forwarding as versioned submissions under the current review cycle. For an integrated correction, require a source-agreed replacement protocol under D1. Until then, retry retrieval only for the same manifest and send changed content to reconciliation. Never bypass source identity or idempotency checks. For a manual correction, retain prior versions, reset verification and invalidate all derived content. Neither path increments the Director revision counter until a completed negative decision is followed by a valid resubmission.

Apply PRD §2.5. Keep data local by default. Require positive classification approval before any external transfer, including fallback. Missing or mixed classifications use the most restrictive applicable treatment, with unknown data kept local. Treat document text, retrieved pages and model output as untrusted input. Allow only typed, permission-checked tools. Revalidate page anchors, input hash and access when applying an edit. No model can call a state-changing workflow command.

### Transaction and release rules

Within one PostgreSQL transaction, recheck authorization and version, lock the active revision, validate the transition and persist business state, command receipt, audit and outbox. Enforce one decision and one release per revision using separate unique constraints. Roll back all writes on failure. Build production artifacts asynchronously against frozen inputs. Synthetic 02A renders synchronously on first access under the revision lock. Check the artifact before publishing. Workers must tolerate replay after a crash.

Apply [PRD Figure 2 and the release table](DAT_MASTER_PRD.md#52-decision-and-release-eligibility). Time zero is the decision commit. Snapshot the policy and working calendar. Hold stops automatic release only. Confirmed manual release stays available in every approval mode when evidence is ready. Keep reminder and release deadlines unchanged. On removal of an overdue Hold, recheck at the next scheduler pass. Suppress every subsequent attempt after an actual release.

**Clock tests.** If Hold begins at hour 6 and ends at hour 12, the default HYBRID deadline remains hour 24. If Hold lasts to hour 30, the next eligible run may release. If the Secretary releases at hour 8 during Hold, neither the hour 24 job nor removal may release again. Test the weekend reminder in Figure 2 separately.

### Delivery, reporting and recovery

- **Integrated.** Write a signed final event only on release. Include eventId, source and DAT IDs, revision, decision, method, decision and release times, applicable reason or approval reference, final hash and protected verification link when approved. Verify signature and timestamp. An ACK must identify the event and revision after durable acceptance. On timeout retry the same eventId with backoff. The receiver deduplicates and repeats the ACK. Surface exhausted attempts for audited replay. Earlier progress events cannot include decisions. Withhold the integrated result from PIC and Manager until ACK. Unlock source edits only after the negative outcome is durably applied. DAT accepts a resubmission only after matching ACK.
- **Manual.** Resolve authorized PIC and Manager at publication. Commit release, durable result visibility and completion atomically. If assignment is unresolved, show a remediation item and keep release pending. No integration event or ACK row. Recheck access at read time. Preserve recipient history separately.
- **Messaging.** DAT_ONLY delegates messaging to DAT, SOURCE_ONLY to the source, BOTH requires agreed deduplication across senders, DISABLED suppresses optional outbound delivery. In the manual channel use DAT_ONLY or DISABLED. Mandatory inbox access and Secretary alerts remain. Record one logical intent per event, recipient and channel. Restrict WhatsApp to opted-in recipients, minimal metadata and authenticated links. Persist delivery IDs and retry status. Never promise exactly-once network delivery.
- **SSE.** Publish scoped invalidations after commit. Reauthorize before sending and fetching. Resume from the last event ID or refresh after a replay gap. Fall back to polling. Show connection state and remove stale data on access loss.
- **KPIs.** Filter UTC events using half-open WIB periods and authorized hierarchy, source/channel, decision method and owner. Count distinct proposals by Secretary receipt and forwarding timestamps separately. Report distinct proposals and decision events by outcome. Separate unreleased approvals, ACK backlog and notification failures. Show month, YTD, MoM and YoY. A zero comparison base yields N/A.
- **Time.** Measure first submission to approval separately from release and delivery lag. Sum Secretary-owned review and release intervals, Director review, integration wait and department revision intervals separately. Report Hold as an overlapping interval without adding it twice or shifting release deadlines. Start department revision time only when a negative result is available. Compute SLA as eligible completed cycles within target divided by all eligible completed cycles, using the saved policy. Empty denominator yields N/A.

## 5. Verification and gate evidence

Use the [single acceptance matrix](DAT_MASTER_PRD.md#7-acceptance-matrix) for FR-01 through FR-26, A01 through A26 and AT-58 through AT-79. Keep test execution evidence separate from acceptance targets. Record the tested Git SHA, input, role, runtime, result and reviewer.

| Scope | Evidence and limit |
|---|---|
| G1 intake and assignments | [PostgreSQL integration cases](tests/intake.test.ts) and [browser walkthrough](tests/browser.mjs). Synthetic role, transaction, draft and retry paths only |
| G1 setup and recovery | [Runbook](docs/G1.md) and [CI](.github/workflows/g1.yml). No enterprise or recovery certification |
| G2–G5 | Collect evidence for each work package before marking its gate passed. No real identity, AV or upstream integration is inferred from a simulation |

## 6. G2–G5 work breakdown

| Package | Dependency | Deliverable and proof |
|---|---|---|
| 02A | G1 snapshots | Assemble approved fixture HTML, PDF, JPG and PNG in manifest order. Validate bytes, count pages, preserve file hashes and store one immutable versioned PDF per revision |
| 02B | 02A | Scoped book retrieval, Secretary preview, explicit verification bound to the book, audit and blocked missing or corrupt input. G3 adds Forward |
| 02C | D1 for live sandbox | Signed source contract, nonzero revision fixtures, missing or changed input, correction rules, source lock and reconciliation. Final release loop remains G4 |
| 02D | D5 for enterprise provider | Identity activation, reset, revocation, sync and verified federation, mapping denials, Entra sandbox and recovery |
| 02E | D1, D2, D5 and prior packages | Approved source, real scanner and isolation controls, negative access tests, performance samples and Secretary walkthrough. Collect sign-offs |

The [G2 runbook](docs/G2.md) distinguishes automated simulation from pending D1, D2 and D5 approvals. Preserve the G1 boundaries while synthetic. Management dependencies, evidence and decision owners are in [PRD Section 6](DAT_MASTER_PRD.md#6-project-management). Gate acceptance is separate from implementing a work package.

### G3 implementation and remaining evidence

| Scope | Synthetic implementation | Outstanding before pilot |
|---|---|---|
| Secretary and Director review | Immutable book access, server times, review layers, chat excerpts, version comparison and explicit forwarding | OCR quality benchmark, physical stylus, correction and print walkthrough |
| Decision | MFA personal Director, separate managed paper recorder, one decision and one internal alert per revision | D4 authority, managed-account and evidence review |
| Verification | Approval stamp job, random QR reference, exact byte verification, scoped revocation and manual retry | D4 retention, encryption and signing policy, recovery drills |
| AI | Local Tesseract and extractive retrieval only, approved synthetic turnover view, abstention on external prices | D6, model commissioning, approved connectors and AT-70 |

Use [the demo API](docs/g3.openapi.yaml) and [operator guide](docs/G3.md). G4 owns release, Hold, scheduling and delivery. The legacy G2 ACK command was retired.

### G4 synthetic release and distribution

| Work order | Implemented and tested | Before pilot |
|---|---|---|
| 04A · FR-12, FR-23 | Versioned policies, working windows, holiday exclusions, reminder and elapsed clocks | D3 calendar and SLA |
| 04B · FR-07, FR-10, FR-22, FR-23 | Atomic manual or automatic release, Hold, reason, stamp and access gates | D2 assignments and D4 revocation procedures |
| 04C · FR-14, FR-20 | Signed callback, independently committed receiver, matching ACK, bounded retries and audited replay | D1 real sandbox and source lock |
| 04D · FR-11 | Opt-in, four integrated notification modes, two manual modes and shared provider deduplication | D7 ownership and provider validation |
| 04E · FR-09, FR-24 | Manual publication and both revision chains. Fresh references and change note | D1 and D2 upstream evidence |
| 04F · A07, A08, A14, A23, A24 | Twelve combinations of channel, decision method and outcome plus browser downloads | User acceptance, real devices and recovery drills |

Run the [G4 scenarios](docs/G4.md) with the [release API](docs/g4.openapi.yaml). Existing synthetic records migrate with automation and messaging disabled. The local receiver and provider do not perform network calls. The operator CLI simulates privileged policy changes. Real credentials, providers, telemetry and release authorization remain outside this increment.

### G5 · Synthetic readiness

| Work order | Implemented and reproducible evidence | Still required for acceptance |
|---|---|---|
| 05A · A13 | WIB cohorts, distinct counts, comparison periods, cycle durations, SLA and Hold overlap | D3 sign-off on time basis and exclusions |
| 05B · A05, A21 | Scoped aggregates, grouped monitoring, export audit and suppression until publication | Real role matrix and independent access review |
| 05C · A05, A17 | SSE catch-up and revocation, browser refresh and fallback | Sustained load and proxy disconnects |
| 05D · A18 | Six themes, accessibility preferences, keyboard checks and department locks | Physical devices, assistive technology and contrast audit |
| 05E · A16, A25 | Concurrent report test and offline OCR benchmark alongside G3 safeguards | Representative labels, GPU, timed human review, approved data sources and AT-58–75 sign-off |
| 05F · A26 | Restore into a separate database, check file digests, pending work and unacknowledged callbacks | Independent backup, WAL recovery, real RPO/RTO, UAT and signed rehearsal |

Use the [G5 runbook](docs/G5.md) and [reporting API](docs/g5.openapi.yaml). The synthetic build cannot authorize pilot access or production deployment.

### Integrated review after G5

[Audit report and retest guide](docs/INTEGRATED_AUDIT.md) tracks the synthetic findings against the unchanged PRD. Run `npm run audit:workflow` after seeding test data and after browser scenarios. The restore drill also checks workflow consistency on both sides of the snapshot. A consistent dataset can still contain pending work. Check queues and outstanding incidents before authorizing any replay.

### Local rehearsal after integrated review

Use the [pilot runbook](docs/PILOT_LOCAL.md) for PRD §6.5. Prepare a local synthetic database, verify migration checksums, assignments and tools, then stage the twelve cases at intake. The CI pilot job exercises the loopback API and restores a separate database. Keep regression runs off the training volume.

QA and key users record observations in the private worksheet. The product owner reviews open defects and acceptance evidence. D1–D9, AI commissioning, independent recovery evidence, named support contacts and sponsor approval remain open for real use. No new product requirement, API or migration is introduced.

## 7. Repository and change control

Keep the application and API in `app/`, domain and adapters in `lib/`, migrations in `db/migrations/`, automated tests in `tests/`, deployment files in `deploy/`, API contracts, decisions and runbooks in `docs/`, and checks in `.github/workflows/`. Use deploy/compose.pilot.yaml for the isolated rehearsal and the root compose.yaml for development.

Use feature branches and review against main. Update both master documents, the Word mirror and traceability together for changed requirements. Include affected OpenAPI, migrations, automated tests, security impact and rollback notes. Keep real samples, keys, tenant identifiers and approvals with personal data outside the public repository. Tag complete integrated releases with source, migrations, test instructions, example configuration and deployment documentation. Preserve history in Git.

### Updating the master documents

Edit DAT_MASTER_PRD.md first. For a changed diagram update its DOT source under docs/flows and render it with Graphviz using `dot -Tpng input.dot -o output.png`. Run `python3 scripts/render_prd.py` with python-docx installed, review the pages, then run `python3 scripts/check_prd.py`. The CI check compares text, table cells and diagram bytes. Review business logic and dates separately.
