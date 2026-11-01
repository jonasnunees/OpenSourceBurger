# Banco de dados do OpenSourceBurger

Implementação PostgreSQL aplicada e validada no Neon em 6 de outubro de 2026.
Projeto `OpenSourceBurger` (`fragrant-smoke-49098728`), banco `neondb`, PostgreSQL 18.
As migrações e o catálogo foram aplicados na branch `production` após validação
na branch temporária `development`, que expira em 13 de outubro de 2026.
Nenhum dado do Supabase foi transferido. A conexão da aplicação e o provedor de
login ainda precisam ser configurados; `osb_api` permanece sem login/senha.

A validação remota usou o papel restrito dentro de uma transação: conferiu preço
calculado no banco, idempotência, leitura do próprio pedido, isolamento entre
clientes/visitantes e bloqueio de escrita direta e alteração de status. A transação
foi desfeita, sem clientes/pedidos de teste persistidos. A loja permanece fechada
para pedidos (`accepting_orders=false`). A validação por conexão real da API fica
pendente até configurar `DATABASE_URL` e a autenticação.

Os papéis são criados sem privilégios administrativos e sem bypass de RLS.
Papéis existentes com atributos excessivos fazem a migração falhar; não se tenta
alterar atributos reservados a superusuário, indisponíveis ao proprietário Neon.

## Estrutura

| Tabelas                                         | Responsabilidade                                                               |
| ----------------------------------------------- | ------------------------------------------------------------------------------ |
| categories / products                           | Catálogo, ordem de exibição, preços em centavos, adicionais e grupos de opções |
| profiles / addresses                            | Cliente, nascimento, consentimento e endereços com um principal                |
| store_settings / opening_hours / delivery_areas | Loja, horários locais e taxas por bairro                                       |
| orders / order_items / order_events             | Pedidos, itens com preços congelados e histórico de status                     |
| coupons / coupon_uses                           | Validade, desconto, mínimo, limites globais e por cliente                      |
| loyalty_ledger / rewards                        | Pontos por pedido concluído, reversões e catálogo de prêmios                   |
| reviews                                         | Uma avaliação por pedido concluído, exclusivamente pelo proprietário           |
| schema_migrations                               | Histórico administrativo de migrações com checksum                             |

Os campos JSON de `001-integration.sql` são preservados. A segunda migração acrescenta
colunas financeiras e itens relacionais para novos pedidos. Registros eventualmente
gravados na estrutura antiga não são transformados em pedidos reais automaticamente.
Identidades são IDs do Neon Auth; senhas e tokens de recuperação não pertencem
às tabelas comerciais. O provedor de login precisa estar habilitado e configurado
separadamente no Neon Console.

`004-profile-update.sql` adiciona a atualização autenticada dos campos editáveis do
perfil. O cadastro inicial do perfil usa `osb.save_profile`; nascimento e aceite dos
termos permanecem inalterados nas atualizações posteriores.

Os 88 produtos incluem seis promoções existentes no HTML. São dez categorias,
14 bairros e 38 prêmios. `database/seed.json` é derivado dos arquivos versionados,
sem dados de clientes, pedidos ou cupons inventados. Não se presume que o catálogo
versionado esteja atualizado em produção. A disponibilidade e preços devem ser revisados.
Produtos gelados exigem tamanho; os adicionais/opções são cobrados conforme o cadastro.
Produtos acompanhantes devem entrar como itens separados, evitando cobrança duplicada.
Os horários anteriores foram preservados: 00:01–23:59, todos os dias. A aceitação
de pedidos inicia desabilitada, para permitir a revisão antes de operar a loja.

## Operações e permissões

| Endpoint                 | Método              | Acesso                                                              |
| ------------------------ | ------------------- | ------------------------------------------------------------------- |
| /api/products /api/store | GET                 | Público                                                             |
| /api/account             | GET / POST / PUT    | Usuário autenticado; POST cria o perfil com aceite, PUT atualiza dados editáveis |
| /api/addresses           | GET / POST / DELETE | Somente endereços do próprio cliente                                |
| /api/orders /api/loyalty | GET                 | Somente histórico/saldo do próprio cliente                          |
| /api/checkout            | POST                | Autenticado ou visitante; token inválido é rejeitado                |
| /api/coupons             | POST                | Prévia do desconto para cliente autenticado; revalidado no checkout |
| /api/reviews             | POST                | Avaliação de pedido concluído do próprio cliente                    |

Todas as escritas exigem `Content-Type: application/json`, com corpo limitado a 64 KiB.
Falhas de entrada, conflito e ausência de registro retornam 400, 409 e 404, com
mensagem pública e ID de acompanhamento, sem detalhes internos do driver.

`osb_api` é o papel usado exclusivamente pelo servidor. Pode ler o catálogo e os
próprios registros conforme RLS e executar funções específicas. Não pode modificar
tabelas diretamente nem alterar status. O contexto de identidade vem do JWT
verificado pelo servidor, dentro da transação. Não é seguro distribuir a senha
desse papel ao navegador: o contexto do banco confia na API.

As funções de escrita têm proprietário `osb_writer`, sem login e sem BYPASSRLS.
As políticas desse executor são explícitas; não há associação de `osb_api` a ele.
As funções têm caminho de pesquisa fixo e EXECUTE revogado de PUBLIC. Elas usam
SECURITY DEFINER para permitir apenas as operações transacionais validadas, mantendo
a escrita direta inacessível à API. Cada operação privada confere o contexto de identidade.

