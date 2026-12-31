# DAT Master PRD v7.3

**Director Approval Tracker**
29 December 2026

**Development baseline.** Sections 1–4 define the product, Section 5 maps the workflow, Section 6 governs delivery and Section 7 defines acceptance. Pilot authorization remains pending.

## 1. Pilot outcomes and scope

DAT routes proposals to the President Director after upstream approvals. A Secretary checks the complete document, a Director decides, and DAT releases the result under the applicable policy. A PIC or Manager can track the right revision. An auditor can trace who acted, what they saw and when the result became available.

- **Two entry channels are required for the pilot.** CORE is the designated head-office application. Its team needs to provide Send to Secretary and the supporting API. Manual intake supports PDF, JPG and PNG. Both use the same review, revision history, decision and release rules.
- **Either channel can use either decision method.** Electronic review and recording a returned paper decision are distinct from how a proposal entered DAT. Uploading a proposal and attaching a signed scan serve different purposes.
- **Success means** zero duplicate decisions or releases in concurrency tests, zero unauthorized disclosures in scope tests and a complete evidence trail for every approved revision. Operations must reconcile proposal and revision counts separately.
- **Later scope** includes certified PDF signing, a drag-and-drop dashboard builder and onboarding additional source systems. DAT does not replace upstream approvals or authorize decisions through chat, notification replies or signature images.

## 2. Product requirements

### 2.1 Intake and revision identity

- Authenticate the sending application and accept only a completed upstream chain with the final Director step pending. Lock parallel final actions in the source. Retry a lost intake response safely.
- One permanent DAT proposal ID groups all revisions. Source records 9, 35 and 48 become rows 1, 1.1 and 1.2. Validate the root, immediate predecessor and sequence. A new title or matching file hash alone never establishes identity.
- Preserve the original HTML, files, manifest and approval chain for each revision. Convert the main document and ordered PDF, JPG or PNG attachments into one versioned PDF. Flag missing, unsafe, unreadable or reordered content. Block forwarding until the Secretary confirms completeness and order.

### 2.2 Secretary review

- Record receipt, first open, print and forwarding separately using server time. Keep printing optional for electronic review. Open and print the exact assembled revision. Link back to an authenticated source view where available.
- Before forwarding, run OCR, compare changes with the previous revision and check requested corrections. Cache results against the revision and book hash. Show evidence for changes to amounts, dates and clauses. A first submission has no comparison.
- A Secretary can add colored highlights with a mouse, edit, recolor or delete AI suggestions and write notes. Retain the original suggestion and every human change in the audit history. Never overwrite source content.
- Both Secretary and Director can ask proposal-specific questions or request a highlight. Locate the exact page and text, preview the selection and require confirmation to apply it. Ambiguous matches require clarification.

### 2.3 Director decision and annotations

- Keep pen, stylus, touch and mouse annotation available on the iPad and desktop. Drawing, highlighting, crossing out, writing, signing, saving, autosaving, going Back or closing the viewer leaves the decision unchanged. Show unsaved changes on failure.
- A personal Director account explicitly confirms **Approve**, **Reject** or **Request Revision** for the displayed revision. The Director may leave the reason blank. Commit exactly one decision per revision. A competing decision returns HTTP 409. Alert the Secretary only after commit.
- A separately authorized recorder can record a returned paper decision. Show the real operator and method in history. Label a managed Director account explicitly. Never attribute its use to a personal Director click. A signed scan is optional by default. Record whether evidence was attached.

### 2.4 Release and communication

- A decision and its release are separate events. For Approved, support MANUAL, AUTOMATIC and HYBRID. HYBRID defaults to one reminder after **4 working hours** and automatic release after **24 calendar hours** unless held or already released. Admins configure mode, durations and enablement. No escalation is required.
- Hold blocks automatic release only. Manual release remains available and the original reminder and release deadlines stand. Show **Approved but Not Released** on the Director dashboard. Guard against concurrent clicks and scheduler retries.
- **Reject and Request Revision always require manual release by a Secretary with a nonblank reason.** Never queue automatic release for these outcomes.
- For integrated proposals, send the signed decision callback only after release. Notify external recipients only after the source acknowledges it. For integrated cases support DAT_ONLY, SOURCE_ONLY, BOTH and DISABLED. Prefer SOURCE_ONLY when supported. Keep internal Secretary alerts. Default recipients are the level 1 PIC and level 2 Manager.

### 2.5 Evidence-first AI

