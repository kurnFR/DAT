# DAT Master PRD v7.2

**Director Approval Tracker**
28 December 2026

**Ready for development planning and stakeholder review.** The first build should prove that a proposal can enter DAT through either channel and reach the right Secretary exactly once. Production use requires the evidence in Section 3.

## 1. Pilot outcomes and scope

DAT routes proposals to the President Director after upstream approvals. A Secretary checks the complete document, a Director decides, and DAT releases the result under the applicable policy. A PIC or Manager can track the right revision. An auditor can trace who acted, what they saw and when the result became available.

- **Two entry channels are required for the pilot.** One head-office source application offers Send to Secretary. Manual intake accepts PDF, JPG and PNG from day one. Both use the same review, revision history, decision and release rules.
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
- A personal Director account explicitly confirms **Approve**, **Reject** or **Request Revision** for the displayed revision. The Director need not type a reason. Commit exactly one decision per revision. A competing decision returns HTTP 409. Alert the Secretary only after commit.
- A separately authorized recorder can record a returned paper decision. Show the real operator and method in history. Label a managed Director account explicitly. Never attribute its use to a personal Director click. A signed scan is optional by default. Record whether evidence was attached.

### 2.4 Release and communication

- A decision and its release are separate events. For Approved, support MANUAL, AUTOMATIC and HYBRID. HYBRID defaults to one reminder after **4 working hours** and automatic release after **24 calendar hours** unless held or already released. Admins configure mode, durations and enablement. No escalation is required.
- A Secretary can hold an approval without altering the decision. Show **Approved but Not Released** on the Director dashboard. Guard against concurrent clicks and scheduler retries.
- **Reject and Request Revision always require manual release by a Secretary with a nonblank reason.** Never queue automatic release for these outcomes.
- For integrated proposals, send the signed decision callback only after release. Notify external recipients only after the source acknowledges it. Support DAT_ONLY, SOURCE_ONLY, BOTH and DISABLED. Prefer SOURCE_ONLY when supported. Keep internal Secretary alerts. Default recipients are the level 1 PIC and level 2 Manager.

### 2.5 Evidence-first AI

- Commission local AI before production. If preprocessing fails at runtime, display **AI UNAVAILABLE** and allow human review of a complete, verified book. An incomplete book still blocks forwarding and decision. AI has no authority to decide, release or alter originals.
- Withhold unsupported factual claims. Cite the document, revision, page, quoted text and comparison version. Validate each citation against the authorized snapshot. Show insufficient evidence when confidence or page matching fails.
- Database answers require a scoped, read-only query against approved views, row limits, dataset, period, execution time and relevant values. A measured drop in turnover alone cannot establish its cause.
- Market prices require an approved web connector, actual URL, access time, matching specifications and price. Withhold unverified prices. Log retrieval IDs, model, user, revision and evidence without secrets.
- Admins configure provider, model, endpoint, timeout and fallback order. Keep keys in a vault and audit transfers. External providers start disabled. Public data may use an approved provider, Internal requires explicit admin permission, and Confidential or Restricted stays local by default. Never silently send sensitive content to an external fallback.

### 2.6 Authentication and access

- **Local accounts** use admin provisioning, activation and reset, Argon2id password hashes, MFA policy, lockout and session revocation.
- **Source sync** imports profiles, department and hierarchy. Activate a DAT credential or use verified federation. Never import passwords or password hashes.
- **Microsoft Entra ID** supports OIDC when configured. Validate the tenant and bind issuer and subject. Allow independent provider controls while preserving administrator recovery.
- Link identities to one DAT user only after verification. Matching email or name alone is insufficient. Enforce the same server-side role, department, ownership and explicit deny rules across methods. Source roles cannot grant Director or DAT administrator rights.

### 2.7 Interface and operations

- Use responsive Next.js, Tailwind CSS and shadcn/ui. Offer Corporate, Midnight, Ocean, Emerald, Violet and Minimal themes, Light/Dark/System, accent, font, sidebar, density and motion preferences. Persist preferences and honor admin locks, keyboard access, contrast and reduced motion.
- Show live, scoped dashboards via server-sent events (SSE), animated KPIs, SLA tabs and a sortable monitoring grid with expandable revision rows and in-row actions. Preserve parent grouping when sorting. Collapse actions into the row menu on small screens.
- Use PostgreSQL and Docker on Ubuntu VMs under Proxmox, a separate GPU AI host, independent Proxmox Backup Server, WAL archiving, point-in-time recovery and restore drills.

### 2.8 Manual proposals without a source system

- **An authorized PIC or Secretary uploads.** Record the operator separately from the responsible PIC. Identify the Manager, department, proposal number, title, type, main document, ordered attachments and evidence of prior approvals. Check the operator's scope and the PIC–Manager assignment on the server.
- Keep incomplete submissions private as drafts. On submit, validate format, actual file type, limits and malware status. Quarantine failures and explain what must be corrected. Block forwarding if the reporting line is unresolved. Repeating a submission must return the same proposal and revision.
- **A Secretary verifies.** Record a separate verification event for prior approvals, ownership and completeness even when a Secretary uploaded. Show missing evidence as unverified. Request corrections without inventing a Director decision. Retain superseded evidence and recheck the corrected version.
- **Release inside DAT to the PIC and Manager.** Publish the authorized result and any required reason to both recipients. No source callback or source acknowledgment applies. A notification preference cannot remove access to a released result. A delivery failure must remain visible for retry.
- After a released rejection or revision request, an authorized uploader can resubmit under the same DAT ID. Require a change note, fresh prior approvals and renewed verification. Preserve earlier files, decisions and timestamps.

### 2.9 Evidence and visibility

- Before release, restrict draft annotations and decisions to authorized reviewers. Tracking views, APIs, streams, exports and verification links must respect the same boundary. A source must never learn a pending outcome by polling.
- Bind the decision to the reviewed book hash and revision. For approval, stamp the final PDF with approval ID, proposal ID, revision, server time, method and an opaque verification QR. Compute the final SHA-256 after stamping. Keep originals, reviewed book and final artifact separately. A failed stamp blocks release and retries against the existing decision.
- Verify status and revocation under scoped access. Compare uploaded PDF bytes with the registered hash. A copied QR alone cannot establish document integrity. Record corrections and authorized revocations as new events. Retain the original decision and evidence.
- Store private files encrypted, segregate secrets, protect retrieval destinations and record append-only audit events with actor, role, method, revision, policy and UTC time. Display process dates in Asia/Jakarta. Only a confirmed action creates a process timestamp.

## 3. Acceptance and release gates

### 3.1 What the pilot must prove

- **Intake.** Demonstrate both channels, including a Secretary uploading on behalf of a PIC, an unsafe upload, missing prior approval, a duplicate request and an invalid revision chain. Demonstrate rows 1, 1.1 and 1.2 under one parent.
- **Decision.** Test paper and personal electronic decisions for both channels. A draft, signature or canceled confirmation produces no decision. Race conflicting confirmations and verify one committed outcome and one audit trail.
- **Release.** Race the scheduler and Secretary. Check Hold, the working calendar, signed callback retries and a lost acknowledgment. Verify exactly one logical result. No early disclosure is allowed. Manual completion must succeed with the source connector disconnected.
- **Authorization and AI.** Test all identity methods, revocation, provider recovery, cross-department denial and evidence validation. Retain AT-58 through AT-79 from archived Section 44.6. Test a complete book during an AI outage and an incomplete book when AI is healthy.
- **Operations.** Reconcile dashboard counts, test accessible themes and iPad input, demonstrate recovery of matching evidence and database records, and provide training and rollback instructions. Resolve critical and high defects before go-live.

### 3.2 Readiness and evidence

Use DAT_MASTER_DEVELOPMENT.md for the acceptance matrix, expected results, proposed engineering decisions and responsible roles. A test plan alone cannot satisfy a gate. Collect test results, commit ID, environment and reviewer approval. Require source sandbox acceptance, local AI commissioning, security review, user acceptance and a timed restore drill before production.

## 4. Document control and decisions

Sections 1–4 of DAT_MASTER_PRD.md govern the build. The Word edition mirrors these sections. Section 5 preserves the v6.2 archive for reference. Earlier examples that require a Director reason, send an outcome immediately on decision, make local AI optional at launch or require source-only printing are superseded.

Version 7.2 retains the v7.1 rules and confirms both pilot intake channels, manual upload roles, Secretary verification and in-DAT release to PIC and Manager. Stakeholder sign-off is pending. Record an owner and decision before enabling each dependent policy. Keep the PRD, Word edition, development plan and acceptance coverage together in Git.

The previous 30 June 2027 target and IDR 272–550 million hardware allowance before 15% contingency remain provisional. Labor, taxes and recurring costs are excluded. Rebaseline with vendor quotations, sample documents and measured capacity before commitments.

## 5. Historical requirements archive (v6.2 source)

> Historical reference only. Sections 1–4 above govern the pilot. The active test matrix is in [the development plan](DAT_MASTER_DEVELOPMENT.md). Archived numbering, examples, estimates and conflicting rules carry no independent authority.

Product Requirements Document

Director Approval Tracker (DAT) | Version 6.2 | 23 December 2026 | Status: Draft for stakeholder sign-off

Owner: Business sponsor / Product owner (TBD)  •  Deployment: New Proxmox VE DAT VM  •  Database: PostgreSQL

Version 6.2 consolidates all confirmed requirements through v5.1 and adds source-generated new IDs per revision, project charter, scope, WBS dates, costs, infrastructure/backup and mandatory Local AI selection. See Sections 31-41.


### 1. Executive summary

DAT is the central President Director approval gateway for source-authored proposals after prior approvals. It supports Secretary intake, physical or browser Director decisions, preprocessed Local AI comparison, Secretary/Director AI chat, pen annotation, Secretary release (manual, automatic or hybrid for approved cases), signed callbacks, QR evidence and configurable notifications. Original source files remain preserved. Two dedicated Proxmox hosts run one DAT Docker VM and one GPU Local AI Docker VM; an independent Proxmox Backup Server backs up both.


### 2. Objectives, outcomes and boundaries


### Business outcomes

Trace every proposal from first DAT submission through secretary receipt, print, Director decision, rejection and resubmission.

Eliminate duplicate entry by adding Send to DAT integration in source applications.

Measure secretary-controlled processing time separately from Director and department waiting time.

Enable auditors to validate approval records and verify the exact approved PDF against a stored hash.

Allow administrators to change business policies without code deployments, with versioning and audit.

Provide a live, modern dashboard experience that administrators and users can personalize.


### MVP success criteria (proposed acceptance targets)


- Metric | Acceptance target
- Intake reliability | No duplicate proposal on repeated identical submission; 100% intake events auditable
- Approval integrity | 100% final approvals linked to actor/method, immutable artifact and hash
- Security | Zero unauthorized approvals or cross-department document disclosures in acceptance tests
- Notification | Failures queued/retried; approval transaction unaffected
- Operational reporting | Reconciled monthly counts and SLA calculations for seeded test cases
- Live dashboard | Committed changes visible to authorized open dashboards without manual refresh
- Personalization | Theme and preference changes persist across sessions and devices
- Pilot | One source app and manual upload path complete end-to-end


### Out of scope for MVP

Replacing existing department approvals; automatic validation of scanned prior signatures; native mobile apps; legal-grade certified electronic signature unless separately procured; WhatsApp approval by replying to a message; unrestricted public document download; drag-and-drop dashboard builder (planned later release).


### 3. Personas and responsibilities


- Persona | Core responsibilities
- Submitter / department | Submit via source or manual upload, track, revise and resubmit
- Department head | Track own department submissions and receive notifications; prior approvals remain source-owned
- Secretary | Receive, verify, print, forward, record physical decisions with evidence, monitor KPIs
- President Director | Review and approve/reject electronically using personal account
- DAT administrator | Configure integrations, RBAC, workflows, SLA, templates, themes, document placement and retention
- Auditor | Read authorized evidence, scan QR, compare document hashes and inspect history


