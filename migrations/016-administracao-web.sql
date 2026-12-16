BEGIN;
GRANT CREATE ON SCHEMA osb TO osb_writer;
ALTER TABLE osb.web_orders ADD COLUMN IF NOT EXISTS versao integer NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS web_orders_periodo ON osb.web_orders(criado_em DESC, numero DESC);

-- O histórico é independente do pedido comercial, que preserva sua cópia original.
CREATE TABLE osb.web_order_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  numero bigint NOT NULL REFERENCES osb.web_orders(numero),
  anterior text NOT NULL,
  situacao text NOT NULL,
  autor text NOT NULL,
  motivo text NOT NULL DEFAULT '',
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX web_events_pedido ON osb.web_order_events(numero,id);
CREATE TABLE osb.web_admin_requests (
  chave uuid PRIMARY KEY, autor text NOT NULL, entrada jsonb NOT NULL, resultado jsonb NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE osb.web_order_events OWNER TO osb_writer;
ALTER TABLE osb.web_admin_requests OWNER TO osb_writer;
ALTER TABLE osb.web_order_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE osb.web_admin_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON osb.web_order_events,osb.web_admin_requests FROM PUBLIC,osb_api;
-- Convites iniciais são provisionados fora da API pública. Só uma conta com
-- e-mail confirmado no provedor pode consumir o convite destinado a ela.
CREATE TABLE osb.web_staff_invites (email text PRIMARY KEY, papel text NOT NULL CHECK(papel IN ('admin','employee')));
ALTER TABLE osb.web_staff_invites OWNER TO osb_writer;
ALTER TABLE osb.web_staff_invites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON osb.web_staff_invites FROM PUBLIC,osb_api;

-- Retorna apenas dados comerciais e andamento. Nunca retorna chaves de tentativa,
-- capacidade de visitante, hashes ou identidade privada do proprietário.
CREATE FUNCTION osb.web_order_view(p_numero bigint) RETURNS jsonb
LANGUAGE sql STABLE SET search_path=pg_catalog,osb,pg_temp AS $$
  SELECT jsonb_build_object('numero',o.numero::text,'criadoEm',o.criado_em,'dados',o.dados,
    'situacao',o.situacao,'versao',o.versao,'historico',
    (SELECT coalesce(jsonb_agg(jsonb_build_object('situacao',e.situacao,'anterior',e.anterior,
      'autor',e.autor,'motivo',e.motivo,'criadoEm',e.criado_em) ORDER BY e.id),'[]'::jsonb)
      FROM osb.web_order_events e WHERE e.numero=o.numero))
  FROM osb.web_orders o WHERE o.numero=p_numero
$$;
ALTER FUNCTION osb.web_order_view(bigint) OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.web_order_view(bigint) FROM PUBLIC,osb_api;

CREATE FUNCTION osb.admin_web(p_action text,p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,osb,pg_temp AS $$
DECLARE uid text:=osb.current_customer(); papel text; resultado jsonb; pedido osb.web_orders;
  tentativa osb.web_admin_requests; inicio date; fim date; pagina integer; anterior text;
  disponivel boolean; proxima text; alvo text; nova text;
BEGIN
  -- Serializar mudanças da equipe evita duas remoções simultâneas do último admin.
  IF p_action='permissao' THEN PERFORM pg_advisory_xact_lock(160016); END IF;
  SELECT role INTO papel FROM osb.staff WHERE user_id=uid FOR SHARE;
  IF papel IS NULL AND p_action='sessao' THEN
    SELECT i.papel INTO papel FROM osb.web_staff_invites i JOIN neon_auth."user" u ON lower(u.email)=i.email
      WHERE u.id::text=uid AND u."emailVerified"=true FOR UPDATE OF i;
    IF papel IS NOT NULL THEN
      INSERT INTO osb.staff(user_id,role) VALUES(uid,papel) ON CONFLICT(user_id) DO NOTHING;
      DELETE FROM osb.web_staff_invites WHERE email=(SELECT lower(email) FROM neon_auth."user" WHERE id::text=uid);
      INSERT INTO osb.admin_audit(actor,action,data) VALUES(uid,'web:ativacao',jsonb_build_object('permissao',papel));
    END IF;
  END IF;
  IF papel IS NULL THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF p_action NOT IN ('sessao','pedidos','detalhes','situacao') AND papel<>'admin' THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF p_action='sessao' THEN RETURN jsonb_build_object('conta',uid,'permissao',papel); END IF;
  IF p_action IN ('situacao','disponibilidade','permissao') THEN
    IF coalesce(p->>'chave','') !~ '^[a-f0-9-]{36}$' THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended(p->>'chave',16));
    SELECT * INTO tentativa FROM osb.web_admin_requests WHERE chave=(p->>'chave')::uuid;
    IF FOUND THEN
      IF tentativa.autor<>uid OR tentativa.entrada<>p THEN RAISE EXCEPTION 'REQUEST_CHANGED'; END IF;
      RETURN tentativa.resultado;
    END IF;
  END IF;
  IF p_action IN ('pedidos','resumo') THEN
    inicio:=(p->>'inicio')::date; fim:=(p->>'fim')::date;
    IF inicio IS NULL OR fim IS NULL OR fim<inicio OR fim-inicio>366 THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
  END IF;
  IF p_action IN ('pedidos','auditoria') THEN
    pagina:=(p->>'pagina')::integer;
    IF pagina IS NULL OR pagina<0 OR pagina>10000 THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
  END IF;
  IF p_action='pedidos' THEN
    SELECT coalesce(jsonb_agg(jsonb_build_object('numero',numero::text,'criadoEm',criado_em,
      'situacao',situacao,'nome',dados->>'nome','modalidade',dados->>'modalidade','total',dados->'total') ORDER BY criado_em DESC,numero DESC),'[]'::jsonb)
      INTO resultado FROM (SELECT * FROM osb.web_orders WHERE
      criado_em >= inicio::timestamp AT TIME ZONE 'America/Sao_Paulo' AND criado_em < (fim+1)::timestamp AT TIME ZONE 'America/Sao_Paulo'
      AND (coalesce(p->>'situacao','')='' OR situacao=p->>'situacao') ORDER BY criado_em DESC,numero DESC LIMIT 51 OFFSET pagina*50) o;
  ELSIF p_action='detalhes' THEN
    resultado:=osb.web_order_view((p->>'numero')::bigint);
    IF resultado IS NULL THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  ELSIF p_action='situacao' THEN
    SELECT * INTO pedido FROM osb.web_orders WHERE numero=(p->>'numero')::bigint FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
    IF pedido.versao IS DISTINCT FROM (p->>'versao')::integer THEN RAISE EXCEPTION 'STALE_RECORD'; END IF;
    proxima:=CASE pedido.situacao WHEN 'registrado' THEN 'confirmado' WHEN 'confirmado' THEN 'em_preparo'
      WHEN 'em_preparo' THEN CASE pedido.dados->>'modalidade' WHEN 'entrega' THEN 'saiu_entrega' ELSE 'pronto_retirada' END
      WHEN 'saiu_entrega' THEN 'concluido' WHEN 'pronto_retirada' THEN 'concluido' END;
    IF proxima IS NULL OR coalesce(p->>'situacao','') NOT IN (proxima,'cancelado') THEN RAISE EXCEPTION 'INVALID_TRANSITION'; END IF;
    IF (p->>'situacao'='cancelado' AND length(trim(coalesce(p->>'motivo',''))) NOT BETWEEN 3 AND 300)
      OR (p->>'situacao'<>'cancelado' AND coalesce(p->>'motivo','')<>'') THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
    UPDATE osb.web_orders SET situacao=p->>'situacao',versao=versao+1 WHERE numero=pedido.numero;
    INSERT INTO osb.web_order_events(numero,anterior,situacao,autor,motivo)
      VALUES(pedido.numero,pedido.situacao,p->>'situacao',uid,trim(coalesce(p->>'motivo','')));
    resultado:=osb.web_order_view(pedido.numero);
  ELSIF p_action='resumo' THEN
    SELECT jsonb_build_object('quantidade',count(*),'concluidos',count(*) FILTER(WHERE situacao='concluido'),
      'cancelados',count(*) FILTER(WHERE situacao='cancelado'),
      'andamento',count(*) FILTER(WHERE situacao NOT IN ('cancelado','concluido')),
      'valorConcluidos',coalesce(sum((dados->>'total')::bigint) FILTER(WHERE situacao='concluido'),0)) INTO resultado
      FROM osb.web_orders WHERE criado_em >= inicio::timestamp AT TIME ZONE 'America/Sao_Paulo'
      AND criado_em < (fim+1)::timestamp AT TIME ZONE 'America/Sao_Paulo';
  ELSIF p_action='produtos' THEN
    SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'nome',name,'categoria',category_id,'disponivel',available) ORDER BY category_id,name),'[]'::jsonb)
      INTO resultado FROM osb.products WHERE id<>'promo_5';
  ELSIF p_action='disponibilidade' THEN
    SELECT available INTO disponivel FROM osb.products WHERE id=p->>'id' AND id<>'promo_5' FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
    IF jsonb_typeof(p->'anterior') IS DISTINCT FROM 'boolean' OR jsonb_typeof(p->'disponivel') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
    IF disponivel IS DISTINCT FROM (p->>'anterior')::boolean THEN RAISE EXCEPTION 'STALE_RECORD'; END IF;
    UPDATE osb.products SET available=(p->>'disponivel')::boolean WHERE id=p->>'id';
    resultado:=jsonb_build_object('salvo',true);
  ELSIF p_action='equipe' THEN
    SELECT coalesce(jsonb_agg(jsonb_build_object('conta',s.user_id,'permissao',s.role,'nome',u.name,'email',u.email) ORDER BY s.user_id),'[]'::jsonb)
      INTO resultado FROM osb.staff s JOIN neon_auth."user" u ON u.id::text=s.user_id;
  ELSIF p_action='permissao' THEN
    alvo:=p->>'conta'; nova:=p->>'permissao';
    IF alvo=uid OR length(coalesce(alvo,'')) NOT BETWEEN 1 AND 200 OR nova NOT IN ('admin','employee','remove')
      OR NOT EXISTS(SELECT 1 FROM neon_auth."user" WHERE id::text=alvo AND "emailVerified"=true) THEN RAISE EXCEPTION 'INVALID_STAFF'; END IF;
    SELECT role INTO anterior FROM osb.staff WHERE user_id=alvo FOR UPDATE;
    IF anterior IS DISTINCT FROM p->>'anterior' THEN RAISE EXCEPTION 'STALE_RECORD'; END IF;
    IF anterior='admin' AND nova<>'admin' AND (SELECT count(*) FROM osb.staff s JOIN neon_auth."user" u ON u.id::text=s.user_id WHERE role='admin' AND u."emailVerified"=true)<2 THEN RAISE EXCEPTION 'INVALID_STAFF'; END IF;
    IF nova='remove' THEN DELETE FROM osb.staff WHERE user_id=alvo;
    ELSE INSERT INTO osb.staff(user_id,role) VALUES(alvo,nova) ON CONFLICT(user_id) DO UPDATE SET role=excluded.role; END IF;
    resultado:=jsonb_build_object('salvo',true);
  ELSIF p_action='auditoria' THEN
    SELECT coalesce(jsonb_agg(to_jsonb(a) ORDER BY id::bigint DESC),'[]'::jsonb) INTO resultado
      FROM (SELECT id::text AS id,actor AS autor,action AS acao,data AS dados,created_at AS "criadoEm"
        FROM osb.admin_audit WHERE action LIKE 'web:%' ORDER BY osb.admin_audit.id DESC LIMIT 51 OFFSET pagina*50) a;
  ELSE RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
  IF p_action IN ('situacao','disponibilidade','permissao') THEN
    INSERT INTO osb.admin_audit(actor,action,data) VALUES(uid,'web:'||p_action,p-'chave');
    INSERT INTO osb.web_admin_requests(chave,autor,entrada,resultado) VALUES((p->>'chave')::uuid,uid,p,resultado);
  END IF;
  RETURN resultado;
