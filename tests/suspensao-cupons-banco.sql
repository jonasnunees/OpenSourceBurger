-- Somente branch isolada. Toda a massa é revertida pelo sub-bloco.
DO $test$
DECLARE a uuid:=gen_random_uuid();b uuid:=gen_random_uuid();c jsonb;p jsonb;r jsonb;beneficio jsonb;n bigint;dados jsonb;validade timestamptz;
BEGIN
 BEGIN
 INSERT INTO neon_auth."user"(id,name,email,"emailVerified") VALUES(a,'Teste suspensão',a||'@example.invalid',true),(b,'Outra conta',b||'@example.invalid',true);
 INSERT INTO osb.staff(user_id,role) VALUES(a::text,'admin');
 PERFORM set_config('osb.user_id',a::text,true);
 c:=jsonb_build_object('codigo','CAMPANHA26','tipo','fixo','valor',500,'minimo',0,'teto',500,'limite',10,'inicio',now()-interval '1 hour','distribuicaoFim',now()+interval '1 day','usoFim',now()+interval '10 days','publico','[]'::jsonb);
 PERFORM osb.web_coupon('criar',c);PERFORM osb.web_coupon('receber',c);
 beneficio:=osb.web_coupon('validar',c||'{"subtotal":1000}'::jsonb);
 dados:=jsonb_build_object('subtotal',1000,'taxa',0,'total',500,'modalidade','retirada','cupom',beneficio);
 INSERT INTO osb.web_orders(request_key,capability_hash,owner_id,input_hash,dados) VALUES(gen_random_uuid(),repeat('a',64),a::text,repeat('b',64),dados) RETURNING numero INTO n;
 PERFORM set_config('osb.user_id',b::text,true);PERFORM osb.web_coupon('receber',c);
 SELECT expira_em INTO validade FROM osb.web_coupon_receipts WHERE codigo='CAMPANHA26' AND dono=b::text;
 BEGIN
 PERFORM osb.web_coupon('campanhas','{}');RAISE EXCEPTION 'customer allowed';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FORBIDDEN' THEN RAISE;END IF;END;
 PERFORM set_config('osb.user_id',a::text,true);
 p:=jsonb_build_object('acao','suspender','codigo','CAMPANHA26','versao',0,'suspensa',true,'chave',gen_random_uuid());
 r:=osb.web_coupon('suspender',p);
 IF osb.web_coupon('suspender',p)<>r THEN RAISE EXCEPTION 'not idempotent';END IF;
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(osb.web_coupon('campanhas','{}')) x WHERE x->>'codigo'='CAMPANHA26' AND x->>'usos'='1' AND x->>'recebimentos'='2' AND x->>'suspensa'='true') THEN RAISE EXCEPTION 'wrong utilization';END IF;
 BEGIN
 PERFORM osb.web_coupon('suspender',p||jsonb_build_object('chave',gen_random_uuid()));RAISE EXCEPTION 'stale accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'STALE_RECORD' THEN RAISE;END IF;END;
 PERFORM set_config('osb.user_id',b::text,true);
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(osb.web_coupon('listar','{}')) x WHERE x->>'codigo'='CAMPANHA26' AND x->>'suspenso'='true') THEN RAISE EXCEPTION 'customer flag missing';END IF;
 BEGIN
 PERFORM osb.web_coupon('receber',c);RAISE EXCEPTION 'receipt during suspension';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'COUPON_SUSPENDED' THEN RAISE;END IF;END;
 BEGIN
 PERFORM osb.web_coupon('validar',c||'{"subtotal":1000}'::jsonb);RAISE EXCEPTION 'validation during suspension';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'COUPON_SUSPENDED' THEN RAISE;END IF;END;
 BEGIN
 INSERT INTO osb.web_orders(request_key,capability_hash,owner_id,input_hash,dados) VALUES(gen_random_uuid(),repeat('a',64),b::text,repeat('b',64),dados);RAISE EXCEPTION 'purchase during suspension';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'COUPON_SUSPENDED' THEN RAISE;END IF;END;
 PERFORM set_config('osb.user_id',a::text,true);
 PERFORM osb.web_coupon('suspender',p||jsonb_build_object('versao',1,'suspensa',false,'chave',gen_random_uuid()));
 PERFORM set_config('osb.user_id',b::text,true);PERFORM osb.web_coupon('validar',c||'{"subtotal":1000}'::jsonb);
 IF (SELECT expira_em FROM osb.web_coupon_receipts WHERE codigo='CAMPANHA26' AND dono=b::text)<>validade THEN RAISE EXCEPTION 'expiry changed';END IF;
 IF (SELECT o.dados FROM osb.web_orders o WHERE o.numero=n)<>dados THEN RAISE EXCEPTION 'history changed';END IF;
 IF (SELECT count(*) FROM osb.admin_audit WHERE actor=a::text AND action='web:suspensao_cupom')<>2 THEN RAISE EXCEPTION 'wrong audit';END IF;
 RAISE EXCEPTION SQLSTATE 'Z0001' USING MESSAGE='rollback fixtures';
 EXCEPTION WHEN SQLSTATE 'Z0001' THEN NULL;
 END;
END $test$;
