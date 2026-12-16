BEGIN;
GRANT CREATE ON SCHEMA osb TO osb_writer;
ALTER TABLE osb.web_reward_definitions ADD COLUMN ativo boolean NOT NULL DEFAULT true;
ALTER TABLE osb.web_reward_definitions ADD COLUMN versao integer NOT NULL DEFAULT 0;
UPDATE osb.web_reward_definitions SET ativo=false WHERE coalesce((dados->>'demoPrice')::boolean,false);
CREATE FUNCTION osb.rewards_web() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,osb,pg_temp AS $$
 SELECT coalesce(jsonb_agg(dados ORDER BY id),'[]'::jsonb) FROM osb.web_reward_definitions WHERE ativo
$$;
ALTER FUNCTION osb.rewards_web() OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.rewards_web() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION osb.rewards_web() TO osb_api;
CREATE FUNCTION osb.admin_rewards_web(p_action text,p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,osb,pg_temp AS $$
DECLARE uid text:=osb.current_customer(); papel text; anterior osb.web_reward_definitions; t osb.web_admin_requests;
 resultado jsonb; novo jsonb; produto osb.products; pid text; opcao jsonb;
BEGIN
 SELECT role INTO papel FROM osb.staff WHERE user_id=uid FOR SHARE;
 IF papel IS DISTINCT FROM 'admin' THEN RAISE EXCEPTION 'FORBIDDEN';END IF;
 IF p_action='premios' THEN
 RETURN (SELECT coalesce(jsonb_agg(dados||jsonb_build_object('ativo',ativo,'versao',versao) ORDER BY id),'[]'::jsonb) FROM osb.web_reward_definitions);
 END IF;
 IF p_action IS DISTINCT FROM 'salvar_premio' OR jsonb_typeof(p) IS DISTINCT FROM 'object'
 OR NOT(p ?& ARRAY['acao','id','versao','ativo','nome','quantidade','produtos','opcao','chave'])
 OR p-ARRAY['acao','id','versao','ativo','nome','quantidade','produtos','opcao','chave']<>'{}'::jsonb
 OR p->>'acao' IS DISTINCT FROM p_action OR jsonb_typeof(p->'id') IS DISTINCT FROM 'string' OR length(p->>'id') NOT BETWEEN 1 AND 200
 OR jsonb_typeof(p->'nome') IS DISTINCT FROM 'string' OR length(trim(p->>'nome')) NOT BETWEEN 1 AND 150
 OR jsonb_typeof(p->'versao') IS DISTINCT FROM 'number' OR (p->>'versao') !~ '^[0-9]{1,9}$'
 OR jsonb_typeof(p->'quantidade') IS DISTINCT FROM 'number' OR (p->>'quantidade') !~ '^[1-9][0-9]?$'
 OR jsonb_typeof(p->'ativo') IS DISTINCT FROM 'boolean' OR jsonb_typeof(p->'produtos') IS DISTINCT FROM 'array'
 OR jsonb_typeof(p->'opcao') IS DISTINCT FROM 'string' OR length(p->>'opcao')>80
 OR coalesce(p->>'chave','') !~ '^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$' THEN RAISE EXCEPTION 'INVALID_REQUEST';END IF;
 IF jsonb_array_length(p->'produtos')>50 OR ((p->>'ativo')::boolean AND jsonb_array_length(p->'produtos')=0)
 OR EXISTS(SELECT 1 FROM jsonb_array_elements(p->'produtos') x WHERE jsonb_typeof(x)<>'string' OR length(x#>>'{}') NOT BETWEEN 1 AND 200)
 OR (SELECT count(DISTINCT x) FROM jsonb_array_elements_text(p->'produtos') x)<>jsonb_array_length(p->'produtos') THEN RAISE EXCEPTION 'INVALID_REQUEST';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p->>'chave',16));
 SELECT * INTO t FROM osb.web_admin_requests WHERE chave=(p->>'chave')::uuid;
 IF FOUND THEN
 IF t.autor<>uid OR t.entrada<>p THEN RAISE EXCEPTION 'REQUEST_CHANGED';END IF;RETURN t.resultado;
 END IF;
 SELECT * INTO anterior FROM osb.web_reward_definitions WHERE id=p->>'id' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND';END IF;
 IF anterior.versao<>(p->>'versao')::integer THEN RAISE EXCEPTION 'STALE_RECORD';END IF;
 FOR pid IN SELECT jsonb_array_elements_text(p->'produtos') LOOP
  IF NOT (p->>'ativo')::boolean THEN CONTINUE;END IF;
  SELECT * INTO produto FROM osb.products WHERE id=pid AND category_id<>'promotions' AND NOT archived FOR SHARE;
  IF NOT FOUND OR ((p->>'ativo')::boolean AND NOT produto.available) OR produto.price_cents<=0 THEN RAISE EXCEPTION 'INVALID_REQUEST';END IF;
  IF p->>'opcao'<>'' THEN
   SELECT o INTO opcao FROM jsonb_array_elements(produto.option_groups) g CROSS JOIN LATERAL jsonb_array_elements(g->'options') o
    WHERE g->>'replacesBasePrice'='true' AND o->>'id'=p->>'opcao' AND (o->>'price')::bigint>0;
   IF NOT FOUND OR ((p->>'ativo')::boolean AND NOT (opcao->>'available')::boolean) THEN RAISE EXCEPTION 'INVALID_REQUEST';END IF;
  ELSIF EXISTS(SELECT 1 FROM jsonb_array_elements(produto.option_groups) g WHERE g->>'replacesBasePrice'='true') THEN RAISE EXCEPTION 'INVALID_REQUEST';END IF;
 END LOOP;
 novo:=jsonb_build_object('id',anterior.id,'name',trim(p->>'nome'),'quantity',(p->>'quantidade')::integer,'productIds',p->'produtos');
 IF p->>'opcao'<>'' THEN novo:=novo||jsonb_build_object('optionId',p->>'opcao');END IF;
 UPDATE osb.web_reward_definitions SET dados=novo,ativo=(p->>'ativo')::boolean,versao=versao+1 WHERE id=anterior.id;
 resultado:=jsonb_build_object('salvo',true);
 INSERT INTO osb.admin_audit(actor,action,data) VALUES(uid,'web:premio',jsonb_build_object('anterior',to_jsonb(anterior),'novo',novo,'ativo',p->'ativo'));
 INSERT INTO osb.web_admin_requests(chave,autor,entrada,resultado) VALUES((p->>'chave')::uuid,uid,p,resultado);
 RETURN resultado;
END $$;
ALTER FUNCTION osb.admin_rewards_web(text,jsonb) OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.admin_rewards_web(text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION osb.admin_rewards_web(text,jsonb) TO osb_api;
CREATE FUNCTION osb.validate_reward_active_web() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,osb,pg_temp AS $$
DECLARE habilitado boolean;
BEGIN
 IF NEW.dados->'resgate' IS NOT NULL AND NEW.dados->'resgate'<>'null'::jsonb THEN
  SELECT ativo INTO habilitado FROM osb.web_reward_definitions WHERE id=NEW.dados->'resgate'->>'id' FOR SHARE;
  IF NOT coalesce(habilitado,false) THEN RAISE EXCEPTION 'REWARD_UNAVAILABLE';END IF;
 END IF;RETURN NEW;
END $$;
ALTER FUNCTION osb.validate_reward_active_web() OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.validate_reward_active_web() FROM PUBLIC,osb_api;
CREATE TRIGGER validate_reward_active_web BEFORE INSERT ON osb.web_orders FOR EACH ROW EXECUTE FUNCTION osb.validate_reward_active_web();
REVOKE CREATE ON SCHEMA osb FROM osb_writer;
COMMIT;
