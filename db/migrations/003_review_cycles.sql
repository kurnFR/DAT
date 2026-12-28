ALTER TABLE revisions
 DROP CONSTRAINT revisions_check,
 DROP CONSTRAINT revisions_revision_no_check,
 DROP CONSTRAINT revisions_proposal_revision_no_key,
 ADD COLUMN snapshot_no integer NOT NULL DEFAULT 0 CHECK(snapshot_no>=0),
 ADD COLUMN predecessor uuid UNIQUE REFERENCES revisions,
 ADD UNIQUE (proposal,revision_no,snapshot_no),
 ADD CHECK (revision_no>=0 AND ((revision_no=0 AND snapshot_no=0)=(predecessor IS NULL))),
 ADD CHECK (
 (draft_id IS NOT NULL AND source_system IS NULL AND source_record IS NULL AND root_record IS NULL AND revision_no=0)
 OR (draft_id IS NULL AND source_system IS NOT NULL AND source_record IS NOT NULL AND root_record IS NOT NULL
 AND snapshot_no=0 AND ((revision_no=0)=(source_record=root_record))));
CREATE TABLE correction_requests (
 revision uuid PRIMARY KEY REFERENCES revisions,
 actor text NOT NULL REFERENCES users,
 reason text NOT NULL CHECK(length(trim(reason)) BETWEEN 1 AND 500),
 requested_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
-- Test harness only. A synthetic boundary for G4, never a Director decision.
CREATE TABLE simulated_ack (
 revision uuid PRIMARY KEY REFERENCES revisions,
 outcome text NOT NULL CHECK(outcome IN ('REJECTED','REVISION_REQUIRED')),
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE integration_incidents (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 request_hash text NOT NULL,
 key_hash text NOT NULL, record_hash text NOT NULL,
 status int NOT NULL, reason text NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE reconciliation (
 incident bigint PRIMARY KEY REFERENCES integration_incidents,
 note text NOT NULL CHECK(length(trim(note)) BETWEEN 1 AND 500),
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TRIGGER protect_correction BEFORE UPDATE OR DELETE ON correction_requests FOR EACH ROW EXECUTE FUNCTION freeze_record();
CREATE TRIGGER protect_simulation BEFORE UPDATE OR DELETE ON simulated_ack FOR EACH ROW EXECUTE FUNCTION freeze_record();
CREATE TRIGGER protect_incidents BEFORE UPDATE OR DELETE ON integration_incidents FOR EACH ROW EXECUTE FUNCTION freeze_record();
CREATE TRIGGER protect_resolution BEFORE UPDATE OR DELETE ON reconciliation FOR EACH ROW EXECUTE FUNCTION freeze_record();

CREATE FUNCTION guard_revision() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE prior revisions%ROWTYPE;
BEGIN
 IF NEW.predecessor IS NOT NULL THEN
   SELECT * INTO STRICT prior FROM revisions WHERE id=NEW.predecessor;
   IF prior.proposal<>NEW.proposal THEN RAISE EXCEPTION 'Wrong parent'; END IF;
   IF NEW.draft_id IS NOT NULL THEN
     IF prior.draft_id IS NULL OR NEW.snapshot_no<>prior.snapshot_no+1 OR
        NOT EXISTS(SELECT FROM correction_requests WHERE revision=prior.id)
     THEN RAISE EXCEPTION 'Expected pending correction'; END IF;
   ELSIF prior.source_system IS DISTINCT FROM NEW.source_system OR prior.root_record IS DISTINCT FROM NEW.root_record
      OR NEW.revision_no<>prior.revision_no+1 OR NOT EXISTS(SELECT FROM simulated_ack WHERE revision=prior.id)
   THEN RAISE EXCEPTION 'Expected unlocked source predecessor'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER enforce_lineage BEFORE INSERT ON revisions FOR EACH ROW EXECUTE FUNCTION guard_revision();
CREATE INDEX incident_retries ON integration_incidents(key_hash) WHERE status=422;
CREATE INDEX incident_records ON integration_incidents(record_hash) WHERE status=422;
