ALTER TABLE users DROP CONSTRAINT users_role_check,
 ADD CHECK(role IN ('PIC','MANAGER','SECRETARY','DIRECTOR','RECORDER','CONTROL','SOURCE','LEAD','AUDITOR')),
 ADD CHECK(role NOT IN ('LEAD','AUDITOR') OR require_mfa);
CREATE TABLE presentation (
 actor text PRIMARY KEY REFERENCES users, settings jsonb NOT NULL, changed_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE presentation_policies (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, dept text NOT NULL REFERENCES departments,
 locks jsonb NOT NULL, actor text NOT NULL, changed_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE reporting_access (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actor text NOT NULL REFERENCES users,
 allowed boolean NOT NULL, reason text NOT NULL, changed_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE report_exports (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actor text NOT NULL REFERENCES users,
 role text NOT NULL, dept text NOT NULL REFERENCES departments, filters jsonb NOT NULL,
 revision_count integer NOT NULL, digest text NOT NULL, created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TRIGGER protect_exports BEFORE UPDATE OR DELETE ON report_exports FOR EACH ROW EXECUTE FUNCTION freeze_record();
CREATE TRIGGER protect_grants BEFORE UPDATE OR DELETE ON reporting_access FOR EACH ROW EXECUTE FUNCTION freeze_record();
CREATE TRIGGER protect_locks BEFORE UPDATE OR DELETE ON presentation_policies FOR EACH ROW EXECUTE FUNCTION freeze_record();
CREATE INDEX reporting_grants ON reporting_access(actor,id DESC);
CREATE INDEX review_receipts ON review_events(revision,occurred_at) WHERE event='RECEIVED';
CREATE INDEX revision_parent ON revisions(proposal,revision_no DESC,snapshot_no DESC);
CREATE INDEX revision_submit ON audit(revision,happened_at) WHERE event='SUBMITTED';

-- Pin the draft attachments separately from the mutable metadata.
CREATE FUNCTION draft_fingerprint(d uuid) RETURNS text LANGUAGE sql STABLE AS $$
 SELECT encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_array(id,ordinal,filename,mime,hash,scan)
 ORDER BY ordinal)::text,'[]'),'UTF8')),'hex') FROM files WHERE draft_id=d
$$;
ALTER TABLE drafts ADD COLUMN fingerprint text;
UPDATE drafts SET fingerprint=draft_fingerprint(id) WHERE NOT submitted;
CREATE FUNCTION reject_sealed_attachment() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.revision IS NOT NULL AND EXISTS(SELECT 1 FROM book_inputs WHERE revision=NEW.revision)
 THEN RAISE EXCEPTION 'Sealed attachment list'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER prevent_late_attachment BEFORE INSERT OR UPDATE OF revision ON files
 FOR EACH ROW EXECUTE FUNCTION reject_sealed_attachment();
