# Consulta e suspensão de campanhas

A criação existente permanece com configuração comercial definitiva. A listagem administrativa agora apresenta situação, recebimentos, usos e saldo do limite global quando definido. O saldo é o limite menos os usos consumidos, não uma reserva para quem recebeu o código. Campanha ativa ainda depende de validade, elegibilidade, mínimo e demais regras de uso.

Suspender e Retomar usam a confirmação administrativa. Suspender bloqueia novos recebimentos e aplicações, inclusive de cupons já recebidos, sem mudar o desconto dos pedidos registrados. Retomar mantém a validade individual, o encerramento da campanha, o público, o mínimo e os limites originais; não renova cupons nem permite reutilizar os consumidos. Não editar condições comerciais, excluir campanhas ou apagar recebimentos.

## Proteção e integração

- Sessão confirmada e administrador no banco para consulta de campanhas ou alteração da suspensão. Reutilizar origem, cabeçalho e limite existentes. Validar código, versão, booleano e chave de tentativa.
- Conferir versão, bloquear campanha e gravar alteração, auditoria de antes/depois e tentativa idempotente na mesma transação. Repetir a mesma entrada recupera o resultado; chave divergente e versão antiga são recusadas.
- A suspensão usa o mesmo bloqueio de campanha da validação e do consumo. O trigger de registro repete a validação e não permite aplicar um cupom suspenso entre a revisão e a gravação. Recuperação de pedido já registrado mantém seu resultado original.
- Meus cupons mantém o recebimento visível, informa suspensão e retira o acesso de aplicação enquanto suspenso. Erro no checkout orienta remover o cupom e revisar o total. Não transformar falha de consulta em lista vazia, saldo zero ou confirmação.
- A função pública web_coupon passa a envolver a implementação original, com autenticação antes de consultar suspensão. A função original renomeada fica sem execução direta por osb_api ou PUBLIC. A nova listagem da conta consulta diretamente recebimentos e campanhas com filtro de identidade, corrigindo a colisão de nomes da consulta anterior.
- A consulta administrativa usa contagens agregadas, sem expor a lista de contas que recebeu os códigos. O público por e-mail continua visível somente à administração, como já ocorria na criação.

## Validação e ativação

Migração 026 aplicada após autorização explícita em 16/12/2026 somente na branch validacao-precos-20261216 (br-young-night-b5hrgylt), banco neondb, projeto fragrant-smoke-49098728. Adiciona suspensão e versão com valores padrão para preservar campanhas existentes, envolve a função anterior e mantém a validação na gravação.

SQL aprovado para criação e recebimento existentes, registro com desconto, contagens de dois recebimentos e um uso, recusa de conta sem permissão, suspensão e repetição segura, conflito, sinalização ao cliente, bloqueio de recebimento/validação/pedido, retomada sem alteração de validade e preservação do pedido anterior. Toda a massa foi revertida. Testes de dois acessos simultâneos não foram executados nesta entrega.

139 testes automatizados aprovados, build concluído e diff conferido. Testes locais de servidor usam dependências simuladas; SQL também exercitado no Neon isolado. Revisão visual autenticada, produção e publicação permanecem pendentes. Aplicar 020 a 026 antes de publicar o conjunto atual.
