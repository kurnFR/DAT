-- Executed as the non-superuser schema owner after migrations.
GRANT SELECT ON ALL TABLES IN SCHEMA public TO dat_app;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO dat_app;
GRANT INSERT ON approval_artifacts, approval_revocations, audit, book_access,
 book_inputs, books, callback_acks, callbacks, correction_requests, delivery_attempts,
 delivery_jobs, demo_message_routes, demo_messages, demo_source_results,
 director_decisions, drafts, files, identity_events, integration_incidents,
 login_challenges, messaging_consent, presentation, proposals, publications,
 receipts, release_events, release_plans, releases, report_exports, review_analysis,
 review_cases, review_events, review_layers, revision_policies, revisions,
 secretary_alerts, sessions, stamp_jobs TO dat_app;
GRANT DELETE ON files, sessions, identity_codes, login_challenges TO dat_app;
GRANT UPDATE ON drafts, files, presentation TO dat_app;
GRANT UPDATE (salt, password_hash, local_enabled, failures, locked_until) ON users TO dat_app;
-- Row locks need UPDATE on at least one column, including on immutable tables.
GRANT UPDATE (id) ON proposals, departments, identity_providers TO dat_app;
GRANT UPDATE (revision) ON book_inputs, stamp_jobs TO dat_app;
GRANT UPDATE (digest) ON sessions TO dat_app;