- Commission local AI before production. If preprocessing fails at runtime, display **AI UNAVAILABLE** and allow human review of a complete, verified book. An incomplete book still blocks forwarding and decision. AI has no authority to decide, release or alter originals.
- Withhold unsupported factual claims. Cite the document, revision, page, quoted text and comparison version. Validate each citation against the authorized snapshot. Show insufficient evidence when confidence or page matching fails.
- Database answers require a scoped, read-only query against approved views, row limits, dataset, period, execution time and relevant values. A measured drop in turnover alone cannot establish its cause.
- Market prices require an approved web connector, actual URL, access time, matching specifications and price. Withhold unverified prices. Log retrieval IDs, model, user, revision and evidence without secrets.
- Admins configure provider, model, endpoint, timeout and fallback order. Keep keys in a vault and audit transfers. External providers start disabled. Public data may use an approved provider, Internal requires explicit admin permission, and Confidential or Restricted stays local by default. Never silently send sensitive content to an external fallback.

### 2.6 Authentication and access

One employee can use up to three sign-in methods for the same DAT account. Support a DAT username and password, Microsoft 365 through Entra ID and CORE through an approved identity provider. Keep one employee record, grant set and audit history across all methods. Disabling the employee blocks all three. Disabling one provider stops only that sign-in path and its sessions. Confirm whether CORE already delegates sign-in to Entra before designing a separate login flow.

- **Local accounts** use admin provisioning, activation and reset, Argon2id password hashes, MFA policy, lockout and session revocation.
- **Source sync** imports profiles, department and hierarchy. Activate a DAT credential or use verified federation. Never import passwords or password hashes.
- **Microsoft Entra ID** supports OIDC when configured. Validate the tenant and bind issuer and subject. Allow independent provider controls while preserving administrator recovery.
- Link identities to one DAT user only after verification. Matching email or name alone is insufficient. Enforce the same server-side role, department, ownership and explicit deny rules across methods. Source roles cannot grant Director or DAT administrator rights.

### 2.7 Interface and operations

Keep the current installation on localhost. The domain, LAN policy and remote access decision are open. The company VPN is a candidate for future remote access. Test Director review on an iPad, laptop and phone after IT approves a reachable test environment.

- Use responsive Next.js, Tailwind CSS and shadcn/ui. Offer Corporate, Midnight, Ocean, Emerald, Violet and Minimal themes, Light/Dark/System, accent, font, sidebar, density and motion preferences. Persist preferences and honor admin locks, keyboard access, contrast and reduced motion.
- Show live, scoped dashboards via server-sent events (SSE), animated KPIs, SLA tabs and a sortable monitoring grid with expandable revision rows and in-row actions. Preserve parent grouping when sorting. Collapse actions into the row menu on small screens.
- Use PostgreSQL and Docker on Ubuntu VMs under Proxmox, a separate GPU AI host, independent Proxmox Backup Server, WAL archiving, point-in-time recovery and restore drills.

### 2.8 Manual proposals without a source system

- **An authorized PIC or Secretary uploads.** Record the operator separately from the responsible PIC. Identify the Manager, department, proposal number, title, type, main document, ordered attachments and evidence of prior approvals. Check the operator's scope and the PIC–Manager assignment on the server.
- Keep incomplete submissions private as drafts. On submit, validate format, actual file type, limits and malware status. Quarantine failures and explain what must be corrected. Block forwarding if the reporting line is unresolved. Repeating a submission must return the same proposal and revision.
- **A Secretary verifies.** The same Secretary may upload and verify. Require separate confirmation and audit entries for upload and verification of ownership, prior approvals and completeness. Show missing evidence as unverified. Request corrections without inventing a Director decision. Retain superseded evidence and recheck the corrected version.
- **Release inside DAT to the PIC and Manager.** Publish the authorized result and any required reason to both recipients. No source callback or source acknowledgment applies. Use DAT_ONLY or DISABLED for optional notifications. Neither removes result access. A delivery failure must remain visible for retry.
- After completion of a rejection or revision request, an authorized uploader can resubmit under the same DAT ID. Require a change note, fresh prior approvals and renewed verification. Preserve earlier files, decisions and timestamps.

### 2.9 Evidence and visibility

