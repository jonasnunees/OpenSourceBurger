-- Restaura somente textos públicos corrompidos; preserva os dados comerciais.
BEGIN;
SET LOCAL client_encoding = 'UTF8';
UPDATE osb.products p SET name=v.titulo,description=v.descricao FROM (VALUES
('promo_1','20 Unidades de Picolé com R$10,00 de Desconto','Picolé: 20 unidades, sai R$2,00 cada.'),
('promo_2','Super Combo','Hambúrguer + batata frita + bebida 350ml por um super preço.'),
('promo_3','Combo Família','4 hambúrgueres + 2 porções de fritas + 2 refrigerantes 600ml.'),
('promo_4','Açaí 500ml com Cobertura Grátis','Açaí 500ml com 1 cobertura à escolha inclusa no preço.'),
('promo_6','Sanduíche Duplo + Batata Frita','Sanduíche duplo + porção de batata frita média por preço especial.')
) v(id,titulo,descricao) WHERE p.id=v.id AND (p.name LIKE '%' || chr(65533) || '%' OR p.description LIKE '%' || chr(65533) || '%');
COMMIT;
