BEGIN;
CREATE FUNCTION osb.update_profile(p_name text,p_phone text,p_marketing boolean)
RETURNS TABLE(id text,name text,phone text,marketing boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog,osb,pg_temp AS $$
DECLARE uid text := osb.current_customer();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED' USING ERRCODE='28000'; END IF;
  IF coalesce(length(trim(p_name)),0) NOT BETWEEN 3 AND 150
    OR position(' ' in trim(p_name)) = 0
    OR (p_phone IS NOT NULL AND p_phone !~ '^[0-9]{10,11}$')
    OR p_marketing IS NULL THEN
    RAISE EXCEPTION 'INVALID_PROFILE' USING ERRCODE='22023'; END IF;
  UPDATE osb.profiles p SET name=trim(p_name),phone=p_phone,marketing=p_marketing,updated_at=now()
    WHERE p.id=uid RETURNING p.id,p.name,p.phone,p.marketing INTO id,name,phone,marketing;
  IF NOT FOUND THEN RAISE EXCEPTION 'PROFILE_NOT_FOUND' USING ERRCODE='P0002'; END IF;
  RETURN NEXT;
END $$;
ALTER FUNCTION osb.update_profile(text,text,boolean) OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.update_profile(text,text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION osb.update_profile(text,text,boolean) TO osb_api;
COMMIT;