- Before release, restrict draft annotations and decisions to authorized reviewers. Tracking views, APIs, streams, exports and verification links must respect the same boundary. A source must never learn a pending outcome by polling.
- Bind the decision to the reviewed book hash and revision. For approval, stamp the final PDF with approval ID, proposal ID, revision, server time, method and an opaque verification QR. Compute the final SHA-256 after stamping. Keep originals, reviewed book and final artifact separately. A failed stamp blocks release and retries against the existing decision.
- Verify status and revocation under scoped access. Compare uploaded PDF bytes with the registered hash. A copied QR alone cannot establish document integrity. Record corrections and authorized revocations as new events. Retain the original decision and evidence.
- Store private files encrypted, segregate secrets, protect retrieval destinations and record append-only audit events with actor, role, method, revision, policy and UTC time. Display process dates in Asia/Jakarta. User actions and automated transitions receive separate actor and time records.

### 2.10 Role boundaries

The PIC sees assigned work, the Manager sees authorized reports and the Secretary sees the assigned department inbox. Department leadership and auditors have read-only access within their grants. A Director decides but gains no implicit release grant. An administrator manages access and policy without inherent decision authority. Apply current access rules on every request, including downloads, exports, streams and AI queries.

## 3. Acceptance and release gates

### 3.1 What the pilot must prove

- **Intake.** Demonstrate both channels, including a Secretary uploading on behalf of a PIC, an unsafe upload, missing prior approval, a duplicate request and an invalid revision chain. Demonstrate rows 1, 1.1 and 1.2 under one parent.
- **Decision.** Test paper and personal electronic decisions for both channels. A draft, signature or canceled confirmation produces no decision. Race conflicting confirmations and verify one committed outcome and one audit trail.
- **Release.** Race the scheduler and Secretary. Check Hold, the working calendar, signed callback retries and a lost acknowledgment. Verify exactly one logical result. No early disclosure is allowed. Manual completion must succeed with the source connector disconnected.
- **Authorization and AI.** Test all identity methods, revocation, provider recovery, cross-department denial and evidence validation. Run AT-58 through AT-79 in Section 7. Test a complete book during an AI outage and an incomplete book when AI is healthy.
- **Operations.** Reconcile dashboard counts, test accessible themes and iPad input, demonstrate recovery of matching evidence and database records, and provide training and rollback instructions. Resolve critical and high defects before go-live.

### 3.2 Readiness and evidence

Use Sections 6 and 7 for gate evidence. DAT_MASTER_DEVELOPMENT.md tracks implementation and technical contracts. A test plan alone cannot satisfy a gate. Collect test results, commit ID, environment and reviewer approval. Require source sandbox acceptance, local AI commissioning, security review, user acceptance and a timed restore drill before production.

**Server pilot, 29 December 2026.** The private server runs synthetic G1–G5 workflows. The deployment record and recovery procedure are in docs/SERVER.md. Review the proposed production agreement in docs/PRODUCTION.md, deploy/production.example.json and docs/production.openapi.yaml against D1–D9. These drafts do not authorize real data, external delivery or cutover.

### 3.3 Reporting definitions

Use half-open reporting periods in Asia/Jakarta and preserve UTC event times. Count distinct proposals and separate revision events by Secretary receipt, forwarding and decision date. Report approval-to-release and release-to-ACK lag separately. Hold is an overlapping interval. Do not count it twice or extend automatic deadlines. SLA equals eligible completed cycles within target divided by all eligible completed cycles. Display N/A for zero denominators, including percentage change.

## 4. Document control and implementation boundaries

DAT_MASTER_PRD.md is the authoritative product baseline. DAT_MASTER_PRD.docx contains the same active text, tables and diagrams. Publish both with the development plan in one change. Historical v6.2 files in docs/archive have no operational authority. If artifacts differ, resolve the discrepancy before using the affected rule.

G1 proves synthetic intake and Secretary verification. Its original fixture accepts revision zero and generated sample files. It does not provide a production scanner, source integration, Director actions or release. G2 adds verified books and identity work. Use DAT_MASTER_DEVELOPMENT.md for actual progress. No gate authorizes production by itself.

## 5. Workflow and recovery

### 5.1 From submission to Director review

![Figure 1. Intake, correction and forwarding](docs/flows/intake.png)

**Figure 1.** Follow either channel through validation. Refusal creates no accepted revision. A retry after a lost response returns the original IDs. The Secretary records receipt separately from the system accepting the submission.

A correction before forwarding preserves the old snapshot and stays in the same decision cycle. Recheck the replacement, reset verification and invalidate derived content. Reuse the release process in Figures 2 and 3 only after a Director decision. Once forwarded, lock the reviewed bytes.

### 5.2 Decision and release eligibility

