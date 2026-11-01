BEGIN;
-- Contas locais da demonstração, sem vínculo ou compartilhamento de e-mail.
INSERT INTO osb.staff(user_id,role) VALUES ('portfolio-admin','admin'),('portfolio-employee','employee') ON CONFLICT DO NOTHING;
CREATE TABLE osb.staff_login_attempts(username text PRIMARY KEY, attempts integer NOT NULL, window_start timestamptz NOT NULL);
ALTER TABLE osb.staff_login_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE osb.staff_login_attempts FORCE ROW LEVEL SECURITY;
CREATE POLICY writer_access ON osb.staff_login_attempts TO osb_writer USING(true) WITH CHECK(true);
GRANT SELECT,INSERT,UPDATE ON osb.staff_login_attempts TO osb_writer;
CREATE FUNCTION osb.staff_login_attempt(p_username text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,osb,pg_temp AS $$
DECLARE count integer;
BEGIN
 IF p_username NOT IN ('admin','funcionario') THEN RETURN false; END IF;
 INSERT INTO osb.staff_login_attempts VALUES(p_username,1,now())
 ON CONFLICT(username) DO UPDATE SET
 attempts=CASE WHEN osb.staff_login_attempts.window_start < now()-interval '15 minutes' THEN 1 ELSE osb.staff_login_attempts.attempts+1 END,
 window_start=CASE WHEN osb.staff_login_attempts.window_start < now()-interval '15 minutes' THEN now() ELSE osb.staff_login_attempts.window_start END
 RETURNING attempts INTO count;
 RETURN count<=10;
END $$;
ALTER FUNCTION osb.staff_login_attempt(text) OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.staff_login_attempt(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION osb.staff_login_attempt(text) TO osb_api;
COMMIT;
