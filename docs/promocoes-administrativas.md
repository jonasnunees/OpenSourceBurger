# Promoções administrativas

A seção Promoções permite editar as cinco ofertas atuais: título, descrição, imagem por referência, preço, disponibilidade e modalidades (entrega, retirada ou ambas). Revisar apresenta os dados antes da confirmação. Pausar impede novas compras, sem modificar os pedidos registrados. A oferta de pizza promo_5 continua excluída. Criação de outras ofertas, composição automática de combos e agendamento não fazem parte desta entrega.

Os textos precisam descrever os itens e o preço real da oferta. O cadastro não calcula um desconto fictício sobre um preço anterior. Usar centavos inteiros positivos e imagens locais conforme a regra do cadastro de produtos. Exigir pelo menos uma modalidade válida, sem duplicação.

## Fonte pública e revalidação

Produtos e promotion_rules passam a fornecer todos os dados comerciais e de apresentação da página pública; a configuração estática de promoções é removida. A migração preserva títulos e descrições anteriormente exibidos, sem trocar preços ou modalidades. As condições exibidas agora refletem o banco: promo_2 e promo_6 têm retirada, promo_4 tem entrega e promo_1/promo_3 têm ambas. Isso corrige a apresentação anterior, que anunciava ambas para todas as ofertas.

O catálogo público retorna modalidades. A revisão do pedido recusa oferta incompatível e registra descrição e modalidades da promoção junto do item, preservando o retrato comercial revisado. Atualização de preço ou condição relevante à revisão exige nova confirmação conforme assinatura existente. Carrinho reconsulta os preços; a modalidade é escolhida e validada na finalização. A gravação repete a conferência de disponibilidade e modalidade no banco por trigger.

O servidor retira imageUrl e modalidades da projeção comercial comparada pela função web_order, mantendo a estrutura esperada por ela. Disponibilidade, nome, descrição, opções e preço continuam comparados nessa função; o trigger novo confere as modalidades atuais em promotion_rules. O registro bloqueia produtos e regras durante a conferência. A gestão bloqueia o produto antes de editar as regras, compartilhando a versão comercial com preços e outras operações administrativas.

## Segurança

Somente administrador com sessão confirmada pode consultar ou gravar. Reutilizar proteção de origem, limite e cabeçalho existentes. A função confere versão, bloqueia o produto, salva produto/regras, registra auditoria de antes/depois e tentativa idempotente na mesma transação. Alteração apenas de modalidade também incrementa versão. Repetições não duplicam auditoria; chave divergente e dados desatualizados recebem conflito.

O papel osb_writer recebe manutenção das regras para a função privilegiada. O papel osb_api continua sem escrita direta. Não excluir ofertas nem reescrever pedidos, cupons, pontos ou resgates anteriores.

## Validação e ativação

Migração 025 aplicada em 16/12/2026 após autorização explícita somente na branch validacao-precos-20261216 (br-young-night-b5hrgylt), banco neondb, projeto fragrant-smoke-49098728. Testes SQL aprovados para recusa de funcionário, cinco ofertas, edição e persistência, auditoria única, repetição, conflito, chave divergente, alteração de modalidade, bloqueio de modalidade proibida e promoção pausada, recusa de modalidades vazias e preservação histórica. Massa revertida.

Conferidos 88 produtos, cinco ofertas gerenciáveis, zero eventos de teste, execução administrativa pela API, escrita direta de regras bloqueada, ausência de EXECUTE para PUBLIC e remoção de CREATE de osb_writer. 137 testes locais aprovados e build concluído. Testes de servidor usam dependências simuladas; SQL também exercitado no Neon isolado. Revisão visual autenticada, teste simultâneo de duas conexões, produção e publicação permanecem pendentes. Aplicar 020 a 025 antes de publicar o conjunto atual.
