# Validação da migração de Promoções

Data: 12/10/2026. Rota React: `/base.html#/promocoes`.

## Fonte atual

Consulta somente de leitura na branch Neon `catalog-development` confirmou os seis
produtos existentes da categoria `promotions`, disponíveis, ordenados de 82 a 87:

| Produto | Preço em centavos | Modalidades do legado |
| --- | ---: | --- |
| promo_1 — 20 Unidades de Picolé | 4000 | entrega e retirada |
| promo_2 — Super Combo | 3500 | retirada |
| promo_3 — Combo Família | 8990 | entrega e retirada |
| promo_4 — Açaí 500ml | 1800 | entrega |
| promo_5 — Pizza + Refrigerante 2L | 5990 | entrega e retirada |
| promo_6 — Sanduíche Duplo | 2990 | retirada |

Todos têm listas vazias de adicionais e grupos de opções: são produtos únicos,
sem personalização obrigatória. Imagens, títulos completos, avisos, descrições e
CTA são apresentação preservada do HTML; nome de compra, preço e disponibilidade
vêm de `/api/products`. Não foram criados produtos alternativos no frontend.

## Navegador e integração

- Seis cards na ordem original, lista vertical, largura máxima de 680 px e imagens
  2:1. Ação em toda a superfície por botão, com foco visível e inclusão por teclado.
- Super Combo incluído diretamente: toast de confirmação, badge de um item,
  carrinho compartilhado com preço de R$ 35,00. Item de validação removido ao final.
- Promoções entre Cardápio e Meu Carrinho, com estrela e indicação de página atual.
- Escape e clique no fundo fecham o menu, restauram foco em Abrir menu e liberam
  rolagem. Menu em 1024 × 390 CSS: altura de 390 px e conteúdo rolável de 707 px.
- Larguras CSS efetivas de 360, 390, 768 e 1024 px verificadas; celular vertical,
  tablet vertical/horizontal e pouca altura em 768 × 360 e 1024 × 390.
  `scrollWidth` igual a `clientWidth` em cada dimensão: sem rolagem horizontal.
  O tamanho do navegador foi compensado pelo zoom existente e conferido no DOM.
- Animação de revelação preservada, com fallback sem IntersectionObserver,
  revelação ao receber foco e respeito a movimento reduzido. Toast de três segundos
  reinicia a cada inclusão e só informa sucesso após persistência do carrinho.
- Estados de carregamento, erro com nova tentativa e lista vazia implementados.
- Console final sem erros/avisos. Teclado virtual físico e dispositivos reais não
  foram usados; a tela não acrescenta campos de texto.

![Promoções em celular](promocoes-react-celular.png)

## Compra e regras do servidor

Teste integrado usa serviços e APIs reais com transporte Neon apontado ao
PostgreSQL local isolado (PGlite), sem enviar pedidos à loja:

- Catálogo → inclusão no carrinho → checkout → banco → confirmação do Super Combo.
- Duas unidades com preço adulterado de 1 centavo e total enviado de 1 centavo:
  servidor registra R$ 70,00 a partir de `price_cents`.
- Consumo no local e produto indisponível retornam erro sem gravar novo pedido.
- Matriz das seis promoções nas três modalidades: nove compras permitidas,
  nove rejeições; entrega inclui taxa do banco.
- Carrinho misto incompatível rejeitado integralmente, sem pedidos, itens ou eventos
  parciais. As regras também se aplicam quando a inclusão vem do cardápio.
- Migrações repetidas e reseed preservam dados operacionais; o teste dos 88 produtos
  usa entrega para promo_4 e retirada para os demais.

Migração `007-promotion-rules.sql` cria regras independentes do seed e valida os
itens dentro da transação existente de `place_order`. A API não recebe acesso à
alteração das regras; mensagem de erro orienta corrigir a modalidade ou o carrinho.

## Pendência de aplicação remota

A migração 007 foi testada localmente, mas **não foi aplicada ao Neon**. A revisão
automática de aprovação rejeitou essa ação porque requer autorização explícita
para alterações persistentes de schema, trigger e permissões na branch externa
`catalog-development`. O banco consultado continua com migrações até 006.
A aplicação da 007 nessa branch e, posteriormente, no ambiente de publicação é
necessária para ativar as restrições de modalidade no servidor remoto.

O HTML, script e CSS legados permanecem para consumidores das URLs antigas,
conforme a estratégia de transição. Não houve publicação nem compra real.

Verificação final: `npm run check`, `npm run build` e 54 testes passaram.
O build mantém o aviso já existente de bundle JavaScript acima de 500 kB.
