CREATE TABLE departments (id text PRIMARY KEY, name text UNIQUE NOT NULL);
CREATE TABLE users (
 id text PRIMARY KEY, name text NOT NULL, dept text NOT NULL REFERENCES departments,
 role text NOT NULL CHECK (role IN ('SECRETARY','PIC','MANAGER','SOURCE')),
 manager text REFERENCES users, active boolean NOT NULL DEFAULT true,
 salt bytea, password_hash bytea, failures int NOT NULL DEFAULT 0, locked_until timestamptz,
 CHECK ((role='PIC')=(manager IS NOT NULL)),
 CHECK (role='SOURCE' OR (salt IS NOT NULL AND password_hash IS NOT NULL))
);
CREATE TABLE sessions (
 digest text PRIMARY KEY, actor text NOT NULL REFERENCES users, expires_at timestamptz NOT NULL
);
CREATE TABLE drafts (
 id uuid PRIMARY KEY, actor text NOT NULL REFERENCES users, dept text NOT NULL REFERENCES departments,
 version int NOT NULL DEFAULT 1, fields jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(),
 submitted boolean NOT NULL DEFAULT false
);
CREATE TABLE proposals (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), seq bigint UNIQUE GENERATED ALWAYS AS IDENTITY,
 dept text NOT NULL REFERENCES departments, channel text NOT NULL CHECK(channel IN ('MANUAL','SOURCE')),
 pic text NOT NULL REFERENCES users, manager text NOT NULL REFERENCES users,
 uploader text NOT NULL REFERENCES users, title text NOT NULL, number text NOT NULL, category text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX proposal_scope ON proposals(dept,created_at DESC);
CREATE TABLE revisions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), proposal uuid NOT NULL REFERENCES proposals,
 revision_no int NOT NULL DEFAULT 0 CHECK(revision_no=0), evidence jsonb NOT NULL,
 source_system text, source_record text, root_record text, draft_id uuid UNIQUE REFERENCES drafts,
 UNIQUE(proposal,revision_no), UNIQUE(source_system,source_record), UNIQUE(source_system,root_record,revision_no),
 CHECK ((draft_id IS NOT NULL AND source_system IS NULL AND source_record IS NULL AND root_record IS NULL)
   OR (draft_id IS NULL AND source_system IS NOT NULL AND source_record IS NOT NULL AND root_record IS NOT NULL AND root_record=source_record))
);
CREATE TABLE files (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), draft_id uuid REFERENCES drafts, revision uuid REFERENCES revisions,
 ordinal int NOT NULL CHECK(ordinal BETWEEN 1 AND 5), filename text NOT NULL, mime text NOT NULL,
 bytes bytea NOT NULL CHECK(octet_length(bytes) BETWEEN 1 AND 2097152),
 hash text NOT NULL, scan text NOT NULL CHECK(scan IN ('CLEAN','QUARANTINED')),
 version_ref text, UNIQUE(revision,ordinal), UNIQUE(draft_id,ordinal),
 CHECK ((draft_id IS NULL)<>(revision IS NULL)), CHECK (revision IS NULL OR scan='CLEAN')
);
CREATE TABLE receipts (
 actor text REFERENCES users, operation text, key text, fingerprint text NOT NULL,
 revision uuid NOT NULL UNIQUE REFERENCES revisions, PRIMARY KEY(actor,operation,key)
);
CREATE TABLE audit (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, revision uuid NOT NULL REFERENCES revisions,
 actor text NOT NULL REFERENCES users, role text NOT NULL, event text NOT NULL CHECK(event IN ('SUBMITTED','VERIFIED')),
 happened_at timestamptz NOT NULL DEFAULT clock_timestamp(), UNIQUE(revision,event)
);
CREATE FUNCTION freeze_record() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 RAISE EXCEPTION 'Immutable intake record';
END $$;
CREATE TRIGGER protect_history BEFORE UPDATE OR DELETE ON audit FOR EACH ROW EXECUTE FUNCTION freeze_record();
CREATE TRIGGER protect_snapshot BEFORE UPDATE OR DELETE ON revisions FOR EACH ROW EXECUTE FUNCTION freeze_record();
CREATE TRIGGER protect_manifest BEFORE UPDATE OR DELETE ON files FOR EACH ROW WHEN (OLD.revision IS NOT NULL) EXECUTE FUNCTION freeze_record();
CREATE TRIGGER protect_receipt BEFORE UPDATE OR DELETE ON receipts FOR EACH ROW EXECUTE FUNCTION freeze_record();
CREATE TRIGGER protect_proposal BEFORE UPDATE OR DELETE ON proposals FOR EACH ROW EXECUTE FUNCTION freeze_record();
