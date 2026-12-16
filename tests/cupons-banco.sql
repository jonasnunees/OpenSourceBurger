-- Executar somente na branch isolada de validação. A subtransação desfaz os
-- usuários e registros sintéticos ao final; a sequência pode avançar.
DO $test$
DECLARE uid uuid:=gen_random_uuid(); outro uuid:=gen_random_uuid(); c jsonb; b jsonb; n bigint;
BEGIN
 BEGIN
 INSERT INTO neon_auth."user"(id,name,email,"emailVerified") VALUES
 (uid,'Validação de cupons',uid||'@example.invalid',true),(outro,'Outra conta',outro||'@example.invalid',true);
 INSERT INTO osb.staff(user_id,role) VALUES(uid::text,'admin');
 PERFORM set_config('osb.user_id',uid::text,true);
 c:=jsonb_build_object('codigo','VALIDACAO17','tipo','percentual','valor',1000,'minimo',1000,'teto',2000,'limite',1,
 'inicio',now()-interval '1 hour','distribuicaoFim',now()+interval '1 day','usoFim',now()+interval '60 days','publico','[]'::jsonb);
 PERFORM osb.web_coupon('criar',c); PERFORM osb.web_coupon('criar',c);
 IF (SELECT count(*) FROM osb.web_coupon_campaigns WHERE codigo='VALIDACAO17')<>1 THEN RAISE EXCEPTION 'FAIL_DUPLICATE'; END IF;
 PERFORM osb.web_coupon('receber',c); PERFORM osb.web_coupon('receber',c);
 IF (SELECT count(*) FROM osb.web_coupon_receipts WHERE codigo='VALIDACAO17')<>1 THEN RAISE EXCEPTION 'FAIL_RECEIPT_DUPLICATE'; END IF;
 IF EXISTS(SELECT 1 FROM osb.web_coupon_receipts WHERE codigo='VALIDACAO17' AND expira_em>clock_timestamp()+interval '30 days') THEN RAISE EXCEPTION 'FAIL_EXPIRY'; END IF;
 b:=osb.web_coupon('validar',c||jsonb_build_object('subtotal',5001));
 IF (b->>'desconto')::integer<>500 THEN RAISE EXCEPTION 'FAIL_ROUNDING'; END IF;
 IF (osb.web_coupon('validar',c||jsonb_build_object('subtotal',50000))->>'desconto')::integer<>2000 THEN RAISE EXCEPTION 'FAIL_CAP'; END IF;
 BEGIN
 PERFORM osb.web_coupon('validar',c||jsonb_build_object('subtotal',999));
 RAISE EXCEPTION 'FAIL_MINIMUM'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'COUPON_MINIMUM' THEN RAISE; END IF; END;
 -- Um total alterado não pode consumir o cupom nem deixar pedido parcial.
 BEGIN
 INSERT INTO osb.web_orders(request_key,capability_hash,owner_id,input_hash,dados)
 VALUES(gen_random_uuid(),'test',uid::text,'test',jsonb_build_object('subtotal',5001,'taxa',300,'total',1,'cupom',b));
 RAISE EXCEPTION 'FAIL_TOTAL'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'COUPON_CHANGED' THEN RAISE; END IF; END;
 IF EXISTS(SELECT 1 FROM osb.web_coupon_receipts WHERE codigo='VALIDACAO17' AND pedido IS NOT NULL) THEN RAISE EXCEPTION 'FAIL_ATOMICITY'; END IF;
 INSERT INTO osb.web_orders(request_key,capability_hash,owner_id,input_hash,dados)
 VALUES(gen_random_uuid(),'test',uid::text,'test',jsonb_build_object('subtotal',5001,'taxa',300,'total',4801,'cupom',b)) RETURNING numero INTO n;
 IF NOT EXISTS(SELECT 1 FROM osb.web_coupon_receipts WHERE codigo='VALIDACAO17' AND dono=uid::text AND pedido=n) THEN RAISE EXCEPTION 'FAIL_CONSUME'; END IF;
 BEGIN
 PERFORM osb.web_coupon('validar',c||jsonb_build_object('subtotal',5001));
 RAISE EXCEPTION 'FAIL_USED'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'COUPON_USED' THEN RAISE; END IF; END;
 PERFORM set_config('osb.user_id',outro::text,true);
 IF jsonb_array_length(osb.web_coupon('listar','{}'))<>0 THEN RAISE EXCEPTION 'FAIL_OWNER'; END IF;
 BEGIN
 PERFORM osb.web_coupon('criar',c);
 RAISE EXCEPTION 'FAIL_ROLE'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FORBIDDEN' THEN RAISE; END IF; END;
 BEGIN
 PERFORM osb.web_coupon('receber',c);
 RAISE EXCEPTION 'FAIL_GLOBAL_LIMIT'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'COUPON_LIMIT' THEN RAISE; END IF; END;
 PERFORM set_config('osb.user_id',uid::text,true);
 c:=c||jsonb_build_object('codigo','RESTRITO17','tipo','fixo','valor',5000,'minimo',0,'limite',null,'publico',jsonb_build_array(uid||'@example.invalid'),'usoFim',now()+interval '2 days');
 PERFORM osb.web_coupon('criar',c); PERFORM osb.web_coupon('receber',c);
 IF (osb.web_coupon('validar',c||jsonb_build_object('subtotal',50))->>'desconto')::integer<>50 THEN RAISE EXCEPTION 'FAIL_SUBTOTAL_CAP'; END IF;
 IF (SELECT expira_em FROM osb.web_coupon_receipts WHERE codigo='RESTRITO17' AND dono=uid::text)<>(c->>'usoFim')::timestamptz THEN RAISE EXCEPTION 'FAIL_CAMPAIGN_EXPIRY'; END IF;
 UPDATE osb.web_coupon_receipts SET expira_em=now()-interval '1 minute' WHERE codigo='RESTRITO17';
 BEGIN
 PERFORM osb.web_coupon('validar',c||jsonb_build_object('subtotal',5001));
 RAISE EXCEPTION 'FAIL_EXPIRED'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'COUPON_EXPIRED' THEN RAISE; END IF; END;
 PERFORM set_config('osb.user_id',outro::text,true);
 BEGIN
 PERFORM osb.web_coupon('receber',c);
 RAISE EXCEPTION 'FAIL_AUDIENCE'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'COUPON_INVALID' THEN RAISE; END IF; END;
 IF has_table_privilege('osb_api','osb.web_coupon_campaigns','SELECT') OR has_table_privilege('osb_api','osb.web_coupon_receipts','INSERT') THEN RAISE EXCEPTION 'FAIL_PRIVILEGES'; END IF;
 RAISE SQLSTATE 'ZX001' USING MESSAGE='rollback_test';
 EXCEPTION WHEN SQLSTATE 'ZX001' THEN NULL;
 END;
END $test$;
