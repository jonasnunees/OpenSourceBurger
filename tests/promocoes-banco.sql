-- Somente branch isolada. Reverte todos os dados de teste.
DO $test$
DECLARE a uuid:=gen_random_uuid();b uuid:=gen_random_uuid();p jsonb;op jsonb;r jsonb;numero_pedido bigint;dados jsonb;
BEGIN
 BEGIN
 INSERT INTO neon_auth."user"(id,name,email,"emailVerified") VALUES(a,'Teste promoções',a||'@example.invalid',true),(b,'Funcionário promoções',b||'@example.invalid',true);
 INSERT INTO osb.staff(user_id,role) VALUES(a::text,'admin'),(b::text,'employee');
 PERFORM set_config('osb.user_id',b::text,true);
 BEGIN
 PERFORM osb.admin_promotions_web('promocoes','{}');RAISE EXCEPTION 'employee accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FORBIDDEN' THEN RAISE;END IF;END;
 PERFORM set_config('osb.user_id',a::text,true);
 SELECT value INTO p FROM jsonb_array_elements(osb.admin_promotions_web('promocoes','{}')) WHERE value->>'id'='promo_2';
 IF jsonb_array_length(osb.admin_promotions_web('promocoes','{}'))<>5 THEN RAISE EXCEPTION 'wrong offers';END IF;
 op:=p||jsonb_build_object('acao','salvar_promocao','titulo','Combo teste','preco',3600,'modalidades',jsonb_build_array('retirada'),'chave',gen_random_uuid());
 r:=osb.admin_promotions_web('salvar_promocao',op);
 IF osb.admin_promotions_web('salvar_promocao',op)<>r THEN RAISE EXCEPTION 'not idempotent';END IF;
 IF (SELECT count(*) FROM osb.admin_audit WHERE actor=a::text AND action='web:promocao')<>1 THEN RAISE EXCEPTION 'duplicate audit';END IF;
 IF NOT EXISTS(SELECT 1 FROM osb.products WHERE id='promo_2' AND name='Combo teste' AND price_cents=3600) THEN RAISE EXCEPTION 'edit failed';END IF;
 BEGIN
 PERFORM osb.admin_promotions_web('salvar_promocao',op||jsonb_build_object('chave',gen_random_uuid()));RAISE EXCEPTION 'stale accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'STALE_RECORD' THEN RAISE;END IF;END;
 BEGIN
 PERFORM osb.admin_promotions_web('salvar_promocao',op||'{"titulo":"Outra"}'::jsonb);RAISE EXCEPTION 'key changed accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'REQUEST_CHANGED' THEN RAISE;END IF;END;
 dados:=jsonb_build_object('modalidade','retirada','subtotal',3600,'taxa',0,'total',3600,'itens',jsonb_build_array(jsonb_build_object('productId','promo_2','nome','Combo teste','price',3600,'quantity',1)));
 INSERT INTO osb.web_orders(request_key,capability_hash,input_hash,dados) VALUES(gen_random_uuid(),repeat('a',64),repeat('b',64),dados) RETURNING numero INTO numero_pedido;
 -- Alterar só a modalidade precisa avançar a mesma versão comercial.
 r:=osb.admin_promotions_web('salvar_promocao',op||jsonb_build_object('versao',r->'versao','modalidades',jsonb_build_array('entrega'),'chave',gen_random_uuid()));
 BEGIN
 INSERT INTO osb.web_orders(request_key,capability_hash,input_hash,dados) VALUES(gen_random_uuid(),repeat('a',64),repeat('b',64),dados);RAISE EXCEPTION 'forbidden mode accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'PROMOTION_CHANGED' THEN RAISE;END IF;END;
 IF (SELECT o.dados FROM osb.web_orders o WHERE o.numero=numero_pedido)<>dados THEN RAISE EXCEPTION 'history changed';END IF;
 r:=osb.admin_promotions_web('salvar_promocao',op||jsonb_build_object('versao',r->'versao','disponivel',false,'chave',gen_random_uuid()));
 BEGIN
 INSERT INTO osb.web_orders(request_key,capability_hash,input_hash,dados) VALUES(gen_random_uuid(),repeat('a',64),repeat('b',64),dados);RAISE EXCEPTION 'paused offer accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'PROMOTION_CHANGED' THEN RAISE;END IF;END;
 BEGIN
 PERFORM osb.admin_promotions_web('salvar_promocao',op||'{"modalidades":[]}'::jsonb);RAISE EXCEPTION 'empty modes accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'INVALID_REQUEST' THEN RAISE;END IF;END;
 RAISE EXCEPTION SQLSTATE 'Z0001' USING MESSAGE='rollback fixtures';
 EXCEPTION WHEN SQLSTATE 'Z0001' THEN NULL;
 END;
END $test$;
