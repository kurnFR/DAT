ALTER TABLE users ADD COLUMN local_enabled boolean NOT NULL DEFAULT true,
 ADD COLUMN require_mfa boolean NOT NULL DEFAULT false;
CREATE TABLE identity_providers (id text PRIMARY KEY, enabled boolean NOT NULL DEFAULT false);
INSERT INTO identity_providers(id) VALUES ('ENTRA'),('SOURCE');
ALTER TABLE sessions ADD COLUMN provider text REFERENCES identity_providers;
CREATE TABLE identity_links (
 provider text REFERENCES identity_providers, subject text NOT NULL, actor text NOT NULL REFERENCES users,
 PRIMARY KEY(provider,subject), UNIQUE(provider,actor)
);
CREATE TABLE identity_codes (
 actor text REFERENCES users, purpose text CHECK(purpose IN ('ACTIVATE','RESET','MFA')),
 hash text UNIQUE NOT NULL, expires_at timestamptz NOT NULL, PRIMARY KEY(actor,purpose)
);
CREATE TABLE login_challenges (
 nonce_hash text PRIMARY KEY, browser_hash text NOT NULL, provider text NOT NULL REFERENCES identity_providers,
 expires_at timestamptz NOT NULL
);
CREATE TABLE identity_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 actor text, event text NOT NULL, provider text, happened_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TRIGGER protect_identity_events BEFORE UPDATE OR DELETE ON identity_events FOR EACH ROW EXECUTE FUNCTION freeze_record();
CREATE TRIGGER protect_identity_links BEFORE UPDATE OR DELETE ON identity_links FOR EACH ROW EXECUTE FUNCTION freeze_record();
