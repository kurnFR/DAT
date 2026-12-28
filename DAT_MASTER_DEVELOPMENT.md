# DAT MASTER DEVELOPMENT PLAN v7.1

**Authority:** `DAT_MASTER_PRD.md` canonical Sections 1–4. **Status:** development plan, not runnable repository. This file is maintained in the same Git repository and commit as the PRD.

## Non-negotiable development rules
1. Never deliver patch-only snapshots as the official release. Each release is a full integrated repository with migrations, tests, configuration examples and deployment instructions.
2. Do not silently claim SSO, PostgreSQL, real-time events or AI is functional based on schema/scaffold alone. Track `planned / implemented / tested / production-ready` separately.
3. Director save/autosave/stylus signature is never approval. Explicit Director decision and separate Secretary release, unique per revision, transactionally idempotent.
4. Reject/Request Revision are Secretary-reason-required and manual-release-only; Approved supports configurable manual/automatic/hybrid, 4 working-hour reminder, 24 calendar-hour default auto-release, Hold suspension.
5. Evidence-first AI with source/page/quote, read-only DB query provenance, verified web URL and no unsupported causal claims. External AI classification policy B default A.
6. Three identity methods: administrator-created local username/password, external source profile sync with DAT credential or verified federation, Microsoft Entra OIDC. Account linking requires verification. Shared RBAC and scope.
7. Director receives one assembled PDF; AI OCR/compare/highlights run in Secretary stage; human highlights editable/audited; Director/Secretary proposal AI Chat is permission scoped.
8. Theme gallery (six themes), dark/light/system, accessible motion and contrast, responsive iPad stylus experience, SSE live dashboards.

## Recommended repository tree
```
DAT/
  DAT_MASTER_PRD.md
  DAT_MASTER_PRD.docx
  DAT_MASTER_DEVELOPMENT.md
  AGENTS.md
  README.md
  app/                 # Next.js UI and API
  lib/                 # domain, auth, AI, integrations
  db/migrations/       # PostgreSQL schema
  tests/               # unit, integration, e2e, security, concurrency
  deploy/              # Docker Compose, Proxmox runbook, backup
  docs/                # OpenAPI, ADRs, runbooks, UAT
  .github/workflows/    # CI gates
```

## Implementation milestones and gates
| Phase | Deliverable | Exit gate |
|---|---|---|
| 0 Consolidation | Master PRD, traceability, architecture decisions, source API samples | Stakeholder approval and TBD owner list |
| 1 Infrastructure | Proxmox DAT VM, AI VM/GPU, independent PBS, TLS, WAL/PITR | AI benchmark and restore drill |
| 2 Identity | PostgreSQL user/identity/provider tables; local login, sync, Entra OIDC, MFA/RBAC | Auth and cross-department security tests |
| 3 Intake | Source send, immutable snapshots, revision ID chain, HTML+attachment merge | Duplicate/revision/assembly tests |
| 4 Secretary AI workspace | OCR/compare, editable highlights, evidence-backed chat, Forward | Page-accurate citations, human override audit |
| 5 Director workspace | iPad viewer, stylus autosave, chat, explicit 3-way decision | Save/signature never approve; one final decision |
| 6 Release & integrations | Hold, manual/hybrid release, reminder/scheduler, callback/ACK, notification modes | Concurrent release idempotency; rejection never auto |
| 7 UI & analytics | Theme gallery, dark mode, grid, SSE, dashboards, SLA | Accessibility, permissions, live event tests |
| 8 Hardening/go-live | QR/PDF integrity, security, DR, source UAT, manuals | Zero open critical/high defects; sign-offs |

## Git workflow
- `main` contains the latest integrated baseline. Feature branches and pull requests change the same master files, not separate numbered patch documents.
- PR checklist: update requirement ID and acceptance criteria; update migration/OpenAPI if affected; run unit/integration/e2e; update docs; note breaking changes; record deployment/rollback.
- Tag integrated releases (`v0.8.0`, `v0.9.0`, `v1.0.0`) and attach full repository ZIP if distribution is needed.
- A Markdown document cannot substitute for application source files. GitHub stores both documents and runnable code.

## Current implementation truth
Earlier v0.3–v0.7 artifacts were demos and scaffolds with incomplete end-to-end authentication, database, integration and deployment validation. This pack consolidates **requirements and implementation plan**, not those patch source files. No new application code or successful integration tests are claimed here.

## Open implementation inputs
Source application API and example HTML/PDF/JPG; Entra tenant/app registration; source federation capability; approved DB read-only views; web browsing allowlist; external AI provider terms; hardware RFQs and GPU benchmark; RPO/RTO, retention, signatory policy and responsible owners.
