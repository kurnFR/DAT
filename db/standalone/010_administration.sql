-- The workflow enforces the base role. A named profile cannot grant ADMIN.
CREATE TABLE role_profiles (
 id text PRIMARY KEY, name text NOT NULL, description text NOT NULL,
 base text NOT NULL CHECK(base IN ('SECRETARY','PIC','MANAGER','DIRECTOR','RECORDER','CONTROL','LEAD','AUDITOR')),
 UNIQUE(id,base)
);
CREATE UNIQUE INDEX unique_profile_name ON role_profiles(lower(name));
ALTER TABLE users ADD COLUMN profile_id text,
 ADD COLUMN archived_at timestamptz,
 ADD FOREIGN KEY (profile_id,role) REFERENCES role_profiles(id,base),
 ADD CHECK (archived_at IS NULL OR (NOT active AND NOT local_enabled AND role <> 'ADMIN'));

-- Each edit appends a complete rule snapshot, including disable/delete operations.
CREATE TABLE sop_versions (
 id uuid NOT NULL, version integer NOT NULL CHECK(version>0),
 author text NOT NULL REFERENCES users, created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 name text NOT NULL, instruction text NOT NULL,
 kind text NOT NULL CHECK(kind IN ('HIGHLIGHT','REQUIRED','EXCLUDE','CHECKLIST')),
 keywords text[] NOT NULL, dept text REFERENCES departments, category text NOT NULL,
 enabled boolean NOT NULL, deleted boolean NOT NULL DEFAULT false,
 PRIMARY KEY(id,version), CHECK(NOT (deleted AND enabled))
);
CREATE TRIGGER protect_sop BEFORE UPDATE OR DELETE ON sop_versions FOR EACH ROW EXECUTE FUNCTION freeze_record();
CREATE VIEW current_sop AS SELECT * FROM (
 SELECT DISTINCT ON(id) * FROM sop_versions ORDER BY id, version DESC
) latest WHERE NOT deleted;
-- Example review prompts, not corporate approval criteria.
INSERT INTO sop_versions(id,version,author,name,instruction,kind,keywords,category,enabled)
VALUES
(gen_random_uuid(),1,'ADMIN','Nilai pengajuan','Bandingkan nilai total dengan rincian biaya dan bukti persetujuan awal.','HIGHLIGHT',ARRAY['total','Rp ','harga','unit'],'',true),
(gen_random_uuid(),1,'ADMIN','Jadwal dan pembayaran','Periksa tanggal, jatuh tempo dan syarat pembayaran pada dokumen asli.','HIGHLIGHT',ARRAY['tanggal','klausul','pembayaran','jatuh tempo'],'',true);
