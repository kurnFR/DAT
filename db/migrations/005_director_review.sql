ALTER TABLE users DROP CONSTRAINT users_role_check,
 ADD CHECK(role IN ('SECRETARY','PIC','MANAGER','SOURCE','DIRECTOR','RECORDER','CONTROL')),
 ADD CHECK(role NOT IN ('DIRECTOR','RECORDER','CONTROL') OR require_mfa);
ALTER TABLE sessions ADD COLUMN mfa_verified boolean NOT NULL DEFAULT false;

CREATE TABLE review_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 revision uuid NOT NULL REFERENCES revisions,
 actor text NOT NULL REFERENCES users, role text NOT NULL,
 event text NOT NULL, payload jsonb NOT NULL DEFAULT '{}',
 occurred_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE UNIQUE INDEX review_once ON review_events(revision,event) WHERE event IN ('RECEIVED','PRINTED');
CREATE INDEX review_history ON review_events(revision,id);

CREATE TABLE review_analysis (
 revision uuid PRIMARY KEY, book_hash text NOT NULL, model text NOT NULL,
 lines jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(revision,book_hash) REFERENCES books(revision,hash)
);
CREATE TABLE review_layers (
 revision uuid NOT NULL, book_hash text NOT NULL,
 actor text NOT NULL REFERENCES users, version integer NOT NULL CHECK(version>0),
 marks jsonb NOT NULL CHECK(jsonb_typeof(marks)='array'), note text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(revision,actor,version),
 FOREIGN KEY(revision,actor,book_hash) REFERENCES book_access(revision,actor,book_hash)
);
CREATE TABLE review_cases (
 revision uuid PRIMARY KEY, book_hash text NOT NULL,
 secretary text NOT NULL REFERENCES users, manifest_hash text NOT NULL,
 ai_status text NOT NULL CHECK(ai_status IN ('READY','UNAVAILABLE')),
 forwarded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(revision,book_hash),
 FOREIGN KEY(revision,secretary,book_hash) REFERENCES book_access(revision,actor,book_hash)
);
CREATE TABLE director_decisions (
 revision uuid PRIMARY KEY, book_hash text NOT NULL,
 id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
 actor text NOT NULL REFERENCES users, method text NOT NULL CHECK(method IN ('ELECTRONIC','PAPER')),
 outcome text NOT NULL CHECK(outcome IN ('APPROVED','REJECTED','REVISION_REQUIRED')),
 reason text NOT NULL, scan bytea, scan_hash text, policy text NOT NULL DEFAULT 'G3-demo-1',
 decided_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(revision,book_hash) REFERENCES review_cases(revision,book_hash),
 FOREIGN KEY(revision,actor,book_hash) REFERENCES book_access(revision,actor,book_hash),
 CHECK((scan IS NULL)=(scan_hash IS NULL)),
 CHECK(scan IS NULL OR (method='PAPER' AND scan_hash=encode(sha256(scan),'hex')))
);
CREATE TABLE secretary_alerts (
 revision uuid PRIMARY KEY REFERENCES director_decisions,
 secretary text NOT NULL REFERENCES users,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE stamp_jobs (
 revision uuid PRIMARY KEY REFERENCES director_decisions,
 requested_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE approval_artifacts (
 revision uuid PRIMARY KEY REFERENCES stamp_jobs,
 token text UNIQUE NOT NULL, pdf bytea NOT NULL,
 hash text NOT NULL CHECK(hash=encode(sha256(pdf),'hex')),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE approval_revocations (
 revision uuid PRIMARY KEY REFERENCES director_decisions, actor text NOT NULL REFERENCES users,
 reason text NOT NULL CHECK(length(trim(reason))>0), revoked_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['review_events','review_analysis','review_layers','review_cases','director_decisions','secretary_alerts','stamp_jobs','approval_artifacts','approval_revocations'] LOOP
   EXECUTE format('CREATE TRIGGER protect_record BEFORE UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION freeze_record()',t);
 END LOOP;
END $$;

-- Read-only, fabricated observations. No source database connection.
CREATE VIEW demo_turnover AS SELECT * FROM (VALUES
 ('A','2026-10',12000000),('A','2026-11',10000000),
 ('B','2026-10',8000000),('B','2026-11',7000000)
) AS t(dept,period,idr);
