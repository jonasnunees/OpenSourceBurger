BEGIN;

-- Sequência global: não reinicia por data e não corta os dígitos de números maiores que 9999.
CREATE SEQUENCE osb.order_number_seq AS bigint NO CYCLE;
ALTER SEQUENCE osb.order_number_seq OWNER TO osb_writer;
REVOKE ALL ON SEQUENCE osb.order_number_seq FROM PUBLIC,osb_api;

CREATE FUNCTION osb.assign_order_number() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog,osb,pg_temp AS $$
DECLARE number text;
BEGIN
  number := nextval('osb.order_number_seq'::regclass)::text;
  NEW.code := '#' || repeat('0', greatest(0, 4-length(number))) || number;
  RETURN NEW;
END $$;
ALTER FUNCTION osb.assign_order_number() OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.assign_order_number() FROM PUBLIC,osb_api;
CREATE TRIGGER assign_order_number BEFORE INSERT ON osb.orders
FOR EACH ROW EXECUTE FUNCTION osb.assign_order_number();

COMMIT;
