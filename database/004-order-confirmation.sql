BEGIN;
-- A chave aleatória permite consultar o comprovante; a identidade do cliente também deve corresponder.
CREATE FUNCTION osb.order_confirmation(p_request uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog,osb,pg_temp AS $$
DECLARE receipt jsonb;
BEGIN
  SELECT to_jsonb(o) - 'request_key' - 'request_hash' - 'user_id' INTO receipt
  FROM osb.orders o WHERE request_key=p_request
    AND coalesce(user_id,'')=coalesce(osb.current_customer(),'');
  IF receipt IS NULL THEN RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE='P0002'; END IF;
  RETURN receipt;
END $$;
ALTER FUNCTION osb.order_confirmation(uuid) OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.order_confirmation(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION osb.order_confirmation(uuid) TO osb_api;
COMMIT;
