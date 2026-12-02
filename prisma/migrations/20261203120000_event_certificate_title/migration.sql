-- Event form: the line printed on the certificate (scenarios doc J05, certificate spec). About 60 characters, written by Super Admin when the event is created.
-- Empty for the events copied from OSF; the form asks for it when one of them is edited.
ALTER TABLE osf.episodes ADD COLUMN certificate_title text;
ALTER TABLE osf.episodes ADD CONSTRAINT episodes_certificate_title_check CHECK (certificate_title IS NULL OR length(certificate_title) BETWEEN 1 AND 60);