### 4. Workflow and state model

Canonical per-revision lifecycle: RECEIVED -> SECRETARY_REVIEW -> DOCUMENT_ASSEMBLING -> DOCUMENT_READY -> AI_PROCESSING -> AI_READY or AI_UNAVAILABLE -> FORWARDED_TO_DIRECTOR -> UNDER_DIRECTOR_REVIEW -> APPROVED_PENDING_RELEASE / REJECTED_PENDING_RELEASE / REVISION_REQUIRED_PENDING_RELEASE -> RELEASE_PENDING_SOURCE_ACK -> SOURCE_ACKNOWLEDGED -> COMPLETED. Secretary reviews and may HOLD approved release; rejection and revision require Secretary-supplied reason and MANUAL release only. Approved may auto-release after configurable 24 calendar hours unless HOLD; reminder after 4 working hours. Decision, release, source ACK and notification are separate auditable states.

One permanent DAT proposal ID; revisions increment only on accepted resubmissions.

Rejection/revision reason mandatory; source document revisions must be distinguishable.

Secretary receipt and print timestamps recorded per cycle; print is optional for digital-only processing.

Previous approvals are source-owned claims and must be authenticated or explicitly marked unverified for manual uploads.

Approval decisions and audit events append-only; corrections use compensating events, not overwrites.

Physical-recorded decisions must be visibly distinct from authenticated Director decisions.


### 5. Functional requirements and priorities


- ID | Requirement | Priority
- FR-01 | Register source systems with scoped machine credentials, callback and document retrieval policy | P0
- FR-02 | Send to DAT API with idempotency and revision mapping | P0
- FR-03 | Manual PDF/JPG/PNG upload with validation, malware scanning and prior-approval verification status | P0
- FR-04 | SSO via organizational IdP; synchronize external users, departments and roles | P0
- FR-05 | Separate external role mappings from local DAT assignments and deny policies | P0
- FR-06 | Secretary inbox, receive, verify, print, forward, notes and timestamps | P0
- FR-07 | Director browser Approve/Reject/Request Revision; Secretary supplies mandatory rejection/revision reason before manual release | P0
- FR-08 | Secretary records paper decision with optional scan, or Director MANAGED account with explicit audit label | P0
- FR-09 | Revision/resubmission on same DAT ID with full history | P0
- FR-10 | Final approved PDF, QR stamp, approval ID, SHA-256 hashes and verification portal | P0
- FR-11 | In-app notification and WhatsApp templates, delivery status and retries | P0
- FR-12 | Admin-configurable workflow, RBAC, KPI/SLA, calendar, notification and stamp placement | P0
- FR-13 | Secretary dashboard with month/YTD, MoM/YoY, duration and SLA breakdown | P0
- FR-14 | Signed callback after manual/eligible auto-release; external notification after source ACK | P0
- FR-15 | PDF cryptographic signing through protected key/provider | P1
- FR-16 | Mandatory OCR and Local AI document comparison, evidence highlights and revision verification | P0
- FR-17 | Live dashboard and inbox updates via Server-Sent Events (Section 25) | P0
- FR-18 | Theme management and user personalization (Section 26) | P0
- FR-19 | Drag-and-drop dashboard builder | P2
- FR-20 | Send to Secretary button and Source Integration Kit in each source application (Section 28) | P0
- FR-21 | Proposal monitoring grid with revision rows (1, 1.1, 1.2), drill down/up and sort on every header (Section 29) | P0
- FR-22 | All action buttons in the proposal row; timestamps recorded automatically on button click; note pop-up, mandatory for rejection (Section 29) | P0


### 6. Source-system integration contract


### Submission endpoint

POST /api/v1/integrations/proposals. Authenticate each source with OAuth2 client credentials or mutually authenticated TLS. Required fields: sourceSystemId, rootSourceRecordId, sourceRevision, title, departmentExternalId, submitterExternalId, sourceStatus, approvedPriorStages evidence reference, document retrieval reference or signed upload, callback reference. Validate payload with schema, allowlisted URLs and server-side authorization. Use unique (sourceSystemId, rootSourceRecordId, sourceRevision).


### User and role synchronization

POST /api/v1/integrations/users/sync and /roles/sync, plus scheduled reconciliation. Map immutable external identity IDs to Entra subject/tenant where available. Preserve local DAT role assignments separately; external sync cannot grant Director approval by itself. Deactivation must remove active access promptly. Conflict records require administrator review.


### Callback

Event types: proposal.received, proposal.revision_requested, proposal.rejected, proposal.approved, proposal.revoked. Payload includes eventId, DAT ID, source ID, revision, decision method, timestamp, approval reference, hash and verification URL. Sign with HMAC or asymmetric signature; include timestamp, idempotency ID and retry with backoff. Do not place secrets or unrestricted document URLs in payload.


### Document strategy

During review, link to authenticated source application and fetch exact version when necessary. On final decision, generate and retain immutable final PDF evidence within DAT. If source renders the stamp, it must validate DAT status and bind the stamp to the approved version. Manual image inputs are normalized to PDF before final stamping. If source becomes unavailable, preserve last authorized snapshot for audit.


### 7. Approval stamp, QR and audit verification

Each approved artifact displays an approval ID, DAT proposal ID, revision, timestamp, method label, and QR code. QR encodes an HTTPS verification URL containing an opaque random token. Never rely on QR presence alone as proof that the scanned page is unmodified.

Verification page shows record existence, current status, approver method, document identity and revocation history, subject to disclosure controls.

Auditor uploads the final PDF to compare SHA-256 against the registered final PDF hash; mismatch means content integrity not established.

For paper scans, show the registered approved PDF or its metadata for visual comparison; a QR scan alone cannot authenticate every printed page.

Retain original/source snapshot hash and final stamped artifact hash; stamp before final hash calculation.

Support approval revocation as a new audit event; never erase historical approvals.

Digital PDF signature is an optional higher-assurance phase and must be evaluated against Indonesian legal requirements separately.


### 8. Security, privacy and authorization

The source Director account is currently managed by the secretary. DAT supports secretary SSO and managed Director account modes; a shared account cannot prove which person clicked. Record approval method and account mode accurately; secretary SSO is preferred for physical-decision recording.

RBAC evaluates tenant, department scope, document ownership, role grants and explicit denies on every server-side request.

SSO sessions, MFA policy, machine credentials, rate limiting, CSRF protection and secure cookies are required.

Documents stored in private encrypted volumes; no public file paths; validate MIME and file signatures; malware scan uploads.

Protect against SSRF when retrieving documents from other VMs using allowlists and private-network egress rules.

Store secrets outside source control, rotate integration credentials, redact sensitive data from logs.

Audit logs append-only with access controls, backup retention and tamper-evidence; separate operational logs from evidence.

WhatsApp messages contain minimal metadata and an authenticated DAT link, not confidential attachments.

Live event streams are authorized per user and scope; events never carry data the subscriber cannot already view.


### 9. Dynamic administration and policy versioning

Admin screens: Organization; Users and External Identity Mapping; Roles/Permissions; Source Integrations; Workflow Versions; SLA/KPI; Working Calendar; Notification Templates/Recipients; Stamp Templates/Coordinates; Themes and Branding; Retention; Audit and Verification. Changes require validation, effective date, actor, before/after values, and approval for sensitive settings. Historical cases retain their effective policy version. Hard-coded security invariants remain non-configurable.


### 10. KPI and analytics specification


- Metric | Definition / reporting rule
- Received | Distinct DAT proposals received in selected period; use secretary receipt timestamp
- Processed | Distinct proposals forwarded to Director during selected period
- Approved | Decisions approved during selected period; report proposal count and cycle count separately
- Rejected / revision | Count decision events and distinct affected proposals separately
- End-to-end time | First DAT submission to final approval, including all revisions
- Secretary-controlled time | Sum of secretary-owned state intervals across cycles
- Director time | Sum of Director review intervals across cycles
- Department revision time | Time between revision request and resubmission
- SLA compliance | Eligible completed cases within configured target / eligible completed cases
- MoM / YoY | (Current - comparator) / comparator; N/A when comparator is zero

Time calculations store UTC timestamps, report in Asia/Jakarta, and use admin-defined business hours, weekends and holiday calendars. Include paused states and escalation policy. Filter by month, YTD, department, source system, method, status and owner. Use immutable event timestamps and effective policy versions.


### 11. Notifications

Use in-app notifications and Meta WhatsApp Business Platform Cloud API. Triggers: intake, secretary action, forwarded, approved, rejected, revision required, SLA warning/breach, integration failure. Administrator configures opt-in recipients, approved utility templates, quiet hours, retries and escalation. Store delivery IDs and webhook receipts; send asynchronously through transactional outbox and worker. WhatsApp outages must not block state changes. Cost policy: routine activity uses free in-app notifications; WhatsApp is reserved for administrator-selected important events (Section 27).


### 12. Technical architecture and deployment

Proxmox Host 1: one Ubuntu DAT VM with Docker Compose frontend, API, PostgreSQL persistent volume, Redis, integration, notification, reverse proxy and monitoring. Proxmox Host 2: one GPU-passthrough Ubuntu AI VM with Docker inference, OCR, parsing and comparison. Independent Proxmox Backup Server protects both VMs; PostgreSQL base backups, continuous WAL archiving and PITR are mandatory. TLS, SSO, RBAC, audit, signed callbacks and SSE required.


### Nonfunctional targets (proposed)


- Dimension | Initial target
- Availability | 99.5% during business hours, subject to VM redundancy decision
- UI performance | P95 core pages under 3 seconds on office network excluding large document downloads
- Live update latency | P95 under 3 seconds from committed change to visible update on open dashboards
- Animation | Smooth on standard office hardware; respects reduced-motion settings
- Intake | P95 acknowledgment under 5 seconds for metadata-only request; async file processing
- Recovery | Proposed RPO <=15 min / RTO <=4 hours, subject to approval
- Audit | 100% state-changing operations actor-stamped and timestamped
- Accessibility | Keyboard-operable key workflows and readable contrast in every theme
- Capacity | Pilot sizing assumption: up to 100 concurrent users and 1,000 proposals/month; load-test before commitment


### 13. Data model outline

User, Department, SourceSystem, ExternalIdentity, ExternalRoleAssignment, LocalRoleAssignment, Role, Permission, RolePermission, Proposal, ProposalRevision, SourceDocumentReference, DocumentArtifact, Attachment, WorkflowDefinition, WorkflowVersion, WorkflowEvent, ApprovalDecision, ApprovalEvidence, ApprovalStamp, VerificationToken, VerificationAudit, SLAConfiguration, SLAInstance, KPIConfiguration, WorkingCalendar, NotificationRule, NotificationOutbox, NotificationDelivery, IntegrationEvent, CallbackDelivery, ConfigurationAudit, Theme, ThemeVersion, ThemeSettings, UserPreferences, DashboardLayout, DashboardWidgetPreference, LiveEvent, ActionNote, TimestampCorrection, GridViewPreference. Foreign keys and unique constraints must enforce source idempotency and revision integrity.


### 14. Acceptance test scenarios

Source sends identical request twice: exactly one proposal, same response identity.

External role sync changes department: local DAT role preserved but scope and explicit deny enforced.

Secretary attempts Director electronic approval: denied; secretary records physical approval only with evidence and authorization.

Director rejects without reason: denied; corrected resubmission retains DAT ID and increments revision once.

Approval on source HTML renders in configured Director placeholder and final PDF matches approved version.

QR copied to unrelated PDF: record may resolve, but uploaded PDF hash fails match.

Original approved PDF modified: integrity check fails; revoked approval visibly flagged.

Source callback fails: queued and retried without duplicate approval.

WhatsApp API fails: proposal transition remains committed; notification visible as pending/failed.

Admin changes SLA: existing case uses previous policy version; new case uses effective new version.

Department user requests another department document: 403 and security audit.

VM restore drill: database and evidence remain mutually consistent.

