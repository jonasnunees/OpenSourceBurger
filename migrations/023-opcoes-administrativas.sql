BEGIN;
GRANT CREATE ON SCHEMA osb TO osb_writer;
CREATE FUNCTION osb.validate_option_group_web(g jsonb) RETURNS void
LANGUAGE plpgsql SET search_path=pg_catalog,osb,pg_temp AS $$
DECLARE o jsonb; minimo integer; maximo integer; isoladas integer; comuns integer;
BEGIN
 IF jsonb_typeof(g) IS DISTINCT FROM 'object'
 OR NOT(g ?& ARRAY['id','name','minSelections','maxSelections','options'])
 OR g-ARRAY['id','name','minSelections','maxSelections','replacesBasePrice','options']<>'{}'::jsonb
 OR jsonb_typeof(g->'id') IS DISTINCT FROM 'string' OR length(trim(g->>'id')) NOT BETWEEN 1 AND 80
 OR jsonb_typeof(g->'name') IS DISTINCT FROM 'string' OR length(trim(g->>'name')) NOT BETWEEN 1 AND 100
 OR jsonb_typeof(g->'minSelections') IS DISTINCT FROM 'number' OR (g->>'minSelections') !~ '^[0-9]{1,2}$'
 OR jsonb_typeof(g->'maxSelections') IS DISTINCT FROM 'number' OR (g->>'maxSelections') !~ '^[0-9]{1,2}$'
 OR (g ? 'replacesBasePrice' AND jsonb_typeof(g->'replacesBasePrice') IS DISTINCT FROM 'boolean')
 OR jsonb_typeof(g->'options') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
 minimo:=(g->>'minSelections')::integer;maximo:=(g->>'maxSelections')::integer;
 IF minimo>maximo OR maximo>30 OR jsonb_array_length(g->'options') NOT BETWEEN 1 AND 30
 OR (coalesce((g->>'replacesBasePrice')::boolean,false) AND (minimo<>1 OR maximo<>1)) THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
 FOR o IN SELECT value FROM jsonb_array_elements(g->'options') LOOP
   IF jsonb_typeof(o) IS DISTINCT FROM 'object' OR NOT(o ?& ARRAY['id','name','price','available','exclusive'])
   OR o-ARRAY['id','name','price','available','exclusive']<>'{}'::jsonb
   OR jsonb_typeof(o->'id') IS DISTINCT FROM 'string' OR length(trim(o->>'id')) NOT BETWEEN 1 AND 80
   OR jsonb_typeof(o->'name') IS DISTINCT FROM 'string' OR length(trim(o->>'name')) NOT BETWEEN 1 AND 100
   OR jsonb_typeof(o->'price') IS DISTINCT FROM 'number' OR (o->>'price') !~ '^[0-9]{1,10}$'
   OR jsonb_typeof(o->'available') IS DISTINCT FROM 'boolean' OR jsonb_typeof(o->'exclusive') IS DISTINCT FROM 'boolean'
   THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
   IF (o->>'price')::bigint>2147483647 OR (coalesce((g->>'replacesBasePrice')::boolean,false) AND (o->>'price')::bigint=0) THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
 END LOOP;
 IF (SELECT count(DISTINCT x->>'id') FROM jsonb_array_elements(g->'options') x)<>jsonb_array_length(g->'options') THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
 SELECT count(*) FILTER(WHERE (x->>'exclusive')::boolean),count(*) FILTER(WHERE NOT (x->>'exclusive')::boolean)
 INTO isoladas,comuns FROM jsonb_array_elements(g->'options') x WHERE (x->>'available')::boolean;
 IF minimo>greatest(comuns,CASE WHEN isoladas>0 THEN 1 ELSE 0 END) THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
END $$;
ALTER FUNCTION osb.validate_option_group_web(jsonb) OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.validate_option_group_web(jsonb) FROM PUBLIC,osb_api;

-- Integra os adicionais comerciais do legado à fonte consumida pelo catálogo.
-- Não altera preços nem identificadores. São escolhas opcionais independentes.
DO $addons$
DECLARE p osb.products; g jsonb;
BEGIN
 FOR p IN SELECT * FROM osb.products WHERE jsonb_typeof(add_ons)='array' AND jsonb_array_length(add_ons)>0 LOOP
   IF EXISTS(SELECT 1 FROM jsonb_array_elements(p.option_groups) x WHERE x->>'id'='adicionais') THEN RAISE EXCEPTION 'Legacy add-on group conflict'; END IF;
   g:=jsonb_build_object('id','adicionais','name','Adicionais','minSelections',0,'maxSelections',jsonb_array_length(p.add_ons),'options',p.add_ons);
   PERFORM osb.validate_option_group_web(g);
   UPDATE osb.products SET option_groups=option_groups||jsonb_build_array(g),customizable=true WHERE id=p.id;
 END LOOP;
