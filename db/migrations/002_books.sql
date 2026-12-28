-- Seal the file list at acceptance, before rendering on first Secretary access.
CREATE TABLE book_inputs (
 revision uuid PRIMARY KEY REFERENCES receipts(revision),
 file_ids uuid[] NOT NULL CHECK (cardinality(file_ids) BETWEEN 1 AND 5)
);
INSERT INTO book_inputs
 SELECT r.revision, ARRAY(SELECT id FROM files WHERE revision=r.revision ORDER BY ordinal)
 FROM receipts r;

CREATE FUNCTION seal_inputs() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO book_inputs VALUES
   (NEW.revision, ARRAY(SELECT id FROM files WHERE revision=NEW.revision ORDER BY ordinal));
 RETURN NEW;
END $$;
CREATE TRIGGER seal_on_receipt AFTER INSERT ON receipts FOR EACH ROW EXECUTE FUNCTION seal_inputs();

CREATE TABLE books (
 revision uuid PRIMARY KEY REFERENCES book_inputs,
 format_version int NOT NULL CHECK(format_version=1),
 pdf bytea NOT NULL CHECK(octet_length(pdf)>0),
 hash text NOT NULL CHECK(hash=encode(sha256(pdf),'hex')),
 pages int NOT NULL CHECK(pages>0),
 manifest jsonb NOT NULL CHECK(jsonb_array_length(manifest) BETWEEN 1 AND 5),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(revision,hash)
);
CREATE TABLE book_access (
 revision uuid NOT NULL, actor text NOT NULL REFERENCES users, book_hash text NOT NULL,
 first_requested_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(revision,actor,book_hash),
 FOREIGN KEY(revision,book_hash) REFERENCES books(revision,hash)
);
CREATE TRIGGER protect_inputs BEFORE UPDATE OR DELETE ON book_inputs FOR EACH ROW EXECUTE FUNCTION freeze_record();
CREATE TRIGGER protect_book BEFORE UPDATE OR DELETE ON books FOR EACH ROW EXECUTE FUNCTION freeze_record();
CREATE TRIGGER protect_access BEFORE UPDATE OR DELETE ON book_access FOR EACH ROW EXECUTE FUNCTION freeze_record();

-- G1 confirmations have no preview evidence. Preserve them without inventing a hash.
ALTER TABLE audit ADD COLUMN book_hash text,
 ADD FOREIGN KEY(revision,actor,book_hash) REFERENCES book_access(revision,actor,book_hash),
 ADD CONSTRAINT verified_book CHECK ((event='VERIFIED')=(book_hash IS NOT NULL)) NOT VALID;
