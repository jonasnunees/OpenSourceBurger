# Gestão do atendimento

A seção Atendimento permite configurar um intervalo por dia da semana, marcar dias fechados e pausar ou retomar novos pedidos. Todos os horários são de Brasília. A retomada respeita a agenda; não abre a loja fora dos horários. Pedidos registrados continuam seguindo o fluxo normal.

Revisar atendimento apresenta a agenda completa e a condição de pausa antes da confirmação. A API exige conta confirmada, origem própria, controles existentes de limite e proteção e autorização administrativa no banco. A função SQL bloqueia a configuração, confere a versão, salva horários e pausa, registra auditoria com antes/depois e a tentativa na mesma transação. Repetir a mesma chave e conteúdo recupera o resultado; conflito exige atualizar e revisar. Falha na confirmação mantém a mesma tentativa para conferência.

## Fonte dos dados

`opening_hours` e `store_settings.accepting_orders` passam a ser a fonte comercial. `GET /api/atendimento` fornece somente agenda, versão, pausa, relógio e situação pública calculada no banco. Erros retornam 503, sem afirmar que a loja está aberta ou fechada e sem recorrer à antiga configuração estática.

O modal da página inicial consulta a API ao abrir, retornar à página e a cada minuto enquanto visível, mantendo o destaque do dia atual. O aviso de loja fechada não contém mais uma agenda fixa e diferencia pausa. A revisão do pedido consulta a situação no servidor. O registro repete a verificação no banco sob bloqueio compartilhado da configuração, impedindo uma pausa entre a decisão e a gravação. Reenvios de pedidos já registrados são resolvidos antes do bloqueio de atendimento, preservando a recuperação idempotente, os valores e o histórico.

## Migração e ativação pendentes

`migrations/021-atendimento-administrativo.sql` acrescenta versão, funções protegidas e substitui apenas a condição fixa de horário de `web_order`, preservando suas demais regras. A substituição verifica a presença exata da definição esperada e aborta se houver divergência. A migração inicializa os horários com a política aprovada: segunda fechada, terça a domingo das 18h às 23h59. Isso substitui os antigos horários de teste 00h01–23h59 encontrados no banco, sem alterar produtos ou pedidos. Preserva a condição de aceitação já cadastrada.

Aplicar 020 (preços) e 021 antes de publicar o conjunto atual do código administrativo. A 020 já foi validada isoladamente, mas segue pendente em production. A 021 ainda não foi aplicada nem validada no banco.

A criação de `validacao-atendimento-20261216` foi recusada por limite de branches. A revisão automática bloqueou a aplicação da 021 na branch isolada existente `validacao-precos-20261216` (`br-young-night-b5hrgylt`), por alterar persistentemente estrutura, agenda e validação de pedidos sem autorização explícita para esse alvo. Nenhuma mudança da 021 foi aplicada; não houve tentativa de contornar o bloqueio. Autorizar esse alvo isolado permite aplicar a migração e executar `tests/atendimento-banco.sql`, cujo bloco reverte os dados de teste. Ativação em production e publicação continuam separadas.

## Verificações

Após autorização explícita do usuário, a migração 021 foi aplicada em 16/12/2026 somente na branch isolada `validacao-precos-20261216` (`br-young-night-b5hrgylt`), banco `neondb`, projeto `fragrant-smoke-49098728`. Esta confirmação substitui as pendências anteriores de aplicação e testes nesse alvo. O bloco SQL de validação foi executado com sucesso: recusa de funcionário, pausa efetiva, persistência, auditoria única, repetição idempotente, conflito de versão e recusa de registro de pedido durante pausa. A massa foi revertida. Conferidos 88 produtos, versão zero restaurada, zero eventos de teste persistidos, execução permitida à API, escrita direta bloqueada, ausência de execução para PUBLIC e remoção da permissão transitória CREATE de osb_writer. Produção, publicação e revisão visual autenticada permanecem pendentes.

121 testes automatizados aprovados, build concluído e diff sem erros de espaços. Cobertura local inclui agenda semanal, fuso, abertura/fechamento, pausa, retomada, intervalos inválidos, dados administrativos e falha da consulta pública e do atendimento durante revisão. Testes de API usam dependências simuladas. O SQL de validação está preparado para autorização, persistência, auditoria, repetição, conflito e bloqueio de pedido durante pausa; não foi executado. Validação visual autenticada e testes publicados permanecem pendentes.