Live and theme scenarios: see Sections 25.5 and 26.7. Source button and grid scenarios: see Sections 28.8 and 29.9.


### 15. Delivery roadmap and dependencies


- Phase | Deliverables | Indicative duration
- 0 - Discovery & design | One source app contract, sample HTML/PDF, identity mapping, physical-approval policy, stamp placement, wireframe sign-off, theme tokens, Integration Kit handover to source developers | 1-2 weeks
- 1 - Foundation | Ubuntu containers, database, SSO, RBAC, admin core, audit, design system and theme engine | 2 weeks
- 2 - Intake | API and manual upload, Send to Secretary button in pilot source app, monitoring grid with revision rows, source document preview | 2 weeks
- 3 - Decisions | In-row actions, note pop-ups, electronic and physical approvals, rejection, revision, callbacks | 2 weeks
- 4 - Evidence | QR stamp, final PDF snapshot, hash verification and audit portal | 1-2 weeks
- 5 - Operations | WhatsApp, live SSE dashboard, animated KPIs, SLA, personalization | 2-3 weeks
- 6 - Hardening | Security review, accessibility and theme contrast checks, UAT, restore test, pilot deployment | 1-2 weeks

Planning estimate: 12-15 weeks for a small delivery team with timely source-system support; refine after technical discovery. Source-application changes (Section 28) run in parallel by each source team and are a critical dependency. Dependencies include Entra tenant configuration, source app developer availability, WhatsApp Business onboarding/templates, TLS domain, VM capacity, and document samples.


### 16. Risks and mitigations


- Risk | Severity | Mitigation
- Secretary uses Director account | Critical | Director MANAGED mode permitted for legacy, with clear shared-account audit attribution; Secretary SSO preferred
- QR stamp copy/paste | High | Hash compare final PDF and show verification scope clearly
- Source link changes after approval | High | Archive immutable final PDF with content hash
- Source identity/role conflicts | High | Immutable IDs, scoped mappings, reconciliation and deny precedence
- Compromised source API | High | Per-source credentials, allowlists, idempotency, signed callbacks
- Single Ubuntu VM failure | High | Off-VM backups, restore drills and recovery plan
- Sensitive WhatsApp disclosures | Medium | Minimal notification data and secure DAT links
- Misconfigured SLA/RBAC | High | Validation, preview, versioning, approval and rollback
- Live stream leaks restricted data | High | Per-subscriber authorization and scope-filtered events
- Custom theme hides critical UI | Medium | Contrast validation, locked semantic colors for decisions and warnings
- Excessive animation hurts usability | Low | Subtle defaults, user Off setting, reduced-motion support
- Source teams delay button/API work | High | Integration Kit, sandbox, sample payloads, manual upload fallback, pilot one app first
- Source document edited after sending | High | Source locks content after send; DAT stores hash per revision and flags mismatch


### 17. Open decisions and sign-off checklist


- Decision | Proposed default | Owner
- SSO identity provider | Microsoft Entra ID; confirm all source apps can map identities | IT / App owners
- Legacy physical approval authority | Secretary SSO or Director MANAGED mode; optional signed scan; managed audit label | Director / Legal
- Stamp placement | Source-owned HTML placeholder; admin coordinates for manual PDF | App owners
- Public vs internal QR verification | Internal/controlled metadata; external auditors via scoped access | Security / Audit
- Signature assurance | Hash + audit for MVP; certified signing later if needed | Legal / Compliance
- Data retention | Set by policy; no silent deletion of approval evidence | Legal / IT
- WhatsApp account and opt-in | Company-owned WABA with utility templates | Operations / IT
- VM sizing and backup targets | Pilot sizing and RPO/RTO to be confirmed | Infrastructure
- Source application pilot | Head-office proposal application with completed pre-Director approvals | Product owner
- Default company theme | DAT Corporate (light) with System mode honored | Product owner / Branding
- Strict action order in grid | Receive > Open/Review > Print (legacy) > Forward > Director decision > Secretary release (or eligible auto-release) | Secretary lead / Product owner

Sign-off required from: Business sponsor, Secretary lead, President Director delegate, IT/security, Source application owner, Audit/Compliance. This PRD is a planning baseline; unconfirmed defaults must not be treated as approved policy.


### 18. Reference documentation

Next.js Route Handlers: https://nextjs.org/docs/app/getting-started/route-handlers

Auth.js Microsoft Entra ID: https://authjs.dev/getting-started/providers/microsoft-entra-id

Meta WhatsApp Cloud API: https://developers.facebook.com/documentation/business-messaging/whatsapp/get-started.md/

Meta WhatsApp Templates: https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/overview.md/

pdf-lib: https://pdf-lib.js.org/

shadcn/ui: https://ui.shadcn.com/

Motion for React: https://motion.dev/

Recharts: https://recharts.org/

next-themes: https://github.com/pacocoursey/next-themes

TanStack Table (grid sorting, expandable rows): https://tanstack.com/table


### 19. End-to-end workflow flowchart and exception handling

Figure 1 is a historic concept, not the active workflow diagram. The complete approved/rejected/revision and release process is defined in Section 44; no source callback or external WhatsApp is sent until Secretary release or eligible approved auto-release.

Figure 1. DAT end-to-end intake, secretary processing, Director decision, approval evidence and resubmission loop. "Source App: Send to DAT API" corresponds to the Send to Secretary button (Section 28). Visual generated with Microsoft Copilot.


### Detailed process rules


- Step | Responsible | Exit condition / audit evidence
- 1. Intake | Source system / submitter | Authenticated API event or validated manual upload; deduplicated external ID
- 2. Receipt | Secretary | Received timestamp and verification of prior approval evidence
- 3. Processing | Secretary | Print timestamp if physical; notes and forwarded timestamp
- 4. Decision | Director or authorized physical recorder | Approve, reject or revision request; actor, method and mandatory reason as applicable
- 5A. Approval | DAT service | Freeze revision, stamp PDF, generate QR, store hashes and approval evidence
- 5B. Rejection | DAT + source user | Notify source, retain reason; revise and resubmit under same DAT ID
- 6. Completion | DAT + source app | Signed callback delivered or queued; audit record queryable; case terminal only when evidence committed


### Exceptions and recovery

Invalid prior approvals: secretary places case on HOLD_FOR_CLARIFICATION, with a reason and owner.

Document source unavailable: mark DOCUMENT_UNAVAILABLE; retry securely or request a snapshot.

Approval artifact generation fails: do not report APPROVED as finalized; retry idempotently and surface a processing alert.

Director declines: record REJECTED with reason; no approval QR stamp is issued.

Duplicate resubmission: return existing revision identity without incrementing revision count.

Cancelled proposal: requires authorized cancellation reason; no approval stamp.

Revoked approval: keep original artifact and record revocation prominently on verification page.


### 20. UI/UX product specification

Design principle: desktop-first, responsive internal application with a modern, live, animated feel, built on an open-source design system (shadcn/ui on Tailwind CSS), optimized for secretary throughput, Director review clarity, and administrator safety. All colors, fonts and densities come from theme tokens (Section 26). Final wireframes and usability validation are design deliverables before implementation.


### Navigation and sitemap


- Role | Primary navigation
- Department user | My Proposals, Submit/Upload, Revisions, Notifications, Profile & Appearance
- Department head | Department Dashboard, Team Proposals, Notifications
- Secretary | Proposal Monitoring Grid (Section 29), Live SLA Dashboard, Notifications
- Director | Pending Decisions, Document Review, Decision History
- Administrator | Organization Tree, Users, Role Mapping, RBAC, Workflow, SLA/KPI, Integrations, Notifications, Stamps, Themes & Branding, Audit
- Auditor | Approval Lookup, QR Verification, Document Compare, Audit Log


### Screen requirements


- Screen | Required interactions and UI states
- Secretary inbox | Implemented as the Proposal Monitoring Grid (Section 29): status tabs, department filter, search, aging badges, live SLA countdown; in-row receive/open/print/forward/decision; empty/loading/error states
- Director review | Side-by-side document preview and metadata, prior approval chain, Approve/Reject/Request Revision; reason validation and confirmation
- Proposal detail | Persistent ID, version selector, chronological timeline, attachments, source link, decisions, delivery status
- Department dashboard | Hierarchy-aware filters, date/month/YTD, department and descendant departments, source, status; animated counts, duration, MoM/YoY, export
- Administrator settings | Form validation, permission preview, draft/publish versions, effective dates, change history, rollback where safe
- Verification portal | QR token lookup, record status, redacted metadata, upload PDF to compare hash, clear match/mismatch language


### UX behavior and accessibility

Color is supplemental to text status labels; approval, rejection and pending must be legible without color.

Confirmation dialogs for consequential decisions; reject and revision require nonblank reason.

Show immutable identity, document version, and approval method before final confirmation.

Tables support pagination, sorting, saved filters, keyboard navigation and role-based column visibility.

Mobile layouts support reading and simple status actions; document placement and bulk administration remain desktop-first.

Use accessible form labels, focus indicators, error summaries and minimum contrast consistent with WCAG 2.2 AA as a design target, in every theme.


### 21. Organization hierarchy, role scope and department analytics

Organization hierarchy must support multi-level parent-child units, for example Company > Division > Department > Section > Team. Job hierarchy and reporting line are related but separate: Head Division, Department Head, Supervisor and Staff are administrator-defined positions, not hard-coded authorization roles. Users may have a primary unit and additional authorized assignments; historical reporting preserves organizational snapshots or effective-dated memberships.


### Hierarchy data and permissions


- Entity | Key fields / behavior
- OrgUnit | id, code, name, type, parentId, active, effectiveFrom/To
- Position | id, label, rank/order, active; configured by administrator
- UserOrgAssignment | userId, orgUnitId, positionId, managerUserId, primary flag, effective dates
- DepartmentScope | SELF, DIRECT_CHILDREN, ALL_DESCENDANTS, EXPLICIT_LIST, ALL_COMPANY; grant/deny precedence
- ProposalOwnership | Originating org unit and effective hierarchy snapshot at first submission
- ExternalOrgMapping | Source system unit/position IDs mapped to canonical DAT units; conflicts flagged

A division head can view authorized descendant departments; a department head can view their department and allowed children; staff see their own proposals unless explicitly granted broader access. Director, secretary and auditors receive independently configured scopes. Source-system sync updates external assignments without deleting DAT-local roles or overriding explicit restrictions.


### Dashboard department filters and measures

Filter by company/division/department/team using a cascading tree selector and include-descendants toggle.

Support compare departments side by side and show a breakdown of submitted, received, processed, approved, rejected, revision cycles, backlog and SLA compliance.

Date filters: current month, custom range, YTD, previous month, previous year, and year-over-year comparison.

Define denominator and timestamp for every KPI; distinguish proposal count from decision-event count.

Show both current hierarchy reporting and as-at-submission reporting to avoid historical distortion after reorganizations.

Prevent aggregation from leaking restricted departments through drill-down, exports or low-count detail.


### Hierarchy acceptance scenarios

Division head sees two authorized child departments and their combined totals, but cannot access an unrelated division.

A staff member moved departments retains proposal history without automatically gaining access to the old department.

Source sync renames a department; canonical mapping and historical reporting remain consistent.

A local DAT auditor grant survives source role sync, while an explicit deny still blocks sensitive documents.

Dashboard totals reconcile with filtered proposal IDs for both current and historical organization views.


### 22. Post-launch user manual and tutorial plan

A user manual and tutorial suite is a required post-launch deliverable, to be authored from the actual released interface rather than speculative screenshots. Documentation should be prepared during UAT and finalized after production UI stabilization.


