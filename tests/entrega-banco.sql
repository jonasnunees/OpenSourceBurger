-- Executar somente em branch isolada; toda a massa é revertida pelo sub-bloco.
DO $test$
DECLARE a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); p jsonb; r jsonb; op jsonb; novo jsonb;
 pedido_num bigint; dados jsonb; existentes jsonb; endereco jsonb;
BEGIN
 BEGIN
 SELECT jsonb_agg(to_jsonb(d) ORDER BY id) INTO existentes FROM osb.delivery_areas d;
 INSERT INTO neon_auth."user"(id,name,email,"emailVerified") VALUES(a,'Teste entrega',a||'@example.invalid',true),(b,'Funcionário entrega',b||'@example.invalid',true);
 INSERT INTO osb.staff(user_id,role) VALUES(a::text,'admin'),(b::text,'employee');
 PERFORM set_config('osb.user_id',b::text,true);
 BEGIN
   PERFORM osb.admin_delivery_web('areas_entrega','{}'); RAISE EXCEPTION 'employee accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FORBIDDEN' THEN RAISE; END IF; END;
 PERFORM set_config('osb.user_id',a::text,true);
 p:=jsonb_build_object('acao','salvar_area','id','','versao',null,'bairro','Bairro Teste '||a,'cidade','São Pedro da Aldeia','uf','RJ','taxa',0,'disponivel',true,'chave',gen_random_uuid());
 r:=osb.admin_delivery_web('salvar_area',p);
 IF r->>'salvo'<>'true' THEN RAISE EXCEPTION 'create failed'; END IF;
 IF osb.admin_delivery_web('salvar_area',p)<>r THEN RAISE EXCEPTION 'not idempotent'; END IF;
 IF (SELECT count(*) FROM osb.admin_audit WHERE actor=a::text AND action='web:entrega')<>1 THEN RAISE EXCEPTION 'duplicate audit'; END IF;
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(osb.delivery_areas_web()) d WHERE d->>'id'=r->>'id' AND d->>'taxa'='0') THEN RAISE EXCEPTION 'public free area missing'; END IF;
 BEGIN
   PERFORM osb.admin_delivery_web('salvar_area',p||jsonb_build_object('chave',gen_random_uuid(),'bairro',upper(p->>'bairro'),'cidade','sao  pedro da aldeia')); RAISE EXCEPTION 'duplicate accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'DUPLICATE_AREA' THEN RAISE; END IF; END;
 BEGIN
   PERFORM osb.admin_delivery_web('salvar_area',p||'{"taxa":1}'::jsonb); RAISE EXCEPTION 'key changed accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'REQUEST_CHANGED' THEN RAISE; END IF; END;
 endereco:=jsonb_build_object('city','SAO  PEDRO DA ALDEIA','state','RJ','neighborhood',p->>'bairro');
 dados:=jsonb_build_object('modalidade','entrega','endereco',endereco,'taxa',0,'subtotal',1000,'total',1000);
 INSERT INTO osb.web_orders(request_key,capability_hash,input_hash,dados) VALUES(gen_random_uuid(),repeat('a',64),repeat('b',64),dados) RETURNING osb.web_orders.numero INTO pedido_num;
 op:=p||jsonb_build_object('id',r->>'id','versao',0,'taxa',500,'chave',gen_random_uuid());
 novo:=osb.admin_delivery_web('salvar_area',op);
 IF novo->>'versao'<>'1' THEN RAISE EXCEPTION 'version not advanced'; END IF;
 IF (SELECT o.dados FROM osb.web_orders o WHERE o.numero=pedido_num)<>dados THEN RAISE EXCEPTION 'historical order changed'; END IF;
 BEGIN
   PERFORM osb.admin_delivery_web('salvar_area',op||jsonb_build_object('chave',gen_random_uuid())); RAISE EXCEPTION 'stale accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'STALE_RECORD' THEN RAISE; END IF; END;
 BEGIN
   INSERT INTO osb.web_orders(request_key,capability_hash,input_hash,dados) VALUES(gen_random_uuid(),repeat('a',64),repeat('b',64),dados);
   RAISE EXCEPTION 'old fee accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'DELIVERY_CHANGED' THEN RAISE; END IF; END;
 PERFORM osb.admin_delivery_web('salvar_area',op||jsonb_build_object('versao',1,'disponivel',false,'chave',gen_random_uuid()));
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(osb.delivery_areas_web()) d WHERE d->>'id'=r->>'id') THEN RAISE EXCEPTION 'paused area public'; END IF;
 BEGIN
   INSERT INTO osb.web_orders(request_key,capability_hash,input_hash,dados) VALUES(gen_random_uuid(),repeat('a',64),repeat('b',64),dados||'{"taxa":500,"total":1500}'::jsonb);
   RAISE EXCEPTION 'paused delivery accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'DELIVERY_CHANGED' THEN RAISE; END IF; END;
 PERFORM osb.admin_delivery_web('salvar_area',op||jsonb_build_object('versao',2,'disponivel',true,'chave',gen_random_uuid()));
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(osb.delivery_areas_web()) d WHERE d->>'id'=r->>'id' AND d->>'taxa'='500') THEN RAISE EXCEPTION 'reactivation failed'; END IF;
 IF (SELECT jsonb_agg(to_jsonb(d) ORDER BY id) FROM osb.delivery_areas d WHERE id<>r->>'id') IS DISTINCT FROM existentes THEN RAISE EXCEPTION 'existing areas changed'; END IF;
 RAISE EXCEPTION SQLSTATE 'Z0001' USING MESSAGE='rollback fixtures';
 EXCEPTION WHEN SQLSTATE 'Z0001' THEN NULL;
 END;
END $test$;
