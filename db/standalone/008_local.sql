-- Installed only in the clean standalone database. No demo identities.
ALTER TABLE users DROP CONSTRAINT users_role_check,
 ADD CHECK (role IN ('ADMIN','SECRETARY','PIC','MANAGER','DIRECTOR','RECORDER','CONTROL','LEAD','AUDITOR')),
 ADD COLUMN position text NOT NULL DEFAULT '',
 ADD COLUMN email text,
 ADD COLUMN otp_secret bytea,
 ADD COLUMN otp_counter bigint,
 ADD CHECK(require_mfa AND (NOT local_enabled OR otp_secret IS NOT NULL));
CREATE UNIQUE INDEX unique_mailbox ON users(lower(email));
ALTER TABLE proposals ADD CHECK(channel='MANUAL');
ALTER TABLE identity_providers ADD CHECK(NOT enabled);
CREATE TABLE account_changes(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, administrator text NOT NULL,
 action text NOT NULL, target text NOT NULL, occurred_at timestamptz NOT NULL DEFAULT clock_timestamp());
CREATE TRIGGER protect_admin BEFORE UPDATE OR DELETE ON account_changes FOR EACH ROW EXECUTE FUNCTION freeze_record();
CREATE TABLE mail_queue(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 recipient text NOT NULL REFERENCES users, revision uuid NOT NULL REFERENCES revisions,
 event text NOT NULL, created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(recipient, revision, event));
CREATE FUNCTION queue_local_mail() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_TABLE_NAME='publications' THEN
   INSERT INTO mail_queue(recipient,revision,event) VALUES(NEW.pic,NEW.revision,'PUBLISHED'),(NEW.manager,NEW.revision,'PUBLISHED');
 ELSIF TG_TABLE_NAME='review_cases' THEN
   INSERT INTO mail_queue(recipient,revision,event)
     SELECT u.id,NEW.revision,'FORWARDED' FROM users u JOIN proposals p ON u.dept=p.dept
     JOIN revisions r ON r.proposal=p.id WHERE r.id=NEW.revision AND u.active AND u.role='DIRECTOR';
 ELSE
   INSERT INTO mail_queue(recipient,revision,event)
     SELECT u.id,NEW.revision,CASE WHEN TG_TABLE_NAME='receipts' THEN 'SUBMITTED' ELSE 'DECIDED' END
     FROM users u JOIN proposals p ON u.dept=p.dept JOIN revisions r ON r.proposal=p.id
     WHERE r.id=NEW.revision AND u.active AND u.role='SECRETARY';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER local_submission AFTER INSERT ON receipts FOR EACH ROW EXECUTE FUNCTION queue_local_mail();
CREATE TRIGGER local_forward AFTER INSERT ON review_cases FOR EACH ROW EXECUTE FUNCTION queue_local_mail();
CREATE TRIGGER local_decision AFTER INSERT ON director_decisions FOR EACH ROW EXECUTE FUNCTION queue_local_mail();
CREATE TRIGGER local_publication AFTER INSERT ON publications FOR EACH ROW EXECUTE FUNCTION queue_local_mail();
INSERT INTO release_policies(actor,previous,settings)
 SELECT 'local-setup',version,settings||'{"mode":"MANUAL","automatic":false,"manual":"DISABLED","source":"DISABLED","stamp":"UJI LOKAL"}'
 FROM release_policies ORDER BY version DESC LIMIT 1;
INSERT INTO departments VALUES ('DAT','Administrasi DAT');
INSERT INTO users(id,name,dept,role,local_enabled,require_mfa,salt,password_hash)
 VALUES ('ADMIN','Administrator DAT','DAT','ADMIN',false,true,'','');