- Deliverable | Audience | Contents
- Quick Start Guide | All users | SSO login, navigation, notifications, search, status meanings, changing theme and appearance
- Submitter Guide | Department staff | Send to Secretary button, manual upload, track, revise, resubmit
- Secretary SOP | Secretary | Monitoring grid, receive, open, print, forward, decision recording, notes, revision rows, exceptions, SLA
- Director Guide | President Director | Electronic review, approve, reject, comments, verification, mobile review
- Administrator Handbook | DAT admins | User sync, hierarchy, RBAC, settings versioning, integrations, themes and branding, backup operations
- Auditor Guide | Auditors | Scan QR, distinguish record validation from document integrity, hash upload, revocation
- Source Developer Guide | Source app developers | Integration Kit (Section 28): button, API, callback, sandbox and test checklist
- Short video tutorials | Role-based | 2-5 minute task demonstrations using non-sensitive sample proposals

Documentation acceptance: all screens match release version; each task includes prerequisites, numbered steps, expected outcome, common errors and troubleshooting; test with one representative user per role; assign a documentation owner and revision date. Provide searchable in-app Help links and a PDF/Word manual for offline use. Update manuals whenever workflows or labels materially change.


### 23. Updated release gates and open design decisions

Design gate: sitemap, secretary/Director/admin wireframes, theme tokens and responsive behavior reviewed before frontend implementation.

Hierarchy gate: source-to-DAT unit mapping, effective-dated org tree and permission scope test cases approved.

Approval gate: exact physical-approval evidence policy and QR verification disclosure model approved.

UAT gate: department filters, hierarchy visibility, approval/rejection loops, live updates, themes and QR integrity tests pass.

Documentation gate: role-based manuals and tutorials delivered after production UI stabilizes, before formal handover.

Open questions: Which system is authoritative for company hierarchy? Can a user belong to multiple departments? Should division heads see all descendant proposals by default or only aggregated statistics? Should the manual be bilingual Indonesian/English? These are explicit sign-off items, not assumed policy.


### 24. UI wireframes and additional screens

Figure 2 shows the initial concept wireframes for the four core MVP screens. They are visual concepts for stakeholder review, not final production designs; all figures shown are illustrative. The Secretary Workspace concept is superseded in detail by the Proposal Monitoring Grid in Section 29.

Figure 2. Concept wireframes: (01) Secretary Workspace, (02) Director Approval, (03) Department Dashboard, (04) Administrator Panel. Visual generated with Microsoft Copilot.


### 24.1 Core screens shown in Figure 2


- Screen | Key elements
- 01 Secretary Workspace | Inbox tabs (New, In Process, Overdue), search, stage tracker Received > Verified > Forwarded, actions Mark Received, Verify, Record Print, Forward to Director, separate Record Paper Decision (scan evidence optional)
- 02 Director Approval | Document preview with President Director placeholder, proposal and revision header, Approve / Request Revision / Reject, mandatory reason field, Submit Decision
- 03 Department Dashboard | Period, Division, Department filters, Include sub-units, breadcrumb, KPI cards, MoM/YoY trend, department breakdown
- 04 Administrator Panel | Organization, RBAC, Workflow, SLA & KPI, WhatsApp, Integrations; synced roles (read-only) vs DAT local roles (editable); hierarchy example; change history


### 24.2 Additional screens required before development


- Screen | Requirements
- Proposal timeline | Vertical animated timeline of every event across all revisions: actor, timestamp, duration in stage, reason notes, attachments added; revision selector and diff of metadata between revisions
- Document viewer with QR stamp | Render approved PDF with stamp and QR in the Director placeholder; toggle original vs stamped; show approval ID, hash and method; print and download per permission
- Auditor verification page | Mobile-friendly page opened from QR: VALID / REVOKED / NOT FOUND banner, redacted metadata, upload PDF to compare hash with explicit match or mismatch result, verification logged
- Organization tree editor | Expandable tree of Company > Division > Department > Section > Team; drag to re-parent with confirmation; effective dates; positions and members; sync conflicts highlighted; changes versioned
- Director mobile view | Responsive pending list and document reader; Approve / Request Revision / Reject with the same confirmation and reason rules; large touch targets; no admin functions
- Confirmation dialogs | Approve, reject, request revision and physical-decision recording each show proposal ID, revision, method and consequence; reject/revision require reason; physical recording offers optional signed-scan upload; actions are irreversible except by audited revocation
- Theme & appearance settings | User preferences page and administrator theme gallery with live preview (Section 26)
- Notification center | Live bell badge, grouped notifications, read/unread, links to proposals, WhatsApp delivery status for administrators


### 25. Live dashboard and animation specification

Goal: a modern dashboard with a smooth visual rhythm where data updates live without manual refresh, while staying fast, accessible and professional.


### 25.1 Real-time architecture

Transport: Server-Sent Events (SSE) from authenticated endpoint /api/v1/live/stream; one connection per browser session.

Source of truth: events are published only after the database transaction commits (transactional outbox), so the UI never shows uncommitted changes.

Fan-out: Redis pub/sub distributes events across application processes; a single-process pilot may use in-memory fan-out.

Authorization: each event is filtered against the subscriber’s RBAC and department scope before sending; payloads carry IDs and minimal fields, and the client re-fetches details through normal authorized APIs.

Resilience: automatic reconnect with Last-Event-ID replay for a short window; fall back to polling (configurable interval) if SSE is blocked; show a subtle Live / Reconnecting indicator.

Nginx: disable proxy buffering and set suitable timeouts on stream routes; send periodic heartbeats.


### 25.2 Live event types


- Event | UI effect
- proposal.created | New row slides into secretary inbox; Received counter animates; notification badge pulses once
- proposal.status_changed | Row status chip transitions; stage tracker advances; affected KPI cards update
- proposal.decision | Director decision reflected in inbox, dashboard and submitter view
- sla.warning / sla.breached | Countdown chip changes to warning / overdue state; optional toast
- notification.created | Bell badge increments; item appears in notification center
- config.published | Clients reload affected settings, e.g. theme or SLA labels


### 25.3 Animation guidelines


- Element | Behavior
- KPI counters | Count-up/down tween from old to new value (about 0.6-0.8 s)
- Charts | Recharts animated transitions on load and filter change
- Lists and inbox | Insert, remove and reorder with layout animation; brief highlight on newly arrived items
- Navigation | Short fade/slide page transitions; skeleton loaders instead of spinners
- Status chips | Smooth color and label transitions; never color-only
- SLA countdowns | Tick each minute; no per-second animation to avoid distraction

Animation intensity is configurable: Full, Subtle (default), Off; administrators set the default and users can override.

Honor the operating-system prefers-reduced-motion setting automatically.

Animations must never delay or block actions; consequential buttons are never animated in a way that changes their position under the cursor.

Performance budget: animate transform/opacity only; cap simultaneous animated items in long lists.


### 25.4 Live dashboard layout

Secretary live dashboard: animated KPI cards (Received, In Process, Waiting Director, Approved, Rejected, SLA Met %), live activity feed, overdue list with countdowns, department breakdown, monthly and YoY trend, and Live indicator. Users may show, hide and reorder widgets (Section 26); a drag-and-drop builder for new widget types is a later release.


### 25.5 Live and animation acceptance scenarios

A new submission appears on an open secretary inbox and the counter updates within the latency target without refresh.

A user without access to a department receives no events or counts for that department.

Disconnecting the network shows Reconnecting, then missed events are replayed or data re-fetched after reconnect.

With Animations Off or OS reduced-motion enabled, data updates instantly with no motion.

An event published for a rolled-back transaction never reaches clients.


### 26. Theme management and personalization

DAT provides a fully adjustable theme system. Administrators define the company default and which themes are available; each user may personalize within those limits. Themes change appearance only, never permissions or business logic.


### 26.1 Administrator controls

Default company theme and default mode (Light, Dark, System).

Enable/disable themes in the gallery; create, edit, version and retire custom themes with live preview.

Branding: company logo (light and dark variants), product name, favicon, login page image.

Design tokens: primary, secondary, accent, surface, border, chart palette, corner radius, font family and base size.

Default dashboard density, sidebar style, animation intensity and chart animation.

Lock options: decide which settings users may override (e.g., logo always locked).


### 26.2 User preferences


- Setting | Options
- Theme | Light, Dark, System, any enabled gallery theme
- Accent color | Blue, Teal, Purple, Green, Orange (or admin-defined list)
- Density | Comfortable, Compact
- Sidebar | Expanded, Collapsed
- Animations | Full, Subtle, Off
- Charts | Animated, Static
- Font size | Small, Medium, Large
- Language | English, Bahasa Indonesia
- Dashboard widgets | Show, hide and reorder; reset to default

Preferences are stored server-side and follow the user across devices after login; a local cache applies them immediately on load to avoid a flash of the wrong theme.


### 26.3 Built-in theme gallery


- Theme | Palette
- DAT Corporate (default) | White surfaces, navy and teal
- DAT Midnight | Dark navy, cyan accents
- DAT Ocean | Blue and turquoise
- DAT Emerald | Green and charcoal
- DAT Violet | Purple and slate
- DAT Minimal | Neutral grayscale


### 26.4 Precedence

System defaults → administrator-approved themes and locks → user preferences. A user choice outside the allowed set falls back to the company default.


### 26.5 Guardrails

Semantic colors for Approve, Reject, Warning, Overdue and security messages are locked to accessible values in every theme and always paired with text and icons.

Every theme is validated for WCAG 2.2 AA contrast before it can be published; failing themes cannot be activated.

Approval stamp and QR appearance on documents are governed by stamp templates (Section 7), not by UI themes.

Theme changes are versioned and audited like other configuration.


### 26.6 Implementation

Tailwind CSS with CSS variables for all design tokens; shadcn/ui components consume the variables; next-themes handles Light/Dark/System switching; Motion for React reads the animation setting; Recharts reads the chart palette tokens. Entities: Theme, ThemeVersion, ThemeSettings, UserPreferences, DashboardLayout, DashboardWidgetPreference.


- ID | Requirement | Priority
- UI-01 | Administrator-managed theme gallery | P0
- UI-02 | Individual user theme preferences | P0
- UI-03 | Custom accent colors | P0
- UI-04 | Light, Dark and System modes | P0
- UI-05 | Configurable animation intensity | P0
- UI-06 | Dashboard widget show/hide/reorder | P1
- UI-07 | Adjustable dashboard density | P1
- UI-08 | Persistent preferences across devices | P0
- UI-09 | English and Indonesian localization | P1
- UI-10 | Theme preview before applying | P0
- UI-11 | Drag-and-drop dashboard builder | P2


### 26.7 Theme acceptance scenarios

User switches to Midnight on one device; after login on another device the same theme applies.

Administrator disables a theme; users who selected it fall back to the company default.

A custom theme failing contrast validation cannot be published.

Approve and Reject buttons remain clearly distinguishable in all six built-in themes.

Locked logo cannot be changed by users; user accent changes do not affect documents or stamps.


### 27. Open-source stack and cost policy

The application software stack is free and open source; no paid dashboard template or UI license is required. Licenses must be confirmed and recorded in a dependency register at adoption time.


- Component | Purpose | Software cost
- Next.js + React | Application framework | Free (open source)
- Tailwind CSS | Styling and design tokens | Free (open source)
- shadcn/ui | UI components | Free (open source)
- Motion for React | Animation | Free (open source)
- Recharts | Animated charts | Free (open source)
- TanStack Table | Sortable, expandable data grid | Free (open source)
- Lucide | Icons | Free (open source)
- next-themes | Theme switching | Free (open source)
- PostgreSQL, Redis | Database, events, queues | Free software options
- pdf-lib, QR library | Stamping, QR generation | Free (open source)


### Potential external costs


- Item | Note
- WhatsApp Business Platform | Usage-based charges per delivered message by category and market; minimize via cost policy below
- Domain and TLS certificate | Depends on existing company infrastructure
- Certified digital signature | Provider fees if legally recognized signing is required
- VM capacity and backups | New Proxmox VE DAT VM; off-VM backup storage may add cost


### WhatsApp cost-minimization policy

Routine activity (new comments, minor status changes) uses free in-app notifications and the live dashboard.

WhatsApp is reserved for administrator-selected events, e.g. new proposal for secretary, decision for submitter, SLA breach.

