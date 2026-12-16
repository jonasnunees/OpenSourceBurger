BEGIN;
GRANT CREATE ON SCHEMA osb TO osb_writer;
CREATE FUNCTION osb.delivery_key(v text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT SET search_path=pg_catalog AS $$
 SELECT regexp_replace(lower(trim(regexp_replace(normalize(v,NFD),U&'[\0300-\036f]','','g'))),'\s+',' ','g')
$$;
ALTER FUNCTION osb.delivery_key(text) OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.delivery_key(text) FROM PUBLIC;
ALTER TABLE osb.delivery_areas ADD COLUMN version integer NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX delivery_area_identity ON osb.delivery_areas(osb.delivery_key(city),state,osb.delivery_key(neighborhood));
CREATE FUNCTION osb.delivery_areas_web() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,osb,pg_temp AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'bairro',neighborhood,'cidade',city,'uf',state,
 'taxa',fee_cents,'disponivel',available) ORDER BY city,neighborhood),'[]'::jsonb) FROM osb.delivery_areas WHERE available
$$;
ALTER FUNCTION osb.delivery_areas_web() OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.delivery_areas_web() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION osb.delivery_areas_web() TO osb_api;

CREATE FUNCTION osb.admin_delivery_web(p_action text,p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,osb,pg_temp AS $$
DECLARE uid text:=osb.current_customer(); papel text; antes osb.delivery_areas; depois osb.delivery_areas;
 tentativa osb.web_admin_requests; resultado jsonb; alvo text;
BEGIN
 SELECT role INTO papel FROM osb.staff WHERE user_id=uid FOR SHARE;
 IF papel IS DISTINCT FROM 'admin' THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
 IF p_action='areas_entrega' THEN
   RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'bairro',neighborhood,'cidade',city,'uf',state,
    'taxa',fee_cents,'disponivel',available,'versao',version) ORDER BY city,neighborhood),'[]'::jsonb) FROM osb.delivery_areas);
 END IF;
 IF p_action IS DISTINCT FROM 'salvar_area' OR jsonb_typeof(p) IS DISTINCT FROM 'object'
 OR NOT(p ?& ARRAY['acao','id','versao','bairro','cidade','uf','taxa','disponivel','chave'])
 OR p-ARRAY['acao','id','versao','bairro','cidade','uf','taxa','disponivel','chave']<>'{}'::jsonb
 OR p->>'acao' IS DISTINCT FROM p_action
 OR jsonb_typeof(p->'id') IS DISTINCT FROM 'string' OR length(p->>'id')>200
 OR jsonb_typeof(p->'bairro') IS DISTINCT FROM 'string' OR length(trim(p->>'bairro')) NOT BETWEEN 1 AND 150
 OR jsonb_typeof(p->'cidade') IS DISTINCT FROM 'string' OR length(trim(p->>'cidade')) NOT BETWEEN 1 AND 150
 OR jsonb_typeof(p->'uf') IS DISTINCT FROM 'string' OR NOT ((p->>'uf')=ANY(string_to_array('AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO',' ')))
 OR jsonb_typeof(p->'taxa') IS DISTINCT FROM 'number' OR (p->>'taxa') !~ '^[0-9]{1,10}$'
 OR jsonb_typeof(p->'disponivel') IS DISTINCT FROM 'boolean'
 OR jsonb_typeof(p->'chave') IS DISTINCT FROM 'string' OR (p->>'chave') !~ '^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$'
 THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
 IF (p->>'taxa')::bigint>2147483647 THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
 IF p->>'id'='' THEN
   IF p->'versao'<>'null'::jsonb THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
 ELSE
   IF jsonb_typeof(p->'versao') IS DISTINCT FROM 'number' OR (p->>'versao') !~ '^[0-9]{1,10}$' THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
   IF (p->>'versao')::bigint>2147483647 THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
 END IF;
 -- Exclusivo para manutenção, compartilhado durante o registro de entrega.
 PERFORM pg_advisory_xact_lock(220022);
 PERFORM pg_advisory_xact_lock(hashtextextended(p->>'chave',16));
 SELECT * INTO tentativa FROM osb.web_admin_requests WHERE chave=(p->>'chave')::uuid;
 IF FOUND THEN
   IF tentativa.autor<>uid OR tentativa.entrada<>p THEN RAISE EXCEPTION 'REQUEST_CHANGED'; END IF;
   RETURN tentativa.resultado;
 END IF;
 IF p->>'id'<>'' THEN
   SELECT * INTO antes FROM osb.delivery_areas WHERE id=p->>'id' FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
   IF antes.version<>(p->>'versao')::integer THEN RAISE EXCEPTION 'STALE_RECORD'; END IF;
 END IF;
 IF EXISTS(SELECT 1 FROM osb.delivery_areas WHERE id<>p->>'id' AND state=p->>'uf'
   AND osb.delivery_key(city)=osb.delivery_key(p->>'cidade') AND osb.delivery_key(neighborhood)=osb.delivery_key(p->>'bairro')) THEN RAISE EXCEPTION 'DUPLICATE_AREA'; END IF;
 IF p->>'id'='' THEN
   alvo:='area-'||gen_random_uuid();
   INSERT INTO osb.delivery_areas(id,neighborhood,city,state,fee_cents,available)
    VALUES(alvo,trim(p->>'bairro'),trim(p->>'cidade'),p->>'uf',(p->>'taxa')::integer,(p->>'disponivel')::boolean) RETURNING * INTO depois;
 ELSE
   UPDATE osb.delivery_areas SET neighborhood=trim(p->>'bairro'),city=trim(p->>'cidade'),state=p->>'uf',
    fee_cents=(p->>'taxa')::integer,available=(p->>'disponivel')::boolean,version=version+1 WHERE id=antes.id RETURNING * INTO depois;
 END IF;
 resultado:=jsonb_build_object('salvo',true,'id',depois.id,'versao',depois.version);
 INSERT INTO osb.admin_audit(actor,action,data) VALUES(uid,'web:entrega',jsonb_build_object('anterior',to_jsonb(antes),'novo',to_jsonb(depois)));
 INSERT INTO osb.web_admin_requests(chave,autor,entrada,resultado) VALUES((p->>'chave')::uuid,uid,p,resultado);
 RETURN resultado;
