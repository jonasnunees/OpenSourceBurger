-- Consulta restrita para bloquear e-mail existente antes da etapa de senha.
BEGIN;
GRANT CREATE ON SCHEMA osb TO osb_writer;
CREATE OR REPLACE FUNCTION osb.signup_email_exists(endereco text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog
AS $$ SELECT EXISTS(SELECT 1 FROM neon_auth."user" WHERE lower(email)=lower(trim(endereco))) $$;
ALTER FUNCTION osb.signup_email_exists(text) OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.signup_email_exists(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION osb.signup_email_exists(text) TO osb_api;
REVOKE CREATE ON SCHEMA osb FROM osb_writer;
COMMIT;