![Figure 2. Decision, approval evidence and release checks](docs/flows/decision.png)

**Figure 2.** Exactly one decision wins for each revision. Signing and autosave only update a draft. A paper recorder needs a separate grant. Alert the Secretary after commit. An unreleased outcome remains private to the review team.

| Outcome or mode | Secretary action | Automatic behavior |
|---|---|---|
| Approved, MANUAL | Release after stamp and hash | Never release automatically |
| Approved, AUTOMATIC | May release manually, including during Hold | Release when the configured delay has elapsed and evidence is ready, unless held |
| Approved, HYBRID | May release early or during Hold | Default reminder at 4 working hours, release at 24 elapsed hours if eligible |
| Reject or Request Revision | Enter reason and confirm manual release | Never schedule automatic release |

**Hold affects automatic release only.** Start both clocks at the decision commit using the saved policy and working calendar. Keep the original reminder and release deadlines. Do not suspend the working calendar. If the deadline passes during Hold, check eligibility on the next scheduler pass after Hold is lifted. Never issue a catch-up release after a manual release. Recheck the lock, actor, policy, artifact and previous release in the same transaction.

**Clock test.** With a 09:00–17:00 Monday–Friday test calendar, a Friday 16:00 WIB approval is due Saturday 16:00. If held until Monday 13:00, the reminder still falls on Monday 12:00. A manual Saturday release cancels the reminder and any later automatic attempt.

### 5.3 Publication, acknowledgment and resubmission

![Figure 3. Release by channel, retries and revision eligibility](docs/flows/delivery.png)

**Figure 3.** A manual intake channel and a manual release action are independent. A manual release for an integrated proposal still requires the signed callback and source acknowledgment (ACK). An automatically released manual proposal still publishes inside DAT.

- **Integrated.** Persist one release and one outgoing event. Require a durable ACK bound to the same event ID and revision before recipient visibility or external notification. Retry timeouts with the original ID. Reject invalid ACKs. Route exhausted retries to reconciliation.
- **Manual.** Resolve both recipients first. If either is unresolved, keep release pending. Commit release, PIC and Manager access, and completion together. Never create a callback or wait for ACK.
- **After completion.** Delivery failures retry separately. A completed rejection or revision request permits a new revision after fresh approvals and a change note. Keep parent ID and channel. Records 9 → 35 → 48 must render as 1 → 1.1 → 1.2. Start again at Figure 1. An approval closes that cycle.
- **Revocation.** Use a privileged compensating event, preserve all evidence and reconcile the source and recipients. No silent reopening or second decision.

## 6. Project management

### 6.1 Charter, work breakdown and dependencies

The sponsor owns the pilot outcome. The product owner defines scope and acceptance. The project manager coordinates the head-office source team, DAT engineering, operations, security and business reviewers. The pilot replaces disconnected final-approval tracking and retains the source application's upstream authority.

| Gate | Work packages and dependency | Exit evidence |
|---|---|---|
| G1 Foundation | 01A–01E. Isolated app, PostgreSQL, two intake paths, roles and Secretary inbox | Clean installation, permission tests and one receipt per retry on each channel |
| G2 Verified intake | After G1. 02A book assembly, 02B verification, 02C source contract, 02D identity and 02E acceptance | Frozen manifest, review walkthrough, real scanner validation, approved sandbox and provider tests |
| G3 Decision | After verified books and identity controls. AI review, personal Director and paper recorder, stamp and QR | Evidence and outage tests, one decision in a race, original and final artifact verification |
| G4 Release | After G3. Timers, Hold, manual publication, callbacks, messaging and resubmission | Clock fixtures, concurrent release, lost ACK, manual completion and both revision chains |
| G5 Acceptance | After G4. Analytics, themes, AI commissioning, security, restore and UAT | Every P0 scenario passes, critical and high issues closed, signed cutover and recovery plans |

**Parallel work.** Obtain representative source material, identity registrations, model benchmarks, equipment quotations and Legal input while the synthetic paths progress. Contract tests with fixtures can run before owner approval. They cannot demonstrate external readiness.

**Schedule.** Use weekly delivery reviews and a sponsor review every two weeks. Record baseline, forecast, variance, blocker, accountable owner and next decision for each gate. Re-estimate after G2 discovery. The historical 30 June 2027 target is provisional. Only a sponsor-approved schedule can commit a date.

### 6.2 Accountability and budget control

R performs the work, A accepts the outcome, C advises, and I receives the update. Each workstream has one accountable role. Obtain the named assignments in D9 before pilot authorization.

