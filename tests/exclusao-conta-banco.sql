-- Executar somente após 031, com papel proprietário. Tudo é revertido.
-- A sequência de números de pedidos pode avançar mesmo com ROLLBACK.
BEGIN;
DO $$
<<validacao>>
DECLARE a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); pedido bigint; bloqueou boolean:=false;
  codigo text; anonimo text;
BEGIN
  INSERT INTO neon_auth."user"(id,name,email,"emailVerified","createdAt","updatedAt") VALUES
    (a,'Teste exclusão A',a::text||'@example.invalid',true,now(),now()),
    (b,'Teste exclusão B',b::text||'@example.invalid',true,now(),now());
  INSERT INTO osb.profiles(id,name,phone,marketing,terms_accepted_at) VALUES
    (a::text,'Teste exclusão A','22999990000',false,now()),
    (b::text,'Teste exclusão B','22999990001',false,now());
  INSERT INTO osb.addresses(user_id,data,is_primary) VALUES(a::text,
    '{"postalCode":"28900000","state":"RJ","recipient":"Teste A","street":"Rua de teste","number":"1","neighborhood":"Centro","city":"Cabo Frio"}',true);
  INSERT INTO neon_auth.session(id,token,"userId","expiresAt","createdAt","updatedAt") VALUES
    (gen_random_uuid(),gen_random_uuid()::text,a,now()+interval '1 day',now(),now()),
    (gen_random_uuid(),gen_random_uuid()::text,a,now()+interval '1 day',now(),now());
  INSERT INTO osb.web_orders(request_key,capability_hash,owner_id,input_hash,dados,situacao)
    VALUES(gen_random_uuid(),repeat('a',64),a::text,repeat('b',64),
      '{"nome":"Teste A","telefone":"22999990000","modalidade":"retirada","subtotal":2000,"taxa":0,"total":2000,"observacoes":"Contato pessoal","itens":[]}', 'registrado')
    RETURNING numero INTO pedido;
  PERFORM set_config('osb.user_id',a::text,true);
  BEGIN
    PERFORM osb.delete_account();
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE '%ACCOUNT_ACTIVE_ORDERS%' THEN RAISE; END IF;
    bloqueou:=true;
  END;
  IF NOT bloqueou OR NOT EXISTS(SELECT 1 FROM neon_auth."user" WHERE id=a) OR
    (SELECT count(*) FROM neon_auth.session WHERE "userId"=a)<>2 THEN RAISE EXCEPTION 'ACTIVE_ORDER_CHECK_FAILED'; END IF;
  UPDATE osb.web_orders SET situacao='concluido' WHERE numero=pedido;
  IF NOT EXISTS(SELECT 1 FROM osb.web_loyalty_entries WHERE dono=a::text) THEN RAISE EXCEPTION 'LOYALTY_SETUP_FAILED'; END IF;
  codigo:='TEST_EXCL_'||upper(substr(replace(a::text,'-',''),1,20));
  INSERT INTO osb.web_coupon_campaigns(codigo,tipo,valor,minimo,teto,inicio,distribuicao_fim,uso_fim,publico,configuracao,criado_por)
    VALUES(codigo,'fixo',100,0,100,now()-interval '1 day',now()+interval '1 day',now()+interval '2 days',
      jsonb_build_array(a::text||'@example.invalid'),jsonb_build_object('publico',jsonb_build_array(a::text||'@example.invalid')),a::text),
    (codigo||'U','fixo',100,0,100,now()-interval '1 day',now()+interval '1 day',now()+interval '2 days',
      '[]','{}',a::text);
  INSERT INTO osb.web_coupon_receipts(codigo,dono,expira_em,pedido) VALUES(codigo,a::text,now()+interval '1 day',pedido),
    (codigo||'U',a::text,now()+interval '1 day',NULL);
  IF osb.delete_account() IS DISTINCT FROM true THEN RAISE EXCEPTION 'DELETION_FAILED'; END IF;
  IF EXISTS(SELECT 1 FROM neon_auth."user" WHERE id=a) OR EXISTS(SELECT 1 FROM neon_auth.session WHERE "userId"=a)
    OR EXISTS(SELECT 1 FROM osb.profiles WHERE id=a::text) OR EXISTS(SELECT 1 FROM osb.addresses WHERE user_id=a::text)
    OR EXISTS(SELECT 1 FROM osb.web_loyalty_entries WHERE dono=a::text)
    THEN RAISE EXCEPTION 'IDENTITY_REMAINS'; END IF;
  IF NOT EXISTS(SELECT 1 FROM osb.web_orders WHERE numero=pedido AND owner_id IS NULL AND dados->>'total'='2000'
    AND dados->>'telefone'='' AND dados->>'nome'='Conta excluída') THEN RAISE EXCEPTION 'HISTORY_CHECK_FAILED'; END IF;
  IF NOT EXISTS(SELECT 1 FROM osb.profiles WHERE id=b::text) THEN RAISE EXCEPTION 'OTHER_ACCOUNT_CHANGED'; END IF;
  SELECT dono INTO anonimo FROM osb.web_coupon_receipts r WHERE r.codigo=validacao.codigo AND r.pedido=validacao.pedido;
  IF anonimo IS NULL OR anonimo=a::text OR EXISTS(SELECT 1 FROM osb.web_coupon_receipts r WHERE r.codigo=validacao.codigo||'U')
    OR EXISTS(SELECT 1 FROM osb.web_coupon_campaigns c WHERE c.codigo=validacao.codigo AND
      (c.publico::text LIKE '%'||a::text||'@example.invalid%' OR jsonb_array_length(c.publico)=0))
    THEN RAISE EXCEPTION 'COUPON_HISTORY_CHECK_FAILED'; END IF;
  bloqueou:=false;
  BEGIN
    INSERT INTO osb.web_orders(request_key,capability_hash,owner_id,input_hash,dados)
      VALUES(gen_random_uuid(),repeat('a',64),a::text,repeat('b',64),'{"modalidade":"retirada","itens":[]}');
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE '%ACCOUNT_NOT_FOUND%' THEN RAISE; END IF;
    bloqueou:=true;
  END;
  IF NOT bloqueou THEN RAISE EXCEPTION 'LATE_ORDER_ACCEPTED'; END IF;
  -- Mesmo e-mail, nova identidade, sem acesso ao saldo ou ao pedido antigo.
  INSERT INTO neon_auth."user"(id,name,email,"emailVerified","createdAt","updatedAt")
    VALUES(gen_random_uuid(),'Novo cadastro',a::text||'@example.invalid',true,now(),now());
  IF NOT has_function_privilege('osb_api','osb.delete_account()','EXECUTE') OR
    has_table_privilege('osb_api','neon_auth.user','DELETE') OR
    EXISTS(SELECT 1 FROM pg_proc p CROSS JOIN LATERAL aclexplode(p.proacl) acl
      WHERE p.oid='osb.delete_account()'::regprocedure AND acl.grantee=0 AND acl.privilege_type='EXECUTE')
    THEN RAISE EXCEPTION 'PRIVILEGE_CHECK_FAILED'; END IF;
END $$;
ROLLBACK;
