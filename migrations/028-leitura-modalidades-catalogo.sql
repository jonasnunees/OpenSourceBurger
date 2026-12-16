BEGIN;

-- O catálogo público consulta as modalidades das promoções junto dos produtos.
-- Libera somente as duas colunas comerciais usadas nessa consulta, sem escrita
-- direta nem acesso adicional a clientes, pedidos ou configurações internas.
GRANT SELECT (product_id, allowed_fulfillments)
ON osb.promotion_rules TO osb_api;

COMMIT;
