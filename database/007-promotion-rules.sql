BEGIN;
-- As regras ficam separadas da apresentação e são preservadas ao reinserir o catálogo inicial.
CREATE TABLE osb.promotion_rules (
  product_id text PRIMARY KEY,
  allowed_fulfillments text[] NOT NULL CHECK (
    cardinality(allowed_fulfillments) > 0 AND
    allowed_fulfillments <@ ARRAY['delivery','pickup','local']::text[]
  )
);
INSERT INTO osb.promotion_rules VALUES
  ('promo_1', ARRAY['delivery','pickup']),
  ('promo_2', ARRAY['pickup']),
  ('promo_3', ARRAY['delivery','pickup']),
  ('promo_4', ARRAY['delivery']),
  ('promo_5', ARRAY['delivery','pickup']),
  ('promo_6', ARRAY['pickup']);
REVOKE ALL ON osb.promotion_rules FROM PUBLIC, osb_api;
GRANT SELECT, UPDATE ON osb.promotion_rules TO osb_writer;

-- Executa dentro de place_order: uma rejeição desfaz o pedido inteiro e seus efeitos.
CREATE FUNCTION osb.validate_promotion_fulfillment() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog,osb,pg_temp AS $$
DECLARE allowed text[]; mode text;
BEGIN
  SELECT allowed_fulfillments INTO allowed FROM osb.promotion_rules WHERE product_id=NEW.product_id FOR SHARE;
  IF FOUND THEN
    SELECT fulfillment INTO mode FROM osb.orders WHERE id=NEW.order_id;
    IF mode IS NULL OR NOT (mode=ANY(allowed)) THEN
      RAISE EXCEPTION 'PROMOTION_FULFILLMENT' USING ERRCODE='22023';
    END IF;
  END IF;
  RETURN NEW;
END $$;
ALTER FUNCTION osb.validate_promotion_fulfillment() OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.validate_promotion_fulfillment() FROM PUBLIC, osb_api;
CREATE TRIGGER promotion_fulfillment BEFORE INSERT OR UPDATE ON osb.order_items
FOR EACH ROW EXECUTE FUNCTION osb.validate_promotion_fulfillment();
COMMIT;