END $$;
ALTER FUNCTION osb.admin_delivery_web(text,jsonb) OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.admin_delivery_web(text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION osb.admin_delivery_web(text,jsonb) TO osb_api;

CREATE FUNCTION osb.validate_delivery_order_web() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,osb,pg_temp AS $$
DECLARE taxa integer;
BEGIN
 IF NEW.dados->>'modalidade'='entrega' THEN
   PERFORM pg_advisory_xact_lock_shared(220022);
   SELECT fee_cents INTO taxa FROM osb.delivery_areas WHERE available
    AND osb.delivery_key(city)=osb.delivery_key(NEW.dados->'endereco'->>'city')
    AND state=NEW.dados->'endereco'->>'state'
    AND osb.delivery_key(neighborhood)=osb.delivery_key(NEW.dados->'endereco'->>'neighborhood');
   IF NOT FOUND OR NEW.dados->'taxa' IS DISTINCT FROM to_jsonb(taxa) THEN RAISE EXCEPTION 'DELIVERY_CHANGED'; END IF;
 END IF;
 RETURN NEW;
END $$;
ALTER FUNCTION osb.validate_delivery_order_web() OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.validate_delivery_order_web() FROM PUBLIC,osb_api;
CREATE TRIGGER validate_delivery_order_web BEFORE INSERT ON osb.web_orders FOR EACH ROW EXECUTE FUNCTION osb.validate_delivery_order_web();
REVOKE CREATE ON SCHEMA osb FROM osb_writer;
COMMIT;
