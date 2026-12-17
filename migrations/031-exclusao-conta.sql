BEGIN;
GRANT CREATE ON SCHEMA osb TO osb_writer;
-- Somente o papel sem login que já possui as funções de escrita recebe esta
-- permissão. A API não pode apagar identidades diretamente nem ler senhas.
GRANT DELETE ON neon_auth."user" TO osb_writer;
GRANT UPDATE (id) ON neon_auth."user" TO osb_writer;
GRANT SELECT (id,email,"emailVerified") ON neon_auth."user" TO osb_writer;

-- A trava compartilhada na identidade impede que uma requisição autenticada
-- antes da exclusão grave um novo pedido/cadastro depois dela.
CREATE FUNCTION osb.require_existing_account() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,osb,pg_temp AS $$
DECLARE uid text := to_jsonb(NEW)->>TG_ARGV[0];
BEGIN
  IF uid IS NOT NULL THEN
    PERFORM id FROM neon_auth."user" WHERE id::text=uid AND "emailVerified"=true FOR KEY SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'ACCOUNT_NOT_FOUND'; END IF;
  END IF;
  RETURN NEW;
END $$;
ALTER FUNCTION osb.require_existing_account() OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.require_existing_account() FROM PUBLIC,osb_api;
CREATE TRIGGER require_account_web_order BEFORE INSERT ON osb.web_orders
FOR EACH ROW EXECUTE FUNCTION osb.require_existing_account('owner_id');
CREATE TRIGGER require_account_coupon BEFORE INSERT ON osb.web_coupon_receipts
FOR EACH ROW EXECUTE FUNCTION osb.require_existing_account('dono');
CREATE TRIGGER require_account_profile BEFORE INSERT ON osb.profiles
FOR EACH ROW EXECUTE FUNCTION osb.require_existing_account('id');
CREATE TRIGGER require_account_legacy_order BEFORE INSERT ON osb.orders
FOR EACH ROW EXECUTE FUNCTION osb.require_existing_account('user_id');
CREATE TRIGGER require_account_staff BEFORE INSERT OR UPDATE OF user_id ON osb.staff
FOR EACH ROW EXECUTE FUNCTION osb.require_existing_account('user_id');

