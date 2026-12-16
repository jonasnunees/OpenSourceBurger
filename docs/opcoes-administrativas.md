# Opções e adicionais

Em Administração → Opções e adicionais, selecionar produto e grupo. Editar nome do grupo, mínimo e máximo, nomes e preços das escolhas, disponibilidade e condição de escolha isolada. Mínimo zero torna o grupo opcional. Escolha isolada não combina com outras opções do mesmo grupo.

Adicionar escolha inclui uma opção no grupo em edição. Cadastrar grupo de adicionais cria um grupo que soma os preços ao produto. Nesta entrega, novos grupos são aditivos; os grupos de tamanho ou variante existentes continuam substituindo o preço base, exigindo exatamente uma escolha. Não transformar um tipo de grupo no outro.

Revisar mostra produto, grupo, limites e todas as escolhas com seus valores e situações. Nada é gravado antes da confirmação. Desativar preserva o identificador, sem exclusão de grupos ou opções existentes. Alterar nomes não reescreve o texto registrado em pedidos anteriores.

## Validações e consistência

- Sessão confirmada e vínculo de administrador no banco. Reutilizar controles existentes de origem, limite e proteção de requisição. Funcionário não consulta nem grava grupos administrativos.
- Até 20 grupos por produto e 30 opções por grupo. Nomes de até 100 caracteres e identificadores de até 80. Valores inteiros de zero a 2147483647 centavos para adicionais; variantes substitutivas exigem valor positivo. Converter reais sem arredondamento de casas excedentes.
- Mínimo e máximo inteiros de zero a 30, mínimo não superior ao máximo. Não exigir mais escolhas que a combinação possível das opções disponíveis: escolhas isoladas contam como uma alternativa, sem somar capacidade entre si. Para pausar a última variante obrigatória, pausar o produto pela gestão de disponibilidade.
- O servidor verifica identificadores únicos por grupo, impede apagar opções existentes e preserva os demais grupos do produto. Novas escolhas recebem identificador próprio. A função não aceita campos comerciais desconhecidos.
- Usar a versão comercial de produtos já criada pela migração 020. Alterações de preço e de opções concorrem pela mesma versão, com bloqueio de linha. Uma operação desatualizada recebe conflito. Gravação, auditoria de antes/depois e chave de tentativa são transacionais. Repetir a mesma entrada recupera o resultado sem novo evento.
- `option_groups` permanece fonte única para a API pública, preparo de itens, restauração do carrinho e revisão de pedido. Preços de adicionais entram no cálculo em centavos; opções suspensas e escolhas fora dos novos limites são recusadas. O registro compara novamente o catálogo sob bloqueio. Falhas de consulta preservam a seleção existente conforme o fluxo do carrinho.
- Resgates mantêm os vínculos e o cálculo aprovados. Opções pagas continuam impedidas nos prêmios, e a variante deve corresponder à incluída no prêmio. Não alterar saldos nem movimentações históricas.

## Integração dos adicionais legados

A inspeção encontrou 20 produtos com adicionais em `add_ons`, campo que a API atual não retornava. A migração 023 copia esses dados comerciais para um grupo `adicionais`, com o mesmo conjunto de identificadores, nomes, preços, disponibilidade e exclusividade. Não inventar preços nem apagar o campo legado, preservado como referência histórica. Depois da integração, a manutenção comercial ocorre somente em `option_groups`.

A regra inicial desse grupo é opcional, com máximo igual à quantidade de opções existentes e cada opção selecionável uma vez. O histórico do Git (`71f7417:src/utils/product-customization.ts`) confirma que adicionais eram escolhas opcionais independentes, com recusa de identificadores duplicados. O administrador pode revisar os limites pela interface. Produtos passam a indicar personalização disponível. A migração aborta se encontrar colisão com grupo `adicionais` ou conteúdo legado inválido, sem aplicar parcialmente a integração.

## Validação e ativação

Migração 023 aplicada em 16/12/2026 após autorização explícita, somente na branch isolada `validacao-precos-20261216` (`br-young-night-b5hrgylt`), banco `neondb`, projeto `fragrant-smoke-49098728`. Testes SQL aprovados para consulta e recusa de funcionário, edição e persistência, versão, auditoria única, repetição, chave divergente, conflito, recusa de remoção de opção, mínimo impossível, criação de grupo e preservação de pedido anterior. Dados de teste revertidos.

Conferidos 88 produtos, adicionais integrados nos 20 produtos, zero eventos sintéticos de opções, escrita direta bloqueada para osb_api, execução apenas da função administrativa permitida à API, helper privado, ausência de EXECUTE para PUBLIC e remoção da permissão CREATE de osb_writer.

130 testes automatizados aprovados, build concluído e diff sem erros. Testes locais de servidor usam dependências simuladas; testes SQL também executados na branch isolada. Não houve teste simultâneo de duas conexões nem revisão visual autenticada nesta entrega. Produção e publicação permanecem pendentes. Aplicar 020, 021, 022 e 023 antes de publicar o conjunto atual. Não considerar o resultado local como validação publicada com conta real.
