BEGIN;
GRANT CREATE ON SCHEMA osb TO osb_writer;
ALTER TABLE osb.products ADD COLUMN archived boolean NOT NULL DEFAULT false;
-- A versão comercial também protege alterações de nome, categoria e situação.
CREATE OR REPLACE FUNCTION osb.version_product_price() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,osb,pg_temp AS $$
BEGIN
 IF OLD.archived AND NEW.archived AND NEW.available THEN RAISE EXCEPTION 'PRODUCT_ARCHIVED'; END IF;
 IF NEW.archived THEN NEW.available:=false; END IF;
 IF (to_jsonb(NEW)-'price_version') IS DISTINCT FROM (to_jsonb(OLD)-'price_version') THEN NEW.price_version:=OLD.price_version+1; END IF;
 RETURN NEW;
END $$;
ALTER FUNCTION osb.version_product_price() OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.version_product_price() FROM PUBLIC,osb_api;

CREATE FUNCTION osb.admin_products_web(p_action text,p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,osb,pg_temp AS $$
DECLARE uid text:=osb.current_customer(); papel text; antes osb.products; depois osb.products;
 tentativa osb.web_admin_requests; resultado jsonb; alvo text;
BEGIN
 SELECT role INTO papel FROM osb.staff WHERE user_id=uid FOR SHARE;
 IF papel IS DISTINCT FROM 'admin' THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
 IF p_action='cadastro_produtos' THEN
   RETURN jsonb_build_object('categorias',(SELECT jsonb_agg(jsonb_build_object('id',id,'nome',name) ORDER BY position) FROM osb.categories WHERE id<>'promotions'),
    'produtos',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'nome',name,'descricao',description,'categoria',category_id,
    'imagem',coalesce(image_url,''),'versao',price_version,'arquivado',archived,'disponivel',available) ORDER BY name),'[]'::jsonb)
     FROM osb.products WHERE category_id<>'promotions' AND id<>'promo_5'));
 END IF;
 IF p_action IS DISTINCT FROM 'salvar_produto' OR jsonb_typeof(p) IS DISTINCT FROM 'object'
 OR NOT(p ?& ARRAY['acao','id','versao','nome','descricao','categoria','imagem','preco','arquivado','chave'])
 OR p-ARRAY['acao','id','versao','nome','descricao','categoria','imagem','preco','arquivado','chave']<>'{}'::jsonb
 OR p->>'acao' IS DISTINCT FROM p_action OR jsonb_typeof(p->'id') IS DISTINCT FROM 'string' OR length(p->>'id')>200
 OR jsonb_typeof(p->'nome') IS DISTINCT FROM 'string' OR length(trim(p->>'nome')) NOT BETWEEN 1 AND 150
 OR jsonb_typeof(p->'descricao') IS DISTINCT FROM 'string' OR length(p->>'descricao')>2000
 OR jsonb_typeof(p->'categoria') IS DISTINCT FROM 'string' OR p->>'categoria'='promotions'
 OR NOT EXISTS(SELECT 1 FROM osb.categories WHERE id=p->>'categoria')
 OR jsonb_typeof(p->'imagem') IS DISTINCT FROM 'string'
 OR (p->>'imagem'<>'' AND (p->>'imagem') !~ '^/src/assets/images/(products|promotions)/[a-zA-Z0-9_-]+\.(webp|png|jpg|jpeg|svg)$')
 OR jsonb_typeof(p->'arquivado') IS DISTINCT FROM 'boolean'
 OR jsonb_typeof(p->'chave') IS DISTINCT FROM 'string' OR (p->>'chave') !~ '^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$'
 THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
 IF p->>'id'='' THEN
   IF p->'versao'<>'null'::jsonb OR (p->>'arquivado')::boolean OR jsonb_typeof(p->'preco') IS DISTINCT FROM 'number'
   OR (p->>'preco') !~ '^[0-9]{1,10}$' THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
   IF (p->>'preco')::bigint NOT BETWEEN 1 AND 2147483647 THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
 ELSE
   IF jsonb_typeof(p->'versao') IS DISTINCT FROM 'number' OR (p->>'versao') !~ '^[0-9]{1,10}$' OR p->'preco'<>'null'::jsonb THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
   IF (p->>'versao')::bigint>2147483647 THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p->>'chave',16));
 SELECT * INTO tentativa FROM osb.web_admin_requests WHERE chave=(p->>'chave')::uuid;
 IF FOUND THEN
   IF tentativa.autor<>uid OR tentativa.entrada<>p THEN RAISE EXCEPTION 'REQUEST_CHANGED'; END IF;
   RETURN tentativa.resultado;
 END IF;
 IF p->>'id'='' THEN
   alvo:='produto-'||gen_random_uuid();
   INSERT INTO osb.products(id,category_id,name,description,image_url,price_cents,available,position)
    VALUES(alvo,p->>'categoria',trim(p->>'nome'),trim(p->>'descricao'),nullif(p->>'imagem',''),(p->>'preco')::integer,false,
    coalesce((SELECT max(position)+1 FROM osb.products WHERE category_id=p->>'categoria'),0)) RETURNING * INTO depois;
 ELSE
   SELECT * INTO antes FROM osb.products WHERE id=p->>'id' AND id<>'promo_5' AND category_id<>'promotions' FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
   IF antes.price_version<>(p->>'versao')::integer THEN RAISE EXCEPTION 'STALE_RECORD'; END IF;
   UPDATE osb.products SET category_id=p->>'categoria',name=trim(p->>'nome'),description=trim(p->>'descricao'),
    image_url=nullif(p->>'imagem',''),archived=(p->>'arquivado')::boolean WHERE id=antes.id RETURNING * INTO depois;
 END IF;
 resultado:=jsonb_build_object('salvo',true,'id',depois.id,'versao',depois.price_version);
 INSERT INTO osb.admin_audit(actor,action,data) VALUES(uid,'web:produto',jsonb_build_object('anterior',to_jsonb(antes),'novo',to_jsonb(depois)));
 INSERT INTO osb.web_admin_requests(chave,autor,entrada,resultado) VALUES((p->>'chave')::uuid,uid,p,resultado);
 RETURN resultado;