Optional daily digest instead of per-event messages for non-urgent recipients.

Per-event and per-role toggles, quiet hours and monthly volume reporting in the administrator panel.


### 28. Source Application Integration Kit (Send to Secretary)

This section is the handover specification for developers of each source proposal application. It defines everything the source application must prepare so that a fully approved proposal (all levels before the President Director) can be sent with one click to the President Director secretary in DAT, opened and printed by the secretary from the original source, and processed until approval or rejection, with the result returned to the source application.


### 28.1 What the source application must prepare (checklist)


- # | Item | Owner | Description
- 1 | Registration in DAT | DAT admin + source team | Register source system in DAT admin; receive client ID/secret (or mTLS certificate), sandbox and production base URLs, IP allowlist entry
- 2 | Send to Secretary button | Source developer | Button on the proposal page and list, shown only when all pre-Director approvals are complete (Section 28.2)
- 3 | Outbound API call | Source developer | POST proposal payload to DAT (Section 28.3) with idempotency key; handle success, validation errors and retries
- 4 | Document view endpoint | Source developer | Stable, authenticated URL per proposal revision that renders the original HTML proposal for DAT users (open/print)
- 5 | PDF render endpoint | Source developer | Optional but recommended: returns PDF of the exact revision; used for hash and final stamped evidence
- 6 | Director placeholder | Source developer | Element data-dat-placeholder="president-director" in the HTML at the President Director signature area
- 7 | Callback receiver | Source developer | HTTPS endpoint receiving DAT status events; verifies signature; updates source status (Section 28.5)
- 8 | Content lock | Source developer | Lock proposal editing after sending; unlock only on DAT revision-required or rejected event
- 9 | Resubmit flow | Source developer | After revision, button becomes Resubmit to Secretary and sends the same rootSourceRecordId with new sourceRecordId and sourceRevision + 1
- 10 | Status display | Source developer | Show DAT status badge, revision number, rejection note and, after approval, the verified DAT stamp with QR
- 11 | User/role sync | Source developer | Provide user, department and position data via sync API or export for DAT (Section 6)
- 12 | Logging and support | Source developer | Log request ID, DAT ID and response; show clear error message to user; contact path for integration errors


### 28.2 Send to Secretary button behavior


- Source proposal state | Button shown | Behavior
- Draft or prior approvals incomplete | Hidden or disabled with tooltip "Waiting for internal approvals" | No call to DAT
- All pre-Director approvals complete, not yet sent | Send to Secretary (primary) | Confirmation dialog, then API call; on success show DAT ID and status Sent; lock content
- Sent / in DAT process | Disabled; status badge (Received, Opened, Printed, At President Director) | Status updated from callbacks; optional Track in DAT link
- Revision required or rejected by DAT | Resubmit to Secretary (after edits saved) | Sends same document ID with next revision number; rejection note visible to user
- Approved | No send button; Approved badge | Show verified approval stamp with QR in Director placeholder
- Network/API error | Retry | Same idempotency key; no duplicate in DAT

Only users authorized in the source application (submitter, department head or delegated admin) may press the button. Double-clicks must be prevented in the UI and are additionally safe because DAT deduplicates by (sourceSystemId, rootSourceRecordId, sourceRevision).


### 28.3 Required data sent to DAT


- Field | Required | Description
- sourceSystemId | Yes | Code assigned by DAT admin, e.g. PURCHASING_APP
- sourceDocumentId | Yes | Root source proposal ID stays stable; each revision save creates a new sourceRecordId
- sourceRevision | Yes | 0 for first send, 1 for first resubmission, 2 for second, ...
- proposalNumber | Yes | Human-readable number shown in source
- title, proposalType | Yes | Title and category (e.g. Purchase, Budget, License)
- departmentCode, divisionCode | Yes | Codes mapped to DAT organization units
- submitter (employeeId, name, email) | Yes | Person who pressed the button
- departmentHead (employeeId) | Yes | For notifications and analytics
- amount, currency | Optional | For reporting and filtering
- priorApprovals[] | Yes | Each level: sequence, position/role, approverEmployeeId, approverName, approvedAt, method
- documentViewUrl | Yes | Authenticated URL of the exact revision (HTML)
- documentPdfUrl or file | Recommended | PDF of the exact revision; DAT stores SHA-256 hash
- documentHash | Recommended | SHA-256 computed by source for cross-check
- attachments[] | Optional | Supporting files with name, type, URL/hash
- revisionNote | On resubmit | What the user changed in response to rejection
- sentAt | Yes | Source timestamp; DAT also records its own server receipt time


### 28.4 Example request

POST /api/v1/integrations/proposals

Authorization: Bearer <access token from client-credentials flow>

Idempotency-Key: PURCHASING_APP:PR-2026-00125:0

{

"sourceSystemId": "PURCHASING_APP",

"sourceDocumentId": "PR-2026-00125",

"sourceRevision": 0,

"proposalNumber": "PR-2026-00125",

"title": "Tableau License Renewal",

"proposalType": "LICENSE",

"departmentCode": "IT", "divisionCode": "CORP",

"submitter": {"employeeId": "E1001", "name": "...", "email": "..."},

"departmentHead": {"employeeId": "E0901"},

"amount": 34965000, "currency": "IDR",

"priorApprovals": [

{"seq": 1, "position": "GM Commercial", "approverEmployeeId": "E0500",

"approvedAt": "2026-05-15T09:00:00+07:00", "method": "SYSTEM"}

],

"documentViewUrl": "https://source.internal/proposals/PR-2026-00125/rev/0",

"documentPdfUrl": "https://source.internal/proposals/PR-2026-00125/rev/0/pdf",

"documentHash": "sha256:...",

"sentAt": "2026-05-20T10:15:00+07:00"

}

201 Created  {"datProposalId": "DAT-2026-000125", "revision": 0, "status": "RECEIVED_PENDING_VERIFICATION"}

Values are illustrative. Responses: 201 created; 200 with the same DAT ID for a duplicate idempotent request; 400 with field errors; 401/403 for credential or scope problems; 409 if the revision number conflicts; 5xx are retried by the source with backoff.


### 28.5 Callbacks DAT sends to the source


- Event | When | Source action
- proposal.received | Secretary clicks Receive | Show status Received by Secretary
- proposal.opened | Secretary first opens document | Show Opened / Under review
- proposal.printed | Secretary clicks Print | Show Printed
- proposal.forwarded | Secretary forwards to President Director | Show At President Director
- proposal.approved | Approval finalized and evidence created | Show Approved; render verified stamp + QR in placeholder; keep locked
- proposal.rejected / revision_requested | Decision with mandatory note | Show note; unlock for edit; enable Resubmit to Secretary
- proposal.revoked | Approval revoked by authorized process | Remove approved status; show revocation

Each callback carries eventId, event type, DAT ID, source IDs, revision, timestamp, actor role, note (when applicable), approval ID and verification URL (on approval), and an HMAC-SHA256 signature header with timestamp. The source must verify signature and timestamp tolerance, ignore duplicate eventIds, and respond 2xx quickly. DAT retries failed callbacks with backoff and shows delivery status to administrators. Sources may also poll GET /api/v1/integrations/proposals/{sourceSystemId}/{sourceDocumentId} for current status.


### 28.6 Document open and print from the original source

DAT does not create a working copy: the secretary’s Open and Print buttons load the source documentViewUrl for the exact revision.

Access uses either SSO (secretary already signed in to the source) or a short-lived signed link generated by the source for DAT; links must expire and must not be public.

The source must keep each sent revision viewable and unchanged; DAT compares the PDF hash at decision time and flags a mismatch before approval.

Print uses a print-optimized view (A4, margins, no navigation); DAT records the print timestamp when the secretary clicks Print.

At approval, DAT stores one immutable stamped PDF as audit evidence (Section 7); the source displays the stamp from DAT’s verified data.


### 28.7 Security requirements for source teams

HTTPS only; OAuth2 client credentials (or mTLS); secrets stored in a vault or protected configuration, never in code or browser.

The DAT call is made server-to-server from the source backend, not from browser JavaScript.

Do not send passwords; send only required personal data.

Validate callback signatures; restrict callback endpoint to DAT server IPs where possible.

Rotate credentials per policy; revoke immediately on compromise.


### 28.8 Source integration acceptance tests

Button hidden until all prior approvals complete; visible afterwards only to authorized users.

First send creates one DAT proposal; double click or retry produces no duplicate.

Secretary Open and Print load the exact sent revision; editing in source is blocked while in DAT.

Rejection callback shows the mandatory note and enables Resubmit; resubmission appears in DAT as revision row 1.1 under the same proposal.

Approval callback renders verified stamp and QR in the President Director placeholder; QR verifies in DAT.

Invalid callback signature is rejected and logged.

Pilot sign-off: one source application passes all tests in sandbox before production credentials are issued.


### 29. Secretary Proposal Monitoring Grid

The main working screen for the secretary is a single data grid in which each proposal is one row, all action buttons are located in that same row, every revision appears as a child row (1.1, 1.2, ...), every column header is sortable, and all process dates are recorded automatically by button clicks. Department users and heads see the same grid in read-only form for proposals in their scope.


### 29.1 Row structure and revision numbering


- Row | Meaning
- 1 | Proposal and its original submission cycle (sourceRevision 0)
- 1.1 | First revision: resubmitted after first rejection/revision request
- 1.2 | Second revision; numbering continues 1.3, 1.4, ...
- 2, 2.1, ... | Next proposal and its revisions

The parent row shows a revision badge (e.g. "2 revisions") so the secretary immediately knows how many times the proposal was revised.

Collapsed parent row = summary: current status, current cycle dates, total elapsed time and the action buttons of the active cycle (mirrored so the secretary can act without expanding).

Expand (drill down) shows each cycle as its own row with its own dates, decision and note; collapse (drill up) returns to the summary. Expand all / Collapse all available in toolbar.

Only the active cycle has enabled actions; closed cycles are read-only and show the rejection note icon.


### 29.2 Illustrative grid layout

Illustrative example (sample data). Dates show DD-MM HH:mm; all recorded automatically by button clicks.


- No | Proposal / Title | Dept | Rev | Status | Received | Opened | Printed | To PD | Decision | Actions (same row)
- ▼ 1 | DAT-000125 Tableau License | IT | 2 | At PD | 22-05 08:10 | 22-05 08:20 | 22-05 08:25 | 22-05 09:00 | - | [Open] [Print] [Approve] [Reject] [History]
- 1 | Original submission | IT | 0 | Rejected | 20-05 10:30 | 20-05 11:00 | 20-05 11:05 | 20-05 13:00 | 20-05 16:00 ✉ | Read-only
- 1.1 | Revision 1 | IT | 1 | Rejected | 21-05 09:00 | 21-05 09:15 | 21-05 09:20 | 21-05 10:00 | 21-05 15:30 ✉ | Read-only
- 1.2 | Revision 2 (active) | IT | 2 | At PD | 22-05 08:10 | 22-05 08:20 | 22-05 08:25 | 22-05 09:00 | - | Active cycle
- ▶ 2 | DAT-000126 Payment Gateway | FIN | 0 | New | - | - | - | - | - | [Receive] [Open] [History]
- ▶ 3 | DAT-000127 Training Program | HR | 1 | Approved | 18-05 08:00 | 18-05 08:30 | 18-05 08:31 | 18-05 10:00 | 18-05 14:00 | [View stamped PDF] [History]

✉ = note attached (click to read). Row 1.2 highlighted as the active cycle. When the active cycle is a revision, the parent row shows the dates of the active cycle; the original and earlier cycles stay visible on drill down.


### 29.3 Columns


