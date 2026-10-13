# Validação final da migração — 12/10/2026

Rodada local de homologação sobre `ba2b6f87f6d43e99bdc78da28a987d67ba76c0e3`, acrescida das alterações desta árvore. Responsável: Codex. Referência de aceitação: [critérios por tela](auditoria-migracao.md). **Esta rodada não aprova a retirada do legado nem a publicação definitiva.** Os resultados locais e as verificações ainda abertas estão separados abaixo.

## Ambiente e segurança dos pedidos

- Microsoft Edge automatizado com Playwright, suporte a toque e contextos separados para visitante e cliente.
- React em `http://127.0.0.1:4174/base.html`; HTML original em `http://127.0.0.1:4175/index.html` e `/src/pages/*.html`, sem o redirecionamento de compatibilidade; build de produção servido em `http://127.0.0.1:4176/base.html`.
- PostgreSQL/PGlite descartável em memória, todas as migrações versionadas, seed comercial versionado e um produto sintético de R$ 20,00 com adicional de queijo de R$ 2,50. As horas são abertas para o teste; o cupom sintético concede 10% sobre produtos; a taxa do Centro é R$ 5,00.
- Sessão do cliente `qa@example.com` simulada apenas na interface de desenvolvimento. JWT emitido com chave efêmera e verificado pelo handler real. Queries, papel `osb_api`, RLS, transações e funções SQL são reais. O provedor hospedado de autenticação não foi usado.
- Requisições do navegador fora de `127.0.0.1` são bloqueadas, inclusive SDKs legados, imagens externas, fontes e mapas. O transporte Neon executa apenas no PGlite; nenhum arquivo de credenciais é carregado pelo executor. Nenhum pedido comercial, mensagem WhatsApp ou e-mail foi enviado.
- Cinco compras locais: quatro na interface de desenvolvimento e uma no build sem substituir seu módulo de autenticação. Outros 49 registros são fixtures de histórico, inseridas somente no banco descartável, sem chamar checkout.

## Execução e evidências

[Executor reproduzível](../scripts/migration-browser-test.mjs), [resultados e respostas sintéticas](evidencias-migracao/resultados.json), [log do navegador](evidencias-migracao/browser.log), [check](evidencias-migracao/check.log), [build](evidencias-migracao/build.log) e [suíte de testes](evidencias-migracao/test.log). O campo `completed` do JSON só é verdadeiro se todas as asserções do executor chegarem ao fim. Uma captura isolada não comprova aprovação do cenário.

A execução completa terminou com `completed: true`: **254 registros, cinco compras, zero erros JavaScript e zero casos de rolagem horizontal no React**. Foram preservadas 125 imagens, incluindo capturas originais, comprovantes e montagens. A [repetição dos fluxos](evidencias-migracao/resultados-fluxos.json) e seu [log](evidencias-migracao/browser-fluxos.log) conferem as últimas correções do comprovante, também nos sete tamanhos de viewport.

As 27 rotas React são percorridas em 360×800, 390×844, 768×1024, 1024×768, 800×360, 844×390 e 1440×900: 189 registros de geometria, título e URL. Smartphones e tablets permanecem o público do projeto; 1440×900 é a comparação adicional solicitada, sem criar fluxo para desktop. As 26 entradas HTML comerciais originais recebem capturas em 360×800 e 1440×900. `base.html` já é a entrada React; não há demonstração legada independente para parear com `/componentes`.

As capturas `react-<rota>-360.png`/`legado-<rota>-360.png` e `*-1440.png` ficam em [evidencias-migracao](evidencias-migracao/). As montagens `comparacao-01.png` a `comparacao-09.png` são auxiliares da revisão visual da primeira dobra; as capturas originais preservam o conteúdo completo. O navegador comprova viewport e toque emulado, não um teclado virtual ou aparelho físico.

**Limite da comparação:** o catálogo, os prêmios, as promoções e as áreas usam o seed correspondente ao legado. Telas privadas do legado podem redirecionar para login ou ficar sem dados, pois o SDK e a sessão antigos estão bloqueados. A personalização da varredura usa o produto sintético, enquanto a entrada legada sem ID volta ao catálogo. Essas capturas documentam os estados observados e **não** atendem à exigência de mesmos dados/estado do C01 nessas telas. Telefone e endereço ausentes no fixture de loja também não significam perda desses dados no React. Não há aceite automático das diferenças de layout.

