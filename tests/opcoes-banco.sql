-- Branch isolada apenas. O sub-bloco reverte toda a massa.
DO $test$
DECLARE a uuid:=gen_random_uuid();b uuid:=gen_random_uuid();p osb.products;g jsonb;op jsonb;r jsonb;novo jsonb;pedido_num bigint;dados jsonb;
BEGIN
 BEGIN
 INSERT INTO neon_auth."user"(id,name,email,"emailVerified") VALUES(a,'Teste opções',a||'@example.invalid',true),(b,'Funcionário opções',b||'@example.invalid',true);
 INSERT INTO osb.staff(user_id,role) VALUES(a::text,'admin'),(b::text,'employee');
 PERFORM set_config('osb.user_id',b::text,true);
 BEGIN
   PERFORM osb.admin_options_web('opcoes','{}');RAISE EXCEPTION 'employee accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FORBIDDEN' THEN RAISE; END IF;END;
 PERFORM set_config('osb.user_id',a::text,true);
 SELECT * INTO p FROM osb.products WHERE id='burguer-bacon-duplo-artesanal';
 SELECT x INTO g FROM jsonb_array_elements(p.option_groups) x WHERE x->>'id'='adicionais';
 IF g IS NULL THEN RAISE EXCEPTION 'legacy additions missing';END IF;
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(osb.admin_options_web('opcoes','{}')) x WHERE x->>'id'=p.id) THEN RAISE EXCEPTION 'listing missing'; END IF;
 dados:=jsonb_build_object('subtotal',p.price_cents,'taxa',0,'total',p.price_cents,'modalidade','retirada','itens',jsonb_build_array(jsonb_build_object('nome',p.name,'price',p.price_cents)));
 INSERT INTO osb.web_orders(request_key,capability_hash,input_hash,dados) VALUES(gen_random_uuid(),repeat('a',64),repeat('b',64),dados) RETURNING numero INTO pedido_num;
 novo:=jsonb_set(g,'{options,0,price}',to_jsonb((g->'options'->0->>'price')::integer+1));
 novo:=jsonb_set(novo,'{options,1,available}','false');
 op:=jsonb_build_object('acao','salvar_opcoes','id',p.id,'versao',p.price_version,'grupo',novo,'chave',gen_random_uuid());
 r:=osb.admin_options_web('salvar_opcoes',op);
 IF r->>'salvo'<>'true' OR (r->>'versao')::integer<>p.price_version+1 THEN RAISE EXCEPTION 'save failed';END IF;
 IF osb.admin_options_web('salvar_opcoes',op)<>r THEN RAISE EXCEPTION 'not idempotent';END IF;
 IF (SELECT count(*) FROM osb.admin_audit WHERE actor=a::text AND action='web:opcoes')<>1 THEN RAISE EXCEPTION 'audit duplicate';END IF;
 IF NOT EXISTS(SELECT 1 FROM osb.products x CROSS JOIN LATERAL jsonb_array_elements(x.option_groups) o WHERE x.id=p.id AND o=novo) THEN RAISE EXCEPTION 'not persisted'; END IF;
 IF (SELECT o.dados FROM osb.web_orders o WHERE o.numero=pedido_num)<>dados THEN RAISE EXCEPTION 'history changed';END IF;
 BEGIN
   PERFORM osb.admin_options_web('salvar_opcoes',op||jsonb_build_object('chave',gen_random_uuid()));RAISE EXCEPTION 'stale accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'STALE_RECORD' THEN RAISE;END IF;END;
 BEGIN
   PERFORM osb.admin_options_web('salvar_opcoes',op||jsonb_build_object('grupo',g));RAISE EXCEPTION 'changed key accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'REQUEST_CHANGED' THEN RAISE;END IF;END;
 BEGIN
   PERFORM osb.admin_options_web('salvar_opcoes',op||jsonb_build_object('chave',gen_random_uuid(),'versao',p.price_version+1,'grupo',jsonb_set(novo,'{options}',(novo->'options')-0)));RAISE EXCEPTION 'option removed';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'INVALID_REQUEST' THEN RAISE;END IF;END;
 BEGIN
   PERFORM osb.validate_option_group_web(jsonb_set(novo,'{minSelections}','30'));RAISE EXCEPTION 'impossible minimum';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'INVALID_REQUEST' THEN RAISE;END IF;END;
 novo:=jsonb_build_object('id','grupo-teste','name','Escolhas novas','minSelections',0,'maxSelections',1,'options',jsonb_build_array(jsonb_build_object('id','nova-opcao','name','Nova escolha','price',0,'available',true,'exclusive',false)));
 PERFORM osb.admin_options_web('salvar_opcoes',op||jsonb_build_object('versao',p.price_version+1,'grupo',novo,'chave',gen_random_uuid()));
 IF NOT EXISTS(SELECT 1 FROM osb.products x CROSS JOIN LATERAL jsonb_array_elements(x.option_groups) o WHERE x.id=p.id AND o=novo) THEN RAISE EXCEPTION 'new group failed';END IF;
 RAISE EXCEPTION SQLSTATE 'Z0001' USING MESSAGE='rollback fixtures';
 EXCEPTION WHEN SQLSTATE 'Z0001' THEN NULL;
 END;
END $test$;
