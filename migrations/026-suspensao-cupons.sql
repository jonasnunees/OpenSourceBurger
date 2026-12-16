BEGIN;
GRANT CREATE ON SCHEMA osb TO osb_writer;
ALTER TABLE osb.web_coupon_campaigns ADD COLUMN suspensa boolean NOT NULL DEFAULT false;
ALTER TABLE osb.web_coupon_campaigns ADD COLUMN versao integer NOT NULL DEFAULT 0;
ALTER FUNCTION osb.web_coupon(text,jsonb) RENAME TO web_coupon_original;
REVOKE ALL ON FUNCTION osb.web_coupon_original(text,jsonb) FROM PUBLIC,osb_api;
CREATE FUNCTION osb.web_coupon(p_action text,p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,osb,pg_temp AS $$
DECLARE uid text:=osb.current_customer(); campanha osb.web_coupon_campaigns; t osb.web_admin_requests; resultado jsonb; codigo_alvo text:=upper(trim(p->>'codigo'));
BEGIN
 IF uid IS NULL OR uid='' OR NOT EXISTS(SELECT 1 FROM neon_auth."user" WHERE id::text=uid AND "emailVerified"=true) THEN RAISE EXCEPTION 'FORBIDDEN';END IF;
 IF p_action IN ('campanhas','suspender') THEN
  PERFORM 1 FROM osb.staff WHERE user_id=uid AND role='admin' FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN';END IF;
  IF p_action='campanhas' THEN
   RETURN (SELECT coalesce(jsonb_agg(configuracao||jsonb_build_object('suspensa',suspensa,'versao',versao,
    'recebimentos',(SELECT count(*) FROM osb.web_coupon_receipts r WHERE r.codigo=c.codigo),
    'usos',(SELECT count(*) FROM osb.web_coupon_receipts r WHERE r.codigo=c.codigo AND pedido IS NOT NULL)) ORDER BY inicio DESC),'[]'::jsonb) FROM osb.web_coupon_campaigns c);
  END IF;
  IF jsonb_typeof(p) IS DISTINCT FROM 'object' OR NOT(p ?& ARRAY['acao','codigo','versao','suspensa','chave']) OR p-ARRAY['acao','codigo','versao','suspensa','chave']<>'{}'::jsonb
   OR p->>'acao'<>'suspender' OR codigo_alvo IS NULL OR codigo_alvo !~ '^[A-Z0-9_-]{3,40}$'
   OR jsonb_typeof(p->'suspensa') IS DISTINCT FROM 'boolean' OR jsonb_typeof(p->'versao') IS DISTINCT FROM 'number' OR (p->>'versao') !~ '^[0-9]{1,9}$'
   OR coalesce(p->>'chave','') !~ '^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$' THEN RAISE EXCEPTION 'INVALID_REQUEST';END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p->>'chave',16));
  SELECT * INTO t FROM osb.web_admin_requests WHERE chave=(p->>'chave')::uuid;
  IF FOUND THEN
   IF t.autor<>uid OR t.entrada<>p THEN RAISE EXCEPTION 'REQUEST_CHANGED';END IF;RETURN t.resultado;
  END IF;
  SELECT * INTO campanha FROM osb.web_coupon_campaigns w WHERE w.codigo=codigo_alvo FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND';END IF;
  IF campanha.versao<>(p->>'versao')::integer THEN RAISE EXCEPTION 'STALE_RECORD';END IF;
  UPDATE osb.web_coupon_campaigns SET suspensa=(p->>'suspensa')::boolean,versao=versao+1 WHERE web_coupon_campaigns.codigo=campanha.codigo;
  resultado:=jsonb_build_object('salvo',true);
  INSERT INTO osb.admin_audit(actor,action,data) VALUES(uid,'web:suspensao_cupom',jsonb_build_object('codigo',campanha.codigo,'anterior',campanha.suspensa,'suspensa',p->'suspensa'));
  INSERT INTO osb.web_admin_requests(chave,autor,entrada,resultado) VALUES((p->>'chave')::uuid,uid,p,resultado);
  RETURN resultado;
 END IF;
 IF p_action IN ('receber','validar') THEN
  SELECT * INTO campanha FROM osb.web_coupon_campaigns w WHERE w.codigo=codigo_alvo FOR UPDATE;
  IF campanha.suspensa THEN RAISE EXCEPTION 'COUPON_SUSPENDED';END IF;
 END IF;
 IF p_action='listar' THEN
  RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('codigo',c.codigo,'tipo',c.tipo,'valor',c.valor,'minimo',c.minimo,'teto',c.teto,'expiraEm',r.expira_em,'usado',r.pedido IS NOT NULL,'expirado',r.expira_em<=clock_timestamp(),'suspenso',c.suspensa) ORDER BY r.recebido_em DESC),'[]'::jsonb)
   FROM osb.web_coupon_receipts r JOIN osb.web_coupon_campaigns c USING(codigo) WHERE r.dono=uid);
 END IF;
 RETURN osb.web_coupon_original(p_action,p);
END $$;
ALTER FUNCTION osb.web_coupon(text,jsonb) OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.web_coupon(text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION osb.web_coupon(text,jsonb) TO osb_api;
-- Recria o vínculo do trigger para a função pública nova, não a implementação renomeada.
CREATE OR REPLACE FUNCTION osb.web_coupon_consume() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,osb,pg_temp AS $$
DECLARE beneficio jsonb;
BEGIN
 IF NEW.dados->'cupom' IS NOT NULL AND NEW.dados->'cupom'<>'null'::jsonb THEN
  beneficio:=osb.web_coupon('validar',jsonb_build_object('codigo',NEW.dados->'cupom'->>'codigo','subtotal',NEW.dados->'subtotal'));
  IF NEW.owner_id IS DISTINCT FROM osb.current_customer() OR beneficio IS DISTINCT FROM NEW.dados->'cupom' OR (NEW.dados->>'total')::bigint IS DISTINCT FROM (NEW.dados->>'subtotal')::bigint+(NEW.dados->>'taxa')::bigint-(beneficio->>'desconto')::bigint THEN RAISE EXCEPTION 'COUPON_CHANGED';END IF;
  UPDATE osb.web_coupon_receipts SET pedido=NEW.numero WHERE codigo=beneficio->>'codigo' AND dono=NEW.owner_id AND pedido IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'COUPON_USED';END IF;
 END IF;RETURN NEW;
END $$;
REVOKE CREATE ON SCHEMA osb FROM osb_writer;
COMMIT;
