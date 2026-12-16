BEGIN;
GRANT CREATE ON SCHEMA osb TO osb_writer;
-- Livro independente do legado. Cada pedido possui exatamente uma origem de crédito.
CREATE TABLE osb.web_loyalty_entries (
 pedido bigint PRIMARY KEY REFERENCES osb.web_orders(numero),
 dono text NOT NULL,
 base_centavos bigint NOT NULL CHECK(base_centavos>=0),
 pontos bigint NOT NULL CHECK(pontos>=0),
 criado_em timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE osb.web_loyalty_entries OWNER TO osb_writer;
ALTER TABLE osb.web_loyalty_entries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON osb.web_loyalty_entries FROM PUBLIC,osb_api;
CREATE INDEX web_loyalty_owner ON osb.web_loyalty_entries(dono,pedido);

CREATE FUNCTION osb.web_loyalty_credit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,osb,pg_temp AS $$
DECLARE base bigint; desconto bigint;
BEGIN
 IF NEW.situacao='concluido' AND OLD.situacao IS DISTINCT FROM NEW.situacao AND NEW.owner_id IS NOT NULL THEN
   -- Confirmação consultada no provedor, sem confiar no operador ou no navegador.
   IF NOT EXISTS(SELECT 1 FROM neon_auth."user" WHERE id::text=NEW.owner_id AND "emailVerified"=true) THEN RETURN NEW; END IF;
   desconto:=coalesce((NEW.dados->'cupom'->>'desconto')::bigint,0);
   base:=(NEW.dados->>'subtotal')::bigint-desconto;
   IF base IS NULL OR base<0 OR desconto<0 THEN RAISE EXCEPTION 'INVALID_LOYALTY_BASE'; END IF;
   -- Arredonda a compra inteira uma só vez; 50 centavos ainda arredondam para baixo.
   INSERT INTO osb.web_loyalty_entries(pedido,dono,base_centavos,pontos)
   VALUES(NEW.numero,NEW.owner_id,base,((base/100)+CASE WHEN base%100>50 THEN 1 ELSE 0 END)/2);
 END IF;
 RETURN NEW;
END $$;
ALTER FUNCTION osb.web_loyalty_credit() OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.web_loyalty_credit() FROM PUBLIC,osb_api;
-- O crédito e a conclusão são atômicos: falha em qualquer um reverte ambos.
CREATE TRIGGER web_loyalty_credit AFTER UPDATE OF situacao ON osb.web_orders
 FOR EACH ROW EXECUTE FUNCTION osb.web_loyalty_credit();

CREATE FUNCTION osb.web_loyalty_balance() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,osb,pg_temp AS $$
DECLARE uid text:=osb.current_customer();
BEGIN
 IF uid IS NULL OR NOT EXISTS(SELECT 1 FROM neon_auth."user" WHERE id::text=uid AND "emailVerified"=true) THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
 RETURN (SELECT jsonb_build_object('saldo',coalesce(sum(pontos),0)::text) FROM osb.web_loyalty_entries WHERE dono=uid);
END $$;
ALTER FUNCTION osb.web_loyalty_balance() OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.web_loyalty_balance() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION osb.web_loyalty_balance() TO osb_api;
REVOKE CREATE ON SCHEMA osb FROM osb_writer;
COMMIT;
