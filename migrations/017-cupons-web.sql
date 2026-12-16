BEGIN;
GRANT CREATE ON SCHEMA osb TO osb_writer;
CREATE TABLE osb.web_coupon_campaigns (
 codigo text PRIMARY KEY CHECK(codigo ~ '^[A-Z0-9_-]{3,40}$'),
 tipo text NOT NULL CHECK(tipo IN ('fixo','percentual')),
 valor integer NOT NULL CHECK(valor BETWEEN 1 AND 10000000),
 minimo integer NOT NULL CHECK(minimo BETWEEN 0 AND 10000000),
 teto integer NOT NULL CHECK(teto BETWEEN 1 AND 10000000),
 limite integer CHECK(limite BETWEEN 1 AND 10000000),
 inicio timestamptz NOT NULL, distribuicao_fim timestamptz NOT NULL, uso_fim timestamptz NOT NULL,
 publico jsonb NOT NULL CHECK(jsonb_typeof(publico)='array'),
 configuracao jsonb NOT NULL, criado_por text NOT NULL,
 CHECK(inicio < distribuicao_fim AND distribuicao_fim <= uso_fim),
 CHECK(tipo <> 'percentual' OR valor <= 10000)
);
CREATE TABLE osb.web_coupon_receipts (
 codigo text NOT NULL REFERENCES osb.web_coupon_campaigns(codigo),
 dono text NOT NULL, recebido_em timestamptz NOT NULL DEFAULT clock_timestamp(),
 expira_em timestamptz NOT NULL, pedido bigint REFERENCES osb.web_orders(numero) DEFERRABLE INITIALLY DEFERRED,
 PRIMARY KEY(codigo,dono)
);
ALTER TABLE osb.web_coupon_campaigns OWNER TO osb_writer;
ALTER TABLE osb.web_coupon_receipts OWNER TO osb_writer;
ALTER TABLE osb.web_coupon_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE osb.web_coupon_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON osb.web_coupon_campaigns,osb.web_coupon_receipts FROM PUBLIC,osb_api;

