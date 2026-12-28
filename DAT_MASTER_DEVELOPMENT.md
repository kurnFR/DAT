# DAT development plan v7.2

[PRD sections 1–4](DAT_MASTER_PRD.md) govern the pilot. On 28 December 2026, **G1 (01A–01E) is implemented for local synthetic testing**. G2–G5 remain planned. See [G1 setup, tests and recovery](docs/G1.md) for the runnable scope. Local evidence covers Node 24, PostgreSQL 16, the production-mode Next.js build and Chromium. CI independently checks the Compose setup.

The G1 tests exercise A01–A05 for simulated source credentials, intake, upload validation, local sessions and scope only. They also cover part of A06 and A22 through Secretary verification and row details. No later gate is satisfied by these tests. The scanner uses an exact synthetic sample allowlist. The source resolves fixed fixture references and cannot initiate network downloads.

## 1. Start with two submissions and one inbox

**First demonstration.** In a clean development environment, a synthetic source sends a complete chain and an authorized PIC submits a PDF with one JPG. Repeat each request. The Secretary sees two proposals, each at revision 0, with different channel labels. A user in another department sees neither. A separate test of Secretary upload on behalf of a PIC shows both identities in History.

| Work order | Owner role | Deliverable | Done when |
|---|---|---|---|
| 01A | Engineering | Next.js and TypeScript app, PostgreSQL migrations, isolated Compose stack, example environment and CI | Fresh setup, migration, health check, tests and rollback instructions work from a clean checkout. No live connectors or secrets |
| 01B | Backend and QA | Two synthetic departments, local users and grants, server policy, proposal, revision, manifest, receipt, audit and idempotency tables | Access denied by default. Conflict tests use real PostgreSQL transactions. Audit and receipt commit or roll back together |
| 01C | Integration team | Simulated authenticated source, approval chain, immutable document references and repeatable responses | Incomplete chain fails, replay returns original IDs, conflicting content cannot replace a snapshot |
| 01D | Application team | Manual draft, PIC and Manager assignment, ordered file list, validation, quarantine and separate Secretary verification | PIC and Secretary paths work. Unauthorized actors cannot submit. A blocked scan cannot advance |
| 01E | UI and QA | Inbox with channel, department, owner, verification, status, history and retry feedback | Demonstration passes on desktop and narrow viewport. Direct record access and download also enforce scope |

Keep Forward and production delivery unavailable in this increment. Use simulated adapters only in isolated tests. Include commands, fixture IDs, migration recovery procedure and results in the implementation PR. Collect Section 7 decisions in parallel.

## 2. Review findings resolved in v7.2

| PRD Section 5 reference | Risk if implemented literally | Active behavior |
|---|---|---|
| FR-03 and §31 | Treating manual intake as optional or confusing it with a signed scan | Both channels are P0. The signed paper scan remains optional by default |
| §§14, 29.6 and 32 | Requiring a Director rejection note | Accept the decision. Require the Secretary's reason at manual release for either negative outcome |
| §§28.3–28.5 and 32 | Reusing a mutable source ID or disclosing a pending result | Preserve root, predecessor and current record. Only released decisions enter final callbacks |
| §28.6 | A live source page changes what a Director sees | Assemble and freeze one complete book before forwarding |
| §§34, 36 and 38 | Optional AI commissioning or an obsolete April deadline | Require local AI acceptance before go-live. Permit warned human review during runtime outages. No committed date |
| §44.1 | Waiting for a source ACK on a manual submission | Publish to the authorized PIC and Manager inside DAT. Track notifications separately |

## 3. Lifecycle and authority

```mermaid
flowchart TD
    A[Source submission] --> C[Secretary verification]
    B[Manual submission] --> C
    C --> D[Complete book and AI check]
    D --> E[Forward for Director review]
    E --> F{Confirmed decision}
    F -->|Approve| G[Stamp and apply release policy]
    F -->|Reject or request revision| H[Secretary reason and manual release]
    H --> I{Release committed}
    G --> I
    I -->|Integrated| J[Signed callback and source ACK]
    I -->|Manual| K[Publish to PIC and Manager]
    J --> L[Complete]
    K --> L
```

Keep review state, AI status, decision, Hold, evidence readiness, release, acknowledgment and delivery separate. Derive the grid label from these fields. The diagram shows successful paths.

