-- Executar somente em branch isolada. O bloco reverte toda a massa ao terminar.
DO $test$
DECLARE a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); origem bigint; n bigint;
 r jsonb; custo bigint; v text;
BEGIN
 BEGIN
 INSERT INTO neon_auth."user"(id,name,email,"emailVerified") VALUES(a,'Teste resgate',a||'@example.invalid',true),(b,'Outra conta',b||'@example.invalid',true);
 PERFORM set_config('osb.user_id',a::text,true);
 INSERT INTO osb.web_orders(request_key,capability_hash,owner_id,input_hash,dados)
 VALUES(gen_random_uuid(),repeat('a',64),a::text,repeat('b',64),'{"subtotal":0}') RETURNING numero INTO origem;
 INSERT INTO osb.web_loyalty_entries(pedido,dono,base_centavos,pontos) VALUES(origem,a::text,200000,1000);
 SELECT ceil(price_cents::numeric*10000/(200*500*5))*5 INTO custo FROM osb.products WHERE id='cheese-burguer-artesanal';
 r:=jsonb_build_object('id','reward-38','nome','1 Unid de Cheese Burguer Artesanal','quantity',1,'productId','cheese-burguer-artesanal','pontos',custo,'selections','{}'::jsonb);
 INSERT INTO osb.web_orders(request_key,capability_hash,owner_id,input_hash,dados)
 VALUES(gen_random_uuid(),repeat('a',64),a::text,repeat('b',64),jsonb_build_object('subtotal',0,'resgate',r)) RETURNING numero INTO n;
 IF (osb.web_loyalty_balance()->>'saldo')::bigint<>1000-custo THEN RAISE EXCEPTION 'wrong debit'; END IF;
 IF (SELECT count(*) FROM osb.web_redemptions WHERE pedido=n)<>1 THEN RAISE EXCEPTION 'missing redemption'; END IF;
 PERFORM set_config('osb.user_id',b::text,true);
 IF osb.web_loyalty_balance()->>'saldo'<>'0' THEN RAISE EXCEPTION 'account leak'; END IF;
 BEGIN
   INSERT INTO osb.web_orders(request_key,capability_hash,owner_id,input_hash,dados) VALUES(gen_random_uuid(),repeat('a',64),b::text,repeat('b',64),jsonb_build_object('resgate',r));
   RAISE EXCEPTION 'accepted insufficient balance';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'REWARD_BALANCE' THEN RAISE; END IF; END;
 PERFORM set_config('osb.user_id',a::text,true);
 BEGIN
   INSERT INTO osb.web_orders(request_key,capability_hash,owner_id,input_hash,dados) VALUES(gen_random_uuid(),repeat('a',64),a::text,repeat('b',64),jsonb_build_object('resgate',r||jsonb_build_object('pontos',1)));
   RAISE EXCEPTION 'accepted changed cost';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'REWARD_CHANGED' THEN RAISE; END IF; END;
 UPDATE osb.web_orders SET situacao='cancelado' WHERE numero=n;
 UPDATE osb.web_orders SET situacao='cancelado' WHERE numero=n;
 IF osb.web_loyalty_balance()->>'saldo'<>'1000' THEN RAISE EXCEPTION 'wrong refund'; END IF;
 IF (SELECT count(*) FROM osb.web_redemption_refunds WHERE pedido=n)<>1 THEN RAISE EXCEPTION 'duplicate refund'; END IF;
 IF NOT EXISTS(SELECT 1 FROM osb.web_redemptions WHERE pedido=n AND estornado_em IS NOT NULL) THEN RAISE EXCEPTION 'lost history'; END IF;
 RAISE EXCEPTION SQLSTATE 'Z0001' USING MESSAGE='rollback fixtures';
 EXCEPTION WHEN SQLSTATE 'Z0001' THEN NULL;
 END;
END $test$;
