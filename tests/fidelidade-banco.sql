DO $test$
DECLARE a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); n bigint; v bigint;
BEGIN
 BEGIN
 INSERT INTO neon_auth."user"(id,name,email,"emailVerified") VALUES(a,'Teste fidelidade',a||'@example.invalid',true),(b,'Outra conta',b||'@example.invalid',true);
 INSERT INTO osb.web_orders(request_key,capability_hash,owner_id,input_hash,dados,situacao)
 VALUES(gen_random_uuid(),repeat('a',64),a::text,repeat('b',64),'{"subtotal":4500,"taxa":800,"total":4751}', 'pronto_retirada') RETURNING numero INTO n;
 -- Adiciona desconto após a inserção apenas na massa isolada para exercitar o crédito sem campanha comercial.
 UPDATE osb.web_orders SET dados=dados||'{"cupom":{"desconto":549}}'::jsonb WHERE numero=n;
 IF EXISTS(SELECT 1 FROM osb.web_loyalty_entries WHERE pedido=n) THEN RAISE EXCEPTION 'early credit'; END IF;
 UPDATE osb.web_orders SET situacao='concluido' WHERE numero=n;
 UPDATE osb.web_orders SET situacao='concluido' WHERE numero=n;
 SELECT pontos INTO v FROM osb.web_loyalty_entries WHERE pedido=n;
 IF v IS DISTINCT FROM 20 THEN RAISE EXCEPTION 'wrong credit %',v; END IF;
 PERFORM set_config('osb.user_id',a::text,true);
 IF osb.web_loyalty_balance()->>'saldo'<>'20' THEN RAISE EXCEPTION 'wrong balance'; END IF;
 PERFORM set_config('osb.user_id',b::text,true);
 IF osb.web_loyalty_balance()->>'saldo'<>'0' THEN RAISE EXCEPTION 'account leak'; END IF;
 UPDATE osb.web_orders SET situacao='pronto_retirada' WHERE numero=n;
 BEGIN
 UPDATE osb.web_orders SET situacao='concluido' WHERE numero=n;
 RAISE EXCEPTION 'duplicate accepted';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 INSERT INTO osb.web_orders(request_key,capability_hash,input_hash,dados,situacao) VALUES(gen_random_uuid(),repeat('a',64),repeat('b',64),'{"subtotal":1000}','pronto_retirada') RETURNING numero INTO n;
 UPDATE osb.web_orders SET situacao='concluido' WHERE numero=n;
 IF EXISTS(SELECT 1 FROM osb.web_loyalty_entries WHERE pedido=n) THEN RAISE EXCEPTION 'guest credited'; END IF;
 RAISE EXCEPTION SQLSTATE 'Z0001' USING MESSAGE='rollback test fixtures';
 EXCEPTION WHEN SQLSTATE 'Z0001' THEN NULL;
 END;
END $test$