END $addons$;

CREATE FUNCTION osb.admin_options_web(p_action text,p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,osb,pg_temp AS $$
DECLARE uid text:=osb.current_customer(); papel text; produto osb.products; tentativa osb.web_admin_requests;
 g jsonb; anterior jsonb; indice integer; resultado jsonb;
BEGIN
 SELECT role INTO papel FROM osb.staff WHERE user_id=uid FOR SHARE;
 IF papel IS DISTINCT FROM 'admin' THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
 IF p_action='opcoes' THEN
   RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'nome',name,'versao',price_version,'grupos',option_groups) ORDER BY name),'[]'::jsonb)
     FROM osb.products WHERE id<>'promo_5');
 END IF;
 IF p_action IS DISTINCT FROM 'salvar_opcoes' OR jsonb_typeof(p) IS DISTINCT FROM 'object'
 OR NOT(p ?& ARRAY['acao','id','versao','grupo','chave']) OR p-ARRAY['acao','id','versao','grupo','chave']<>'{}'::jsonb
 OR p->>'acao' IS DISTINCT FROM p_action OR jsonb_typeof(p->'id') IS DISTINCT FROM 'string' OR length(p->>'id') NOT BETWEEN 1 AND 200
 OR jsonb_typeof(p->'versao') IS DISTINCT FROM 'number' OR (p->>'versao') !~ '^[0-9]{1,10}$'
 OR jsonb_typeof(p->'chave') IS DISTINCT FROM 'string' OR (p->>'chave') !~ '^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$'
 THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
 IF (p->>'versao')::bigint>2147483647 THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
 g:=p->'grupo'; PERFORM osb.validate_option_group_web(g);
 PERFORM pg_advisory_xact_lock(hashtextextended(p->>'chave',16));
 SELECT * INTO tentativa FROM osb.web_admin_requests WHERE chave=(p->>'chave')::uuid;
 IF FOUND THEN
   IF tentativa.autor<>uid OR tentativa.entrada<>p THEN RAISE EXCEPTION 'REQUEST_CHANGED'; END IF;
   RETURN tentativa.resultado;
 END IF;
 SELECT * INTO produto FROM osb.products WHERE id=p->>'id' AND id<>'promo_5' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
 IF produto.price_version<>(p->>'versao')::integer THEN RAISE EXCEPTION 'STALE_RECORD'; END IF;
 SELECT (n-1)::integer,v INTO indice,anterior FROM jsonb_array_elements(produto.option_groups) WITH ORDINALITY x(v,n) WHERE v->>'id'=g->>'id';
 IF NOT FOUND THEN
   IF coalesce((g->>'replacesBasePrice')::boolean,false) THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
   IF jsonb_array_length(produto.option_groups)>=20 THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
 ELSE
   IF coalesce(anterior->'replacesBasePrice','false'::jsonb)<>coalesce(g->'replacesBasePrice','false'::jsonb) THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
 END IF;
 -- Não apagar ou trocar identificadores existentes: desativar pelo campo available.
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(anterior->'options') o WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(g->'options') novo WHERE novo->>'id'=o->>'id')) THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
 IF anterior=g THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
 UPDATE osb.products SET option_groups=CASE WHEN indice IS NULL THEN option_groups||jsonb_build_array(g)
  ELSE jsonb_set(option_groups,ARRAY[indice::text],g,false) END,customizable=true WHERE id=produto.id;
 resultado:=jsonb_build_object('salvo',true,'versao',produto.price_version+1);
 INSERT INTO osb.admin_audit(actor,action,data) VALUES(uid,'web:opcoes',jsonb_build_object('produto',produto.id,'anterior',anterior,'novo',g));
 INSERT INTO osb.web_admin_requests(chave,autor,entrada,resultado) VALUES((p->>'chave')::uuid,uid,p,resultado);
 RETURN resultado;
END $$;
ALTER FUNCTION osb.admin_options_web(text,jsonb) OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.admin_options_web(text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION osb.admin_options_web(text,jsonb) TO osb_api;
REVOKE CREATE ON SCHEMA osb FROM osb_writer;
COMMIT;
