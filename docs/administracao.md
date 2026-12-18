# Administração

A página é `pages/administracao.html`, sem link no menu público. Ela usa o login real do Neon Auth: não há senhas de demonstração nem uma segunda base de senhas. Cadastrar uma conta de cliente não concede permissão administrativa.

## Ativação

1. Aplicar `migrations/016-administracao-web.sql` primeiro em uma branch isolada. Ela depende da migração 015 e das tabelas legadas `staff` e `admin_audit`, conferidas no projeto atual.
2. Após aprovação para o banco principal, aplicar a mesma migração em `production` e publicar o código. Até essa aplicação, a API falha de forma fechada, sem mostrar pedidos.
3. Para o primeiro administrador, um operador autorizado do banco provisiona um convite em `osb.web_staff_invites(email,papel)`, com e-mail em minúsculas e papel `admin`. O e-mail é dado de configuração privada, não deve entrar no código ou em arquivos públicos. Não existe endpoint público para criar esse convite.
4. A pessoa cria sua conta pelo cadastro existente, escolhe a senha e confirma o código recebido por e-mail. Ao entrar no painel, o servidor valida a sessão e o banco compara o identificador e o e-mail confirmado no diretório do provedor. O convite é consumido uma única vez, com registro em auditoria.

O convite não confirma e-mail nem cria uma senha. Não recriar usuários diretamente nas tabelas de autenticação. Esqueci a senha usa a recuperação existente, quando habilitada no ambiente. A saída revoga a sessão real e também encerra o acesso de cliente desse navegador.

## Permissões

| Recurso | Funcionário | Administrador |
| --- | --- | --- |
| Consultar pedidos e detalhes | Sim | Sim |
| Atualizar situação e consultar histórico do pedido | Sim | Sim |
| Resumo dos pedidos no período | Não | Sim |
| Disponibilidade de produtos | Não | Sim |
| Permissões de contas confirmadas | Não | Sim |
| Histórico de operações administrativas | Não | Sim |

As permissões vêm de `osb.staff` em cada chamada. O painel de equipe exige o identificador de uma conta já confirmada; o identificador não serve como credencial. Não permite alterar o próprio acesso nem remover o último administrador real. Contas sem vínculo, sessões expiradas e contas não confirmadas não operam pedidos.

## Fluxo operacional

1. O cliente revisa e registra o pedido no site. O banco atribui o número, preserva os dados comerciais e inicia em **Aguardando confirmação**.
2. O cliente encaminha a mensagem para o WhatsApp. Abrir a conversa não comprova envio ou recebimento. O painel consulta o registro independentemente dessa abertura e não afirma que a mensagem foi enviada.
3. A equipe consulta os pedidos, abre o resumo completo e confirma o aceite explicitamente. Apenas consultar detalhes não altera a situação.
4. O pedido segue para **Em preparo**, depois **Saiu para entrega** ou **Pronto para retirada**, conforme a modalidade, e então **Concluído**.
5. A equipe pode cancelar um pedido ainda em andamento com motivo de 3 a 300 caracteres. Situações terminais não podem ser reabertas. Cancelamentos do cliente são solicitados à loja pelo WhatsApp ou presencialmente.

Pedidos, resumo e filtros usam Brasília. Consultas aceitam intervalos de até 366 dias de diferença e páginas de 50 registros. Atualizar pedidos consulta novamente o servidor. O histórico administrativo também é paginado. Produtos podem ser buscados por nome e sua disponibilidade alterada após confirmação.

O resumo soma valores dos pedidos concluídos pela data de criação. Ele não comprova recebimento financeiro. Não há cobrança online, marcação de pagamento, reembolso, concessão de cupons ou crédito automático de pontos nessa operação.

Na confirmação, a situação é atualizada automaticamente para clientes autenticados e visitantes. Clientes autenticados também podem consultar o andamento em Meus pedidos. O acesso do visitante é privado e fica guardado na aba da finalização até voltar à página inicial ou fechar a aba. A consulta exige esse acesso e não pode ser feita pelo número do pedido.

## Consistência e segurança