END $$;
ALTER FUNCTION osb.admin_web(text,jsonb) OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.admin_web(text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION osb.admin_web(text,jsonb) TO osb_api;
-- Necessário para validar os vínculos reais e listar apenas a equipe, sem expor
-- o diretório de autenticação ao papel da API.
GRANT USAGE ON SCHEMA neon_auth TO osb_writer;
GRANT SELECT(id,name,email,"emailVerified") ON neon_auth."user" TO osb_writer;
CREATE OR REPLACE FUNCTION osb.web_order(p_action text, p_key uuid, p_cap text, p_hash text, p_data jsonb, p_catalog jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,osb,pg_temp AS $$
DECLARE pedido osb.web_orders; dono text := nullif(current_setting('osb.user_id',true),''); atual jsonb; hora timestamp;
BEGIN
  IF p_action IS NULL OR p_action NOT IN ('historico','consultar','registrar') THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
  IF p_action = 'historico' THEN
    IF dono IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
    RETURN (SELECT coalesce(jsonb_agg(osb.web_order_view(numero) ORDER BY numero DESC),'[]') FROM (SELECT * FROM osb.web_orders WHERE owner_id=dono ORDER BY numero DESC LIMIT 50) h);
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
  RETURN osb.web_order_view(pedido.numero);
END $$;
ALTER FUNCTION osb.web_order(text,uuid,text,text,jsonb,jsonb) OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.web_order(text,uuid,text,text,jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION osb.web_order(text,uuid,text,text,jsonb,jsonb) TO osb_api;

REVOKE CREATE ON SCHEMA osb FROM osb_writer;
COMMIT;