## Correções desta rodada

1. **Cadastro:** criar a sessão mudava a chave do layout e desmontava o formulário durante a gravação do perfil/endereço. A chave fica estável no cadastro; o isolamento por cliente permanece nas outras telas. O percurso completo de cinco etapas agora chega à confirmação, com uma gravação de perfil e endereço.
2. **Menu:** o botão de fechamento estava disponível apenas quando recebia foco. Agora fica visível e possui área de toque de pelo menos 44×44 px. Tab e Shift+Tab circulam dentro do diálogo, sem sair para a interface do navegador. Escape e toque no fundo fecham, devolvem foco e liberam a rolagem.
3. **Navegação:** quando a tela ainda não tem título por estar carregando, o foco vai ao conteúdo principal, em vez de permanecer na ação da tela anterior.
4. **Histórico:** o limite de 50 registros ocultava pedidos antigos. API e serviço aceitam deslocamento validado; a interface oferece “Carregar mais pedidos”. Falha na próxima página conserva os pedidos visíveis e permite repetir. A ordem é decrescente por data/ID; duplicações são filtradas; o foco vai ao primeiro pedido acrescentado. Registros inseridos durante a paginação podem mudar os deslocamentos; recarregar reinicia a consulta atualizada.
5. **Fidelidade:** login e identificação de visitante deixaram de prometer troca de pontos que esta versão ainda não oferece. O texto informa acúmulo em pedidos concluídos, consulta dos prêmios e indisponibilidade de resgate.
6. **Regressão de navegador:** a expectativa antiga “120 pontos” foi ajustada ao saldo renderizado “120”. O executor novo usa os nomes acessíveis atuais, aguarda a atualização dos estados e valida paginação acima de 50.
7. **Comprovante:** em 390 px, o código longo comprimira o rótulo “Código”, quebrando-o em várias linhas. Rótulo e código agora ocupam linhas próprias, preservando leitura e largura disponível.

## Compras conferidas contra o banco

| Identidade | Modalidade | Produto + queijo | Taxa | Desconto | Total | Evidência |
| --- | --- | --- | --- | --- | --- | --- |
| Visitante | Retirada | R$ 22,50 | R$ 0,00 | R$ 0,00 | R$ 22,50 | [Confirmação](evidencias-migracao/compra-visitante-pickup.png) |
| Visitante | Entrega/Pix | R$ 22,50 | R$ 5,00 | R$ 0,00 | R$ 27,50 | [Confirmação](evidencias-migracao/compra-visitante-delivery.png) |
| Cliente | Retirada | R$ 22,50 | R$ 0,00 | R$ 2,25 | R$ 20,25 | [Confirmação](evidencias-migracao/compra-cliente-pickup.png) |
| Cliente | Entrega/Pix | R$ 22,50 | R$ 5,00 | R$ 2,25 | R$ 25,25 | [Confirmação](evidencias-migracao/compra-cliente-delivery.png) |
| Visitante/build | Retirada sem queijo | R$ 20,00 | R$ 0,00 | R$ 0,00 | R$ 20,00 | [Build e recarga](evidencias-migracao/build-confirmacao.png) |

O cliente aplica códigos sintéticos distintos para respeitar o limite de uso por cliente. Os pedidos do cliente aparecem no histórico real dessa identidade. O executor confere modalidade, proprietário e valores diretamente no SQL e conta exatamente cinco compras antes da inserção das fixtures de histórico. Os testes integrados também verificam endereço fora da área, preços autoritativos, sessão expirada, isolamento, respostas perdidas e repetição sem duplicar pedidos.

## Critérios comuns