- `POST /api/auth/administracao` exige sessão confirmada, origem própria, cabeçalho de proteção, limite persistente por IP e usuário, corpo limitado e resposta `no-store`.
- O contexto de usuário vem do provedor e é definido somente na transação. A API não aceita autor, papel ou proprietário enviados pelo navegador.
- A função SQL relê a permissão, bloqueia o registro durante a escrita e verifica a versão esperada do pedido. Duas alterações com a mesma versão não são aplicadas juntas.
- Uma chave UUID identifica cada operação. Repetições com mesmo autor e conteúdo retornam o resultado gravado; chave reutilizada com outro conteúdo é recusada. Uma resposta incerta permite repetir a mesma operação sem duplicar eventos. Alterações confirmadas recarregam os registros atuais.
- Disponibilidade e permissões também verificam o valor anterior. Mudanças da equipe são serializadas para preservar um administrador. O registro comercial dos itens não é reescrito nas mudanças de situação.
- Eventos registram situação anterior, nova situação, autor, data e motivo. A auditoria inclui também disponibilidade e permissões. O papel `osb_api` não recebe acesso direto às tabelas novas nem ao diretório de autenticação.
- A interface descarta respostas atrasadas, oculta e limpa dados ao sair ou ocultar a página e revalida a permissão ao retornar e periodicamente. Textos recebidos não são interpretados como HTML.

## Validação em 16/12/2026

A migração foi aplicada na branch isolada `validacao-administracao-20261216` (`br-withered-darkness-b5xdktfv`). Foram exercitados registro e repetição, capacidade de visitante, consulta pelo estabelecimento, sequência de entrega e retirada, cancelamento com motivo, situações terminais, preservação comercial, histórico da conta e recusa de cliente/funcionário sem permissão. Em chamadas concorrentes, uma escrita foi confirmada e a outra recebeu `STALE_RECORD`, com um único evento.

Os testes de registro usaram relógio controlado somente dentro de um bloco reversível nessa branch; a função original foi restaurada pelo rollback. Os registros sintéticos de concorrência foram removidos. Permissões foram conferidas no catálogo do Postgres: sem leitura direta de pedidos/tentativas, sem escrita direta de eventos e sem execução pública da função interna de projeção.

A tela de acesso foi revisada no navegador em desktop, 390 × 844 e 844 × 390, sem rolagem horizontal. O ambiente local não conseguiu consultar o Neon; a interface apresentou falha e nova tentativa. Isso não comprova a revisão visual do painel autenticado nem um pedido publicado com contas reais e envio efetivo no WhatsApp.

A primeira aplicação em `production` foi bloqueada pela revisão automática de aprovação por alterar funções privilegiadas e permissões no banco principal. Após autorização explícita do usuário, a migração 016 foi aplicada em 16/12/2026 na branch `production` (`br-snowy-mud-b52sojmm`) do projeto `fragrant-smoke-49098728`. O convite inicial foi provisionado para o e-mail aprovado, sem criar conta, definir senha ou confirmar e-mail por conta do usuário.

Conferência após aplicação: função administrativa disponível, convite pendente, zero pedidos web, 88 produtos e 38 prêmios preservados, relógio real e recusa de acesso sem vínculo. O papel da API continua sem leitura direta de pedidos/convites, sem escrita direta de eventos e sem execução da função interna de projeção; a permissão transitória de criar objetos para `osb_writer` foi removida. O código não foi publicado nesta sessão. O cadastro confirmado, o consumo do convite e a revisão do painel autenticado continuam pendentes.

## Limpeza autorizada de testes

O usuário autorizou remover clientes, pedidos e acessos de teste, preservando catálogo, preços e configurações. A exclusão inicial em lote foi bloqueada pela revisão automática. Após consultar referências e autoria, uma transação restrita aos seis pedidos cancelados identificados, seus itens/eventos/auditoria, ao perfil da conta excluída e aos dois acessos `portfolio-*` foi aceita e concluída em `production`. A conta não confirmada foi excluída pelo serviço de autenticação.

Conferência posterior: zero pedidos legados, perfis e vínculos de equipe; preservados 88 produtos, 38 prêmios e as configurações. Limites técnicos de segurança e histórico de migrações foram preservados. A limpeza não é parte de uma migração recorrente e não será repetida ao publicar o painel.
