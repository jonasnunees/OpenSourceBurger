-- Somente em branch isolada após aplicar 021. Toda a massa é revertida.
DO $test$
DECLARE a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); estado jsonb; p jsonb; r jsonb;
BEGIN
 BEGIN
 INSERT INTO neon_auth."user"(id,name,email,"emailVerified") VALUES(a,'Teste agenda',a||'@example.invalid',true),(b,'Teste funcionário',b||'@example.invalid',true);
 INSERT INTO osb.staff(user_id,role) VALUES(a::text,'admin'),(b::text,'employee');
 PERFORM set_config('osb.user_id',b::text,true);
 BEGIN
   PERFORM osb.admin_service_web('atendimento','{}'); RAISE EXCEPTION 'employee accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FORBIDDEN' THEN RAISE; END IF; END;
 PERFORM set_config('osb.user_id',a::text,true);
 estado:=osb.admin_service_web('atendimento','{}');
 p:=jsonb_build_object('acao','salvar_atendimento','versao',estado->'versao','aceitando',false,'horarios',estado->'horarios','chave',gen_random_uuid());
 r:=osb.admin_service_web('salvar_atendimento',p);
 IF r->>'aberta'<>'false' OR r->>'aceitando'<>'false' THEN RAISE EXCEPTION 'pause failed'; END IF;
 IF osb.admin_service_web('salvar_atendimento',p)<>r THEN RAISE EXCEPTION 'duplicate changed result'; END IF;
 IF (SELECT count(*) FROM osb.admin_audit WHERE actor=a::text AND action='web:atendimento')<>1 THEN RAISE EXCEPTION 'audit duplicate'; END IF;
 BEGIN
   PERFORM osb.admin_service_web('salvar_atendimento',p||jsonb_build_object('chave',gen_random_uuid())); RAISE EXCEPTION 'stale accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'STALE_RECORD' THEN RAISE; END IF; END;
 BEGIN
   PERFORM osb.web_order('registrar',gen_random_uuid(),repeat('a',64),repeat('b',64),'{}','[]'); RAISE EXCEPTION 'paused order accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'STORE_CLOSED' THEN RAISE; END IF; END;
 IF has_function_privilege('osb_api','osb.admin_service_web(text,jsonb)','EXECUTE') IS NOT TRUE THEN RAISE EXCEPTION 'API missing execute'; END IF;
 IF has_table_privilege('osb_api','osb.opening_hours','UPDATE') THEN RAISE EXCEPTION 'direct write allowed'; END IF;
 RAISE EXCEPTION SQLSTATE 'Z0001' USING MESSAGE='rollback fixtures';
 EXCEPTION WHEN SQLSTATE 'Z0001' THEN NULL;
 END;
END $test$;