| Workstream | R | A | C | I |
|---|---|---|---|---|
| Scope and schedule | Project manager | Sponsor | Product owner, Finance | All leads |
| Intake and review | DAT engineering | Product owner | Secretary, PIC, Manager | Audit |
| Source and ACK | Integration team | Source owner | Security, DAT engineering | Operations |
| Identity and policy | IT team | Security lead | Data owners, Legal | Audit |
| Paper and electronic decisions | Secretary lead | Director delegate | Legal, Audit | Product owner |
| AI commissioning | AI team | Data owner | Security, Secretary | Sponsor |
| Testing and UAT | QA and key users | Product owner | Director delegate, Security | Project manager |
| Cutover and recovery | Operations | IT lead | QA, Security | Sponsor |
| Go-live authorization | Project manager | Sponsor | Gate owners, Audit | Users |

**Budget.** Historical hardware planning ranges in IDR million are 100–180 for DAT, 100–220 for GPU AI, 45–85 for backup, 15–35 for power and network, and 12–30 for tablet and stylus. The subtotal is 272–550. With 15% contingency it is 312.8–632.5. Labor, taxes and recurring services are separate. Track quotes, commitments, actuals, forecast and variance independently. These estimates do not authorize purchases.

**Change control.** Record the request, affected FR and test IDs, scope, cost, dates, risk, owner and rollback. Sponsor approves baseline changes. Security and Legal review affected controls. Publish effective versions through one reviewed PR. Never silently change an active revision's policy.

### 6.3 Risk register and operating targets

| Risk and trigger | Response | Owner |
|---|---|---|
| Source IDs fork or payload changes on retry | Quarantine the conflict, lock the accepted chain and reconcile | Source owner |
| Missing, unsafe or reordered document | Block verification, recover the original and retest every page | Secretary lead |
| Cross-scope data or early disclosure | Suspend affected access, preserve logs, investigate and repeat permission tests | Security lead |
| Unsupported AI answer or prohibited transfer | Withhold output, disable affected connector and require human review | Data owner |
| Duplicate decision or early release | Stop the affected worker, reconcile state and audit, rerun race tests | Engineering lead |
| ACK backlog or provider outage | Retry the same event, monitor age and reconcile without a new release | Operations |
| GPU delays or spending exceeds forecast | Rebaseline with quotations and benchmarks. Keep commissioning mandatory | Project manager |
| Restore yields missing evidence | Stop cutover, restore matching artifacts, verify hashes and reconcile outbox | IT lead |

**Candidate performance targets.** At 100 concurrent users and a planning volume of 1,000 proposals per month, measure p95 below 3 seconds for core pages excluding large downloads, below 3 seconds from commit to visible dashboard update, and below 5 seconds for metadata-only intake. Confirm the load and thresholds in D9.

**AI benchmark.** Label 100 redacted documents comprising 50 digital PDFs, 30 scans and 20 JPGs. Include 20 bilingual or complex cases within those 100. Measure correct fields over labeled fields by type, false positives, resources, latency and review time. The proposed field accuracy threshold is 95%.

**Recovery.** Back up both VMs nightly to independent PBS. Retain offsite copies, PostgreSQL base backups and continuous WAL. Restore monthly to isolation, compare evidence hashes and prevent outbound replay until reconciliation. D8 covers the proposed RPO of 15 minutes and RTO of 4 hours.

### 6.4 Decision register

Open items require owner evidence before the listed dependency. Confirmed policy choices remain binding while other parts of a decision are open. Keep personal approvals and confidential material in controlled storage.

| ID | Owner role | Decision or evidence needed | Required before |
|---|---|---|---|
| D1 | Source owner and IT | Redacted multi-revision samples, upstream chain, retrieval, authentication, source lock, signed callback, ACK and reconciliation contract | Real source adapter |
| D2 | Secretary lead and product owner | Manual proof checklist, file and page limits, missing Manager handling and correction flow | Live manual intake |
| D3 | Secretary lead and Director delegate | Working hours, holidays, AUTOMATIC timing and SLA exclusions | Scheduling beyond test fixtures |
| D4 | Director delegate and Legal | Paper recorder authority, managed accounts, signature assurance, revoked outcomes, annotation disclosure, QR scope and retention | Real decisions or evidence |
| D5 | IT security | Entra registration, tenant policy, federation capability, MFA, role mapping, recovery and key rotation | Enterprise sign-in |
| D6 | Data owners and security | Classification, approved views, query limits, web allowlist, provider terms and retention. Preserve external-off default | Connected AI tools |
| D7 | Operations and source owner | Notification ownership, BOTH deduplication, opt-in, templates, quiet hours and retry policy | Outbound messages |
| D8 | Infrastructure and sponsor | Capacity, three RFQs, GPU benchmark, funding, backup sizing and proposed RPO ≤15 minutes and RTO ≤4 hours | Procurement and recovery acceptance |
| D9 | Sponsor and product owner | Named owners, pilot users, schedule, acceptance thresholds and signed scope. Obtain Secretary, Director delegate, source, IT/security and audit sign-off | Pilot authorization |