END $$;
ALTER FUNCTION osb.admin_products_web(text,jsonb) OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.admin_products_web(text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION osb.admin_products_web(text,jsonb) TO osb_api;
-- Preserva as imagens atuais ao tornar a referência persistida a fonte pública.
UPDATE osb.products p SET image_url=v.imagem FROM (VALUES
 ('acai-sorvete','/src/assets/images/products/acai-sorvete.webp'),
 ('so-sorvete','/src/assets/images/products/so-sorvete.webp'),
 ('acai','/src/assets/images/rewards/reward-21.png'),
 ('burguer-bacon-duplo-artesanal','/src/assets/images/rewards/reward-34.png'),
 ('catupiry-burguer-artesanal','/src/assets/images/products/catupiry-burguer-artesanal.webp'),
 ('burguer-bacon-artesanal','/src/assets/images/rewards/reward-31.png'),
 ('duplo-cheese-artesanal','/src/assets/images/rewards/reward-27.png'),
 ('cheese-burguer-artesanal','/src/assets/images/rewards/reward-38.png'),
 ('triplo-x','/src/assets/images/rewards/reward-32.png'),
 ('duplo-burguer','/src/assets/images/rewards/reward-26.png'),
 ('x-tudao','/src/assets/images/rewards/reward-25.png'),
 ('duplo-picanha','/src/assets/images/rewards/reward-24.png'),
 ('x-tudo-picanha','/src/assets/images/rewards/reward-23.png'),
 ('bacon-picanha','/src/assets/images/rewards/reward-22.png'),
 ('x-tudo','/src/assets/images/rewards/reward-19.png'),
 ('egg-bacon','/src/assets/images/rewards/reward-18.png'),
 ('burguer-picanha','/src/assets/images/rewards/reward-17.png'),
 ('bacon-burguer','/src/assets/images/rewards/reward-15.png'),
 ('calabresa-burguer','/src/assets/images/rewards/reward-16.png'),
 ('x-frango','/src/assets/images/rewards/reward-14.png'),
 ('egg-burguer','/src/assets/images/rewards/reward-12.png'),
 ('x-burguer','/src/assets/images/rewards/reward-11.png'),
 ('hamburguer','/src/assets/images/rewards/reward-9.png'),
 ('batata-gigante','/src/assets/images/rewards/reward-28.png'),
 ('batata-grande','/src/assets/images/rewards/reward-10.png'),
 ('batata-pequena','/src/assets/images/rewards/reward-8.png'),
 ('batata-premium-gigante','/src/assets/images/rewards/reward-35.png'),
 ('batata-premium-grande','/src/assets/images/rewards/reward-30.png'),
 ('coca-1-5l','/src/assets/images/rewards/reward-13.png'),
 ('coca-zero-1-5l','/src/assets/images/products/coca-zero-1-5l.webp'),
 ('guarana-1-5l','/src/assets/images/products/guarana-1-5l.webp'),
 ('mineirinho-2l','/src/assets/images/products/mineirinho-2l.webp'),
 ('coca-600ml','/src/assets/images/products/coca-600ml.webp'),
 ('coca-lata','/src/assets/images/rewards/reward-6.png'),
 ('coca-zero-lata','/src/assets/images/products/coca-zero-lata.webp'),
 ('guarana-lata','/src/assets/images/products/guarana-lata.webp'),
 ('guaravita','/src/assets/images/products/guaravita.webp'),
 ('del-valle-maracuja','/src/assets/images/products/del-valle-maracuja.webp'),
 ('del-valle-pessego','/src/assets/images/products/del-valle-pessego.webp'),
 ('del-valle-uva','/src/assets/images/products/del-valle-uva.webp'),
 ('agua-1-5l','/src/assets/images/products/agua-1-5l.webp'),
 ('tonica-citrus','/src/assets/images/products/tonica-citrus.webp'),
 ('tonica-antartica','/src/assets/images/products/tonica-antartica.webp'),
 ('agua-gas','/src/assets/images/products/agua-gas.webp'),
 ('agua-500ml','/src/assets/images/products/agua-500ml.webp'),
 ('sorvete-chocolate','/src/assets/images/products/sorvete-chocolate.webp'),
 ('sorvete-flocos','/src/assets/images/products/sorvete-flocos.webp'),
 ('sorvete-milho-verde','/src/assets/images/products/sorvete-milho-verde.webp'),
 ('sorvete-morango','/src/assets/images/products/sorvete-morango.webp'),
 ('sorvete-napolitano','/src/assets/images/products/sorvete-napolitano.webp'),
 ('picole-acai','/src/assets/images/rewards/reward-2.png'),
 ('picole-amendoim','/src/assets/images/products/picole-amendoim.webp'),
 ('picole-chiclete','/src/assets/images/products/picole-chiclete.webp'),
 ('picole-chocolate','/src/assets/images/products/picole-chocolate.webp'),
 ('picole-coco','/src/assets/images/products/picole-coco.webp'),
 ('picole-graviola','/src/assets/images/products/picole-graviola.webp'),
 ('picole-leite-cond','/src/assets/images/products/picole-leite-cond.webp'),
 ('picole-leite-ninho','/src/assets/images/products/picole-leite-ninho.webp'),
 ('picole-limao','/src/assets/images/products/picole-limao.webp'),
 ('picole-maracuja','/src/assets/images/products/picole-maracuja.webp'),
 ('picole-morango','/src/assets/images/products/picole-morango.webp'),
 ('picole-mousse-maracuja','/src/assets/images/products/picole-mousse-maracuja.webp'),
 ('picole-pedacinho-ceu','/src/assets/images/products/picole-pedacinho-ceu.webp'),
 ('picole-tapioca-coco','/src/assets/images/products/picole-tapioca-coco.webp'),
 ('picole-uva','/src/assets/images/products/picole-uva.webp'),
 ('kibon-magnum-menos-acucar','/src/assets/images/products/kibon-magnum-menos-acucar.webp'),
 ('kibon-magnum-chocolate','/src/assets/images/products/kibon-magnum-chocolate.webp'),
 ('kibon-magnum-branco','/src/assets/images/products/kibon-magnum-branco.webp'),
 ('kibon-magnum-praline','/src/assets/images/products/kibon-magnum-praline.webp'),
 ('kibon-magnum-cookies','/src/assets/images/products/kibon-magnum-cookies.webp'),
 ('kibon-mini-chicabon','/src/assets/images/products/kibon-mini-chicabon.webp'),
 ('kibon-mini-eskibon','/src/assets/images/products/kibon-mini-eskibon.webp'),
 ('kibon-cornetto-mms','/src/assets/images/products/kibon-cornetto-mms.webp'),
 ('kibon-brigadeiro','/src/assets/images/products/kibon-brigadeiro.webp'),
 ('kibon-tablito','/src/assets/images/products/kibon-tablito.webp'),
 ('kibon-chicabon-menos-acucar','/src/assets/images/products/kibon-chicabon-menos-acucar.webp'),
 ('kibon-chicabon','/src/assets/images/products/kibon-chicabon.webp'),
 ('kibon-eskibon','/src/assets/images/products/kibon-eskibon.webp'),
 ('pe-de-moleque','/src/assets/images/products/pe-de-moleque.webp'),
 ('bala-halls-morango','/src/assets/images/products/bala-halls-morango.webp'),
 ('jujuba','/src/assets/images/products/jujuba.webp'),
 ('bala-unidade','/src/assets/images/products/bala-unidade.webp'),
 ('promo_1','/src/assets/images/promotions/picoles.webp'),
 ('promo_2','/src/assets/images/promotions/super-combo.webp'),
 ('promo_3','/src/assets/images/promotions/combo-familia.webp'),
 ('promo_4','/src/assets/images/promotions/acai.webp'),
 ('promo_6','/src/assets/images/promotions/sanduiche-duplo.webp')
) v(id,imagem) WHERE p.id=v.id AND p.image_url IS NULL;
REVOKE CREATE ON SCHEMA osb FROM osb_writer;
COMMIT;