Mudanças administrativas de catálogo, loja e cupons usam conexão administrativa.
`osb.set_order_status(order_uuid,status,actor)` é concedida somente ao proprietário
administrativo, sem endpoint público. Transições permitidas:

- pending → preparing ou cancelled;
- preparing → completed, cancelled ou out-for-delivery (somente entrega);
- out-for-delivery → completed ou cancelled;
- completed → cancelled, com reversão dos pontos;
- cancelled é terminal; repetir o mesmo status não duplica eventos/pontos.

Os pontos usam preços congelados dos itens, sem taxa de entrega ou desconto:
sanduíches recebem dois pontos por real; doces artesanais não pontuam; demais
categorias pontuam um. O ledger credita somente após conclusão e reverte ao cancelar.
A migração `008-loyalty-redemption.sql` permite resgatar um prêmio por pedido
autenticado, enviado em `rewardId` no checkout. A troca valida disponibilidade e
saldo no servidor, desconta os pontos na criação e congela nome e custo em
`orders.data.reward`. O prêmio acompanha o pedido e aparece no comprovante e no
histórico. Cancelar o pedido devolve o custo uma única vez. Todas as movimentações
travam o perfil do cliente para serializar alterações de saldo. Repetir a mesma
chave de pedido não duplica o débito; falhas revertem pedido e resgate juntos.
Prêmios não geram pontos e não alteram o valor monetário do pedido. Pontos obtidos
no próprio pedido só ficam disponíveis após sua conclusão. Não há expiração de
pontos. Estornar um pedido concluído cujos pontos já foram usados pode deixar
saldo negativo, impedindo novos resgates até recompor o saldo. Os cupons são reservados na criação do pedido;
cancelamento libera a reserva. A linha do cupom é travada para impedir ultrapassar
o limite por concorrência. Mudanças de preço após a criação não alteram o pedido.

## Contrato do checkout

```json
{
  "requestKey": "UUID gerado uma vez para esta tentativa de compra",
  "order": {
    "fulfillment": "pickup",
    "payment": { "method": "at-store" },
    "customer": { "name": "Nome do visitante", "phone": "22999999999" },
    "items": [
      { "productId": "id-real-do-produto", "quantity": 1, "selectionIds": [], "notes": "" }
    ],
    "notes": ""
  }
}
```

`customer` só é usado para visitantes. Para clientes, nome/telefone vêm do perfil.
`delivery` exige `deliveryAreaId` e `address` com rua, número, CEP, bairro, cidade e
estado correspondentes à área atendida. `local` significa consumo no estabelecimento.
Cartão exige bandeira Visa, Mastercard, Elo, Hipercard, Amex ou Cabal. Troco (`changeFor`)
é informado em centavos e não pode ser menor que o total. O pagamento é presencial;
não há processamento de cartão/Pix online nesta implementação.

`couponCode` é opcional, somente para clientes. Preços, totais, status, proprietário
e pontos enviados pelo consumidor são ignorados: o banco os deriva do cadastro.
O UUID de tentativa fornece idempotência; repetir o mesmo corpo e UUID retorna o mesmo
pedido, mesmo que a loja feche depois. Reutilizar a chave com outro corpo é rejeitado.
Visitantes não podem listar pedidos; guardar o comprovante retornado no checkout.

## Instalação

1. Criar projeto Neon e branch de desenvolvimento.
2. Copiar `.env.example` para `.env.local` e preencher `DATABASE_ADMIN_URL` com a
   conexão administrativa da branch. Ela serve só para manutenção e nunca para as Functions.
3. Executar `npm run db:migrate` e `npm run db:seed`.
4. No SQL Editor, definir uma senha privada para o papel criado:
   `ALTER ROLE osb_api LOGIN PASSWORD '<senha-privada-gerada>';`.
5. Salvar a conexão desse papel em `DATABASE_URL`, com TLS. Configurar o provedor JWT.
6. Executar `npm run db:verify`. Conferir catálogo, autenticação e isolamento entre
   contas reais de teste antes de habilitar pedidos.
7. Revisar horários, catálogo e bairros; habilitar com
   `UPDATE osb.store_settings SET accepting_orders=true WHERE id;` usando o proprietário.

O migrador aplica SQLs numerados em ordem, sob trava e transações, registra checksums
e rejeita edição de migração já aplicada. O seed é transacional e pode ser repetido:
não sobrescreve preços, disponibilidade ou configurações existentes. Para atualizar
catálogo existente, use uma nova migração administrativa. Se os SQLs anteriores foram
aplicados manualmente, o migrador registra `001` repetindo apenas essa migração idempotente;
não aplicar `002` manualmente e depois tentar reaplicá-la pelo migrador.

As conexões devem ser da mesma branch/banco. Preview e testes não usam produção.
O comando `db:verify` usa o papel restrito, faz somente leituras e não cria pedidos.
Pooled connections são usadas pela API; a conexão administrativa pode usar o endpoint
direto para migrações. A migração cria/gerencia papéis: a conta administrativa deve ter
as permissões necessárias do Neon.

## Validação

`npm test` executa PostgreSQL isolado em memória: migrações, repetição de seed,
compra dos 88 produtos, preços reais, cupons, idempotência, endereço principal,
isolamento entre clientes, visitantes, transições de status e pontos/reversões.
Esses testes não substituem a aplicação e validação na branch Neon configurada.
A aplicação das telas React e a migração do login permanecem etapas próprias.
