-- Aplicar somente após aprovação, usando o proprietário do banco.
-- Não modifica contas do Neon nem reaplica as funções antigas do projeto.
BEGIN;

-- A troca de proprietário exige CREATE no schema. A permissão é temporária,
-- dentro desta transação, e é retirada antes do commit.
GRANT CREATE ON SCHEMA osb TO osb_writer;

CREATE TABLE osb.signup_limits (
  key_hash text PRIMARY KEY CHECK (key_hash ~ '^[a-f0-9]{64}$'),
  attempts integer NOT NULL CHECK (attempts > 0),
  expires_at timestamptz NOT NULL
);
ALTER TABLE osb.signup_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON osb.signup_limits FROM PUBLIC, osb_api;
ALTER TABLE osb.signup_limits OWNER TO osb_writer;

-- Apenas o contador atômico é exposto ao papel da aplicação; a tabela não é.
CREATE FUNCTION osb.consume_signup_limit(p_key text, p_limit integer, p_seconds integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, osb, pg_temp AS $$
DECLARE allowed boolean := false;
BEGIN
  IF p_key !~ '^[a-f0-9]{64}$' OR p_limit NOT BETWEEN 1 AND 1000
    OR p_seconds NOT BETWEEN 1 AND 86400 THEN
    RAISE EXCEPTION 'INVALID_LIMIT' USING ERRCODE='22023';
  END IF;
  DELETE FROM osb.signup_limits WHERE key_hash IN (
    SELECT key_hash FROM osb.signup_limits WHERE expires_at < now() LIMIT 100
  );
  INSERT INTO osb.signup_limits(key_hash, attempts, expires_at)
    VALUES(p_key, 1, now() + make_interval(secs => p_seconds))
    ON CONFLICT(key_hash) DO UPDATE SET attempts = osb.signup_limits.attempts + 1
    WHERE osb.signup_limits.attempts < p_limit
    RETURNING true INTO allowed;
  RETURN coalesce(allowed, false);
END;
$$;

-- O perfil só é gravado depois de conferir sessão e e-mail no Neon.
-- Nova tentativa conserva os dados e o aceite de perfis já completos.
CREATE FUNCTION osb.complete_signup(p_name text, p_phone text, p_marketing boolean, p_accepted_at timestamptz)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, osb, pg_temp AS $$
DECLARE uid text := osb.current_customer();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED' USING ERRCODE='28000'; END IF;
  IF coalesce(length(trim(p_name)),0) NOT BETWEEN 3 AND 150 OR position(' ' in trim(p_name)) = 0
    OR (p_phone IS NOT NULL AND p_phone !~ '^[0-9]{10,11}$') OR p_marketing IS NULL
    OR p_accepted_at IS NULL OR p_accepted_at > now() OR p_accepted_at < now() - interval '24 hours' THEN
    RAISE EXCEPTION 'INVALID_SIGNUP' USING ERRCODE='22023';
  END IF;
  INSERT INTO osb.profiles(id, name, phone, marketing, terms_accepted_at)
    VALUES(uid, trim(p_name), p_phone, p_marketing, p_accepted_at)
    ON CONFLICT(id) DO UPDATE SET terms_accepted_at = EXCLUDED.terms_accepted_at, updated_at = now()
    WHERE osb.profiles.terms_accepted_at IS NULL;
  RETURN uid;
END;
$$;

REVOKE ALL ON FUNCTION osb.consume_signup_limit(text,integer,integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION osb.complete_signup(text,text,boolean,timestamptz) FROM PUBLIC;
-- Reutiliza o proprietário restrito das funções de gravação existentes.
-- Nenhuma função da aplicação passa a executar com o proprietário geral do banco.
ALTER FUNCTION osb.consume_signup_limit(text,integer,integer) OWNER TO osb_writer;
ALTER FUNCTION osb.complete_signup(text,text,boolean,timestamptz) OWNER TO osb_writer;
GRANT EXECUTE ON FUNCTION osb.consume_signup_limit(text,integer,integer) TO osb_api;
GRANT EXECUTE ON FUNCTION osb.complete_signup(text,text,boolean,timestamptz) TO osb_api;
REVOKE CREATE ON SCHEMA osb FROM osb_writer;
COMMIT;
