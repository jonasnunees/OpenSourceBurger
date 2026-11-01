# Auditoria de funcionamento — 01/11/2026

## Escopo e resultado

Revisão do código React, APIs, SQL, testes, inventário e auditoria anteriores,
comparada aos HTML e scripts legados mantidos no repositório. A referência de
paridade continua sendo `docs/auditoria-migracao.md`; as capturas novas são
comparações de apresentação, não uma garantia de equivalência de pixels.

Esta rodada corrige problemas reproduzidos e amplia a regressão automatizada.
Não certifica ausência de todos os defeitos nem paridade integral de dados
históricos. Não foram publicados arquivos, criados pedidos reais ou aplicadas
migrações no banco remoto.

## Alterações

- Histórico permite avaliar pedidos concluídos com nota de 1 a 5 e comentário
  de até 1000 caracteres. A API existente continua exigindo cliente autenticado,
  pedido próprio concluído e uma única avaliação. A nota é consultada junto com
  os pedidos, preservada após recarga e anunciada com foco após o envio.
- Contraste corrigido nos botões principais da home/localização/promoções e nas
  abas de fidelidade. Nomes acessíveis de promoções e localização acompanham o
  texto visível. Os cards não ficam transparentes enquanto aguardam rolagem.
- API aceita apenas o tipo de mídia JSON exato, incluindo parâmetros válidos;
  prefixos como `application/jsonp` são rejeitados. Respostas acrescentam
  `X-Content-Type-Options: nosniff`, inclusive nos erros e métodos não permitidos.
  Permanecem os limites de corpo, ausência de cache e mensagens sem credenciais.
- Consulta de CEP limita a espera a 10 segundos, preserva cancelamento e não
  envia cookies nem o endereço da página como referência ao serviço externo.
- Metadados da entrada deixam de identificar a aplicação como biblioteca de
  componentes. Descrições e diretivas de indexação variam por rota; conta,
  compra, recuperação, demonstração e rotas desconhecidas recebem `noindex`.
- SDK de autenticação e biblioteca de componentes passam a ter carregamento
  separado. A criação do cliente Auth é compartilhada entre chamadas simultâneas
  e pode ser repetida após uma falha no carregamento.
- Playwright e axe passam a ser dependências versionadas de desenvolvimento.
  `npm run test:browser` gera o build, inicia o servidor, executa as quatro suítes
  e fecha o servidor. Resultados ficam em `tmp/audit/migration`, fora do Git.
- Testes usam smartphones/tablets nas dimensões 360×800, 390×844, 768×1024,
  1024×768, 800×360, 844×390, 768×360 e 1024×390. A comparação legada usa 360 e
  1024 px; não há critério específico para computador.
- Workflow de integração contínua executa estilo, tipos, testes de regras/banco,
  build e navegador em Windows com Edge e preserva evidências por sete dias.

## Resultados executados

- `npm run check`: lint, formatação e tipos aprovados.
- `npm test`: 68 testes aprovados, zero falhas e zero ignorados.
- `npm run test:browser`: quatro suítes aprovadas. A suíte de migração registrou
  309 verificações: 216 combinações de rota/dimensão, 27 análises axe,
  54 referências legadas e 12 cenários de fluxo/comparação.
- Cinco pedidos foram criados exclusivamente no banco descartável. Entrega e
  retirada passaram para visitante e cliente; o build publicado em servidor
  local também completou um pedido e restaurou a confirmação após recarga.
- Nenhuma rolagem horizontal nas 216 combinações React, nenhum erro de JavaScript
  capturado e nenhuma violação nas regras WCAG A/AA 2.0/2.1 executadas pelo axe.
  Avaliação passou pelo formulário, API real, banco e recarga do histórico.
- JavaScript principal passou de 727,17 kB para 401,34 kB (aproximadamente 45% a
  menos); gzip passou de 194,76 kB para 115,46 kB. O chunk separado de Auth tem
  325,44 kB e a demonstração 4,98 kB. Isso reduz a entrada inicial, não significa
  redução de 45% em todo o tráfego: Auth ainda é solicitado ao restaurar sessão.
