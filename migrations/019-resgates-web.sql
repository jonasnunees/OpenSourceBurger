BEGIN;
GRANT CREATE ON SCHEMA osb TO osb_writer;
-- Definições comerciais versionadas junto do código; nenhum acesso direto pela API.
CREATE TABLE osb.web_reward_definitions(id text PRIMARY KEY, dados jsonb NOT NULL);
ALTER TABLE osb.web_reward_definitions OWNER TO osb_writer;
ALTER TABLE osb.web_reward_definitions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON osb.web_reward_definitions FROM PUBLIC,osb_api;
INSERT INTO osb.web_reward_definitions(id,dados) VALUES
('reward-1','{"id":"reward-1","name":"1 Unid de Paçoca","quantity":1,"referencePriceCents":100,"demoPrice":true,"priceReference":"https://docestiade.com.br/pacocas/?produto=pacoca-rolha"}'::jsonb),
('reward-2','{"id":"reward-2","name":"1 Unid de Picolé","quantity":1,"productIds":["picole-acai","picole-amendoim","picole-chiclete","picole-chocolate","picole-coco","picole-graviola","picole-leite-cond","picole-leite-ninho","picole-limao","picole-maracuja","picole-morango","picole-mousse-maracuja","picole-pedacinho-ceu","picole-tapioca-coco","picole-uva"]}'::jsonb),
('reward-3','{"id":"reward-3","name":"2 Unids de Picolé","quantity":2,"productIds":["picole-acai","picole-amendoim","picole-chiclete","picole-chocolate","picole-coco","picole-graviola","picole-leite-cond","picole-leite-ninho","picole-limao","picole-maracuja","picole-morango","picole-mousse-maracuja","picole-pedacinho-ceu","picole-tapioca-coco","picole-uva"]}'::jsonb),
('reward-4','{"id":"reward-4","name":"3 Unids de Picolé","quantity":3,"productIds":["picole-acai","picole-amendoim","picole-chiclete","picole-chocolate","picole-coco","picole-graviola","picole-leite-cond","picole-leite-ninho","picole-limao","picole-maracuja","picole-morango","picole-mousse-maracuja","picole-pedacinho-ceu","picole-tapioca-coco","picole-uva"]}'::jsonb),
('reward-5','{"id":"reward-5","name":"5 Unids de Picolé","quantity":5,"productIds":["picole-acai","picole-amendoim","picole-chiclete","picole-chocolate","picole-coco","picole-graviola","picole-leite-cond","picole-leite-ninho","picole-limao","picole-maracuja","picole-morango","picole-mousse-maracuja","picole-pedacinho-ceu","picole-tapioca-coco","picole-uva"]}'::jsonb),
('reward-6','{"id":"reward-6","name":"1 Unid de Refrigerante Lata","quantity":1,"productIds":["coca-lata"]}'::jsonb),
('reward-7','{"id":"reward-7","name":"1 Unid de Cobertura 270g","quantity":1,"referencePriceCents":1490,"demoPrice":true,"priceReference":"https://superkan.com.br/cobertura-para-sorvete-trivialy-chocolate-270g/7898012381162/d"}'::jsonb),
('reward-8','{"id":"reward-8","name":"1 Unid de Batata Pequena","quantity":1,"productIds":["batata-pequena"]}'::jsonb),
('reward-9','{"id":"reward-9","name":"1 Unid de Hambúrguer","quantity":1,"productIds":["hamburguer"]}'::jsonb),
('reward-10','{"id":"reward-10","name":"1 Unid de Batata Grande","quantity":1,"productIds":["batata-grande"]}'::jsonb),
('reward-11','{"id":"reward-11","name":"1 Unid de X-Burguer","quantity":1,"productIds":["x-burguer"]}'::jsonb),
('reward-12','{"id":"reward-12","name":"1 Unid de Egg Burguer","quantity":1,"productIds":["egg-burguer"]}'::jsonb),
('reward-13','{"id":"reward-13","name":"1 Unid de Coca Cola 1.5L","quantity":1,"productIds":["coca-1-5l"]}'::jsonb),
('reward-14','{"id":"reward-14","name":"1 Unid de X-Frango","quantity":1,"productIds":["x-frango"]}'::jsonb),
('reward-15','{"id":"reward-15","name":"1 Unid de Bacon Burguer","quantity":1,"productIds":["bacon-burguer"]}'::jsonb),
('reward-16','{"id":"reward-16","name":"1 Unid de Calabresa Burguer","quantity":1,"productIds":["calabresa-burguer"]}'::jsonb),
('reward-17','{"id":"reward-17","name":"1 Unid de Burguer Picanha","quantity":1,"productIds":["burguer-picanha"]}'::jsonb),
('reward-18','{"id":"reward-18","name":"1 Unid de Egg Bacon","quantity":1,"productIds":["egg-bacon"]}'::jsonb),
('reward-19','{"id":"reward-19","name":"1 Unid de X-Tudo","quantity":1,"productIds":["x-tudo"]}'::jsonb),
('reward-20','{"id":"reward-20","name":"1 Unid de Copo Térmico","quantity":1,"referencePriceCents":3990,"demoPrice":true,"priceReference":"https://lojasjalima.com/produtos/copo-termico-473ml-aco-inox/"}'::jsonb),
('reward-21','{"id":"reward-21","name":"1 Unid de Açaí 1L","quantity":1,"productIds":["acai"],"optionId":"tam-1l"}'::jsonb),
('reward-22','{"id":"reward-22","name":"1 Unid de Bacon Picanha","quantity":1,"productIds":["bacon-picanha"]}'::jsonb),
('reward-23','{"id":"reward-23","name":"1 Unid de X-Tudo Picanha","quantity":1,"productIds":["x-tudo-picanha"]}'::jsonb),
('reward-24','{"id":"reward-24","name":"1 Unid de Duplo Picanha","quantity":1,"productIds":["duplo-picanha"]}'::jsonb),
('reward-25','{"id":"reward-25","name":"1 Unid de X-Tudão","quantity":1,"productIds":["x-tudao"]}'::jsonb),
('reward-26','{"id":"reward-26","name":"1 Unid de Duplo Burguer","quantity":1,"productIds":["duplo-burguer"]}'::jsonb),
('reward-27','{"id":"reward-27","name":"1 Unid de Duplo Cheese Artesanal","quantity":1,"productIds":["duplo-cheese-artesanal"]}'::jsonb),
('reward-28','{"id":"reward-28","name":"1 Unid de Batata Gigante","quantity":1,"productIds":["batata-gigante"]}'::jsonb),
('reward-29','{"id":"reward-29","name":"1 Unid de Pote de Sorvete","quantity":1,"productIds":["sorvete-chocolate","sorvete-flocos","sorvete-milho-verde","sorvete-morango","sorvete-napolitano"]}'::jsonb),
('reward-30','{"id":"reward-30","name":"1 Unid de Batata Grande Premium","quantity":1,"productIds":["batata-premium-grande"]}'::jsonb),
('reward-31','{"id":"reward-31","name":"1 Unid de Burguer Bacon Artesanal","quantity":1,"productIds":["burguer-bacon-artesanal"]}'::jsonb),
('reward-32','{"id":"reward-32","name":"1 Unid de Triplo X","quantity":1,"productIds":["triplo-x"]}'::jsonb),
('reward-33','{"id":"reward-33","name":"1 Unid de Combo 1","quantity":1,"referencePriceCents":2990,"demoPrice":true,"priceReference":"https://rei-cheff.ola.click/products"}'::jsonb),
('reward-34','{"id":"reward-34","name":"1 Unid de Burguer Bacon Duplo Artesanal","quantity":1,"productIds":["burguer-bacon-duplo-artesanal"]}'::jsonb),
('reward-35','{"id":"reward-35","name":"1 Unid de Batata Gigante Premium","quantity":1,"productIds":["batata-premium-gigante"]}'::jsonb),
('reward-36','{"id":"reward-36","name":"1 Unid de Fone de Ouvido","quantity":1,"referencePriceCents":4990,"demoPrice":true,"priceReference":"https://www.amazon.com.br/"}'::jsonb),
('reward-37','{"id":"reward-37","name":"1 Unid de Caixa de Som","quantity":1,"referencePriceCents":4990,"demoPrice":true,"priceReference":"https://quantumstore.com.br/produtos/mini-caixa-de-som-portatil-bluetooth/"}'::jsonb),
('reward-38','{"id":"reward-38","name":"1 Unid de Cheese Burguer Artesanal","quantity":1,"productIds":["cheese-burguer-artesanal"]}'::jsonb);

