# Cupons da conta e campanhas

As regras comerciais aprovadas estão em `diretrizes-do-projeto.md`. A integração usa HTML, CSS e JavaScript puros e a autenticação existente.

## Operação

- O administrador cria uma campanha em Administração → Campanhas de cupons, revisa benefício, mínimo, teto, datas, público e limite e confirma a gravação. As datas são informadas no horário de Brasília. Valores fixos são informados em reais; percentuais aceitam duas casas decimais. Sem lista de e-mails, qualquer conta confirmada pode receber.
- Nesta etapa, as configurações criadas são definitivas. Repetir a mesma configuração/código recupera o resultado; um código existente com configuração diferente é recusado. A operação é auditada. A divulgação do código é feita pela loja, sem mensagens automáticas.
- O cliente adiciona um código em Meus cupons. Repetir o recebimento não renova a validade nem concede outro benefício. A lista distingue cupons utilizados e expirados e apresenta condições e validade.
- Usar na finalização preenche o código. O cliente também pode digitá-lo diretamente se já o recebeu na conta. Revisar valores valida e apresenta o benefício real; Remover cupom exige nova revisão do total. A aplicação é na finalização, sem alterar preços do catálogo ou o subtotal do carrinho.
- A aplicação exige conta confirmada. Não existem cupons fictícios, concessão automática por cadastro ou desconto para visitantes.

## Servidor e banco

`POST /api/auth/cupons` oferece listar, receber, validar, campanhas e criar. Reutiliza sessão confirmada, proteção de origem/cabeçalho, limite persistente de solicitações, limite de corpo e respostas sem cache. A identidade vem do provedor. O banco verifica a permissão de administrador em cada consulta/escrita administrativa.

A revisão do pedido inclui o benefício na assinatura. O registro recalcula preços e cupom antes de conferir essa assinatura. O trigger da migração `017-cupons-web.sql` revalida o cupom dentro da transação do pedido, confere o total e associa seu consumo ao número registrado. O bloqueio da campanha serializa os usos concorrentes e protege o limite global. Falhas revertem pedido e consumo juntos; reenvio de pedido já registrado recupera o original pelo mecanismo idempotente existente.

As tabelas novas não oferecem leitura nem escrita direta a `osb_api` ou `PUBLIC`. O desconto e as condições ficam registrados no pedido para o comprovante, WhatsApp, histórico da conta e administração, sem recalcular pedidos antigos pelo catálogo.

## Validação e ativação

- Testes locais: `npm test`, `npm run build` e `git diff --check`.
- `tests/cupons-banco.sql` deve ser executado exclusivamente em uma branch isolada; verifica recebimento idempotente, validade, público, mínimo, arredondamento, teto, autorização e consumo atômico. A subtransação reverte as massas sintéticas ao final.
- Migração e regras exercitadas em `validacao-cupons-20261216` (`br-small-butterfly-b5dnqndi`). Dois registros concorrentes, em conexões separadas, disputaram uma campanha com limite global de um uso: houve um pedido e um consumo; o concorrente foi recusado com `COUPON_LIMIT`. A massa desse teste permanece apenas nessa branch isolada.
- A primeira tentativa de aplicar a migração em `production` foi bloqueada pela revisão automática. Após autorização explícita do usuário, a migração `017-cupons-web.sql` foi aplicada em 16/12/2026 na branch `br-snowy-mud-b52sojmm`. Conferidos trigger ativo, RLS, permissões restritas, recusa sem identidade, zero campanhas/recebimentos/pedidos e preservação dos 88 produtos. Não houve publicação do código nesta tarefa.
- Acesso protegido revisado visualmente em 390 × 844 e 844 × 390. A rede local não permitiu validar a sessão real no Neon; consulta autenticada, criação de campanha pelo navegador e compra publicada com conta real permanecem pendentes. Testes de servidor e banco não substituem essa validação visual e publicada.

O banco de produção está preparado para a publicação do código. A primeira campanha comercial será cadastrada pelo administrador com os valores escolhidos pela loja; a validação publicada com conta real permanece pendente.
