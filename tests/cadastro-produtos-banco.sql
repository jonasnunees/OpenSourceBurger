-- Somente branch isolada. O sub-bloco reverte todos os dados de teste.
DO $test$
DECLARE a uuid:=gen_random_uuid();b uuid:=gen_random_uuid();p jsonb;r jsonb;op jsonb;salvo jsonb;produto osb.products;
 pedido_num bigint;dados jsonb;
BEGIN
 BEGIN
 INSERT INTO neon_auth."user"(id,name,email,"emailVerified") VALUES(a,'Teste cadastro',a||'@example.invalid',true),(b,'Funcionário cadastro',b||'@example.invalid',true);
 INSERT INTO osb.staff(user_id,role) VALUES(a::text,'admin'),(b::text,'employee');
 PERFORM set_config('osb.user_id',b::text,true);
 BEGIN
   PERFORM osb.admin_products_web('cadastro_produtos','{}');RAISE EXCEPTION 'employee accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FORBIDDEN' THEN RAISE;END IF;END;
 PERFORM set_config('osb.user_id',a::text,true);
 IF jsonb_array_length(osb.admin_products_web('cadastro_produtos','{}')->'categorias')<>9 THEN RAISE EXCEPTION 'categories missing';END IF;
 p:=jsonb_build_object('acao','salvar_produto','id','','versao',null,'nome','Novo produto de teste','descricao','Descrição teste','categoria','artesanais',
  'imagem','/src/assets/images/products/acai.webp','preco',1000,'arquivado',false,'chave',gen_random_uuid());
 r:=osb.admin_products_web('salvar_produto',p);
 IF osb.admin_products_web('salvar_produto',p)<>r THEN RAISE EXCEPTION 'not idempotent';END IF;
 SELECT * INTO produto FROM osb.products WHERE id=r->>'id';
 IF produto.available OR produto.archived OR produto.price_cents<>1000 OR produto.name<>p->>'nome' THEN RAISE EXCEPTION 'creation invalid';END IF;
 IF (SELECT count(*) FROM osb.admin_audit WHERE actor=a::text AND action='web:produto')<>1 THEN RAISE EXCEPTION 'audit duplicate';END IF;
 PERFORM osb.admin_web('disponibilidade',jsonb_build_object('acao','disponibilidade','id',produto.id,'anterior',false,'disponivel',true,'chave',gen_random_uuid()));
 SELECT * INTO produto FROM osb.products WHERE id=produto.id;
 IF NOT produto.available OR produto.price_version<>1 THEN RAISE EXCEPTION 'activation failed';END IF;
 dados:=jsonb_build_object('modalidade','retirada','subtotal',1000,'taxa',0,'total',1000,'itens',jsonb_build_array(jsonb_build_object('nome',produto.name,'price',produto.price_cents)));
 INSERT INTO osb.web_orders(request_key,capability_hash,input_hash,dados) VALUES(gen_random_uuid(),repeat('a',64),repeat('b',64),dados) RETURNING numero INTO pedido_num;
 op:=p||jsonb_build_object('id',produto.id,'versao',produto.price_version,'preco',null,'nome','Nome alterado','categoria','tradicionais','descricao','Nova descrição','imagem','','arquivado',true,'chave',gen_random_uuid());
 salvo:=osb.admin_products_web('salvar_produto',op);
 IF osb.admin_products_web('salvar_produto',op)<>salvo THEN RAISE EXCEPTION 'archive not idempotent';END IF;
 SELECT * INTO produto FROM osb.products WHERE id=produto.id;
 IF produto.available OR NOT produto.archived OR produto.image_url IS NOT NULL OR produto.name<>'Nome alterado' OR produto.category_id<>'tradicionais' OR produto.price_cents<>1000 THEN RAISE EXCEPTION 'edit/archive failed';END IF;
 IF (SELECT o.dados FROM osb.web_orders o WHERE o.numero=pedido_num)<>dados THEN RAISE EXCEPTION 'history changed';END IF;
 BEGIN
   PERFORM osb.admin_web('disponibilidade',jsonb_build_object('acao','disponibilidade','id',produto.id,'anterior',false,'disponivel',true,'chave',gen_random_uuid()));RAISE EXCEPTION 'archive bypassed';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'PRODUCT_ARCHIVED' THEN RAISE;END IF;END;
 BEGIN
   PERFORM osb.admin_products_web('salvar_produto',op||jsonb_build_object('chave',gen_random_uuid()));RAISE EXCEPTION 'stale accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'STALE_RECORD' THEN RAISE;END IF;END;
 BEGIN
   PERFORM osb.admin_products_web('salvar_produto',p||'{"imagem":"https://externo.invalid/a.png"}'::jsonb);RAISE EXCEPTION 'external image accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'INVALID_REQUEST' THEN RAISE;END IF;END;
 BEGIN
   PERFORM osb.admin_products_web('salvar_produto',p||'{"categoria":"inexistente"}'::jsonb);RAISE EXCEPTION 'invalid category accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'INVALID_REQUEST' THEN RAISE;END IF;END;
 PERFORM osb.admin_products_web('salvar_produto',op||jsonb_build_object('versao',produto.price_version,'arquivado',false,'chave',gen_random_uuid()));
 SELECT * INTO produto FROM osb.products WHERE id=produto.id;
 IF produto.archived OR produto.available THEN RAISE EXCEPTION 'restored with unintended sales';END IF;
 RAISE EXCEPTION SQLSTATE 'Z0001' USING MESSAGE='rollback fixtures';
 EXCEPTION WHEN SQLSTATE 'Z0001' THEN NULL;
 END;
END $test$;
