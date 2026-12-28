-- Existing G3 decisions have no release mandate. Keep their automatic jobs disabled.
CREATE TABLE release_policies (
 version int GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actor text NOT NULL,
 effective_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 previous int REFERENCES release_policies, settings jsonb NOT NULL
);
INSERT INTO release_policies(actor,settings) VALUES ('migration-006',
 '{"mode":"MANUAL","automatic":false,"delayHours":24,"reminderHours":4,"startHour":9,"endHour":17,"holidays":[],"slaHours":24,"stamp":"SIMULASI","source":"DISABLED","manual":"DISABLED","notify":["PIC","MANAGER"]}');
CREATE TABLE revision_policies (
 revision uuid PRIMARY KEY REFERENCES revisions, version int NOT NULL REFERENCES release_policies
);
INSERT INTO revision_policies SELECT id,1 FROM revisions;
INSERT INTO release_policies(actor,previous,settings)
 SELECT 'migration-006',version,settings||'{"mode":"HYBRID","automatic":true,"source":"SOURCE_ONLY","manual":"DAT_ONLY"}'::jsonb
 FROM release_policies WHERE version=1;

CREATE TABLE release_plans (
 revision uuid PRIMARY KEY REFERENCES director_decisions,
 reminder_at timestamptz, due_at timestamptz,
 CHECK(reminder_at IS NULL OR due_at IS NOT NULL)
);
INSERT INTO release_plans(revision) SELECT revision FROM director_decisions;
CREATE TABLE release_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 revision uuid NOT NULL REFERENCES director_decisions, actor text NOT NULL, role text NOT NULL,
 action text NOT NULL, reason text NOT NULL DEFAULT '', happened_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 command_id uuid UNIQUE, fingerprint text
);
CREATE INDEX release_history ON release_events(revision,id DESC);
CREATE UNIQUE INDEX one_reminder ON release_events(revision) WHERE action='REMINDER';
CREATE TABLE releases (
 revision uuid PRIMARY KEY REFERENCES release_plans,
 event_id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(), actor text NOT NULL, reason text NOT NULL,
 automated boolean NOT NULL, released_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(revision,event_id)
);
CREATE TABLE callbacks (
 revision uuid PRIMARY KEY, event_id uuid NOT NULL UNIQUE, payload text NOT NULL, signature text NOT NULL,
 FOREIGN KEY(revision,event_id) REFERENCES releases(revision,event_id)
);
-- Separate receiver transaction, even when the reply is lost.
CREATE TABLE demo_source_results (
 event_id uuid PRIMARY KEY REFERENCES callbacks(event_id), revision uuid NOT NULL UNIQUE REFERENCES callbacks,
 payload jsonb NOT NULL, applied_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE callback_acks (
 event_id uuid PRIMARY KEY REFERENCES demo_source_results, revision uuid NOT NULL UNIQUE REFERENCES callbacks,
 payload text NOT NULL, signature text NOT NULL, received_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(revision,event_id) REFERENCES releases(revision,event_id)
);
CREATE TABLE publications (
 revision uuid PRIMARY KEY REFERENCES releases, pic text NOT NULL REFERENCES users, manager text NOT NULL REFERENCES users,
 completed_at timestamptz NOT NULL DEFAULT clock_timestamp(), CHECK(pic<>manager)
);
CREATE TABLE messaging_consent (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, recipient text NOT NULL REFERENCES users,
 enabled boolean NOT NULL, changed_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE delivery_jobs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), revision uuid NOT NULL REFERENCES releases,
 kind text NOT NULL CHECK(kind IN ('CALLBACK','WHATSAPP')), recipient text NOT NULL, owner text NOT NULL,
 UNIQUE(revision,kind,recipient)
);
CREATE TABLE delivery_attempts (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, job uuid NOT NULL REFERENCES delivery_jobs,
 state text NOT NULL CHECK(state IN ('RETRY','RECONCILE','REPLAY','DELIVERED','SUPPRESSED')),
 attempt int NOT NULL, detail text NOT NULL, happened_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 next_at timestamptz
);
CREATE INDEX latest_attempt ON delivery_attempts(job,id DESC);
CREATE TABLE demo_messages (
 job uuid PRIMARY KEY REFERENCES delivery_jobs, provider_id uuid UNIQUE NOT NULL DEFAULT gen_random_uuid(),
 body text NOT NULL, sent_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
-- Each sender records its own request. The simulated provider shares the logical job ID.
CREATE TABLE demo_message_routes (
 job uuid REFERENCES demo_messages, sender text CHECK(sender IN ('DAT','SOURCE')),
 requested_at timestamptz NOT NULL DEFAULT clock_timestamp(), PRIMARY KEY(job,sender)
);
CREATE VIEW delivery_status AS
 SELECT j.*,coalesce(a.state,'PENDING') state,coalesce(a.attempt,0) attempt,a.next_at,a.detail
 FROM delivery_jobs j LEFT JOIN LATERAL
 (SELECT * FROM delivery_attempts WHERE job=j.id ORDER BY id DESC LIMIT 1) a ON true;
CREATE VIEW release_status AS
 SELECT s.*,p.version,p.settings,l.event_id,l.released_at,l.automated,l.actor releaser,l.reason release_reason,
 pub.completed_at,pub.pic recipient_pic,pub.manager recipient_manager,
 coalesce((SELECT action='HOLD' FROM release_events WHERE revision=s.revision AND action IN ('HOLD','RESUME') ORDER BY id DESC LIMIT 1),false) AND l.revision IS NULL held,
 coalesce((SELECT max(id) FROM release_events WHERE revision=s.revision AND action IN ('HOLD','RESUME')),0) hold_version,
 (SELECT happened_at FROM release_events WHERE revision=s.revision AND action='REMINDER') reminded_at
 FROM release_plans s JOIN revision_policies rp USING(revision) JOIN release_policies p USING(version)
 LEFT JOIN releases l USING(revision) LEFT JOIN publications pub USING(revision);
CREATE VIEW resubmittable AS
 SELECT d.revision FROM director_decisions d JOIN publications u USING(revision)
 JOIN revisions r ON r.id=d.revision LEFT JOIN callback_acks a ON a.revision=r.id
 WHERE d.outcome IN ('REJECTED','REVISION_REQUIRED') AND (r.draft_id IS NOT NULL OR a.revision IS NOT NULL);

-- Replace the G2 constraint that restricted manual drafts to revision zero.
DO $$
DECLARE n text;
BEGIN
 SELECT conname INTO STRICT n FROM pg_constraint WHERE conrelid='revisions'::regclass
 AND contype='c' AND pg_get_constraintdef(oid) LIKE '%draft_id%';
 EXECUTE format('ALTER TABLE revisions DROP CONSTRAINT %I',n);
END $$;
ALTER TABLE revisions ADD CONSTRAINT revision_channel CHECK (
 (draft_id IS NOT NULL AND source_system IS NULL AND source_record IS NULL AND root_record IS NULL)
 OR (draft_id IS NULL AND source_system IS NOT NULL AND source_record IS NOT NULL AND root_record IS NOT NULL
 AND snapshot_no=0 AND ((revision_no=0)=(source_record=root_record))));
CREATE OR REPLACE FUNCTION guard_revision() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE prior revisions%ROWTYPE;
BEGIN
 IF NEW.predecessor IS NULL THEN RETURN NEW; END IF;
 SELECT * INTO STRICT prior FROM revisions WHERE id=NEW.predecessor;
 IF prior.proposal<>NEW.proposal OR prior.source_system IS DISTINCT FROM NEW.source_system
 OR prior.root_record IS DISTINCT FROM NEW.root_record THEN RAISE EXCEPTION 'Wrong parent or channel'; END IF;
 IF NEW.snapshot_no>0 THEN
   IF NEW.revision_no<>prior.revision_no OR NEW.snapshot_no<>prior.snapshot_no+1 OR
     NOT EXISTS(SELECT FROM correction_requests WHERE revision=prior.id)
   THEN RAISE EXCEPTION 'Expected pending correction'; END IF;
 ELSIF NEW.revision_no<>prior.revision_no+1 OR NOT EXISTS(SELECT FROM resubmittable WHERE revision=prior.id)
   OR coalesce(trim(NEW.evidence->>'revisionNote'),'')=''
 THEN RAISE EXCEPTION 'Expected completed negative predecessor and note'; END IF;
 RETURN NEW;
END $$;
DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['release_policies','revision_policies','release_plans','release_events','releases','callbacks',
 'demo_source_results','callback_acks','publications','messaging_consent','delivery_jobs','delivery_attempts','demo_messages','demo_message_routes'] LOOP
   EXECUTE format('CREATE TRIGGER protect_record BEFORE UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION freeze_record()',t);
 END LOOP;
END $$;
