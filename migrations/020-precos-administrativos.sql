BEGIN;
GRANT CREATE ON SCHEMA osb TO osb_writer;
-- A versão detecta inclusive alterações que retornaram ao preço anterior.
ALTER TABLE osb.products ADD COLUMN price_version integer NOT NULL DEFAULT 0;
CREATE FUNCTION osb.version_product_price() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,osb,pg_temp AS $$
BEGIN
  IF NEW.price_cents IS DISTINCT FROM OLD.price_cents OR NEW.option_groups IS DISTINCT FROM OLD.option_groups THEN
    NEW.price_version := OLD.price_version + 1;
  END IF;
  RETURN NEW;
END $$;
ALTER FUNCTION osb.version_product_price() OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.version_product_price() FROM PUBLIC,osb_api;
CREATE TRIGGER version_product_price BEFORE UPDATE ON osb.products
FOR EACH ROW EXECUTE FUNCTION osb.version_product_price();

CREATE FUNCTION osb.admin_prices_web(p_action text,p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,osb,pg_temp AS $$
DECLARE uid text:=osb.current_customer(); papel text; produto osb.products;
  tentativa osb.web_admin_requests; resultado jsonb; valores jsonb;
  gi integer; oi integer; atual integer; novo integer;
BEGIN
  SELECT role INTO papel FROM osb.staff WHERE user_id=uid FOR SHARE;
  IF papel IS DISTINCT FROM 'admin' THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF p_action='produtos' THEN
    SELECT coalesce(jsonb_agg(jsonb_build_object('id',x.id,'nome',x.name,'categoria',x.category_id,
      'disponivel',x.available,'versao',x.price_version,'precos',
      CASE WHEN EXISTS (SELECT 1 FROM jsonb_array_elements(x.option_groups) g WHERE g->>'replacesBasePrice'='true')
      THEN (SELECT coalesce(jsonb_agg(jsonb_build_object('grupo',g->>'id','opcao',o->>'id',
        'nome',(g->>'name')||': '||(o->>'name'),'preco',o->'price')),'[]'::jsonb)
        FROM jsonb_array_elements(x.option_groups) g CROSS JOIN LATERAL jsonb_array_elements(g->'options') o
        WHERE g->>'replacesBasePrice'='true')
      ELSE jsonb_build_array(jsonb_build_object('grupo','','opcao','','nome','Preço do produto','preco',x.price_cents)) END)
      ORDER BY x.category_id,x.name),'[]'::jsonb) INTO resultado FROM osb.products x WHERE x.id<>'promo_5';
    RETURN resultado;
  END IF;
  IF p_action IS DISTINCT FROM 'preco' OR jsonb_typeof(p) IS DISTINCT FROM 'object'
    OR NOT (p ?& ARRAY['acao','id','versao','grupo','opcao','anterior','preco','chave'])
    OR p - ARRAY['acao','id','versao','grupo','opcao','anterior','preco','chave'] <> '{}'::jsonb
    OR p->>'acao' IS DISTINCT FROM p_action
    OR jsonb_typeof(p->'id') IS DISTINCT FROM 'string' OR length(p->>'id') NOT BETWEEN 1 AND 200
    OR jsonb_typeof(p->'grupo') IS DISTINCT FROM 'string' OR jsonb_typeof(p->'opcao') IS DISTINCT FROM 'string'
    OR length(p->>'grupo')>200 OR length(p->>'opcao')>200
    OR jsonb_typeof(p->'chave') IS DISTINCT FROM 'string'
    OR (p->>'chave') !~ '^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$'
    OR jsonb_typeof(p->'preco') IS DISTINCT FROM 'number' OR (p->>'preco') !~ '^[0-9]{1,10}$'
    OR jsonb_typeof(p->'anterior') IS DISTINCT FROM 'number' OR (p->>'anterior') !~ '^[0-9]{1,10}$'
    OR jsonb_typeof(p->'versao') IS DISTINCT FROM 'number' OR (p->>'versao') !~ '^[0-9]{1,10}$'
    THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
  IF (p->>'preco')::bigint NOT BETWEEN 1 AND 2147483647 OR (p->>'anterior')::bigint NOT BETWEEN 1 AND 2147483647
    OR (p->>'versao')::bigint > 2147483647 OR p->'preco'=p->'anterior' THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p->>'chave',16));
  SELECT * INTO tentativa FROM osb.web_admin_requests WHERE chave=(p->>'chave')::uuid;
  IF FOUND THEN
    IF tentativa.autor<>uid OR tentativa.entrada<>p THEN RAISE EXCEPTION 'REQUEST_CHANGED'; END IF;
    RETURN tentativa.resultado;
  END IF;
  SELECT * INTO produto FROM osb.products WHERE id=p->>'id' AND id<>'promo_5' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  IF produto.price_version<>(p->>'versao')::integer THEN RAISE EXCEPTION 'STALE_RECORD'; END IF;
  novo:=(p->>'preco')::integer;
  IF p->>'grupo'='' AND p->>'opcao'='' THEN
    IF EXISTS(SELECT 1 FROM jsonb_array_elements(produto.option_groups) g WHERE g->>'replacesBasePrice'='true') THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
    atual:=produto.price_cents;
  ELSE
    -- Índices são encontrados no catálogo bloqueado, nunca recebidos do navegador.
    SELECT (g.n-1)::integer,(o.n-1)::integer,(o.v->>'price')::integer INTO gi,oi,atual
      FROM jsonb_array_elements(produto.option_groups) WITH ORDINALITY g(v,n)
      CROSS JOIN LATERAL jsonb_array_elements(g.v->'options') WITH ORDINALITY o(v,n)
      WHERE g.v->>'id'=p->>'grupo' AND o.v->>'id'=p->>'opcao' AND g.v->>'replacesBasePrice'='true';
    IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
  END IF;
  IF atual IS DISTINCT FROM (p->>'anterior')::integer THEN RAISE EXCEPTION 'STALE_RECORD'; END IF;
  IF gi IS NULL THEN UPDATE osb.products SET price_cents=novo WHERE id=produto.id;
  ELSE
    valores:=jsonb_set(produto.option_groups,ARRAY[gi::text,'options',oi::text,'price'],to_jsonb(novo),false);
    UPDATE osb.products SET option_groups=valores WHERE id=produto.id;
  END IF;
  resultado:=jsonb_build_object('salvo',true,'preco',novo,'versao',produto.price_version+1);
  INSERT INTO osb.admin_audit(actor,action,data) VALUES(uid,'web:preco',p-'chave');
  INSERT INTO osb.web_admin_requests(chave,autor,entrada,resultado) VALUES((p->>'chave')::uuid,uid,p,resultado);
  RETURN resultado;
END $$;
ALTER FUNCTION osb.admin_prices_web(text,jsonb) OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.admin_prices_web(text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION osb.admin_prices_web(text,jsonb) TO osb_api;
REVOKE CREATE ON SCHEMA osb FROM osb_writer;
COMMIT;
