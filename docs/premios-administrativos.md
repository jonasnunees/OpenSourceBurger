# Gestão dos prêmios

Administração → Prêmios permite ativar/desativar os 38 prêmios existentes, editar nome e quantidade incluída e escolher produtos e variante substitutiva. A revisão informa vínculo, quantidade e custo atual estimado. O custo não é editável: preservar retorno de 5%, cálculo pelos preços comerciais atuais e arredondamento para cima em múltiplos de cinco pontos.

Para prêmios genéricos, vincular vários produtos e calcular pelo maior preço elegível. A variante deve existir nos produtos vinculados; sem variante, não aceitar produto cujo tamanho substitua o preço base. Ativar exige produtos e opções disponíveis, não arquivados, com preços positivos. Produtos de promoção não são elegíveis para novos vínculos nesta gestão. Prêmio desativado pode conservar vínculo pendente para correção posterior. Não excluir definições, saldos ou movimentações.

## Fonte oficial e proteção

- web_reward_definitions é a fonte oficial. GET /api/premios retorna apenas definições ativas. O programa público, a seleção de prêmio na finalização e a revisão no servidor consultam essa fonte, sem recorrer ao catálogo local em falhas. O arquivo de definições anterior permanece como referência e fixture de testes; caminhos de execução comerciais passam as definições remotas explicitamente.
- Os seis itens com demoPrice começam desativados. Ao vincular um produto real, gravar dados comerciais sem preço fictício ou referência externa de preço. Não habilitar resgate gratuito por ausência de preço.
- Exigir administrador com sessão confirmada, proteções existentes de origem/limite, validação, versão, bloqueio, tentativa idempotente e auditoria de antes/depois. Conferir identificadores e preços dos produtos no servidor.
- A função de registro continua recalculando o custo com os preços do banco e debitando na mesma transação. O trigger adicional confere a situação ativa e mantém bloqueio compartilhado da definição durante o registro, impedindo desativação ou alteração concorrente no meio do resgate. Repetições recuperam a mesma operação; versão ou conteúdo divergente são recusados.
- Alterar vínculo ou custo exige nova revisão do pedido conforme a assinatura existente. Continuar impedindo adicionais pagos no prêmio, combinação com cupom e saldo negativo. Não modificar resgates já registrados; cancelamento segue registrando estorno compensatório pelas regras anteriores.

## Validação e ativação

Migração 027 aplicada em 16/12/2026 após autorização explícita somente na branch validacao-precos-20261216 (br-young-night-b5hrgylt), banco neondb, projeto fragrant-smoke-49098728. Adiciona situação e versão, funções públicas/protegidas e conferência da situação ativa no registro, sem alterar política de pontos ou saldo.

SQL aprovado para recusa de conta sem permissão, desativação, repetição segura, saída do catálogo público, bloqueio de novo resgate, conflito de versão, variante obrigatória ausente, reativação, vínculo real substituindo demonstração e preservação de saldo e resgate anterior. Massa revertida; 88 produtos e 38 definições preservados, 32 prêmios ativos, seis fictícios desativados e zero eventos sintéticos de prêmio. Escrita direta da API bloqueada e CREATE transitório de osb_writer removido.

142 testes automatizados aprovados, build concluído e diff conferido. Testes de servidor usam dependências simuladas; SQL também exercitado no Neon isolado. Revisão visual autenticada, teste simultâneo de duas conexões, produção e publicação permanecem pendentes. Aplicar 020 a 027 antes de publicar o conjunto atual.
