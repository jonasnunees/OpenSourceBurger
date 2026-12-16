# Resgate de prêmios

A escolha em Programa de fidelidade leva à finalização. O cliente também pode escolher ou remover o prêmio na própria finalização, com ou sem produtos pagos. A revisão retorna o custo atual calculado no servidor; Registrar confirma essa revisão assinada. Uma mudança de custo, inclusive redução, invalida a assinatura e exige nova revisão e confirmação.

O prêmio fica separado dos itens pagos em `dados.resgate`. Assim não altera subtotal, taxa, cálculo de troco ou crédito de pontos sobre produtos pagos. A operação aparece no comprovante, na mensagem de WhatsApp, em Meus pedidos e nos detalhes administrativos. O WhatsApp mantém sua função de contato após registro.

## Banco

Aplicar `migrations/019-resgates-web.sql` após 018. As definições comerciais e os parâmetros da política são uma fotografia versionada da configuração compartilhada; alterações futuras precisam de migração correspondente. Não habilitar prêmios fictícios ou sem vínculo com produto.

O registro existente serializa a chave de tentativa e bloqueia o catálogo antes de inserir o pedido. O trigger de resgate recalcula o custo pelo catálogo do banco, verifica identidade confirmada e saldo e serializa débitos por conta. Falhas revertem o pedido e o débito. Uma repetição retorna o pedido original, mesmo após alteração do catálogo ou consumo do saldo.

`web_redemptions` preserva o débito e o prêmio comercial. Cancelar o pedido cria uma movimentação compensatória única em `web_redemption_refunds` e marca a data do estorno no débito na mesma transação. Não há reabertura de situações terminais nem ajuste manual. Nenhuma dessas tabelas permite leitura ou escrita direta por `osb_api` ou PUBLIC.

## Validação em 16/12/2026

Migração aplicada somente na branch isolada `validacao-resgates-20261216` (`br-fragrant-morning-b5mvbd3p`). `tests/resgates-banco.sql` valida débito, saldo insuficiente, custo divergente, isolamento de contas, estorno único e preservação do histórico; suas fixtures são revertidas pelo bloco. Duas inserções concorrentes adicionais com saldo de 150 produziram um débito de 150, saldo zero e recusa da segunda operação. Essa massa sintética permanece exclusivamente na branch isolada.

A rede local impediu carregar catálogo e sessão no navegador. Conferido o estado de falha sem confirmação fictícia; a revisão visual dos campos em ambas as orientações e o fluxo autenticado publicado permanecem pendentes. Testes automatizados não substituem essa validação.

Após autorização explícita do usuário, a migração 019 foi aplicada em 16/12/2026 na branch production `br-snowy-mud-b52sojmm`, banco neondb, projeto `fragrant-smoke-49098728`. Conferidos triggers ativos, RLS, bloqueio de leitura/escrita direta da API, consulta anônima recusada e remoção da permissão transitória CREATE. Preservados 88 produtos; 38 definições de prêmios, zero resgates e estornos. Sem massa de teste em produção. Publicação do código e validação publicada com conta real permanecem pendentes.
