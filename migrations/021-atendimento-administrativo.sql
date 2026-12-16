BEGIN;
GRANT CREATE ON SCHEMA osb TO osb_writer;
ALTER TABLE osb.store_settings ADD COLUMN service_version integer NOT NULL DEFAULT 0;
DO $check$
BEGIN
 IF (SELECT count(*) FROM osb.opening_hours WHERE weekday BETWEEN 0 AND 6)<>7
 OR NOT EXISTS(SELECT 1 FROM osb.store_settings WHERE id=true) THEN RAISE EXCEPTION 'Incomplete service configuration'; END IF;
END $check$;
-- Substitui os horários de teste pela agenda comercial já aprovada nas diretrizes.
UPDATE osb.opening_hours SET enabled=(weekday<>1),opens_at='18:00',closes_at='23:59';
CREATE FUNCTION osb.service_state_web() RETURNS jsonb
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,osb,pg_temp AS $$
 SELECT jsonb_build_object('aceitando',s.accepting_orders,'versao',s.service_version,
 'agora',clock_timestamp(),'aberta',s.accepting_orders AND EXISTS(SELECT 1 FROM osb.opening_hours h
 WHERE h.weekday=extract(dow FROM clock_timestamp() AT TIME ZONE 'America/Sao_Paulo')
 AND h.enabled AND to_char(clock_timestamp() AT TIME ZONE 'America/Sao_Paulo','HH24:MI') BETWEEN left(h.opens_at::text,5) AND left(h.closes_at::text,5)),
 'horarios',(SELECT jsonb_agg(jsonb_build_object('dia',weekday,'ativo',enabled,
 'abre',CASE WHEN enabled THEN left(opens_at::text,5) END,
 'fecha',CASE WHEN enabled THEN left(closes_at::text,5) END) ORDER BY weekday) FROM osb.opening_hours))
 FROM osb.store_settings s WHERE s.id=true
$$;
ALTER FUNCTION osb.service_state_web() OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.service_state_web() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION osb.service_state_web() TO osb_api;

CREATE FUNCTION osb.admin_service_web(p_action text,p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,osb,pg_temp AS $$
DECLARE uid text:=osb.current_customer(); papel text; v integer; d jsonb; n integer;
 tentativa osb.web_admin_requests; antes jsonb; resultado jsonb;
BEGIN
 SELECT role INTO papel FROM osb.staff WHERE user_id=uid FOR SHARE;
 IF papel IS DISTINCT FROM 'admin' THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
 IF p_action='atendimento' THEN RETURN osb.service_state_web(); END IF;
 IF p_action IS DISTINCT FROM 'salvar_atendimento' OR jsonb_typeof(p) IS DISTINCT FROM 'object'
 OR NOT (p ?& ARRAY['acao','versao','aceitando','horarios','chave'])
 OR p-ARRAY['acao','versao','aceitando','horarios','chave']<>'{}'::jsonb
 OR p->>'acao' IS DISTINCT FROM p_action OR jsonb_typeof(p->'aceitando') IS DISTINCT FROM 'boolean'
 OR jsonb_typeof(p->'versao') IS DISTINCT FROM 'number' OR (p->>'versao') !~ '^[0-9]{1,10}$'
 OR jsonb_typeof(p->'chave') IS DISTINCT FROM 'string' OR (p->>'chave') !~ '^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$'
 OR jsonb_typeof(p->'horarios') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
 IF (p->>'versao')::bigint>2147483647 OR jsonb_array_length(p->'horarios')<>7 THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
 FOR n IN 0..6 LOOP
   d:=p->'horarios'->n;
   IF jsonb_typeof(d) IS DISTINCT FROM 'object' OR NOT (d ?& ARRAY['dia','ativo','abre','fecha'])
    OR d-ARRAY['dia','ativo','abre','fecha']<>'{}'::jsonb OR d->'dia' IS DISTINCT FROM to_jsonb(n)
    OR jsonb_typeof(d->'ativo') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
   IF (d->>'ativo')::boolean THEN
     IF jsonb_typeof(d->'abre') IS DISTINCT FROM 'string' OR jsonb_typeof(d->'fecha') IS DISTINCT FROM 'string'
      OR d->>'abre' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' OR d->>'fecha' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
      OR d->>'abre'>=d->>'fecha' THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
   ELSIF d->'abre'<>'null'::jsonb OR d->'fecha'<>'null'::jsonb THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
 END LOOP;
 PERFORM pg_advisory_xact_lock(hashtextextended(p->>'chave',16));
 SELECT * INTO tentativa FROM osb.web_admin_requests WHERE chave=(p->>'chave')::uuid;
 IF FOUND THEN
   IF tentativa.autor<>uid OR tentativa.entrada<>p THEN RAISE EXCEPTION 'REQUEST_CHANGED'; END IF;
   RETURN tentativa.resultado;
 END IF;
 SELECT service_version INTO v FROM osb.store_settings WHERE id=true FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
 IF v<>(p->>'versao')::integer THEN RAISE EXCEPTION 'STALE_RECORD'; END IF;
 antes:=osb.service_state_web()-ARRAY['agora','aberta'];
 FOR n IN 0..6 LOOP
   d:=p->'horarios'->n;
   UPDATE osb.opening_hours SET enabled=(d->>'ativo')::boolean,
    opens_at=CASE WHEN (d->>'ativo')::boolean THEN (d->>'abre')::time ELSE opens_at END,
    closes_at=CASE WHEN (d->>'ativo')::boolean THEN (d->>'fecha')::time ELSE closes_at END WHERE weekday=n;
 END LOOP;
 UPDATE osb.store_settings SET accepting_orders=(p->>'aceitando')::boolean,service_version=service_version+1 WHERE id=true;
 resultado:=osb.service_state_web();
 INSERT INTO osb.admin_audit(actor,action,data) VALUES(uid,'web:atendimento',jsonb_build_object('anterior',antes,'novo',resultado-ARRAY['agora','aberta']));
 INSERT INTO osb.web_admin_requests(chave,autor,entrada,resultado) VALUES((p->>'chave')::uuid,uid,p,resultado);
 RETURN resultado;
END $$;
ALTER FUNCTION osb.admin_service_web(text,jsonb) OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.admin_service_web(text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION osb.admin_service_web(text,jsonb) TO osb_api;
-- Conserva o registro idempotente antes da verificação de horário. O bloqueio
-- compartilhado impede pausa concorrente entre a validação e a gravação do pedido.
DO $migration$
DECLARE definicao text; trecho text := 'IF extract(isodow FROM hora)=1 OR hora::time < time ''18:00'' OR hora::time >= time ''24:00'' THEN RAISE EXCEPTION ''STORE_CLOSED''; END IF;';
BEGIN
 definicao:=pg_get_functiondef('osb.web_order(text,uuid,text,text,jsonb,jsonb)'::regprocedure);
 IF position(trecho IN definicao)=0 THEN RAISE EXCEPTION 'Unexpected web_order definition'; END IF;
 EXECUTE replace(definicao,trecho,'PERFORM id FROM osb.store_settings WHERE id=true FOR SHARE;
 IF NOT coalesce((osb.service_state_web()->>''aberta'')::boolean,false) THEN RAISE EXCEPTION ''STORE_CLOSED''; END IF;');
END $migration$;
REVOKE CREATE ON SCHEMA osb FROM osb_writer;
COMMIT;