**Project inputs on 29 December 2026.** CORE runs on a separate server with limited browser access and no integration API yet. Its technology stack and approval chain remain unverified. The CORE owner must provide an approved interface. See docs/core/README.md for the IT request. Representative redacted proposals will follow. Continue local testing with synthetic records.

**Infrastructure and delivery.** Test CPU-based document processing here without the existing Ollama service. Commission the local AI agent on the planned dedicated GPU server before production. Request a company email sender from IT. Confirm transport, ownership and recipient policy before enabling it. WhatsApp has no gateway yet. Keep its delivery disabled and resolve FR-11 with the product owner before sign-off.

**Confirmed on 28 December 2026.** Both entry channels are required. The same Secretary may upload and verify with a separate confirmation and audit event. Hold blocks only automatic release. Both original deadlines remain unchanged. D2 and D3 retain only the remaining operational inputs.

### 6.5 User acceptance, cutover and support

**UAT coverage.** Test both channels × both decision methods × three outcomes for 12 core combinations. Repeat approval under all release modes, including Hold before and after due time. Add missing evidence, wrong scope, failed stamp, lost ACK, recipient reassignment, AI outage, copied QR and reconnect scenarios. Test both manual upload roles. Repeat Director review, annotations, draft recovery, cancellation and confirmation on an iPad, laptop and phone. Verify month-end reports against the same seeded events.

**Evidence.** Record case ID, environment, commit, account role, sanitized input, expected and actual result, timing, defect reference, retest, reviewer and date. Every P0 case and AT-58 through AT-79 must pass. Resolve all critical and high defects. Obtain acceptance from the Secretary, Director delegate, source owner, security, Audit and product owner before sponsor authorization.

| Stage | Required action | Stop condition |
|---|---|---|
| Before cutover | Approve scope, freeze configuration, capture restore point, rehearse rollback and train users | Missing approvals, failed restore, incomplete AI commissioning or unresolved critical or high defect |
| Controlled pilot | Enable approved users and source only. Reconcile proposal IDs, decisions, files, ACKs and recipient access | Any unauthorized access, duplicate outcome, hash mismatch or unreconciled state |
| Rollback | Stop new intake and outbound processing, preserve audit, restore compatible components, reconcile accepted work before resuming | Never replay deliveries blindly or destroy volumes |
| Hypercare | Operations reviews incidents, queue age and reconciliation daily. Transfer runbooks and support contacts | Exit only after owner acceptance, stable metrics and agreed defect disposition |

**Required handover.** Provide role-based instructions for upload, Secretary review, Director decisions, verification, recovery and support. Document escalation contacts for incidents. Release reminders themselves do not trigger a business escalation.


## 7. Acceptance matrix

These outcomes define acceptance. Record test results separately. P0 gates the pilot. P1 and P2 are later work. Run A01–A26 according to their gate, plus the individual AT cases below. Recheck all P0 outcomes at G5. The development plan records the subset already exercised.

### 7.1 Intake, identity and decisions

