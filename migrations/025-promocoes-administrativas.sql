BEGIN;
GRANT CREATE ON SCHEMA osb TO osb_writer;
-- Somente a função privilegiada mantém as regras; a API continua sem escrita direta.
GRANT SELECT,INSERT,UPDATE ON osb.promotion_rules TO osb_writer;
CREATE FUNCTION osb.admin_promotions_web(p_action text,p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,osb,pg_temp AS $$
DECLARE uid text:=osb.current_customer(); papel text; antes osb.products; tentativa osb.web_admin_requests; resultado jsonb; modos text[]; antigos text[];
BEGIN
 SELECT role INTO papel FROM osb.staff WHERE user_id=uid FOR SHARE;
 IF papel IS DISTINCT FROM 'admin' THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
 IF p_action='promocoes' THEN
  RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('id',x.id,'versao',x.price_version,'titulo',x.name,'descricao',x.description,'imagem',coalesce(x.image_url,''),'preco',x.price_cents,'disponivel',x.available,
   'modalidades',coalesce((SELECT jsonb_agg(CASE m WHEN 'delivery' THEN 'entrega' ELSE 'retirada' END ORDER BY m) FROM osb.promotion_rules r CROSS JOIN LATERAL unnest(r.allowed_fulfillments) m WHERE r.product_id=x.id),'[]'::jsonb)) ORDER BY x.position,x.id),'[]'::jsonb)
   FROM osb.products x WHERE category_id='promotions' AND id<>'promo_5' AND NOT archived);
 END IF;
 IF p_action IS DISTINCT FROM 'salvar_promocao' OR jsonb_typeof(p) IS DISTINCT FROM 'object'
 OR NOT(p ?& ARRAY['acao','id','versao','titulo','descricao','imagem','preco','disponivel','modalidades','chave'])
 OR p-ARRAY['acao','id','versao','titulo','descricao','imagem','preco','disponivel','modalidades','chave']<>'{}'::jsonb
 OR p->>'acao' IS DISTINCT FROM p_action OR jsonb_typeof(p->'id') IS DISTINCT FROM 'string' OR length(p->>'id') NOT BETWEEN 1 AND 200
 OR jsonb_typeof(p->'titulo') IS DISTINCT FROM 'string' OR length(trim(p->>'titulo')) NOT BETWEEN 1 AND 150
 OR jsonb_typeof(p->'descricao') IS DISTINCT FROM 'string' OR length(p->>'descricao')>2000
 OR jsonb_typeof(p->'imagem') IS DISTINCT FROM 'string' OR (p->>'imagem'<>'' AND (p->>'imagem') !~ '^/src/assets/images/(products|promotions)/[a-zA-Z0-9_-]+\.(webp|png|jpg|jpeg|svg)$')
 OR jsonb_typeof(p->'versao') IS DISTINCT FROM 'number' OR (p->>'versao') !~ '^[0-9]{1,10}$'
 OR jsonb_typeof(p->'preco') IS DISTINCT FROM 'number' OR (p->>'preco') !~ '^[0-9]{1,10}$'
 OR jsonb_typeof(p->'disponivel') IS DISTINCT FROM 'boolean' OR jsonb_typeof(p->'modalidades') IS DISTINCT FROM 'array'
 OR jsonb_typeof(p->'chave') IS DISTINCT FROM 'string' OR (p->>'chave') !~ '^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$'
 THEN RAISE EXCEPTION 'INVALID_REQUEST';END IF;
 IF (p->>'versao')::bigint>2147483647 OR (p->>'preco')::bigint NOT BETWEEN 1 AND 2147483647 OR jsonb_array_length(p->'modalidades') NOT BETWEEN 1 AND 2 THEN RAISE EXCEPTION 'INVALID_REQUEST';END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p->'modalidades') m WHERE jsonb_typeof(m)<>'string' OR m#>>'{}' NOT IN ('entrega','retirada'))
 OR (SELECT count(DISTINCT m) FROM jsonb_array_elements_text(p->'modalidades') m)<>jsonb_array_length(p->'modalidades') THEN RAISE EXCEPTION 'INVALID_REQUEST';END IF;
 SELECT array_agg(CASE m WHEN 'entrega' THEN 'delivery' ELSE 'pickup' END ORDER BY m) INTO modos FROM jsonb_array_elements_text(p->'modalidades') m;
 PERFORM pg_advisory_xact_lock(hashtextextended(p->>'chave',16));
 SELECT * INTO tentativa FROM osb.web_admin_requests WHERE chave=(p->>'chave')::uuid;
 IF FOUND THEN
  IF tentativa.autor<>uid OR tentativa.entrada<>p THEN RAISE EXCEPTION 'REQUEST_CHANGED';END IF;
  RETURN tentativa.resultado;
 END IF;
 SELECT * INTO antes FROM osb.products WHERE id=p->>'id' AND id<>'promo_5' AND category_id='promotions' AND NOT archived FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND';END IF;
 IF antes.price_version<>(p->>'versao')::integer THEN RAISE EXCEPTION 'STALE_RECORD';END IF;
 SELECT allowed_fulfillments INTO antigos FROM osb.promotion_rules WHERE product_id=antes.id FOR UPDATE;
 UPDATE osb.products SET name=trim(p->>'titulo'),description=trim(p->>'descricao'),image_url=nullif(p->>'imagem',''),price_cents=(p->>'preco')::integer,available=(p->>'disponivel')::boolean,price_version=price_version+1 WHERE id=antes.id;
 INSERT INTO osb.promotion_rules(product_id,allowed_fulfillments) VALUES(antes.id,modos) ON CONFLICT(product_id) DO UPDATE SET allowed_fulfillments=excluded.allowed_fulfillments;
 resultado:=jsonb_build_object('salvo',true,'versao',antes.price_version+1);
 INSERT INTO osb.admin_audit(actor,action,data) VALUES(uid,'web:promocao',jsonb_build_object('anterior',to_jsonb(antes),'modalidadesAnteriores',to_jsonb(antigos),'novo',p-'chave'));
 INSERT INTO osb.web_admin_requests(chave,autor,entrada,resultado) VALUES((p->>'chave')::uuid,uid,p,resultado);
 RETURN resultado;