-- Uma única validação para revisão e consumo; o bloqueio da campanha serializa
-- recebimentos e pedidos concorrentes, inclusive no limite global.
CREATE FUNCTION osb.web_coupon(p_action text,p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,osb,pg_temp AS $$
#variable_conflict use_variable
DECLARE uid text:=osb.current_customer(); c osb.web_coupon_campaigns; r osb.web_coupon_receipts;
 codigo text:=upper(trim(p->>'codigo')); agora timestamptz:=clock_timestamp(); subtotal bigint;
 desconto bigint; resultado jsonb; config jsonb;
BEGIN
 IF uid IS NULL OR uid='' OR NOT EXISTS(SELECT 1 FROM neon_auth."user" WHERE id::text=uid AND "emailVerified"=true) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
 IF p_action IN ('campanhas','criar') THEN
   PERFORM 1 FROM osb.staff WHERE user_id=uid AND role='admin' FOR SHARE;
   IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
   IF p_action='campanhas' THEN
     RETURN (SELECT coalesce(jsonb_agg(configuracao ORDER BY inicio DESC),'[]') FROM osb.web_coupon_campaigns);
   END IF;
   config:=jsonb_build_object('codigo',codigo,'tipo',p->'tipo','valor',p->'valor','minimo',p->'minimo','teto',p->'teto','limite',p->'limite','inicio',p->'inicio','distribuicaoFim',p->'distribuicaoFim','usoFim',p->'usoFim','publico',p->'publico');
   PERFORM pg_advisory_xact_lock(hashtextextended(codigo,170017));
   SELECT * INTO c FROM osb.web_coupon_campaigns WHERE web_coupon_campaigns.codigo=codigo;
   IF FOUND THEN
     IF c.configuracao IS DISTINCT FROM config THEN RAISE EXCEPTION 'CAMPAIGN_EXISTS'; END IF;
     RETURN config;
   END IF;
   INSERT INTO osb.web_coupon_campaigns VALUES(codigo,p->>'tipo',(p->>'valor')::integer,(p->>'minimo')::integer,(p->>'teto')::integer,(p->>'limite')::integer,(p->>'inicio')::timestamptz,(p->>'distribuicaoFim')::timestamptz,(p->>'usoFim')::timestamptz,p->'publico',config,uid);
   INSERT INTO osb.admin_audit(actor,action,data) VALUES(uid,'web:campanha',config);
   RETURN config;
 END IF;
 IF p_action='listar' THEN
   RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('codigo',c.codigo,'tipo',c.tipo,'valor',c.valor,'minimo',c.minimo,'teto',c.teto,'expiraEm',r.expira_em,'usado',r.pedido IS NOT NULL,'expirado',r.expira_em<=agora) ORDER BY r.recebido_em DESC),'[]')
     FROM osb.web_coupon_receipts r JOIN osb.web_coupon_campaigns c USING(codigo) WHERE r.dono=uid);
 END IF;
 IF p_action NOT IN ('receber','validar') THEN RAISE EXCEPTION 'COUPON_INVALID'; END IF;
 SELECT * INTO c FROM osb.web_coupon_campaigns w WHERE w.codigo=codigo FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'COUPON_INVALID'; END IF;
 agora:=clock_timestamp();
 IF jsonb_array_length(c.publico)>0 AND NOT EXISTS(SELECT 1 FROM neon_auth."user" u, jsonb_array_elements_text(c.publico) e WHERE u.id::text=uid AND lower(u.email)=lower(e)) THEN RAISE EXCEPTION 'COUPON_INVALID'; END IF;
 SELECT * INTO r FROM osb.web_coupon_receipts w WHERE w.codigo=c.codigo AND dono=uid FOR UPDATE;
 IF p_action='receber' AND r.dono IS NULL THEN
   IF agora<c.inicio OR agora>=c.distribuicao_fim THEN RAISE EXCEPTION 'COUPON_EXPIRED'; END IF;
   INSERT INTO osb.web_coupon_receipts(codigo,dono,expira_em) VALUES(c.codigo,uid,least(agora+interval '30 days',c.uso_fim)) RETURNING * INTO r;
 END IF;
 IF r.dono IS NULL THEN RAISE EXCEPTION 'COUPON_MISSING'; END IF;
 IF r.pedido IS NOT NULL THEN RAISE EXCEPTION 'COUPON_USED'; END IF;
 IF agora<c.inicio OR agora>=r.expira_em OR agora>=c.uso_fim THEN RAISE EXCEPTION 'COUPON_EXPIRED'; END IF;
 IF c.limite IS NOT NULL AND (SELECT count(*) FROM osb.web_coupon_receipts w WHERE w.codigo=c.codigo AND pedido IS NOT NULL)>=c.limite THEN RAISE EXCEPTION 'COUPON_LIMIT'; END IF;
 IF p_action='receber' THEN RETURN jsonb_build_object('codigo',c.codigo,'expiraEm',r.expira_em); END IF;
 subtotal:=(p->>'subtotal')::bigint;
 IF subtotal IS NULL OR subtotal<0 OR subtotal>100000000000 THEN RAISE EXCEPTION 'COUPON_INVALID'; END IF;
 IF subtotal<c.minimo THEN RAISE EXCEPTION 'COUPON_MINIMUM'; END IF;
 desconto:=least(subtotal,c.teto,CASE WHEN c.tipo='fixo' THEN c.valor::bigint ELSE floor(subtotal*c.valor/10000.0)::bigint END);
 RETURN jsonb_build_object('codigo',c.codigo,'desconto',desconto,'tipo',c.tipo,'valor',c.valor,'minimo',c.minimo,'teto',c.teto,'expiraEm',r.expira_em);
END $$;
ALTER FUNCTION osb.web_coupon(text,jsonb) OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.web_coupon(text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION osb.web_coupon(text,jsonb) TO osb_api;

-- O trigger participa da transação original: qualquer falha desfaz consumo e pedido.
CREATE FUNCTION osb.web_coupon_consume() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,osb,pg_temp AS $$
DECLARE beneficio jsonb;
BEGIN
 IF NEW.dados->'cupom' IS NOT NULL AND NEW.dados->'cupom'<>'null'::jsonb THEN
   beneficio:=osb.web_coupon('validar',jsonb_build_object('codigo',NEW.dados->'cupom'->>'codigo','subtotal',NEW.dados->'subtotal'));
   IF NEW.owner_id IS DISTINCT FROM osb.current_customer() OR beneficio IS DISTINCT FROM NEW.dados->'cupom'
      OR (NEW.dados->>'total')::bigint IS DISTINCT FROM (NEW.dados->>'subtotal')::bigint+(NEW.dados->>'taxa')::bigint-(beneficio->>'desconto')::bigint THEN RAISE EXCEPTION 'COUPON_CHANGED'; END IF;
   UPDATE osb.web_coupon_receipts SET pedido=NEW.numero WHERE codigo=beneficio->>'codigo' AND dono=NEW.owner_id AND pedido IS NULL;
   IF NOT FOUND THEN RAISE EXCEPTION 'COUPON_USED'; END IF;
 END IF;
 RETURN NEW;
END $$;
ALTER FUNCTION osb.web_coupon_consume() OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.web_coupon_consume() FROM PUBLIC,osb_api;
CREATE TRIGGER web_coupon_consume BEFORE INSERT ON osb.web_orders FOR EACH ROW EXECUTE FUNCTION osb.web_coupon_consume();
REVOKE CREATE ON SCHEMA osb FROM osb_writer;
COMMIT;