| Critério | Resultado desta rodada | Limite |
| --- | --- | --- |
| C01 | Capturas pareadas e varredura de geometria registradas; revisão visual da primeira dobra | Parcial: estados privados do legado e personalização não estão pareados; fontes/imagens externas bloqueadas; diferenças de apresentação sem aceite |
| C02 | Acesso direto às rotas, títulos/URLs, compra com links internos, voltar/avançar; URLs antigas no build | Parcial: links externos, todas as combinações de queries e publicação hospedada permanecem abertos |
| C03 | Menu por Enter/Tab/Shift+Tab/Escape, toque no fundo, área de toque, retorno de foco e rolagem; modal de personalização; modais de exclusão nos testes de conta | Parcial: leitor de tela, teclado virtual físico e todos os diálogos/estados do legado não foram verificados |
| C04 | Catálogo carregando/503/repetição/vazio; conta com falha/repetição, endereços vazios, histórico vazio/sucesso/falha da próxima página; recuperação simulada | Parcial: não há combinação completa de todos os estados para cada tela |
| C05 | Build real servido, URLs de compatibilidade e compra de visitante com API/SQL reais locais | Parcial: cliente autenticado no build com provedor hospedado e publicação não verificados |

## Registro por tela

“Parcial” abaixo significa que houve verificação, mas o critério inteiro continua aberto. Não equivale a tela aprovada. Os casos de serviço apoiam as regras, sem substituir a parte de interface.

| Tela / critérios | Evidência desta rodada | Resultado e verificação restante |
| --- | --- | --- |
| T01.1–T01.2 Home | Capturas, menu, CTA, varredura; teste de configuração/horário | Parcial: comparar contato/endereço preenchidos, todos os estados de fechamento e mensagem WhatsApp |
| T02.1–T02.2 Biblioteca | Rota `/componentes`, geometria/captura; dados demonstrativos | Parcial: exercitar individualmente todos os controles e retorno; wrapper compartilhado consulta loja |
| T03.1–T03.3 Catálogo | Seed, capturas, compra personalizada, carregando/erro/repetição/vazio | Parcial: comparar integralmente ordem/subcategorias, busca, indisponíveis e todas as modalidades de adição |
| T04.1–T04.3 Personalização | Queijo no pedido, Escape/retorno de foco; testes com grupos reais, obrigatoriedade/limites/exclusividade/companheiros | Parcial: todos os cenários renderizados, duas variantes, URLs por ID e recarga pareados ao legado |
| T05.1–T05.2 Promoções | Seis cards do seed/capturas; testes SQL das seis ofertas e restrições | Parcial: clicar em cada oferta e conferir imagens externas e feedback individual |
| T06.1–T06.3 Carrinho | Vazio/capturas, quatro compras, cliente/visitante; testes de variantes/storage | Parcial: 1/99/zero, edição/remoção/sincronização/TTL e bloqueio fechado pela interface nesta rodada |
| T07.1–T07.2 Login | [Teste de autenticação](evidencias-migracao/auth.log): inválido/válido simulados, toggle, retorno e aviso de senha | Parcial: credenciais reais, compatibilidade de identidade antiga e restauração/expiração hospedadas |
| T08.1–T08.2 Cadastro | Cinco etapas, máscaras/CEP, consentimentos e uma gravação de perfil/endereço; correção do desmonte | Parcial: provedor real, confirmação de e-mail e todas as falhas de retomada |
| T09.1–T09.2 Recuperação | Formulário/capturas e sucesso/erro simulados | Parcial: recebimento de e-mail sintético e formato do link real |
| T10.1–T10.2 Redefinição | Sem token/capturas, token inválido/sucesso simulados, remoção de token da URL | Parcial: alterar senha real, token usado/expirado e política da sessão hospedada |
| T11.1–T11.2 Visitante | Duas compras, máscaras, rascunhos e validação por testes | Parcial: todos os casos de storage/foco e identidade com rascunho antigo pela UI |
| T12.1–T12.2 Modalidade | Entrega/retirada, carrinho vazio; testes de fechado/pausado/modalidade desativada | Parcial: consumir no local pela UI, mudança com cupom/endereço e queries de retorno |
| T13.1–T13.2 Endereço da compra | Endereço manual/Centro nas duas entregas; testes de área/validade | Parcial: principal/salvo, salvos lentos/falha e editar/cadastrar/retornar pela UI real |
| T14.1–T14.2 Retirada/local | Visitante/cliente/retirada, totais exatos, build; testes de idempotência e sessão | Parcial: consumo local, perfil ausente e alterações durante revisão pela UI |
| T15.1–T15.2 Entrega | Visitante/cliente, taxa/Pix/cupom; testes de pagamento/bandeiras/troco/endereço | Parcial: dinheiro/crédito/débito e seis bandeiras pela UI, alteração de endereço/sessão durante envio |
| T16.1–T16.3 Confirmação | Quatro comprovantes e uma recarga no build; autorização/limpeza apoiadas pelos testes integrados | Parcial: todos os erros/repetições renderizados, política de status e mensagem WhatsApp |
| T17.1–T17.2 Minha conta | [Teste da conta](evidencias-migracao/account.log): perfil, nome salvo, atalhos, saldo e troca de cliente | Parcial: completar perfil e retomar compra com conta real |
| T18.1–T18.2 Meus dados | Nome/telefone/marketing, e-mail somente leitura, salvar, erro/repetição; campos SQL restritos | Parcial: associação/reconciliação da identidade antiga e todas as expirações renderizadas |
| T19.1–T19.2 Endereços | Vazio/primário/exclusão/modal/foco/retorno; concorrência/isolation por testes SQL | Parcial: criar 5/tentar 6 na UI e decidir limite em todas as camadas |
| T20.1–T20.2 Editor | Editar/ID desconhecido, CEP, principal, salvar e retorno nos testes de conta | Parcial: todas as falhas e troca só de query, cancelamento e contexto completo de checkout |
| T21.1–T21.2 Histórico | Compras próprias, vazio, detalhes; 51 registros com erro/repetição/paginação e foco | Parcial: reconciliar legado, todos os limites 10/11 e avaliação de concluído; interface de avaliação permanece ausente |
| T22.1–T22.3 Cupons | Trim/uppercase, dois descontos reais e consumo; testes de validade/mínimo/teto/limites e cálculo | Parcial: todos os estados de substituição/expiração/navegação/logout pela UI e equivalência da tela antiga |
| T23.1–T23.3 Fidelidade | 38 prêmios do seed/capturas, saldo nos testes de conta, ledger/multiplicadores/estorno por SQL | Parcial: todas as buscas renderizadas e reconciliação do saldo antigo; resgate explicitamente indisponível |
| T24.1–T24.2 Localização | Estado sem endereço/capturas; URL do mapa implementada e testes de configuração | Parcial: endereço preenchido e carregamento/destino externo do Google Maps nesta rodada |
| T25.1–T25.2 Áreas | 14 áreas/taxas/ordem comparadas ao seed, busca com espaços/acentos e vazio | Parcial: erros/repetições renderizados e aceite da diferença de seletor |
| T26.1–T26.2 Termos | Capturas; comparação de parágrafos/listas/títulos e nove seções | Parcial: links cruzados e retorno ao cadastro com dados preservados nesta rodada; revisão das promessas comerciais |
| T27.1–T27.2 Privacidade | Capturas; comparação de parágrafos/listas/títulos e nove seções; revogação de marketing na conta | Parcial: links/retorno nesta rodada e revisão das promessas em relação ao provedor atual |