CREATE FUNCTION osb.delete_account() RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,osb,pg_temp AS $$
DECLARE uid text:=osb.current_customer(); email_atual text; anonimo text:='excluida-'||gen_random_uuid()::text;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'ACCOUNT_NOT_FOUND'; END IF;
  -- Compartilha a trava usada pela gestão de permissões do painel.
  PERFORM pg_advisory_xact_lock(160016);
  SELECT email INTO email_atual FROM neon_auth."user" WHERE id::text=uid AND "emailVerified"=true FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ACCOUNT_NOT_FOUND'; END IF;
  IF EXISTS(SELECT 1 FROM osb.staff WHERE user_id=uid AND role='admin') AND
     (SELECT count(*) FROM osb.staff s JOIN neon_auth."user" u ON u.id::text=s.user_id
       WHERE s.role='admin' AND u."emailVerified"=true)<2 THEN RAISE EXCEPTION 'ACCOUNT_LAST_ADMIN'; END IF;
  PERFORM numero FROM osb.web_orders WHERE owner_id=uid ORDER BY numero FOR UPDATE;
  PERFORM id FROM osb.orders WHERE user_id=uid ORDER BY id FOR UPDATE;
  IF EXISTS(SELECT 1 FROM osb.web_orders WHERE owner_id=uid AND situacao NOT IN ('concluido','cancelado')) OR
     EXISTS(SELECT 1 FROM osb.orders WHERE user_id=uid AND status NOT IN ('completed','cancelled')) THEN
    RAISE EXCEPTION 'ACCOUNT_ACTIVE_ORDERS';
  END IF;
  PERFORM id FROM osb.profiles WHERE id=uid FOR UPDATE;

  -- Preserva consumo global de cupons e movimentações comerciais sem manter
  -- a identidade antiga. Nenhum cadastro futuro recupera saldo ou benefícios.
  DELETE FROM osb.web_coupon_receipts WHERE dono=uid AND pedido IS NULL;
  UPDATE osb.web_coupon_receipts SET dono=anonimo WHERE dono=uid;
  UPDATE osb.web_loyalty_entries SET dono=anonimo WHERE dono=uid;
  UPDATE osb.web_redemptions SET dono=anonimo WHERE dono=uid;
  UPDATE osb.web_redemption_refunds SET dono=anonimo WHERE dono=uid;
  -- Não transformar uma campanha restrita em pública ao retirar seu último
  -- destinatário: substituir o e-mail por uma referência sem dados pessoais.
  UPDATE osb.web_coupon_campaigns c SET
    publico=(SELECT jsonb_agg(CASE WHEN lower(e)=lower(email_atual) THEN anonimo||'@deleted.invalid' ELSE e END)
      FROM jsonb_array_elements_text(c.publico) e),
    configuracao=jsonb_set(c.configuracao,'{publico}',(SELECT jsonb_agg(CASE WHEN lower(e)=lower(email_atual)
      THEN anonimo||'@deleted.invalid' ELSE e END) FROM jsonb_array_elements_text(c.publico) e))
    WHERE EXISTS(SELECT 1 FROM jsonb_array_elements_text(c.publico) e WHERE lower(e)=lower(email_atual));

  -- Retira contato, endereço e texto livre do histórico encerrado; mantém
  -- produtos, quantidades, opções e valores registrados no momento da compra.
  UPDATE osb.web_orders o SET owner_id=NULL, dados=(o.dados - 'nome' - 'telefone' - 'endereco' - 'observacoes') ||
    jsonb_build_object('nome','Conta excluída','telefone','','endereco',NULL,'observacoes','',
      'itens',coalesce((SELECT jsonb_agg(i - 'notes') FROM jsonb_array_elements(o.dados->'itens') i),'[]'::jsonb))
    WHERE owner_id=uid;
  UPDATE osb.order_items SET notes='' WHERE order_id IN (SELECT id FROM osb.orders WHERE user_id=uid);
  UPDATE osb.orders SET user_id=NULL, customer_name='Conta excluída',customer_phone=NULL,address_snapshot=NULL,notes='',
    data=data - 'customer' - 'nome' - 'telefone' - 'endereco' - 'observacoes' WHERE user_id=uid;
  -- As tabelas antigas têm FKs para o perfil. Os registros comerciais dos
  -- pedidos permanecem; benefícios e avaliações antigas são encerrados.
  DELETE FROM osb.coupon_uses WHERE user_id=uid;
  DELETE FROM osb.loyalty_ledger WHERE user_id=uid;
  DELETE FROM osb.reviews WHERE user_id=uid;
  DELETE FROM osb.addresses WHERE user_id=uid;
  DELETE FROM osb.staff WHERE user_id=uid;
  DELETE FROM osb.web_staff_invites WHERE lower(email)=lower(email_atual);
  UPDATE osb.web_order_events SET autor=anonimo WHERE autor=uid;
  UPDATE osb.order_events SET actor=anonimo WHERE actor=uid;
  UPDATE osb.admin_audit SET actor=anonimo WHERE actor=uid;
  UPDATE osb.web_admin_requests SET autor=anonimo WHERE autor=uid;
  UPDATE osb.web_coupon_campaigns SET criado_por=anonimo WHERE criado_por=uid;
  DELETE FROM osb.profiles WHERE id=uid;
  -- As FKs ON DELETE CASCADE do Neon eliminam contas de autenticação e todas
  -- as sessões. Qualquer falha desfaz também a limpeza acima.
  DELETE FROM neon_auth."user" WHERE id::text=uid;
  IF NOT FOUND THEN RAISE EXCEPTION 'ACCOUNT_NOT_FOUND'; END IF;
  RETURN true;
END $$;
ALTER FUNCTION osb.delete_account() OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.delete_account() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION osb.delete_account() TO osb_api;
REVOKE CREATE ON SCHEMA osb FROM osb_writer;
COMMIT;