- Column | Content | Sortable
- No | 1, 1.1, 1.2 hierarchy with expand/collapse chevron | Yes
- DAT ID / Source No. | DAT ID and source proposal number; click opens proposal detail | Yes
- Title | Proposal title | Yes
- Source app | Origin system or Manual upload | Yes
- Division / Department | Organization unit | Yes
- Submitter / Dept head | Names | Yes
- Revisions | Count of revisions (badge) | Yes
- Status | Current status chip | Yes
- Received date | Timestamp of Receive click | Yes
- Opened / review date | Timestamp of first Open click | Yes
- Printed date | Timestamp of first Print click (tooltip shows print count and all print times) | Yes
- Forwarded to President Director | Timestamp of Forward click | Yes
- Decision date | Timestamp of Approve or Reject | Yes
- Elapsed / SLA | Duration in current stage and total; SLA chip (on time, warning, overdue) | Yes
- Notes | Icon showing notes count; click to read all notes | Yes
- Actions | All buttons for the row (Section 29.4); column pinned to the right | No


### 29.4 In-row action buttons


- Button | Who | Enabled when | Timestamp recorded | Note pop-up
- Receive | Secretary | New / resubmitted | Received date | Optional
- Open | Secretary, Director | After Receive (configurable) | Opened date (first open only; all opens audited) | No pop-up (opens document)
- Print | Secretary | After Open | Printed date (first print; each print logged) | Optional
- Forward to President Director | Secretary | After Receive, Open and Print in legacy mode; digital mode configurable | Forwarded date | Optional
- Approve | Director (electronic) or Secretary as "Record paper approval" with evidence | At President Director | Decision date | Optional note; confirmation required
- Reject / Request revision | Director, or Secretary recording paper decision | At President Director | Decision date | MANDATORY note (min. length configurable)
- Hold / Clarification | Secretary | Before forwarding | Hold date | Mandatory reason
- History | All with access | Always | None | Shows full timeline
- View stamped PDF / Verify | Authorized users | After approval | None | No

Buttons that are not allowed for the current status or role are hidden or disabled with a tooltip explaining why; the server enforces the same rules.

On narrow screens the buttons collapse into a row menu (⋯) but stay attached to the same row.

Each button click is idempotent: a second click on the same step does not create a second timestamp.

The order of steps (e.g., Print optional, Open required before Forward) is configurable by the administrator per workflow version.


### 29.5 Automatic timestamps (no manual date entry)

There is no date picker for process dates. The date and time are filled automatically by the server at the moment the user confirms the action (clicks Save/Confirm in the pop-up, or clicks the button for actions without pop-up).

Server time is the source of truth (stored in UTC, displayed in Asia/Jakarta); the browser clock is never used.

If the user opens the pop-up and cancels, nothing is recorded.

Recorded timestamps cannot be edited by secretary or users. If a correction is truly needed (e.g., system outage), only an administrator may add a correction event with a mandatory reason; the original value remains in the audit trail and both are visible in History.

Each timestamp stores actor, role, method (electronic or paper-recorded), cycle/revision, IP/session reference and optional note.


### 29.6 Note pop-up (Keterangan)


- Action | Note | Additional fields
- Receive, Print, Forward | Optional | Free text; optional attachment
- Approve | Optional | Confirmation checkbox; for paper approval: signed-scan upload optional by default
- Reject / Request revision | Mandatory (cannot save when empty or below minimum length) | Optional reason category (admin list), optional attachment; note is sent to submitter, department head and source app
- Hold / Clarification | Mandatory | Responsible person, expected follow-up

The pop-up shows the proposal ID, revision, action name and the text "Date and time will be recorded automatically when you click Save". After saving, the new timestamp appears in the row immediately and is pushed live to other users (Section 25).


### 29.7 Sorting, filtering and drill down/up

Every column header except Actions is sortable ascending/descending; Shift+click adds secondary sort; sort indicator arrows visible.

Sorting orders parent proposals; revision child rows always stay grouped under their parent in revision order.

Filters: status, division/department tree, source app, date range on each date column, SLA status, has revisions, decision type; quick tabs New, In process, At President Director, Returned, Approved, Overdue.

Global search across DAT ID, source number, title and submitter.

Expand one row, expand all, collapse all; expanded state remembered during the session.

User can show/hide and reorder columns, choose density, and save named views (e.g., "Overdue IT"); export current view to Excel/CSV within user scope.

Pagination or virtual scrolling for large volumes; live updates insert or update rows without losing the user’s sort, filter or expansion.


### 29.8 Implementation notes

Grid built with TanStack Table (open source) on shadcn/ui: sub-rows for revisions, column sorting and filtering, pinned actions column; server-side pagination, sorting and filtering for large data. Data entities: ProposalRevision (cycle), WorkflowEvent (timestamp per click), ActionNote, TimestampCorrection, GridViewPreference. Each button calls one transition API (e.g., POST /api/v1/proposals/{id}/revisions/{rev}/actions/receive) that validates role and state, writes the event with server time inside one transaction, and publishes a live event.


### 29.9 Grid acceptance tests

A proposal rejected twice and resubmitted shows rows 1, 1.1, 1.2 under one parent with revision badge 2.

Reject cannot be saved without a note; Approve and other notes are optional.

Clicking Receive records the server time; there is no way for a secretary to type or pick the date.

Cancelling a pop-up records nothing; double-clicking records one timestamp only.

Sorting by Received date reorders proposals while revisions stay under their parent.

Drill down shows each cycle’s own dates and notes; drill up returns to the summary row.

A department user sees only their scope and no action buttons except History.

Admin timestamp correction keeps the original value visible in History with the reason.

A new resubmission appears live as a new child row without page refresh.


### 30. Project governance and delivery planning

With Sections 1-29 the PRD covers product scope, workflow, integration, security, data, UI/UX, analytics, operations and roadmap. To be a complete project plan, the following governance items are added. Names, budget amounts and dates are to be filled in by the project sponsor; they are not assumed here.


### 30.1 Team and RACI


- Activity | Sponsor | Product owner | DAT dev team | Source app teams | Secretary lead | IT / Security | Audit
- Scope and PRD sign-off | A | R | C | C | C | C | C
- Integration Kit build in source apps | I | C | C | R/A | I | C | I
- DAT development | I | A | R | C | C | C | I
- Security review | I | C | R | C | I | A | C
- UAT | I | A | R | R | R | C | C
- Go-live decision | A | R | C | C | C | C | I
- Manuals and training | I | A | R | C | C | I | I

R = Responsible, A = Accountable, C = Consulted, I = Informed.


### 30.2 Environments


- Environment | Purpose
- Development | DAT team builds and unit tests; mock source app
- Sandbox / Staging | Source teams test Send to Secretary and callbacks; UAT with masked data; WhatsApp test numbers
- Production | New Proxmox VE DAT VM; production credentials issued only after sandbox sign-off


### 30.3 Milestones and deliverables


- Milestone | Deliverable | Exit criteria
- M0 PRD approved | Master PRD v6.2 signed; governance decisions and procurement baseline | Sign-off from all approvers in Section 17
- M1 Design approved | Final UI designs incl. monitoring grid; Integration Kit handed to source teams | Design gate passed
- M2 Foundation ready | SSO, RBAC, admin, theme engine on staging | Smoke tests pass
- M3 Pilot integration | Pilot source app sends to DAT; grid, revisions, in-row actions working | Tests 28.8 and 29.9 pass
- M4 Decisions & evidence | Approve/reject, QR stamp, verification, callbacks | Evidence and QR tests pass
- M5 Operations | Live dashboard, WhatsApp, SLA, KPIs | Dashboard reconciliation passes
- M6 Go-live | AI commissioned, DAT/source UAT, restore drill and security approved | Go-live approved
- M7 Hypercare close | 2-4 weeks stabilization; manuals finalized | Open defects within agreed limits


### 30.4 UAT plan

Participants: secretary, President Director delegate, two department users, one department head, administrator, auditor, source-app owner.

Scripts based on acceptance tests in Sections 14, 21, 25.5, 26.7, 28.8 and 29.9, using realistic but non-sensitive sample proposals.

Defects classified Critical/High/Medium/Low; go-live requires no open Critical or High defects.


### 30.5 Go-live, cutover and hypercare

Cutover: existing paper cases may finish outside DAT or be uploaded optionally; no mandatory backfill.

Parallel run option: first 2 weeks paper process continues alongside DAT for comparison.

Communications: announcement to departments, Source Developer Guide to source teams, quick start guide to users.

Hypercare: daily check of integration errors, callback failures, WhatsApp delivery and SLA calculations; named support contact.

Rollback plan: if critical failure, source button can be disabled centrally by DAT admin and users fall back to manual process; no data is lost.


### 30.6 Budget items (amounts to be estimated)


- Item | Type
- DAT development and design effort | People cost
- Source application changes (per source app) | People cost of each source team
- WhatsApp Business messaging | Usage-based
- Off-VM backup storage, TLS/domain | Infrastructure
- Optional certified digital signature | Provider fee
- Training and documentation | People cost


### 30.7 Post-launch support and change management

Change requests logged, prioritized by product owner, and scheduled into releases; PRD updated with version history.

Configuration changes (SLA, RBAC, themes) handled by DAT administrators without code release, following Section 9.

Quarterly review of KPI definitions, SLA targets and source-integration health.

User manuals and tutorials (Section 22) updated with each release that changes the interface.


### 31. Consolidated operating decisions and v5.1 safeguards

Pilot: head-office source proposal application. PIC, Manager, Head Division and any other required approvers approve in the source; President Director is final. Secretary receives, opens/reviews, prints, forwards to Director, then records physical approval/rejection after paper return. Every click records DAT server time; no manual process-date picker. Modern Director electronic approval remains supported.


- Account mode | Who operates | Decision audit treatment
- Secretary SSO | Secretary | Physical decision recorded by secretary; role DIRECTOR_DECISION_RECORDER
- Director MANAGED | Secretary authorized to manage account | Physical decision recorded via managed account; does not prove Director personally clicked
- Director PERSONAL | Director only, future | Electronic Director decision; MFA and Director-controlled credentials

Secretary and Director account share one proposal and revision record. First valid committed terminal decision wins, enforced by PostgreSQL transaction, row lock/conditional update, unique final decision constraint and idempotency key. A conflicting second decision returns 409; no duplicate stamp, callback or notification event. Revocation requires separate privileged audit event.

Upload Signed Document button is always available for paper approvals but upload is OPTIONAL by default; show evidence attached/not attached in audit.

Rejection and revision require nonblank reason; approval note optional.

WhatsApp default recipients for approved/rejected: source approval Level 1 (PIC/creator) and Level 2 (Manager/direct superior); Level 3+ excluded by default. Admin may change per source, department, proposal type and event, with deduplication.

Sync source user, roles, manager reporting lines, organizational hierarchy and approval chain. Source is authoritative for approval sequence; DAT local roles are independent.

Source disables its own final Director decision buttons once sent to DAT; signed DAT callback updates source and verified QR stamp.

Manual PDF/JPG/PNG intake remains optional; no forced backlog migration.


### 32. Source revision IDs: parent-child integration contract

Confirmed source behavior: when a rejected proposal is edited and saved, the source application creates a DIFFERENT record ID. DAT must retain one permanent DAT proposal ID and associate all source record IDs with its revision cycles. Example: source ID 9 (original) -> 35 (revision 1) -> 48 (revision 2), displayed as proposal 1, child 1.1 and child 1.2.


- Field | Required | Meaning
- sourceSystemId | Yes | Unique registered source application
- sourceRecordId | Yes | New source database ID for this saved revision
- rootSourceRecordId | Yes | Original record ID, stable across revision chain
- previousSourceRecordId | On revision | Immediate previous source record ID
- sourceRevision | Yes | 0 original, 1 first revision, 2 second revision
- datProposalId | On resubmit | Permanent DAT proposal ID returned on initial submission
- approvalChain[] | Yes | Complete ordered approvals for THIS revision, including last President Director pending
- documentViewUrl + PDF + attachment references | Yes / PDF recommended | Version-locked authenticated URLs, attachment hashes and manifest

Required unique constraints: (sourceSystemId, sourceRecordId), (sourceSystemId, rootSourceRecordId, sourceRevision), (datProposalId, sourceRevision). Source ID is NOT DAT proposal identity. Do not match on title. If old source records are deleted or overwritten, source must persist an immutable revision snapshot and attachment manifest before creating the new record.

