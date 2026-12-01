-- Same lockdown as DEP-1, for schema `one`: the Supabase Data API roles get nothing; the app connects as the table owner.
-- Row Level Security on with no policies. On plain Postgres (local, CI) the Supabase roles do not exist and the revokes are skipped.
DO $$
DECLARE t record; r text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'one' LOOP
    EXECUTE format('ALTER TABLE one.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON SCHEMA one FROM %I', r);
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA one FROM %I', r);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA one REVOKE ALL ON TABLES FROM %I', r);
    END IF;
  END LOOP;
END $$;