| Requirement | Priority and gate | Observable result |
|---|---|---|
| FR-01 Source registration | P0 G2 | A01. Source A cannot submit or fetch as B. Reject unregistered retrieval and callback targets |
| FR-02 Intake | P0 G1 | A02. Replay the same body concurrently. One receipt and identity. Changed payload under the same key returns 409 |
| FR-03 Manual intake | P0 G1, G2 | A03. PIC and Secretary each submit PDF, JPG and PNG. Wrong type, oversized, infected or missing approval evidence cannot reach Forward. Separate confirmation and audit allow the same Secretary to upload and verify |
| FR-04 Identity | P0 G2 | A04. Verify one account and consistent scope across DAT, Entra and CORE sign-in. Activate, reset, lock and revoke a local user. Verify Argon2id storage. Sync without passwords. Validate Entra issuer and subject, reject unverified email linking and preserve recovery when disabling providers |
| FR-05 Scope | P0 G1–G5 | A05. Change a department and revoke access during a live session. Deny stale API and file access. Retest chat in G3 and streams in G5. Source role sync grants no privileged role |
| FR-06 Secretary review | P0 G2 | A06. Check order and page count across HTML, scan and PDF. Fail one attachment and retry. An incomplete or superseded book cannot advance |
| FR-07 Electronic decision | P0 G3, G4 | A07. Race approve and reject. One decision, one alert, loser gets 409. Draft, signature and Back cause none. AT-63 through AT-66 |
| FR-08 Paper | P0 G3 | A08. Deny ordinary Secretary electronic approval. Verify authorized recorder and managed labels, optional scan status and a concurrent personal decision yielding only one outcome |

### 7.2 Evidence, messaging and AI

| Requirement | Priority and gate | Observable result |
|---|---|---|
| FR-09 Revisions | P0 G2, G4 | A09. Exercise 9 → 35 → 48 and a separate manual resubmission. Each chain retains one parent. Reject gaps, forks, active duplicate cycles and stale prior approvals |
| FR-10 Verification | P0 G3 | A10. Original stamped bytes match. A modified PDF with copied QR fails. Revocation changes status while preserving evidence. Failed stamping retries without a new decision |
| FR-11 Messaging | P0 G4 | A11. Exercise all integrated modes and manual DAT delivery. Retry a failed WhatsApp attempt without changing the decision. Verify opt-in, deduplication and Secretary alerts |
| FR-12 Policy | P0 G4 | A12. Change calendar, stamp, SLA and recipient settings. Check effective version, actor, before and after values. Older open cases retain their policy. Invariants cannot be disabled |
| FR-13 Analytics | P0 G5 | A13. In one WIB month receive the same proposal twice, request revision once and approve the next cycle once. Expect one distinct proposal, two receipts, two decisions and one approval. Check month boundary and zero denominator |
| FR-14 Callback | P0 G4 | A14. Reject invalid signature or mismatched ACK. Simulate lost ACK after durable processing. Retry the same ID, observe one source change and no early external notification |
| FR-15 Certified signing | P1 Later | A15. Require separate legal scope and provider verification before claiming certified signing |
| FR-16 Local AI | P0 G3, G5 | A16. Compare amounts and clauses in two revisions, verify page anchors and human edits, and simulate outage. Complete verified book can proceed with warning. AT-58 through AT-62 |

### 7.3 Interface, integration and release

| Requirement | Priority and gate | Observable result |
|---|---|---|
| FR-17 Live update | P0 G5 | A17. Disconnect and reconnect two scopes. Missed committed rows refresh once. No rolled-back or unauthorized result appears |
| FR-18 Themes | P0 G5 | A18. Exercise six themes, light, dark, system, contrast, keyboard, reduced motion, saved preferences and admin locks across sessions |
| FR-19 Dashboard builder | P2 Later | A19. Excluded from pilot. Define separate acceptance before scheduling |
| FR-20 Source controls | P0 G2, G4 | A20. Disable Send until prior approvals finish. Lock the source after submission. Released rejection or revision permits a new record. Approval displays verified reference |
| FR-21 Monitoring | P0 G5 | A21. Sort every data column, expand and collapse revision history, filter SLA and confirm child rows stay with the parent. Verify approved but unreleased count |
| FR-22 Row actions | P0 G3, G4 | A22. Check narrow-screen menu, canceled modal, double click and server timestamps. A Director may reject without a note. Secretary release with whitespace fails |
| FR-23 Release safety | P0 G4 | A23. Race manual click, scheduler and Hold. Hold at hour 6 keeps the hour 24 due time. Test manual release during Hold and overdue resume in every applicable mode. No auto-release on rejection or revision. AT-76 through AT-79 |
| FR-24 Manual completion | P0 G4 | A24. Disconnect source adapter. Exercise all outcomes for both upload roles. Only PIC and Manager within the intended recipient scope receive results, with one publication, no callback and no ACK wait |
| FR-25 AI evidence | P0 G3, G5 | A25. Wrong page, unsupported price, invented cause, cross-scope request and AI decision attempt all fail safely. No silent external transfer. AT-67 through AT-75 |
| FR-26 Operational readiness | P0 G5 | A26. Restore database and artifacts to an isolated target, reconcile hashes and pending events, contain outbound delivery and record measured recovery time and loss |