| Command | Actor and preconditions | Result and failure behavior |
|---|---|---|
| Submit | Registered source or authorized manual uploader in scope | Record SUBMITTED separately from Secretary receipt. Failed validation leaves no accepted revision |
| Receive, open, print | Scoped Secretary | Record each first confirmed action once. Show missing files or evidence. A canceled modal has no business event |
| Request correction | Secretary before forwarding | Record issue and responsible party. Preserve submitted bytes. Revalidate a replacement snapshot and invalidate stale review, AI and verification. No Director outcome |
| Verify and forward | Secretary confirms approvals, order, owner, complete book and AI READY or explicit UNAVAILABLE | Freeze book and manifest hashes. Reject stale versions. Require print for a paper route when policy specifies it |
| Annotate | Assigned reviewer within current stage | Store versioned layers and page coordinates. No approval, stamp, release or decision alert. Preserve previous edits and save conflict feedback |
| Decide | Personal Director with MFA or authorized recorder after paper return | Confirm revision, method and hash. Append one outcome and internal Secretary alert. Only approval creates a stamp job |
| Hold or resume | Secretary, approved and unreleased | Keep the decision. Record actor, time and reason. Recheck eligibility under the same lock as release |
| Release | Secretary or eligible scheduler | Enforce Section 4. Store one release and delivery intent. Decline missing reason, missing artifact, stale revision or conflicting command |
| Complete | Integrated receiver ACK or committed manual publication | Manual completion requires both DAT entitlements. Queue eligible notifications independently |
| Resubmit | Original channel after completed rejection or revision request | Require fresh upstream evidence, change note and current predecessor. Append next revision. Never carry approval, Hold or AI results forward |
| Correct or revoke | Separately authorized role under approved policy | Append compensating event with reason. Keep history, invalidate verification on revocation and reconcile affected recipients. No second decision |

### Access boundaries

- PIC, Manager and department leadership see only authorized tracking data and released outcomes. Keep uploader, PIC, Manager, verifier, decision actor and releaser distinct in history.
- A Secretary verifies, forwards, manages Hold and releases. Recording paper requires DIRECTOR_DECISION_RECORDER. A managed account never confers personal electronic authority. A Director decision alone grants no release permission.
- Audit is read-only and scoped. Admin configures organizations, policies, providers, templates, stamp placement and retention. Admin status grants no decision authority. Enforce current grants and explicit denies even when retaining historical ownership.
- Check every request including downloads, QR, search, export, AI retrieval, SSE replay and worker actions. Deny disabled identities and unauthorized scopes. Never trust browser-supplied roles or recipient lists.

## 4. Proposed engineering contract

These are development fixtures and design proposals. Section 7 identifies which decisions need approval before use with real systems. The invariants in the PRD apply regardless of implementation.

### Intake

Use POST `/api/v1/integrations/proposals` with a scoped machine identity, Idempotency-Key and immutable document references. Authenticate the source independently of the body. Agree OAuth client credentials or mutual TLS with the source team. A synthetic revision following record 9 could look like this.

