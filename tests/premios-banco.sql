-- Somente branch isolada. Reverte toda a massa de teste.
DO $test$
DECLARE a uuid:=gen_random_uuid();b uuid:=gen_random_uuid();d jsonb;op jsonb;r jsonb;premio jsonb;origem bigint;pedido_num bigint;custo bigint;saldo text;
BEGIN
 BEGIN
 INSERT INTO neon_auth."user"(id,name,email,"emailVerified") VALUES(a,'Teste prêmios',a||'@example.invalid',true),(b,'Outra conta',b||'@example.invalid',true);
 INSERT INTO osb.staff(user_id,role) VALUES(a::text,'admin');
 PERFORM set_config('osb.user_id',b::text,true);
 BEGIN
 PERFORM osb.admin_rewards_web('premios','{}');RAISE EXCEPTION 'customer allowed';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FORBIDDEN' THEN RAISE;END IF;END;
 PERFORM set_config('osb.user_id',a::text,true);
 SELECT dados INTO d FROM osb.web_reward_definitions WHERE id='reward-38';
 INSERT INTO osb.web_orders(request_key,capability_hash,owner_id,input_hash,dados) VALUES(gen_random_uuid(),repeat('a',64),a::text,repeat('b',64),'{"subtotal":0}') RETURNING numero INTO origem;
 INSERT INTO osb.web_loyalty_entries(pedido,dono,base_centavos,pontos) VALUES(origem,a::text,200000,1000);
 SELECT ceil(price_cents::numeric*10000/(200*500*5))*5 INTO custo FROM osb.products WHERE id='cheese-burguer-artesanal';
 premio:=jsonb_build_object('id','reward-38','nome',d->>'name','quantity',1,'productId','cheese-burguer-artesanal','pontos',custo,'selections','{}'::jsonb);
 INSERT INTO osb.web_orders(request_key,capability_hash,owner_id,input_hash,dados) VALUES(gen_random_uuid(),repeat('a',64),a::text,repeat('b',64),jsonb_build_object('subtotal',0,'resgate',premio)) RETURNING numero INTO pedido_num;
 saldo:=osb.web_loyalty_balance()->>'saldo';
 op:=jsonb_build_object('acao','salvar_premio','id','reward-38','versao',0,'ativo',false,'nome',d->>'name','quantidade',1,'produtos',d->'productIds','opcao','','chave',gen_random_uuid());
 r:=osb.admin_rewards_web('salvar_premio',op);
 IF osb.admin_rewards_web('salvar_premio',op)<>r THEN RAISE EXCEPTION 'not idempotent';END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(osb.rewards_web()) x WHERE x->>'id'='reward-38') THEN RAISE EXCEPTION 'disabled reward public';END IF;
 BEGIN
 INSERT INTO osb.web_orders(request_key,capability_hash,owner_id,input_hash,dados) VALUES(gen_random_uuid(),repeat('a',64),a::text,repeat('b',64),jsonb_build_object('subtotal',0,'resgate',premio));RAISE EXCEPTION 'disabled redemption accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'REWARD_UNAVAILABLE' THEN RAISE;END IF;END;
 IF osb.web_loyalty_balance()->>'saldo'<>saldo OR (SELECT x.premio FROM osb.web_redemptions x WHERE pedido=pedido_num)<>premio THEN RAISE EXCEPTION 'history changed';END IF;
 BEGIN
 PERFORM osb.admin_rewards_web('salvar_premio',op||jsonb_build_object('chave',gen_random_uuid()));RAISE EXCEPTION 'stale accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'STALE_RECORD' THEN RAISE;END IF;END;
 BEGIN
 PERFORM osb.admin_rewards_web('salvar_premio',op||jsonb_build_object('versao',1,'ativo',true,'produtos',jsonb_build_array('acai'),'chave',gen_random_uuid()));RAISE EXCEPTION 'variant missing accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'INVALID_REQUEST' THEN RAISE;END IF;END;
 PERFORM osb.admin_rewards_web('salvar_premio',op||jsonb_build_object('versao',1,'ativo',true,'chave',gen_random_uuid()));
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(osb.rewards_web()) x WHERE x->>'id'='reward-38') THEN RAISE EXCEPTION 'reactivation failed';END IF;
 PERFORM osb.admin_rewards_web('salvar_premio',op||jsonb_build_object('id','reward-1','versao',0,'ativo',true,'nome','Prêmio real','chave',gen_random_uuid()));
 IF EXISTS(SELECT 1 FROM osb.web_reward_definitions WHERE id='reward-1' AND dados ? 'demoPrice') THEN RAISE EXCEPTION 'demo retained';END IF;
 RAISE EXCEPTION SQLSTATE 'Z0001' USING MESSAGE='rollback fixtures';
 EXCEPTION WHEN SQLSTATE 'Z0001' THEN NULL;
 END;
END $test$;