### 7.4 Additional release checks

| Test | Scenario | Required result |
|---|---|---|
| AT-58 | Secretary edits AI highlight | Human edit visible. Original AI result retained in audit |
| AT-59 | Secretary deletes AI highlight | Active layer hides it. Audit retains deletion |
| AT-60 | Secretary manual colored highlight | Saved with correct page and coordinates |
| AT-61 | AI chat highlight command | Preview exact target span before apply |
| AT-62 | Director AI chat | Document scoped, evidence citations and RBAC |
| AT-63 | Director Back after drawing | Draft saved, no approval or Secretary Approved alert |
| AT-64 | Director signs without Approve | Still Under Review |
| AT-65 | Director Reject without typing reason | Rejected Pending Release. Secretary supplies reason |
| AT-66 | Rejected without Secretary reason | Release blocked. Never auto-release |
| AT-67 | AI chat attempts approval action | Forbidden |
| AT-68 | AI factual answer without evidence | Abstains |
| AT-69 | Market price without live source | No invented price |
| AT-70 | Web research price | URL, access time, matching product specs |
| AT-71 | Database query | Approved read-only query, source/view and timestamp |
| AT-72 | Why turnover dropped | Numbers cited. Unsupported causal story withheld |
| AT-73 | Wrong page citation | Validation fails/flags uncertainty |
| AT-74 | Cross-department source request | Access denied |
| AT-75 | External provider outage | No fabricated response or source |
| AT-76 | Rejected pending release | Never auto-release |
| AT-77 | Revision Required pending release | Never auto-release |
| AT-78 | HYBRID due at 24h with valid evidence | Auto-release once if enabled and no Hold |
| AT-79 | Secretary Hold | Blocks automatic release only. Manual release stays possible and the deadline is unchanged |

### 7.5 UI/UX delta (K1–K4) and next phase implementation (31 December 2026)

Product decisions **K1–K4** confirmed by the project owner:

| ID | Decision |
|---|---|
| K1 | **Yes** — Secretary reviews attachment contents; Director sees an explicit hash-based **"file diganti"** notice (`UX-D06`, `UX-S06`, `AT-82`). |
| K2 | **Add `Apple` theme** as the default for `DIRECTOR` (users may still switch themes; admin locks/overrides take precedence). |
| K3 | **No** — Director decision reasons do not auto-fill release reasons; Secretary chooses whether to copy them manually. |
| K4 | **Compare against the immediate predecessor revision** (comparing other revisions remains optional). |

**Implemented in this baseline:**

- **Hash-based attachment change notice (`AT-82`)**: `lib/comparison.ts` (`attachmentChanges`), `lib/review.ts` (`attachmentDiff`), and `components/workspace.tsx` detect replaced attachments by SHA-256 hash even when filenames match.
- **`Apple` theme (`K2`)**: added to `lib/themes.ts` (11 themes total), set as default for `DIRECTOR` in `lib/appearance.ts`, captioned in `components/appearance.tsx`, and styled for Light/Dark with system fonts (`-apple-system, system-ui`) in `app/themes.css`.
- **Touch target & viewport checks**: annotation toolbar buttons enlarged to `44×44 px` (`2.75rem`) in `app/annotations.css`; `Apple` Light/Dark and `820 px` viewport added to `tests/interface.mjs`.
- **Existing baseline coverage**: side-by-side book comparison with divider, full annotation suite (pen, signature, highlighter, strike, rectangle, ellipse, formatted text, hex colors, undo/redo), `AI UNAVAILABLE` fallback, `Asia/Jakarta` server timestamps, HTTP `409` concurrency guards, `backdrop-filter` with `prefers-reduced-transparency` fallback, and Secretary queue stages including `Menunggu koreksi`.

**Next phase implementation (not yet completed):**

- **AT-89**: Physical iPad and Safari device testing (touch, stylus, dual-pane scrolling).
- **UX-D03 / UX-D04**: Optional adjustment of the responsive split breakpoint from `900 px` to `1100 px`.
- **UX-D05**: Strict filtering of comparison items to proposal-only pages (excluding attachment OCR lines).
- **UX-S03**: Single primary row action plus `•••` overflow menu on the Secretary monitoring table.
- **AT-86**: Dedicated automated test asserting revision rows stay grouped under their parent during column sorts.
- **D1–D9 / CORE live integration**: Pending IT/business approval and sandbox APIs as tracked in `docs/PRODUCTION.md` and `docs/core/README.md`.
