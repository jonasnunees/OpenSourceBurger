BEGIN;
-- Permissão transitória necessária para transferir a propriedade dos objetos.
GRANT CREATE ON SCHEMA osb TO osb_writer;
-- Registro independente do checkout legado: não aplica cupons, resgates ou pontos antigos.
CREATE TABLE IF NOT EXISTS osb.web_orders (
  numero bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  request_key uuid NOT NULL UNIQUE,
  capability_hash text NOT NULL,
  owner_id text,
  input_hash text NOT NULL,
  dados jsonb NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  situacao text NOT NULL DEFAULT 'registrado' CHECK (situacao IN ('registrado','confirmado','em_preparo','saiu_entrega','pronto_retirada','concluido','cancelado'))
);
ALTER TABLE osb.web_orders OWNER TO osb_writer;
ALTER TABLE osb.web_orders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON osb.web_orders FROM PUBLIC, osb_api;
CREATE INDEX IF NOT EXISTS web_orders_owner ON osb.web_orders(owner_id, numero DESC);

CREATE OR REPLACE FUNCTION osb.web_order(p_action text, p_key uuid, p_cap text, p_hash text, p_data jsonb, p_catalog jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,osb,pg_temp AS $$
DECLARE pedido osb.web_orders; dono text := nullif(current_setting('osb.user_id',true),''); atual jsonb; hora timestamp;
BEGIN
  IF p_action IS NULL OR p_action NOT IN ('historico','consultar','registrar') THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
  IF p_action = 'historico' THEN
    IF dono IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
    RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('numero',numero::text,'criadoEm',criado_em,'dados',dados,'situacao',situacao) ORDER BY numero DESC),'[]') FROM (SELECT * FROM osb.web_orders WHERE owner_id=dono ORDER BY numero DESC LIMIT 50) h);
  END IF;
  IF p_cap IS NULL OR p_cap !~ '^[a-f0-9]{64}$' OR p_key IS NULL THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
  -- Serializa inclusive duas chamadas concorrentes da mesma tentativa.
  PERFORM pg_advisory_xact_lock(hashtextextended(p_key::text, 15));
  SELECT * INTO pedido FROM osb.web_orders WHERE request_key=p_key;
  IF FOUND THEN
    IF pedido.capability_hash<>p_cap OR pedido.owner_id IS DISTINCT FROM dono THEN RAISE EXCEPTION 'ORDER_NOT_FOUND'; END IF;
    IF p_action='registrar' AND pedido.input_hash IS DISTINCT FROM p_hash THEN RAISE EXCEPTION 'REQUEST_CHANGED'; END IF;
  ELSIF p_action='consultar' THEN
    RETURN NULL;
  ELSIF p_action='registrar' THEN
    IF p_hash IS NULL OR p_data IS NULL OR jsonb_typeof(p_data)<>'object' THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
    hora := clock_timestamp() AT TIME ZONE 'America/Sao_Paulo';
    IF extract(isodow FROM hora)=1 OR hora::time < time '18:00' OR hora::time >= time '24:00' THEN RAISE EXCEPTION 'STORE_CLOSED'; END IF;
    -- O catálogo fica bloqueado durante a comparação e o registro, evitando preço antigo em uma corrida.
    PERFORM id FROM osb.products WHERE available=true AND id<>'promo_5' ORDER BY id FOR SHARE;
    SELECT jsonb_agg(to_jsonb(p) ORDER BY p.id) INTO atual FROM
      (SELECT id, category_id AS "categoryId", name, description, price_cents AS price, option_groups AS "optionGroups", starting_price AS "startingPrice", customizable, available FROM osb.products WHERE available=true AND id<>'promo_5') p;
    SELECT jsonb_agg(value ORDER BY value->>'id') INTO p_catalog FROM jsonb_array_elements(p_catalog);
    IF atual IS DISTINCT FROM p_catalog THEN RAISE EXCEPTION 'CATALOG_CHANGED'; END IF;
    INSERT INTO osb.web_orders(request_key,capability_hash,owner_id,input_hash,dados) VALUES(p_key,p_cap,dono,p_hash,p_data) RETURNING * INTO pedido;
  ELSE RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
  RETURN jsonb_build_object('numero',pedido.numero::text,'criadoEm',pedido.criado_em,'dados',pedido.dados,'situacao',pedido.situacao);
END $$;
ALTER FUNCTION osb.web_order(text,uuid,text,text,jsonb,jsonb) OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.web_order(text,uuid,text,text,jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION osb.web_order(text,uuid,text,text,jsonb,jsonb) TO osb_api;
REVOKE CREATE ON SCHEMA osb FROM osb_writer;
COMMIT;
