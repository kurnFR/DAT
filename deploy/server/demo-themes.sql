-- Only the synthetic picker stores these sessions. They have no users row
-- and cannot authenticate through the proposal or standalone admin paths.
DO $$
BEGIN
 IF current_database() <> 'dat_pilot' OR current_setting('cluster_name') <> 'dat-pilot'
    OR current_user <> 'dat_owner' THEN
    RAISE EXCEPTION 'Expected DAT pilot owner';
 END IF;
END $$;
CREATE TABLE IF NOT EXISTS demo_theme_sessions (
 digest text PRIMARY KEY,
 expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS demo_theme_changes (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 administrator text NOT NULL CHECK (administrator='DEMO-ADMIN'),
 action text NOT NULL CHECK (action IN ('THEME:*','THEME:A','THEME:B')),
 target jsonb NOT NULL,
 occurred_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
GRANT SELECT, INSERT, DELETE, UPDATE (digest) ON demo_theme_sessions TO dat_app;
GRANT SELECT, INSERT ON demo_theme_changes TO dat_app;
GRANT USAGE ON SEQUENCE demo_theme_changes_id_seq TO dat_app;
