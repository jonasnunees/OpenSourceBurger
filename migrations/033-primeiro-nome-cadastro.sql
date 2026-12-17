-- Alinha o banco ao cadastro por primeiro nome; identidade e permissões preservadas.
BEGIN;
CREATE OR REPLACE FUNCTION osb.complete_signup(p_name text, p_phone text, p_marketing boolean, p_accepted_at timestamptz)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, osb, pg_temp AS $$
DECLARE uid text := osb.current_customer();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED' USING ERRCODE='28000'; END IF;
  IF coalesce(length(trim(p_name)),0) NOT BETWEEN 1 AND 150
    OR p_name ~ '[[:cntrl:]]'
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
REVOKE ALL ON FUNCTION osb.complete_signup(text,text,boolean,timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION osb.complete_signup(text,text,boolean,timestamptz) TO osb_api;
COMMIT;