CREATE TABLE osb.web_redemptions (
 pedido bigint PRIMARY KEY REFERENCES osb.web_orders(numero),
 dono text NOT NULL, premio jsonb NOT NULL,
 pontos bigint NOT NULL CHECK(pontos>0),
 criado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
 estornado_em timestamptz
);
ALTER TABLE osb.web_redemptions OWNER TO osb_writer;
ALTER TABLE osb.web_redemptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON osb.web_redemptions FROM PUBLIC,osb_api;
CREATE INDEX web_redemptions_owner ON osb.web_redemptions(dono);
CREATE TABLE osb.web_redemption_refunds (
 pedido bigint PRIMARY KEY REFERENCES osb.web_redemptions(pedido),
 dono text NOT NULL, pontos bigint NOT NULL CHECK(pontos>0),
 criado_em timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE osb.web_redemption_refunds OWNER TO osb_writer;
ALTER TABLE osb.web_redemption_refunds ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON osb.web_redemption_refunds FROM PUBLIC,osb_api;

CREATE OR REPLACE FUNCTION osb.web_loyalty_balance() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,osb,pg_temp AS $$
DECLARE uid text:=osb.current_customer(); saldo bigint;
BEGIN
 IF uid IS NULL OR NOT EXISTS(SELECT 1 FROM neon_auth."user" WHERE id::text=uid AND "emailVerified"=true) THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
 SELECT coalesce(sum(pontos),0) INTO saldo FROM osb.web_loyalty_entries WHERE dono=uid;
 SELECT saldo-coalesce(sum(pontos) FILTER(WHERE estornado_em IS NULL),0) INTO saldo FROM osb.web_redemptions WHERE dono=uid;
 RETURN jsonb_build_object('saldo',saldo::text);
END $$;
ALTER FUNCTION osb.web_loyalty_balance() OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.web_loyalty_balance() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION osb.web_loyalty_balance() TO osb_api;

CREATE FUNCTION osb.web_reward_debit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,osb,pg_temp AS $$
DECLARE r jsonb:=NEW.dados->'resgate'; d jsonb; produto osb.products; pid text;
 preco bigint; maior bigint:=0; quantidade bigint; pontos bigint; saldo bigint; op jsonb;
BEGIN
 IF r IS NULL OR r='null'::jsonb THEN RETURN NEW; END IF;
 IF NEW.owner_id IS NULL OR NEW.owner_id IS DISTINCT FROM osb.current_customer()
 OR NOT EXISTS(SELECT 1 FROM neon_auth."user" WHERE id::text=NEW.owner_id AND "emailVerified"=true)
 THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
 IF NEW.dados->'cupom' IS NOT NULL AND NEW.dados->'cupom'<>'null'::jsonb THEN RAISE EXCEPTION 'REWARD_INVALID'; END IF;
 SELECT dados INTO d FROM osb.web_reward_definitions WHERE id=r->>'id';
 IF d IS NULL OR coalesce((d->>'demoPrice')::boolean,false) OR jsonb_array_length(coalesce(d->'productIds','[]'))=0 THEN RAISE EXCEPTION 'REWARD_INVALID'; END IF;
 quantidade:=(d->>'quantity')::bigint;
 -- O catálogo já foi bloqueado pelo registro do pedido. Recalcula pelo maior preço elegível.
 FOR pid IN SELECT jsonb_array_elements_text(d->'productIds') LOOP
   SELECT * INTO produto FROM osb.products WHERE id=pid AND available=true FOR SHARE;
   IF NOT FOUND THEN RAISE EXCEPTION 'REWARD_UNAVAILABLE'; END IF;
   preco:=produto.price_cents;
   IF d->>'optionId' IS NOT NULL THEN
     SELECT o INTO op FROM jsonb_array_elements(produto.option_groups) g,
       jsonb_array_elements(g->'options') o WHERE o->>'id'=d->>'optionId' AND coalesce((o->>'available')::boolean,true);
     preco:=(op->>'price')::bigint;
   END IF;
   IF preco IS NULL OR preco<=0 THEN RAISE EXCEPTION 'REWARD_UNAVAILABLE'; END IF;
   maior:=greatest(maior,preco);
 END LOOP;
 -- POLITICA: parâmetros inseridos a partir da configuração compartilhada.
 pontos:=ceil((maior*quantidade*10000)::numeric / (200*500*5))*5;
 IF r->>'nome' IS DISTINCT FROM d->>'name' OR (r->>'quantity')::bigint IS DISTINCT FROM quantidade
 OR NOT (d->'productIds' ? (r->>'productId')) OR (r->>'pontos')::bigint IS DISTINCT FROM pontos THEN RAISE EXCEPTION 'REWARD_CHANGED'; END IF;
 -- Uma conta só pode comprometer seus pontos em um pedido por vez.
 PERFORM pg_advisory_xact_lock(hashtextextended(NEW.owner_id,190019));
 saldo:=(osb.web_loyalty_balance()->>'saldo')::bigint;
 IF saldo<pontos THEN RAISE EXCEPTION 'REWARD_BALANCE'; END IF;
 INSERT INTO osb.web_redemptions(pedido,dono,premio,pontos) VALUES(NEW.numero,NEW.owner_id,r,pontos);
 RETURN NEW;
END $$;
ALTER FUNCTION osb.web_reward_debit() OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.web_reward_debit() FROM PUBLIC,osb_api;
-- AFTER INSERT permite a referência ao pedido, ainda dentro da mesma transação.
CREATE TRIGGER web_reward_debit AFTER INSERT ON osb.web_orders FOR EACH ROW EXECUTE FUNCTION osb.web_reward_debit();

CREATE FUNCTION osb.web_reward_refund() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,osb,pg_temp AS $$
BEGIN
 IF NEW.situacao='cancelado' AND OLD.situacao IS DISTINCT FROM NEW.situacao AND NEW.owner_id IS NOT NULL THEN
   PERFORM pg_advisory_xact_lock(hashtextextended(NEW.owner_id,190019));
   INSERT INTO osb.web_redemption_refunds(pedido,dono,pontos)
     SELECT pedido,dono,pontos FROM osb.web_redemptions WHERE pedido=NEW.numero AND estornado_em IS NULL
     ON CONFLICT(pedido) DO NOTHING;
   -- A movimentação original permanece; a data do estorno só pode ser preenchida uma vez.
   UPDATE osb.web_redemptions SET estornado_em=clock_timestamp() WHERE pedido=NEW.numero AND estornado_em IS NULL;
 END IF;
 RETURN NEW;
END $$;
ALTER FUNCTION osb.web_reward_refund() OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.web_reward_refund() FROM PUBLIC,osb_api;
CREATE TRIGGER web_reward_refund AFTER UPDATE OF situacao ON osb.web_orders FOR EACH ROW EXECUTE FUNCTION osb.web_reward_refund();
REVOKE CREATE ON SCHEMA osb FROM osb_writer;
COMMIT;
