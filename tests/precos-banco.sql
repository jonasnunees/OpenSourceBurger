-- Executar somente em branch isolada; o sub-bloco reverte todas as alterações.
DO $test$
DECLARE a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); item jsonb; alvo jsonb; p jsonb; r jsonb; n integer;
BEGIN
 BEGIN
 INSERT INTO neon_auth."user"(id,name,email,"emailVerified") VALUES(a,'Teste preços',a||'@example.invalid',true),(b,'Funcionário preços',b||'@example.invalid',true);
 INSERT INTO osb.staff(user_id,role) VALUES(a::text,'admin'),(b::text,'employee');
 PERFORM set_config('osb.user_id',b::text,true);
 BEGIN
   PERFORM osb.admin_prices_web('produtos','{}'); RAISE EXCEPTION 'employee accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FORBIDDEN' THEN RAISE; END IF; END;
 PERFORM set_config('osb.user_id',a::text,true);
 FOR item IN SELECT value FROM jsonb_array_elements(osb.admin_prices_web('produtos','{}')) LOOP
   -- Testar um preço base e depois uma variante substitutiva.
   IF (item->'precos'->0->>'grupo'='') IS DISTINCT FROM (n IS NULL) THEN CONTINUE; END IF;
   alvo:=item->'precos'->0;
   p:=jsonb_build_object('acao','preco','id',item->>'id','versao',item->'versao','grupo',alvo->>'grupo','opcao',alvo->>'opcao',
     'anterior',alvo->'preco','preco',(alvo->>'preco')::integer+1,'chave',gen_random_uuid());
   r:=osb.admin_prices_web('preco',p);
   IF alvo->>'grupo'='' THEN
     IF (SELECT price_cents FROM osb.products WHERE id=item->>'id')<>(p->>'preco')::integer THEN RAISE EXCEPTION 'base price not persisted'; END IF;
   ELSE
     IF NOT EXISTS(SELECT 1 FROM osb.products x CROSS JOIN LATERAL jsonb_array_elements(x.option_groups) g
       CROSS JOIN LATERAL jsonb_array_elements(g->'options') o WHERE x.id=item->>'id'
       AND g->>'id'=alvo->>'grupo' AND o->>'id'=alvo->>'opcao' AND o->'price'=p->'preco') THEN RAISE EXCEPTION 'variant price not persisted'; END IF;
   END IF;
   IF r->>'salvo'<>'true' OR (r->>'versao')::integer<>(item->>'versao')::integer+1 THEN RAISE EXCEPTION 'price failed'; END IF;
   IF osb.admin_prices_web('preco',p)<>r THEN RAISE EXCEPTION 'not idempotent'; END IF;
   IF (SELECT count(*) FROM osb.admin_audit WHERE actor=a::text AND data->>'id'=item->>'id' AND action='web:preco')<>1 THEN RAISE EXCEPTION 'audit duplicate'; END IF;
   BEGIN
     PERFORM osb.admin_prices_web('preco',p||jsonb_build_object('preco',(p->>'preco')::integer+1)); RAISE EXCEPTION 'key reused';
   EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'REQUEST_CHANGED' THEN RAISE; END IF; END;
   BEGIN
     PERFORM osb.admin_prices_web('preco',p||jsonb_build_object('chave',gen_random_uuid())); RAISE EXCEPTION 'stale accepted';
   EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'STALE_RECORD' THEN RAISE; END IF; END;
   BEGIN
     PERFORM osb.admin_prices_web('preco',p||'{"preco":0}'::jsonb); RAISE EXCEPTION 'zero accepted';
   EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'INVALID_REQUEST' THEN RAISE; END IF; END;
   IF (SELECT price_version FROM osb.products WHERE id=item->>'id')<>(item->>'versao')::integer+1 THEN RAISE EXCEPTION 'wrong version'; END IF;
   IF n IS NULL THEN n:=1; ELSE n:=2; EXIT; END IF;
 END LOOP;
 IF n IS DISTINCT FROM 2 THEN RAISE EXCEPTION 'missing base or variant coverage'; END IF;
 IF has_function_privilege('osb_api','osb.admin_prices_web(text,jsonb)','EXECUTE') IS NOT TRUE THEN RAISE EXCEPTION 'API missing execute'; END IF;
 IF has_table_privilege('osb_api','osb.products','UPDATE') THEN RAISE EXCEPTION 'direct update allowed'; END IF;
 RAISE EXCEPTION SQLSTATE 'Z0001' USING MESSAGE='rollback fixtures';
 EXCEPTION WHEN SQLSTATE 'Z0001' THEN NULL;
 END;
END $test$;