Source sends original sourceRecordId=9, rootSourceRecordId=9, sourceRevision=0. DAT creates DAT-000125.

Director rejects with mandatory note. Source callback unlocks edit of source ID 9.

Source saves edit as ID 35 with root=9, previous=9, revision=1; approval chain for revision 1 must complete before Resubmit to Secretary.

DAT resolves DAT-000125 from root mapping, verifies previous chain, appends child row 1.1, preserving original PDF, attachments, decision and timestamps.

If rejected again, source saves ID 48 with root=9, previous=35, revision=2; DAT appends 1.2, not a new parent.


### 32.1 Integration acceptance tests


- Test | Expected result
- New source ID for revision | Same DAT proposal ID; correct new child revision row
- Repeated resubmit of source ID 35 | One revision row only; idempotent response
- Root ID missing or points to another source | Reject with integration error; no incorrect merge
- Previous ID chain inconsistent | 409 conflict and admin reconciliation queue
- Source deletes old record | Immutable source snapshot or DAT retained version still available
- Approval chain changes between revisions | DAT uses chain of active revision and preserves old chain history
- Attachments replaced on revision | Old manifest/hash remains; new revision has its own manifest
- Concurrent approve/reject on same revision | Only one terminal decision, QR, callback and WA business event


### 33. Project charter


- Charter field | Baseline / assumption
- Project | Director Approval Tracker (DAT), final President Director approval gateway
- Sponsor / PM / Product owner | TBD; assign at kickoff
- Business problem | Disconnected source approvals, paper handling, limited secretary SLA traceability and unverifiable final stamps
- Objectives | Track final approval, revisions and durations; integrate source app; auditable QR; configurable notifications and KPI dashboards
- Primary users | Secretary, Director account, submitter/PIC, manager, department heads, admin, auditor
- Deployment | Two Proxmox VE hosts, one DAT VM and one AI VM, independent PBS
- Pilot | Head-office proposal application; full source-to-DAT-to-source round trip
- Success | No duplicate final decision; full trace; UAT approved; tested restore; source callback and WA retries
- Provisional project start | 04 Jan 2027 (planning assumption; not management-approved)
- Target pilot go-live | 30 Jun 2027 (provisional revised target)
- Governance | Weekly PM meeting; fortnightly sponsor review; change control; gate approvals


### 34. Project scope and exclusions

In scope: source Send to Secretary integration, versioned HTML/PDF/attachments, user/role/hierarchy sync, DAT secretary grid, legacy and future modern approval, QR verification, signed callbacks, WhatsApp, live dashboards, SLA/KPI, admin configuration, primary/backup infrastructure, DR test, security/UAT, documentation.

In scope as discovery and optional pilot: local AI for OCR, document classification and summary assistance; never approve/reject automatically.

Out of MVP: rebuilding source department approvals, legally certified digital signature, autonomous AI decisions, native mobile apps, enterprise-wide integration of all source systems before pilot, full active-active HA unless funded.

Acceptance boundary: a signed callback updates source Director placeholder only after DAT has immutable final approval artifact and audit record.


### 35. Solution architecture, infrastructure and DR

Figure 4 is a historic concept. The active topology is two Proxmox hosts with one DAT VM and one AI VM plus independent PBS, described in Section 44. Visual in this file was generated with Microsoft Copilot.


- Node | Provisional sizing | Operational requirements
- Proxmox DAT VM | 12-16 vCPU / 48-64GB / 500GB-1TB SSD | One Ubuntu VM with Docker services and PostgreSQL persistent volume
- Independent Proxmox Backup Server | 8-16TB usable initial, subject to sizing | Backup DAT and AI VMs plus PostgreSQL PITR
- Proxmox Local AI VM | 16-24 vCPU / 96-128GB / GPU 24-48GB VRAM | GPU passthrough and Docker OCR/inference/comparison; mandatory
- Networking | TLS, internal DNS, firewall/VLAN | Source-to-DAT HTTPS, signed callback, restricted DB/Redis, outbound WhatsApp HTTPS

Proposed RPO <=15 minutes and RTO <=4 hours pending sign-off and timed restore. PBS backs up both VMs; PostgreSQL continuous WAL and base backups enable PITR. Backup is not HA. Monthly restore drills and immutable off-site copy required.


### 36. Local AI selection and acceptance gate

Local AI infrastructure and document comparison are mandatory before DAT production deployment; AI never approves/rejects. Recommended Phase 0 benchmark: PaddleOCR for scanned PDFs/JPG extraction; Ollama for simple local summaries/classification; vLLM only if GPU-backed concurrency requires higher throughput. Validate Indonesian and English samples, source document confidentiality, license and hardware. No model may invent approval evidence or modify the decision state.


- Candidate | Fit | Selection gate
- PaddleOCR | OCR/layout on scanned PDF/JPG | >=95% field accuracy on pilot labeled set, measured by field; exceptions routed to human
- Ollama | Simple local LLM prototype/API | Acceptable latency and resource use on available hardware; no cloud model fallback
- vLLM | Higher throughput local serving | Use only if concurrency benchmark beats Ollama and GPU budget approved
- AI unavailable warning and manual review continuity | Source metadata already structured | All approval workflows work without AI; OCR only optional assistance

Proposed benchmark: 100 representative, redacted proposals (50 digital PDFs, 30 scans, 20 JPG), 20 bilingual/complex examples; compare field accuracy, false positives, latency, GPU/RAM and manual review time. Gate requires security approval and documented model version. See Ollama, vLLM and PaddleOCR official documentation in references.


### 37. Project organization and RACI


- Workstream | Sponsor | PM/PO | DAT dev | Source dev | Infra/Sec | Secretary | Audit
- Charter/scope sign-off | A | R | C | C | C | C | C
- Primary/backup infrastructure | I | C | C | I | A/R | I | C
- Source API and callbacks | I | A | R | R | C | C | C
- DAT workflow and UI | I | A | R | C | C | C | I
- Identity and RBAC | I | A | R | C | R | C | C
- Local AI deployment | I | A | R | C | R | C | C
- Security and DR gate | I | C | R | C | A/R | C | C
- UAT/go-live | A | R | R | R | C | R | C

R = Responsible; A = Accountable; C = Consulted; I = Informed. Named individuals to be assigned at kickoff.


### 38. WBS with provisional start and finish dates

Planning baseline assumes work begins Monday 04 Jan 2027; dates are illustrative, not commitments. Parallel streams are explicitly shown. Business-day calendar and holidays must be confirmed by PM before baseline approval.


- WBS | Task | Owner | Start | Finish | Depends
- 1.1 | Charter, scope, stakeholders | PM | 2027-01-04 | 2027-01-08 | -
- 1.2 | Requirements sign-off and source schema audit | PM + Source | 2027-01-04 | 2027-01-15 | 1.1
- 1.3 | UI/UX wireframes and admin policy design | Design + PO | 2027-01-11 | 2027-01-22 | 1.1
- 2.1 | Primary VM provision, hardening, TLS/DNS | Infra | 2027-01-11 | 2027-01-22 | 1.1
- 2.2 | Backup server, encrypted storage, backup jobs | Infra | 2027-01-18 | 2027-01-29 | 2.1
- 2.3 | PostgreSQL, Redis, CI/CD, monitoring | DAT + Infra | 2027-01-18 | 2027-01-29 | 2.1
- 3.1 | Source API spec, mapping and sample payload | Source + DAT | 2027-01-18 | 2027-01-29 | 1.2
- 3.2 | Source Send to Secretary and revision linkage | Source dev | 2027-02-01 | 2027-02-19 | 3.1
- 3.3 | Source HTML/PDF/attachments endpoint | Source dev | 2027-02-01 | 2027-02-19 | 3.1
- 3.4 | Source callback + sync user/role/hierarchy | Source dev | 2027-02-08 | 2027-02-26 | 3.1
- 4.1 | SSO/RBAC/admin master data | DAT dev | 2027-02-01 | 2027-02-19 | 2.3
- 4.2 | DAT intake, revision chain, attachments | DAT dev | 2027-02-15 | 2027-03-05 | 4.1,3.1
- 4.3 | Secretary grid, timestamps, revision drill | DAT dev | 2027-02-22 | 2027-03-12 | 4.1
- 4.4 | Atomic approval/rejection, audit, callbacks | DAT dev | 2027-03-08 | 2027-03-26 | 4.2,4.3
- 4.5 | QR stamp, immutable PDF, verification | DAT dev | 2027-03-15 | 2027-04-02 | 4.4
- 4.6 | WhatsApp, dashboard, SLA, themes | DAT dev | 2027-03-22 | 2027-04-09 | 4.3
- 5.1 | AI local feasibility, OCR benchmark (optional) | AI + Infra | 2027-02-08 | 2027-03-05 | 2.1
- 5.2 | AI go/no-go and isolated pilot (optional) | PM + Sec | 2027-03-08 | 2027-03-19 | 5.1
- 6.1 | Integration tests, concurrency and security | QA + Teams | 2027-04-05 | 2027-04-16 | 4.5,4.6,3.4
- 6.2 | Backup restore and DR drill | Infra + QA | 2027-04-12 | 2027-04-16 | 2.2
- 6.3 | UAT, user guides, training | PO + Secretary | 2027-04-12 | 2027-04-23 | 6.1
- 6.4 | Go-live readiness and production cutover | PM + Infra | 2027-04-26 | 2027-04-30 | 6.2,6.3
- 7.1 | Hypercare and post-launch review | All teams | 2027-05-03 | 2027-05-28 | 6.4


### 39. Cost baseline, assumptions and contingency

Historical v5.2 cost allowances below are retained for financial traceability only, not active procurement totals. v6.2 requires new physical DAT, GPU AI and PBS hardware; see current procurement baseline in Section 44. Obtain vendor RFQs before approval.


- Budget line | Illustrative IDR
- Project management/analysis | 25,000,000
- DAT frontend/backend/QA labor | 125,000,000
- Source application developer integration | 40,000,000
- Infra/security/backup setup labor | 25,000,000
- UI/UX and documentation | 20,000,000
- Primary VM capacity allocation | 15,000,000
- Backup host/storage allocation | 20,000,000
- WhatsApp testing and initial usage reserve | 5,000,000
- Local AI benchmark CPU/GPU rental or allocation (optional) | 25,000,000
- Subtotal | 300,000,000
- Contingency 15% | 45,000,000
- Planning ceiling incl. mandatory AI | 345,000,000

Excluding mandatory AI benchmark: subtotal IDR 275,000,000; with 15% contingency IDR 316,250,000. Excludes tax, certified electronic signature provider, hardware purchase beyond allowances and recurring maintenance after hypercare. Obtain vendor quotes for server, storage, GPU and WhatsApp pricing before authorization.


### 40. Risk register, mitigations and decision gates


- ID | Risk / severity | Mitigation / owner
- R1 | Source new IDs break revision chain / High | Root/previous mapping, immutable snapshots, chain tests / Source lead
- R2 | Duplicate or conflicting decisions / Critical | Atomic unique decision and concurrency tests / DAT lead
- R3 | Source PDF changes after submission / High | Revision lock, SHA-256 at intake and decision / Source + DAT
- R4 | Backup corrupt or same failure domain / Critical | Independent backup, restore drill, off-site copy / Infra
- R5 | Shared Director account obscures operator / High | Prefer secretary SSO; managed-mode labeling, MFA transition / Security
- R6 | WhatsApp cost, opt-in, delivery / Medium | Templates, recipient rules, outbox retries, usage caps / Ops
- R7 | Local AI leaks data or hallucinates / High | Isolated inference, no approval privileges, human review / Security
- R8 | GPU/VM insufficient / Medium | Benchmark, capacity tests, mandatory AI go/no-go / Infra
- R9 | Source dev delays API / High | Signed integration contract, weekly dependency tracking / PM
- R10 | QR pasted on altered document / High | Immutable PDF hash and upload comparison / Audit
- R11 | RPO/RTO unmet / High | DR drill and restore time measurement / Infra

