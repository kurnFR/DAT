-- Delivery state belongs to a single recipient of an immutable local workflow event.
ALTER TABLE mail_queue
  ADD COLUMN message_key uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  ADD COLUMN state text NOT NULL DEFAULT 'PENDING'
    CHECK (state IN ('PENDING','SENDING','RETRY','CAPTURED','SUPPRESSED','FAILED')),
  ADD COLUMN attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  ADD COLUMN next_at timestamptz DEFAULT clock_timestamp(),
  ADD COLUMN captured_at timestamptz,
  ADD COLUMN envelope jsonb,
  ADD CHECK ((state='CAPTURED')=(captured_at IS NOT NULL)),
  ADD CHECK ((state='CAPTURED')=(envelope IS NOT NULL)),
  ADD CHECK ((state IN ('PENDING','SENDING','RETRY'))=(next_at IS NOT NULL));
CREATE INDEX local_mail_due ON mail_queue(next_at,id) WHERE next_at IS NOT NULL;
