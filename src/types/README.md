# Tipos

Contratos compartilhados: `Product`, `AddOn` e grupos de opções em `product.ts`;
`Cart`, `CartItem`, `Discount` e `OrderTotals` em `cart.ts`; `Address`, `Order` e
`StoreSettings` nos respectivos arquivos. Use `import type`.

Valores monetários usam `Money`: centavos inteiros, não negativos e seguros.
Crie valores com `money(1990)` para R$ 19,90. Datas de eventos são strings ISO
com fuso; datas sem horário usam YYYY-MM-DD. Telefone e CEP são strings.

Itens guardam preços e nomes como snapshots. O id do item identifica uma
combinação de personalização, enquanto productId identifica o produto.
Seleções pagas somam ao preço base; um tamanho substitui o preço base.
Produtos de Leve Também são itens separados, evitando contabilização dupla.
Pedidos guardam endereço, itens e totais do momento da compra.

Veja [as convenções](../../docs/organizacao-react.md).