Gate G0: charter/requirements signed; G1: primary/backup ready and restore proven; G2: source pilot contract passes; G3: approval/QR/concurrency tests pass; G4: security/UAT and DR pass; G5: go-live sign-off. AI commissioning is a mandatory release gate.


### 41. Acceptance, handover and change control

UAT: verify 1 -> 1.1 -> 1.2 source IDs with one DAT parent, attachments and prior versions intact.

Race test: secretary and managed Director account approve/reject concurrently, exactly one final decision and one QR/outbox event.

Recovery: restore DB and immutable PDFs to backup environment, verify approval IDs and hashes.

External round-trip: source Send to Secretary -> DAT Receive/Open/Print/Forward -> approve/reject -> signed callback -> source status/stamp update.

Notification: default approval levels 1/2; configured level 3; duplicate phone deduplication; retries.

Admin settings: versioned SLA, hierarchy sync, RBAC overrides, themes and audit history.

Deliver role-based user manuals and source-developer integration guide, run secretary training and record sign-off.

Change requests logged with scope, impact on WBS dates/costs, approval and versioned baseline.

Reference sources: Ollama https://docs.ollama.com/quickstart ; vLLM https://docs.vllm.ai/en/v0.17.1/serving/openai_compatible_server/ ; PaddleOCR https://github.com/PaddlePaddle/PaddleOCR ; Proxmox Backup https://pbs.proxmox.com/docs/ . These support candidate technology descriptions, not the indicative budgets or dates.


### 42. Version history

v6.2 (23 Dec 2026): consolidated earlier DAT business requirements from available v4.0 source and agreed v5.0/v5.1 decisions; added source-generated revision IDs, project charter, scope, RACI, dated WBS, cost scenarios, primary/backup servers, local AI selection, risks, gates and external round-trip integration. Draft for sponsor sign-off.


### 44. Master v6.2 canonical business and technical baseline

This section is an integrated clarification of the preceding sections. Any historical cost, optional-AI, legacy-only workflow, old source ID or early conceptual diagram is NOT an active instruction. Master PRD v6.2 is the sole business requirements authority for subsequent Build Specification Pack. Do not implement an unresolved TBD as an invented default.


### 44.1 Decision and release rules


- Policy | Confirmed rule
- Director decisions | Approve, Reject or Request Revision. One committed decision per revision; first valid transaction wins; competing request HTTP 409.
- Director annotations | Pen, highlight, text notes, signature optional and always available. Save, autosave, Back or signature alone NEVER approve.
- Secretary reasons | Secretary supplies mandatory reason for Reject or Request Revision before manual release. Director is not required to type a reason.
- Approved release | Mode MANUAL, AUTOMATIC or HYBRID set by admin. HYBRID default: reminder after 4 working hours, auto-release after 24 calendar hours if not on HOLD. Configurable time and enablement.
- Rejected/Revision release | Always MANUAL, never auto-release; no reason means no release.
- Secretary Hold | Permitted for approved decisions; blocks auto-release until resolved; cannot alter Director decision.
- Source acknowledgment | Signed idempotent callback after release; external notification only after successful ACK.
- Notification modes | DAT_ONLY, SOURCE_ONLY, BOTH, DISABLED configurable; default SOURCE_ONLY if source supports notification; DAT in-app Secretary notification remains.
- WA recipients | Default approval level 1 PIC and level 2 Manager; other levels admin configurable; prevent duplicate logical events.


### 44.2 Document assembly, AI pre-processing and annotation

Source sends immutable HTML main proposal, PDF/JPG/PNG attachments and approval chain. DAT converts HTML and images to PDF and merges in configured order into ONE versioned book-like PDF for Director; originals and individual attachment hashes retained. Secretary verifies completeness and order.

Before Forward to Director, AI performs OCR, deterministic original/revised comparison, legal clause/amount/date change detection, highlights and revision verification. Cache version-bound results so Director opens prepared document quickly. AI failure shows AI UNAVAILABLE but does not block Director approval if merged document is complete.

Secretary may use mouse to add colored highlights, edit, recolor or remove AI highlights. Preserve original AI suggestion and human edit/delete in append-only audit; document original remains unchanged.

Director can use stylus/pen/touch/mouse to annotate, sign, highlight and write notes. Save/auto-save/back only writes annotation drafts; approval requires explicit Approve and confirmation. Reject/Request Revision action also explicit.

Both Secretary and Director have proposal-scoped AI Chat. Requests such as highlight point 3 or highlight a sentence in red must resolve to exact document page/text coordinates; preview changes before apply. AI cannot approve/reject/release or overwrite original content.

AI output shows source document, page/section, exact compared text, source version and timestamp. Unsupported or unverifiable factual claims must be withheld with an explicit insufficiency message. No hallucinated explanations, prices or business causes.


### 44.3 Evidence-first AI Chat and external provider policy


- Source or tool | Control | Required evidence
- Proposal/document | Authorized retrieval, source snapshot hash, OCR confidence | Document ID, revision, page/section and quoted span
- DAT/ERP/finance database | Approved read-only views/parameterized query gateway, RBAC and row limits | Dataset/view, time range, query execution timestamp, relevant values
- Web research | Approved browsing connector; compare relevant listings; no fabricated price | Source name, actual URL, accessed date, exact product/spec and price
- External AI | Provider/model/base URL/API key configured by admin, keys stored in secrets vault | Provider/model, approved data classification and transfer audit

Policy B with default A: Public data may use approved external provider; Internal only with explicit admin authorization; Confidential and Restricted remain Local AI only by default. No automatic confidential-document fallback to external API.

Admin may configure Local Ollama/vLLM and approved external providers (e.g. OpenAI or Anthropic API), endpoint, model ID, capabilities, timeout, priority and test connection. Codex coding-oriented models are not presumed suitable for document analysis.

If Local AI is unavailable or uncertain, Director can still approve with visible AI UNAVAILABLE warning. External fallback requires classification approval and never silently transmits restricted documents.

AI Chat must distinguish measured change from proven cause. Example: lower turnover can be reported from authorized sales data; a claim about delivery problems is forbidden unless supporting operational data was actually retrieved.

AI evidence validation is a guardrail, not a guarantee of correctness. Log retrieval/query IDs, citations, provider/model, user, document context and unsupported claims. Never expose secrets or cross-department data.


### 44.4 Infrastructure, durability and procurement


- Node | Provisional specification | Services
- Host 1 Proxmox | 16-24 physical cores, 128GB ECC, protected SSD/NVMe; DAT VM 12-16 vCPU, 48-64GB, 500GB-1TB | One Ubuntu VM, Docker Compose web/API/PostgreSQL persistent volume/Redis/integration/notification/monitoring
- Host 2 Proxmox | 16-24 physical cores, 128GB ECC, GPU 24-48GB VRAM, NVMe 2-4TB; AI VM 16-24 vCPU, 96-128GB | One Ubuntu VM, GPU passthrough, Docker OCR/inference/parser/comparison
- Server 3 PBS | Independent backup host, initial 8-16TB usable subject to retention sizing | Backups of both VMs, DB WAL/PITR and artifacts; offsite copy

PostgreSQL Docker named volume/dedicated disk survives stop/restart/recreate; forbid docker compose down -v and destructive prune. Use consistent base backups plus continuous WAL archiving, nightly PBS VM backups, monthly restore drills. Proposed RPO <=15 min and RTO <=4h require IT sign-off.

Local AI infrastructure must be installed and benchmarked before DAT production deployment. Development and source integration may run in parallel in dev/staging. AI never decides approval.

Planning-only hardware allowances: DAT host IDR 100-180m; AI host IDR 100-220m; PBS IDR 45-85m; UPS/network IDR 15-35m; tablet/stylus IDR 12-30m. Subtotal IDR 272-550m; plus 15% contingency IDR 312.8-632.5m, excluding labor/tax/recurring services. Obtain at least 3 RFQs.

Provisional go-live 30 June 2027, hypercare through 30 July 2027; supersedes historical April target. Sponsor to approve WBS dates after procurement lead times confirmed.


### 44.5 Feature flag and invariants


- Feature | Default | Constraint
- director_pen_annotation | ON | Always active as agreed; no admin OFF for this core capability
- secretary_release_mode | HYBRID | MANUAL/AUTOMATIC/HYBRID for Approved only
- auto_release_approved | ON 24 calendar hours | Hold blocks; configurable duration
- release_reminder | ON 4 working hours | No escalation required
- auto_release_rejected_or_revision | OFF permanently | Never auto-release
- ai_comparison | ON | Admin may disable specific AI feature after commissioning
- ai_provider_external | OFF by default | Admin approval and classification restrictions
- ai_chat_evidence_required | ON mandatory | No unsupported factual answers
- source_notification_mode | SOURCE_ONLY if supported | DAT_ONLY/SOURCE_ONLY/BOTH/DISABLED
- signature_required | OFF | Signature optional; approval requires explicit button
- qr_audit_anti_duplicate | ON mandatory | Not switchable


### 44.6 Release-blocking acceptance tests AT-58 to AT-79


- AT | Scenario | Expected result
- 58 | Secretary edits AI highlight | Human edit visible; original AI result retained in audit
- 59 | Secretary deletes AI highlight | Active layer hides it; audit retains deletion
- 60 | Secretary manual colored highlight | Saved with correct page and coordinates
- 61 | AI chat highlight command | Preview exact target span before apply
- 62 | Director AI chat | Document scoped, evidence citations and RBAC
- 63 | Director Back after drawing | Draft saved, no approval or Secretary Approved alert
- 64 | Director signs without Approve | Still Under Review
- 65 | Director Reject without typing reason | Rejected Pending Release; Secretary supplies reason
- 66 | Rejected without Secretary reason | Release blocked; never auto-release
- 67 | AI chat attempts approval action | Forbidden
- 68 | AI factual answer without evidence | Abstains
- 69 | Market price without live source | No invented price
- 70 | Web research price | URL, access time, matching product specs
- 71 | Database query | Approved read-only query, source/view and timestamp
- 72 | Why turnover dropped | Numbers cited; unsupported causal story withheld
- 73 | Wrong page citation | Validation fails/flags uncertainty
- 74 | Cross-department source request | Access denied
- 75 | External provider outage | No fabricated response or source
- 76 | Rejected pending release | Never auto-release
- 77 | Revision Required pending release | Never auto-release
- 78 | Approved 24h pending | Auto-release once if enabled and no Hold
- 79 | Secretary Hold | Blocks scheduled release


### 44.7 Open items for build specification

TBD (not permission to guess): exact source API payloads and sample documents, SSO tenant, database read-only views, web research connector allowlist, provider agreements and retention, GPU SKU and benchmark, document classification ownership, legal signature policy, signed callback URLs, notification provider capabilities, RPO/RTO sign-off, named RACI and vendor prices. These require explicit owners and sign-off before implementation of dependent modules.


### 43. Historical change log (v1-v4)


- Version | Date | Changes
- 1.0 | 21 Dec 2026 | Initial PRD: scope, workflow, integration, QR verification, security, KPI, architecture, roadmap
- 2.0 | 21 Dec 2026 | End-to-end flowchart, UI/UX specification, organization hierarchy and department analytics, user manual plan, release gates
- 3.0 | 21 Dec 2026 | Wireframes and additional screens, live SSE dashboard and animation spec, theme management and personalization, open-source stack and cost policy, updated roadmap (12-15 weeks), risks and acceptance tests
- 4.0 | 22 Dec 2026 | Source Application Integration Kit with Send to Secretary button, data contract, callbacks and tests; Secretary Proposal Monitoring Grid with revision rows (1, 1.1, 1.2), drill down/up, sort on all headers, in-row actions, click-recorded timestamps and note pop-ups (mandatory for rejection); project governance (RACI, environments, milestones, UAT, cutover, budget items); FR-20 to FR-22