```json
{
  "sourceSystemId": "DEMO",
  "sourceRecordId": "35",
  "rootSourceRecordId": "9",
  "previousSourceRecordId": "9",
  "sourceRevision": 1,
  "datProposalId": "DAT-000125",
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

Treat corrections before forwarding as versioned submissions under the current review cycle. For an integrated correction, require a source-agreed replacement protocol under D1. Until then, retry retrieval only for the same manifest and send changed content to reconciliation. Never bypass source identity or idempotency checks. For a manual correction, retain prior versions, reset verification and invalidate all derived content. Neither path increments the Director revision counter until a released negative decision is followed by a valid resubmission.

Keep the v7.1 external AI rule (policy B, default A). Require positive classification approval before any external transfer, including fallback. Missing or mixed classifications use the most restrictive applicable treatment, with unknown data kept local. Treat document text, retrieved pages and model output as untrusted input. Allow only typed, permission-checked tools. Revalidate page anchors, input hash and access when applying an edit. No model can call a state-changing workflow command.

### Transaction and release rules

Within one PostgreSQL transaction, recheck authorization and version, lock the active revision, validate the transition and persist business state, command receipt, audit and outbox. Enforce one decision and one release per revision using separate unique constraints. Roll back all writes on failure. Build artifacts asynchronously against frozen inputs. Check the artifact before publishing. Workers must tolerate replay after a crash.

| Outcome or mode | Secretary action | Automated action |
|---|---|---|
| Approved, MANUAL | Explicit release when evidence is ready | Never release |
| Approved, AUTOMATIC | Hold or resume before release | Release once evidence is ready and configured delay has elapsed. Confirm timing under D3 |
| Approved, HYBRID | Release early or Hold | Default reminder at 4 working hours, release at 24 elapsed hours when enabled and eligible |
| Rejected or Revision Required, any mode | Mandatory trimmed reason and explicit release | Never create an automatic release job |

Proposed D3 behavior for tests uses the decision commit as time zero and snapshots the policy and working calendar. Hold blocks release until resumed. Pause both countdowns, retaining remaining time. Recheck the lock even for already queued work. Suppress reminders after release. Separate pre-forward clarification from approved Hold. A delayed stamp keeps release pending and visible for retry.

**Clock fixture.** With a synthetic Monday–Friday 09:00–17:00 WIB calendar and no holidays, Friday 16:00 approval reaches 24 elapsed hours Saturday 16:00. The 4 working hours would end Monday 12:00. A successful Saturday release suppresses that Monday reminder. In another test, Hold after 6 elapsed hours leaves 18 elapsed hours on resume. Neither fixture defines the company's actual calendar.

### Delivery, reporting and recovery

- **Integrated.** Write a signed final event only on release. Include eventId, source and DAT IDs, revision, decision, method, decision and release times, applicable reason or approval reference, final hash and protected verification link when approved. Verify signature and timestamp. An ACK must identify the event and revision after durable acceptance. On timeout retry the same eventId with backoff. The receiver deduplicates and repeats the ACK. Surface exhausted attempts for audited replay. Earlier progress events cannot include decisions. Withhold the integrated result from PIC and Manager until ACK. Block parallel source edits until a released negative outcome is applied.
- **Manual.** Resolve authorized PIC and Manager at publication. Commit release, durable result visibility and completion atomically. If assignment is unresolved, show a remediation item and keep release pending. No integration event or ACK row. Recheck access at read time. Preserve recipient history separately.
- **Messaging.** DAT_ONLY delegates messaging to DAT, SOURCE_ONLY to the source, BOTH requires agreed deduplication across senders, DISABLED suppresses optional outbound delivery. In the manual channel use DAT_ONLY or DISABLED. Mandatory inbox access and Secretary alerts remain. Record one logical intent per event, recipient and channel. Restrict WhatsApp to opted-in recipients, minimal metadata and authenticated links. Persist delivery IDs and retry status. Never promise exactly-once network delivery.
- **SSE.** Publish scoped invalidations after commit. Reauthorize before sending and fetching. Resume from the last event ID or refresh after a replay gap. Fall back to polling. Show connection state and remove stale data on access loss.
- **KPIs.** Filter UTC events using half-open WIB periods and authorized hierarchy, source/channel, decision method and owner. Count distinct proposals by Secretary receipt and forwarding timestamps separately. Report distinct proposals and decision events by outcome. Separate unreleased approvals, ACK backlog and notification failures. Show month, YTD, MoM and YoY. A zero comparison base yields N/A.
- **Time.** Measure first submission to approval separately from release and delivery lag. Sum Secretary-owned review and release intervals, Director review, Hold, integration wait and department revision intervals separately. Start department revision time only when a negative result is available. Compute SLA as eligible completed cycles within target divided by all eligible completed cycles, using the saved policy. Empty denominator yields N/A.

## 5. Acceptance matrix

All cases below are **planned**. FR-01 through FR-22 retain their original identifiers. FR-23 through FR-26 make the v7.1 and v7.2 rules explicit. Run archived §44.6 AT-58 through AT-79 as individual cases in addition to the scenarios here. The active expectations below override older conflicting examples.

| Requirement | Priority and gate | Acceptance scenario and observable result |
|---|---|---|
| FR-01 Source registration | P0 G2 | A01. Source A cannot submit or fetch as B. Reject unregistered retrieval and callback targets |
| FR-02 Intake | P0 G1 | A02. Replay the same body concurrently. One receipt and identity. Changed payload under the same key returns 409 |
| FR-03 Manual intake | P0 G1, G2 | A03. PIC and Secretary each submit PDF, JPG and PNG. Wrong type, oversized, infected or missing approval evidence cannot reach Forward. History distinguishes uploader from PIC |
| FR-04 Identity | P0 G2 | A04. Activate, reset, lock and revoke a local user. Verify Argon2id storage. Sync without passwords. Validate Entra issuer and subject, reject unverified email linking and preserve recovery when disabling providers |
| FR-05 Scope | P0 G1, G2 | A05. Change a department and revoke access during a live session. Deny stale API, file, stream and chat access. Source role sync grants no privileged role |
| FR-06 Secretary review | P0 G2 | A06. Check order and page count across HTML, scan and PDF. Fail one attachment and retry. An incomplete or superseded book cannot advance |
| FR-07 Electronic decision | P0 G3 | A07. Race approve and reject. One decision, one alert, loser gets 409. Draft, signature and Back cause none. AT-63 through AT-66 |
| FR-08 Paper | P0 G3 | A08. Deny ordinary Secretary electronic approval. Verify authorized recorder and managed labels, optional scan status and a concurrent personal decision yielding only one outcome |
| FR-09 Revisions | P0 G2, G4 | A09. Exercise 9 → 35 → 48 and a separate manual resubmission. Each chain retains one parent. Reject gaps, forks, active duplicate cycles and stale prior approvals |
| FR-10 Verification | P0 G3 | A10. Original stamped bytes match. A modified PDF with copied QR fails. Revocation changes status while preserving evidence. Failed stamping retries without a new decision |
| FR-11 Messaging | P0 G4 | A11. Exercise all integrated modes and manual DAT delivery. Retry a failed WhatsApp attempt without changing the decision. Verify opt-in, deduplication and Secretary alerts |
| FR-12 Policy | P0 G4 | A12. Change calendar, stamp, SLA and recipient settings. Check effective version, actor, before and after values. Older open cases retain their policy. Invariants cannot be disabled |
| FR-13 Analytics | P0 G5 | A13. In one WIB month receive the same proposal twice, request revision once and approve the next cycle once. Expect one distinct proposal, two receipts, two decisions and one approval. Check month boundary and zero denominator |
| FR-14 Callback | P0 G4 | A14. Reject invalid signature or mismatched ACK. Simulate lost ACK after durable processing. Retry the same ID, observe one source change and no early external notification |
| FR-15 Certified signing | P1 Later | A15. Require separate legal scope and provider verification before claiming certified signing |
| FR-16 Local AI | P0 G3, G5 | A16. Compare amounts and clauses in two revisions, verify page anchors and human edits, and simulate outage. Complete verified book can proceed with warning. AT-58 through AT-62 |
| FR-17 Live update | P0 G5 | A17. Disconnect and reconnect two scopes. Missed committed rows refresh once. No rolled-back or unauthorized result appears |
| FR-18 Themes | P0 G5 | A18. Exercise six themes, light, dark, system, contrast, keyboard, reduced motion, saved preferences and admin locks across sessions |
| FR-19 Dashboard builder | P2 Later | A19. Excluded from pilot. Define separate acceptance before scheduling |
| FR-20 Source controls | P0 G2, G4 | A20. Disable Send until prior approvals finish. Lock the source after submission. Released rejection or revision permits a new record. Approval displays verified reference |
| FR-21 Monitoring | P0 G5 | A21. Sort every data column, expand and collapse revision history, filter SLA and confirm child rows stay with the parent. Verify approved but unreleased count |
| FR-22 Row actions | P0 G3 | A22. Check narrow-screen menu, canceled modal, double click and server timestamps. A Director may reject without a note. Secretary release with whitespace fails |
| FR-23 Release safety | P0 G4 | A23. Race manual click, scheduler and Hold. Check both clock fixtures and all modes. No auto-release on rejection or revision. AT-76 through AT-79 |
| FR-24 Manual completion | P0 G4 | A24. Disconnect source adapter. Exercise all outcomes for both upload roles. Only PIC and Manager within the intended recipient scope receive results, with one publication, no callback and no ACK wait |
| FR-25 AI evidence | P0 G3, G5 | A25. Wrong page, unsupported price, invented cause, cross-scope request and AI decision attempt all fail safely. No silent external transfer. AT-67 through AT-75 |
| FR-26 Operational readiness | P0 G5 | A26. Restore database and artifacts to an isolated target, reconcile hashes and pending events, contain outbound delivery and record measured recovery time and loss |

## 6. Build sequence and release evidence

| Gate | Scope | Required evidence |
|---|---|---|
| G1 Foundation | Work order 01A–01E | Reproducible two-channel demo, PostgreSQL concurrency and negative permission tests |
| G2 Verified intake | Source sandbox, identity, safe file pipeline, prior approvals and immutable books | Signed contract tests, role matrix and Secretary walkthrough with redacted samples |
| G3 Review and decision | AI preprocessing, chat, iPad, paper recorder, electronic decision, evidence | Page and annotation fixtures, authorization and concurrent decision results, hash verification |
| G4 Release | Hold, timing, source ACK, manual publication and notification | Lost-response replay, scheduler race, access checks and end-to-end revision chain |
| G5 Acceptance | Dashboards, themes, production-like infrastructure, AI benchmark, security, restore and UAT | All P0 cases pass, zero open critical or high defects, signed approvals, user manuals, cutover, rollback and support owners |

Start source discovery, hardware quotations and AI benchmarking alongside G1. Never gate a synthetic intake test on GPU delivery. Run the complete pilot matrix across both channels, both decision methods and all three outcomes before go-live. Record case ID, environment, Git SHA, input, expected and actual output, redacted evidence, reviewer and date. Mark each feature planned, implemented, tested or production-ready only when demonstrated.

**Proposed measurements.** Revisit with the owners before acceptance. At the historical planning load of 100 concurrent users and 1,000 proposals per month, measure office-network p95 for core pages excluding large downloads and committed SSE changes to screen, each under 3 seconds. Target metadata-only intake p95 under 5 seconds. Benchmark local OCR on 100 redacted representative documents (50 digital PDFs, 30 scans and 20 JPGs) including 20 bilingual or complex examples. Report correctly extracted labeled fields divided by total labeled fields by type, proposed target at least 95%, plus false positives, latency, GPU usage and human review time.

**Operations.** Separate development, staging and production. Use private encrypted storage, TLS, session and CSRF controls, rate limits, secrets management and redacted logs. Isolate rendering and AI tools from write paths. Monitor assembly failures, pending approvals, ACK age, queue retries, backup freshness and AI availability. Back up both VMs nightly to independent PBS, retain offsite copies, archive PostgreSQL WAL continuously with base backups and run monthly timed restores. Recover evidence as well as rows. Before replaying outbox events after restore, reconcile source event IDs with the receiver. Never remove persistent volumes during upgrade or rollback.

## 7. Decision register

These entries remain open. Owner roles are proposed. Record the named approver, date, selected policy, effective version and evidence for each before the indicated dependency. Use synthetic fixtures for independent work.

| ID | Owner role | Decision or evidence needed | Required before |
|---|---|---|---|
| D1 | Source owner and IT | Redacted multi-revision samples, upstream chain, retrieval, authentication, source lock, signed callback, ACK and reconciliation contract | Real source adapter |
| D2 | Secretary lead and product owner | Manual proof checklist, file and page limits, missing Manager handling, correction flow and whether a second Secretary must verify a Secretary upload | Live manual intake |
| D3 | Secretary lead and Director delegate | Working hours, holidays, AUTOMATIC timing, reminder and Hold/resume semantics, SLA exclusions | Scheduling beyond test fixtures |
| D4 | Director delegate and Legal | Paper recorder authority, managed accounts, signature assurance, revoked outcomes, annotation disclosure, QR scope and retention | Real decisions or evidence |
| D5 | IT security | Entra registration, tenant policy, federation capability, MFA, role mapping, recovery and key rotation | Enterprise sign-in |
| D6 | Data owners and security | Classification, approved views, query limits, web allowlist, provider terms and retention. Preserve external-off default | Connected AI tools |
| D7 | Operations and source owner | Notification ownership, BOTH deduplication, opt-in, templates, quiet hours and retry policy | Outbound messages |
| D8 | Infrastructure and sponsor | Capacity, three RFQs, GPU benchmark, funding, backup sizing and proposed RPO ≤15 minutes and RTO ≤4 hours | Procurement and recovery acceptance |
| D9 | Sponsor and product owner | Named owners, pilot users, schedule, acceptance thresholds and signed scope. Obtain Secretary, Director delegate, source, IT/security and audit sign-off | Pilot authorization |

## 8. Repository and change control

Keep the application and API in `app/`, domain and adapters in `lib/`, migrations in `db/migrations/`, automated tests in `tests/`, deployment files in `deploy/`, API contracts, decisions and runbooks in `docs/`, and checks in `.github/workflows/`. The deploy directory remains planned. G1 uses the root compose.yaml for the development database.

Use feature branches and review against main. Update both master documents, the Word mirror and traceability together for changed requirements. Include affected OpenAPI, migrations, automated tests, security impact and rollback notes. Keep real samples, keys, tenant identifiers and approvals with personal data outside the public repository. Tag complete integrated releases with source, migrations, test instructions, example configuration and deployment documentation. Preserve history in Git.