END $$;
ALTER FUNCTION osb.admin_promotions_web(text,jsonb) OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.admin_promotions_web(text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION osb.admin_promotions_web(text,jsonb) TO osb_api;
CREATE FUNCTION osb.validate_promotion_order_web() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,osb,pg_temp AS $$
DECLARE item jsonb; produto osb.products; modos text[]; modalidade text;
BEGIN
 modalidade:=CASE NEW.dados->>'modalidade' WHEN 'entrega' THEN 'delivery' WHEN 'retirada' THEN 'pickup' END;
 FOR item IN SELECT value FROM jsonb_array_elements(coalesce(NEW.dados->'itens','[]'::jsonb)) LOOP
  SELECT * INTO produto FROM osb.products WHERE id=item->>'productId' FOR SHARE;
  IF produto.category_id='promotions' THEN
   SELECT allowed_fulfillments INTO modos FROM osb.promotion_rules WHERE product_id=produto.id FOR SHARE;
   IF produto.id='promo_5' OR NOT produto.available OR produto.archived OR modalidade IS NULL OR NOT coalesce(modalidade=ANY(modos),false) THEN RAISE EXCEPTION 'PROMOTION_CHANGED';END IF;
  END IF;
 END LOOP;
 RETURN NEW;
END $$;
ALTER FUNCTION osb.validate_promotion_order_web() OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.validate_promotion_order_web() FROM PUBLIC,osb_api;
CREATE TRIGGER validate_promotion_order_web BEFORE INSERT ON osb.web_orders FOR EACH ROW EXECUTE FUNCTION osb.validate_promotion_order_web();
-- Preserva os textos públicos existentes, sem mudar preços ou modalidades.
UPDATE osb.products p SET name=v.titulo,description=v.descricao FROM (VALUES
('promo_1','20 Unidades de Picolé com R$10,00 de Desconto','Picolé: 20 unidades, sai R$2,00 cada.'),
('promo_2','Super Combo','Hambúrguer + batata frita + bebida 350ml por um super preço.'),
('promo_3','Combo Família','4 hambúrgueres + 2 porções de fritas + 2 refrigerantes 600ml.'),
('promo_4','Açaí 500ml com Cobertura Grátis','Açaí 500ml com 1 cobertura à escolha inclusa no preço.'),
('promo_6','Sanduíche Duplo + Batata Frita','Sanduíche duplo + porção de batata frita média por preço especial.')
) v(id,titulo,descricao) WHERE p.id=v.id;
REVOKE CREATE ON SCHEMA osb FROM osb_writer;
COMMIT;
