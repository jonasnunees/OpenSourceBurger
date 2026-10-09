# Serviços

Integrações, requisições e persistência do React ficam aqui, em arquivos como
`catalog-service.ts`. Serviços não renderizam JSX nem importam páginas/componentes.
Não importar os scripts legados. Veja [as convenções](../../docs/organizacao-react.md).

`api-client.ts` centraliza requisições, timeout, cancelamento e erros. `catalog-service.ts`
consulta os produtos públicos; `account-service.ts` consulta e atualiza o perfil com sessão JWT.
O acesso direto ao Neon fica exclusivamente em `server/database.ts`, atrás de `api/`.
Veja a [configuração e as permissões](../../docs/backend-neon.md).

`store-service.ts` busca e valida `/api/store`. O `StoreProvider` na raiz compartilha
o resultado entre as páginas React; novos consumidores devem usar `useStore()` em
vez de fazer requisições ou copiar configurações. O layout renderiza os estados de
carregamento, falha com nova tentativa e informações disponíveis em um único lugar.
O estado de abertura vem de `osb.is_open()`, mantendo pausa de pedidos, fuso horário,
dias habilitados e turnos que atravessam a meia-noite. As modalidades refletem as
três opções já aceitas pelo checkout: entrega, retirada e consumo no local.

A migração `003-store-contact.sql` adiciona telefone e endereço ao cadastro da loja.
Campos ainda não cadastrados são apresentados como não informados; não há fallback
para os valores dos scripts legados. Esta integração cobre a aplicação React em
`base.html`; as telas HTML legadas continuam como referência durante a transição.

`cart-service.ts` mantém o carrinho React em `osb-react-cart-v1`, com versão do
formato e preços em centavos. Cada adição recebe um ID próprio: itens do mesmo
produto permanecem separados, preservando escolhas, tamanho, preço e observações.
`updateCartItem` altera quantidade (1 a 99) e observações (até 300 caracteres);
`removeCartItem` remove somente o ID indicado. Os preços são snapshots da adição.

As operações validam o carrinho inteiro e salvam antes de emitir `osb-cart-change`.
Falhas de gravação são exibidas pela interface sem anunciar sucesso. A leitura
aceita o formato anterior sem versão, mas retorna um carrinho vazio para JSON
inválido, versões incompatíveis, IDs duplicados, campos inválidos ou overflow.
A próxima gravação bem-sucedida substitui os dados inválidos. O resumo acompanha
alterações locais e eventos de armazenamento de outras abas, e a rota `#/carrinho`
recupera os mesmos dados usados pelo cardápio após navegar ou atualizar a página.

O checkout React atende `#/finalizar-pedido` e `#/finalizar-pedido-entrega`, a partir
da confirmação da modalidade. Exibe itens, subtotal, taxa derivada da área atual,
descontos e total; retirada/consumo pagam no estabelecimento, entrega aceita
dinheiro (troco opcional), Pix, crédito e débito com bandeira.

`checkout-service.ts` envia somente IDs de produtos/opções, quantidades e dados
do pedido para `/api/checkout`. `osb.place_order` recalcula os valores, valida
disponibilidade, cliente, endereço, pagamento e cupom e grava em uma transação.
A chave é salva antes da requisição e reutilizada após falhas sem confirmação;
alterações no pedido ficam bloqueadas até resolver esse envio. A confirmação
apresenta os valores retornados pelo banco e limpa apenas os itens enviados.
Cupons seguem a regra existente do backend: exigem sessão autenticada. O login React
usa Managed Auth do Neon; o SDK renova/fornece o JWT no momento de cada chamada, sem
guardar o token no estado persistente da aplicação. Ao receber 401, o fluxo solicita
novo login sem limpar carrinho, endereço ou chave idempotente do pedido.

O cadastro no provedor cria a identidade; `/api/account` cria separadamente o perfil
comercial exigido para endereços e checkout. Endereços autenticados são lidos pela
API do próprio cliente e podem ser selecionados na etapa de modalidade.
`orders-service.ts` valida e apresenta os pedidos recentes de `/api/orders`; o
servidor aplica o JWT e o isolamento RLS antes de consultar o histórico. Lista vazia,
falha de rede e sessão expirada têm estados distintos na tela.