- Verificação remota somente de leitura e endpoints públicos de Auth aprovados,
  conforme descrito abaixo.

## Segurança de dependências

`npm audit` consultou o registro em 01/11/2026. Foram encontrados 23 alertas:
7 baixos, 12 moderados, 3 altos e 1 crítico. `npm audit fix` atualizou 14 pacotes
compatíveis, mas a contagem permaneceu em 23. **Não é uma auditoria sem pendências.**

Os alertas incluem a cadeia do SDK Neon Auth (`better-auth` e `zod`), `minimatch`
nas ferramentas de desenvolvimento e `deepmerge` na cadeia de componentes de
e-mail/UI. Não foi aplicado `--force`: a resolução sugeria inclusive substituir
ESLint 10 por ESLint 4 e uma dependência sem nome/versão válidos.

Os avisos de Better Auth são principalmente de funcionalidades do servidor do
provedor. A aplicação usa o cliente do Neon hospedado, não hospeda esse servidor
nem configura seus plugins. Isso não comprova que o provedor esteja corrigido;
é necessário confirmar sua versão e configuração. O aviso de OAuth Proxy, por
exemplo, depende do plugin e da forma de armazenamento de estado e segredos:
https://github.com/advisories/GHSA-r4xp-prcw-77qf.

A correção definitiva requer uma versão suportada do SDK com a cadeia corrigida
e validação real de login/recuperação. Forçar dependências internas do provedor
sem essa validação não foi tratado como resolução segura.

## Verificações do ambiente remoto

`npm run db:verify` passou com a configuração local: conexão, catálogo, papel
`osb_api`, ausência de permissões elevadas, isolamento de tabelas privadas sem
sessão e bloqueio de INSERT direto em pedidos. Executa consultas e rollback.

O endereço configurado de chaves públicas respondeu HTTP 200. O endpoint público
`get-session`, sem credenciais, respondeu HTTP 200 e sessão nula. O endereço raiz
do Auth respondeu 404; o endpoint funcional foi conferido separadamente.
Nenhum segredo ou dado de cliente foi registrado.

## Limites e trabalho restante

- Login, cadastro e recuperação têm testes de interface com substitutos do
  provedor. Entrega real de e-mail, troca real de senha, expiração hospedada e
  associação das identidades antigas ainda exigem uma conta e caixa de teste
  isoladas. Disponibilidade HTTP não substitui esses testes.
- As URLs comerciais ainda usam fragmentos (`#/...`). Metadados corrigem a base,
  mas SEO completo exige URLs públicas rastreáveis, respostas HTML por página,
  canonical/sitemap com domínio de publicação e validação hospedada. O Google
  recomenda evitar fragmentos para trocar o conteúdo das páginas:
  https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics.
- Não houve medição de Core Web Vitals em tráfego real, teste com teclado virtual
  de dispositivos físicos nem teste de leitor de tela. Axe cobre regras
  automatizáveis; não certifica sozinho conformidade integral com WCAG.
- Imagens externas, Google Fonts, mapa, WhatsApp e ViaCEP dependem dos respectivos
  serviços. Os testes comparativos bloqueiam acesso externo deliberadamente;
  suas capturas podem mostrar imagens externas sem carregar.
- Resgate de fidelidade e exclusão de conta permanecem explicitamente
  indisponíveis. O legado também não oferece um fluxo completo de resgate;
  implementar resgate e retenção/exclusão de dados requer regras comerciais.
- Reconciliação de clientes, pedidos e saldos legados e validação da publicação
  permanecem distintas da migração de telas e dos testes com dados sintéticos.

## Reprodução

Requer Node 24 e Microsoft Edge instalado. Sem outro servidor usando a porta 4174:

```sh
npm ci
npm run check
npm test
npm run test:browser
```

As suítes não enviam e-mails nem pedidos ao ambiente comercial. Os fluxos de
compra usam handlers reais com PGlite descartável, JWT de teste e requisições
externas bloqueadas. O relatório resumido desta rodada fica em
`docs/resultado-auditoria-2026-11-01.json`.
