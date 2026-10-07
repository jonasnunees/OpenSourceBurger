# Validação do pedido completo — etapa 18

Validado em 07/10/2026 no ambiente local de teste, com dados sintéticos e
PostgreSQL embarcado (PGlite). Nenhum pedido foi enviado à loja real.

## Resultado

| Cenário | Evidência | Resultado |
| --- | --- | --- |
| Retirada com produto simples | Navegador: cardápio → carrinho → visitante → modalidade → checkout → confirmação. Quantidade alterada para 2, observação “Sem cebola”, total R$ 40,00. Registro consultado no banco. | Passou |
| Entrega personalizada | Navegador: queijo acrescentado ao produto, endereço Centro/São Pedro da Aldeia/RJ, pagamento Pix. Produto R$ 22,50 + entrega R$ 5,00 = R$ 27,50. Registro e endereço consultados no banco. | Passou |
| Edição do carrinho | Quantidade e observação alteradas pela interface; valores e texto preservados na confirmação e no banco. Teste integrado também substitui personalizações. | Passou |
| Remoção do carrinho | Segunda linha removida pela interface, total atualizado de R$ 42,50 para R$ 22,50. Item removido ausente no pedido gravado. | Passou |
| Endereço fora da área | Teste integrado bloqueia no serviço do cliente e envia endereço não atendido com uma área válida forjada; API retorna 400, sem criar pedido. A interface oferece apenas áreas atendidas e bloqueia a confirmação sem uma seleção. | Passou |
| Falha antes de enviar | Teste integrado simula conexão interrompida antes de chegar à API. Nenhuma gravação na falha; repetição reutiliza a chave e grava uma vez. | Passou |
| Resposta perdida após gravar | Teste integrado executa a API e a transação, perde a resposta e repete com a mesma chave. Um único pedido e evento são registrados; confirmação recupera o mesmo ID. Alterar o pedido pendente é bloqueado. | Passou |
| Confirmação e backend | API de confirmação recupera valores, modalidade, endereço, pagamento, quantidades, adicionais e observações gravados. Consulta direta confere linhas e eventos. Console do navegador sem erros nos dois percursos. | Passou |

Os códigos dos pedidos conferidos no navegador e no banco de teste foram:

- Retirada: `OSB-261007-a93298541cf54b35b65eac52fabb4f35`.
- Entrega: `OSB-261007-a4d3a05e07eb4242b680040b0daa7f42`.

![Confirmação da entrega de teste](validacao-pedido-confirmacao.png)

## Regressão automatizada

Execute `npm run test:order-flow` ou `npm test`.

O teste usa os serviços reais de catálogo, loja, personalização, carrinho,
identificação, modalidade, envio e confirmação. As requisições são encaminhadas
aos handlers reais de `/api/products`, `/api/store`, `/api/checkout` e
`/api/order-confirmation`. Somente o transporte HTTP do driver Neon é substituído
por uma ponte para o PGlite; consultas, transações, papel `osb_api`, permissões e
funções SQL são executados de verdade. Armazenamento e janela são substitutos
locais no teste automatizado; ele não automatiza componentes React ou cliques.
Os percursos de retirada e entrega acima foram conferidos separadamente no
navegador, usando Vite e os mesmos handlers com esse banco de teste.

## Correção encontrada

A consulta de `/api/store` falhava com `permission denied for function is_open`
ao usar `osb_api`. A migração `005-store-hours-permission.sql` concede a execução
dessa função ao papel da API, sem alterar migrações já aplicadas. O carregamento
das configurações reais com esse papel faz parte da regressão.

Em um banco Neon existente, aplique a nova migração com `npm run db:migrate`
antes de usar a versão corrigida. Esta validação comprova o ambiente local de
teste; conexão remota Neon e publicação não foram verificadas.