## Verificações finais e reprodução

`npm run check`, `npm run build` e `npm test` passaram com código zero nos logs desta rodada; **62 testes aprovados, zero falhas e zero ignorados**, incluindo paginação. Os executores de autenticação e conta também passaram. O build conserva o aviso de bundle JavaScript acima de 500 kB. Esse aviso não impede a geração, mas tempo de carga em rede móvel lenta não foi medido.

Para repetir, é necessário Playwright disponível e Edge instalado. `AUTH_TEST_PLAYWRIGHT` pode indicar o caminho do pacote, como nos executores de conta/autenticação já existentes. Inicie Vite em `127.0.0.1:4174`, gere `dist` com `npm run build` e execute `npm run test:migration`. O executor abre os servidores descartáveis 4175 e 4176, bloqueia acesso externo e os fecha ao terminar. `MIGRATION_TEST_MODE=flows` permite repetir somente os fluxos e regras, mantendo o resultado em arquivo separado; não substitui a varredura de capturas. Execute também `node scripts/auth-browser-test.mjs` e `node scripts/account-browser-test.mjs` com o mesmo pacote Playwright disponível.

O conteúdo dos logs e o marcador `completed` prevalecem sobre a descrição do cenário. Antes de aprovar a migração inteira, concluir as partes restantes de cada linha, fornecer um ambiente de Auth/e-mail isolado, reconciliar identidades/histórico/saldos e confirmar links externos, dispositivos físicos e publicação. Nenhuma diferença funcional foi declarada aceita por conta própria.
