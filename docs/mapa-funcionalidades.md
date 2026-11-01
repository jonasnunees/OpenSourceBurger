> Atualização: resgate implementado no checkout autenticado (um prêmio por pedido),
> com desconto de pontos, snapshot no pedido e devolução no cancelamento.
> Consulte `docs/banco-de-dados.md` e a migração `008-loyalty-redemption.sql`.
> As referências abaixo a resgate indisponível descrevem a etapa anterior da migração.

# Inventário para a migração

Rodada posterior: [auditoria de 01/11/2026](auditoria-2026-11-01.md).
Avaliações de pedidos concluídos agora têm interface no histórico, persistência
pela API autenticada e teste de envio/recarga com banco descartável. Os estados
descritos abaixo são históricos quando divergem dessa rodada.

## Estado atual da auditoria — 12/10/2026

A comparação das **27 entradas**, com diferenças de aparência, conteúdo,
navegação, dados e regras, está em [Auditoria da migração](auditoria-migracao.md).
Esse documento é a referência atual de cobertura e conclusão por tela:
contém evidências E1–E4, inventário T01–T27 e critérios verificáveis pendentes.
Nenhuma tela foi declarada equivalente. As seções abaixo preservam o baseline
do legado e registros históricos das etapas; não representam integralmente o
estado React atual.

O App já inclui autenticação, endereços da conta, checkout e confirmação por
APIs Neon. Personalização está em modal, endereço de entrega na modalidade
e cupom no checkout. Meus Dados tem edição própria; Fidelidade tem consulta real
de saldo, sem resgate. Termos e Privacidade têm páginas React próprias, com conteúdo
integral preservado do legado. Avaliação continua sem interface. A restauração da conta e suas
limitações estão em [Paridade da conta](paridade-conta.md).

Localização: migração visual completa em `src/pages/location/LocationPage.tsx`,
com título único na barra, endereço centralizado, CTA com ícone de navegação e
mapa de ponta a ponta preenchendo a altura restante. Telas baixas permitem
rolagem para manter mapa e ações acessíveis. Loading/erro/retry não removem o mapa
nem a rota. Validação específica em `scripts/location-browser-test.mjs` e
[registro de localização](validacao-localizacao-legal.md).

Localização, entrega e documentos legais (12/10/2026): mapa incorporado e rota
preservam os URLs cartográficos do legado. Cidade selecionável, bairros em ordem
pt-BR e taxas vindas de `/api/store`; busca por bairro mantém acentos, ignora caixa
e remove espaços nas extremidades. Termos/Privacidade incluem as nove seções de
cada documento, datas, listas, destaques, retorno ao cadastro e links cruzados.
Consentimento abre os documentos React em nova aba para preservar o formulário;
menu inclui ambos. Evidências e limites em
[Validação de localização, entrega e documentos legais](validacao-localizacao-legal.md).

Personalização React (12/10/2026): abas por grupo, ingredientes fixos, observações
rápidas/livres, adicionais e Leve Também recuperados. Metadados de apresentação
são extraídos pelo `extract-seed.ts`; preços, disponibilidade e limites continuam
no catálogo atual. Confirmação retorna ao carrinho; edição substitui apenas a
variante escolhida. Acompanhamentos têm quantidades independentes e gravação
atômica com o item principal, corrigindo P01 sem duplicar o preço do legado.
Os três gelados e todos os lanches do seed são cobertos por testes de regras.

Os contratos Supabase abaixo são do legado; o schema novo está versionado
em `database/`. Não confundir seed de catálogo com migração de clientes/pedidos.

Baseline: 06/10/2026. Levantamento estático do código versionado. Este documento é a lista de preservação da etapa 2; caixas desmarcadas são verificações da futura migração, não funcionalidades ausentes. Não foram consultados dados de clientes, executadas gravações no backend nem realizados testes de compra em produção.

## 1. Páginas e comportamentos

As rotas abaixo são arquivos existentes. Exceto `/index.html` e `/base.html`, ficam em `/src/pages/`. A evidência de cada linha é o HTML indicado e o script em `src/scripts/` com o nome informado. Todas as páginas legadas compartilham configurações e componentes de navegação de `common.js` quando presentes no HTML.

| Página                          | Comportamento a preservar                                                                                                                                                                                                          | Evidência principal                              |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `/index.html`                   | Home, telefone, endereço/rota, tempos estimados, horário do dia e aviso de loja fechada; acesso às demais telas                                                                                                                    | `home.js`                                        |
| `/base.html`                    | Demonstração React: Button, Input, Card, modal com Escape, estados desabilitado/carregando; sem pedidos ou backend                                                                                                                 | `src/app/App.tsx`, `src/components/ui/`          |
| `cardapio.html`                 | Categorias, subcategorias em accordions, busca global, quantidades, badges e barra de fechar pedido                                                                                                                                | `cardapio.js`                                    |
| `personalizar.html?id=…`        | Busca produto por ID; gelados: tamanho/opcionais/coberturas/sorvete; lanches: ingredientes/observações/adicionais/Leve Também; salva e volta ao carrinho; ID ausente/desconhecido volta ao cardápio                                | `personalizar.js`                                |
| `promocoes.html`                | Cards estáticos adicionam produto `promo_<id>` ao carrinho; toast e revelação no scroll                                                                                                                                            | `promocoes.js`, atributos `data-promo-*` no HTML |
| `meu-carrinho.html`             | Itens, personalização, +/- quantidades, subtotais, cupom, estado vazio, horários/tempos; loja fechada bloqueia botão de finalizar                                                                                                  | `meu-carrinho.js`                                |
| `login.html`                    | E-mail/senha, validação, mostrar senha, estado de envio e erros; retorno `redirect`; usuário logado pula login; visitante aparece no acesso direto ou nos destinos de checkout; `senha=redefinida` exibe sucesso                   | `login.js`, `auth.js`                            |
| `cadastro.html`                 | Cinco etapas: dados pessoais, contato, endereço, credenciais e consentimentos; máscaras, ViaCEP, força/confirmação de senha; cria conta e endereço principal; retorna ao login                                                     | `cadastro.js`                                    |
| `recuperar-senha.html`          | Valida e-mail, solicita recuperação com URL para redefinição, mostra feedback                                                                                                                                                      | `recuperar-senha.js`                             |
| `redefinir-senha.html`          | Processa sessão de recuperação, valida nova senha/confirmação, atualiza senha, encerra sessão e retorna ao login                                                                                                                   | `redefinir-senha.js`                             |
| `pedido-visitante.html`         | Nome/telefone obrigatórios, máscaras e feedback; salva visitante na aba e avança; transporta parâmetro `redirect`                                                                                                                  | `pedido-visitante.js`                            |
| `escolher-modalidade.html`      | Seleção obrigatória de entrega, retirada ou consumo no local; habilita avanço; mostra estimativas e salva modalidade; `redirect` pode substituir destino padrão                                                                    | `escolher-modalidade.js`                         |
| `endereco-de-entrega.html`      | Endereço manual com cidade/bairros configurados; clientes podem selecionar endereços salvos; bairro não atendido é rejeitado; guarda endereço e taxa para checkout                                                                 | `endereco-entrega.js`                            |
| `finalizar-pedido.html`         | Retirada/local: exige cliente/modalidade, carrinho vazio volta ao carrinho; resumo com desconto, observações até 300 caracteres, pagamento no estabelecimento; grava pedido e confirma                                             | `finalizar-pedido.js`                            |
| `finalizar-pedido-entrega.html` | Endereço/resumo/taxa; dinheiro, Pix, crédito ou débito no entregador; cartão exige bandeira; valida sessão e carrinho no envio; observações até 300 caracteres; modal de cadastro ou navegação para novo endereço conforme cliente | `finalizar-pedido-entrega.js`                    |
| `pedido-confirmado.html`        | Lê confirmação da aba, mostra código/cliente/resumo, gera mensagem e link WhatsApp; estado vazio sem confirmação; não consulta status do pedido no servidor                                                                        | `pedido-confirmado.js`                           |
| `minha-conta.html`              | Área protegida, nome do cliente lido pela API, links para dados/endereços/pedidos/cupons/pontos e logout                                                                                                                           | `minha-conta.js`, `/api/account`                 |
| `meus-dados.html`               | Área protegida; lê perfil pela API e e-mail da sessão; edita nome, telefone e preferência de marketing; salva e atualiza nome no espelho da sessão                                                                                 | `meus-dados.js`, `/api/account`                  |
| `enderecos.html`                | Área protegida; lista endereços do cliente, principal primeiro, vazio/carregamento/erro, links de cadastro/edição                                                                                                                  | `enderecos.js`                                   |
| `editar-endereco.html`          | Área protegida; cria ou edita por `id`, ViaCEP, validação, principal e exclusão com confirmação; `checkout=1` adapta retorno e seleção para entrega                                                                                | `editar-endereco.js`                             |
| `meus-pedidos.html`             | Área protegida; histórico decrescente, páginas de 10 e carregar mais, status, detalhes dos itens/totais, avaliação existente e link para avaliar                                                                                   | `meus-pedidos.js`                                |
| `meus-cupons.html`              | Área protegida; normaliza código, valida via RPC, salva desconto na aba e abre carrinho; inválido/erro/carregando                                                                                                                  | `meus-cupons.js`                                 |
| `programa-fidelidade.html`      | Abas de prêmios/regulamento/pontos, busca de prêmios, saldo derivado dos pedidos concluídos e prêmios alcançáveis; convite para login; `tab=meus-pontos` abre área de pontos                                                       | `programa-fidelidade.js`                         |
| `localizacao.html`              | Endereço e botão de rota via configuração; mapa incorporado no HTML                                                                                                                                                                | `localizacao.js`                                 |
| `area-de-entrega.html`          | Cidade, bairros e respectivas taxas; busca e estado sem resultados                                                                                                                                                                 | `area-de-entrega.js`                             |
| `termos-de-uso.html`            | Conteúdo legal estático e navegação                                                                                                                                                                                                | próprio HTML                                     |
| `politica-de-privacidade.html`  | Conteúdo legal estático e navegação                                                                                                                                                                                                | próprio HTML                                     |

Total: 27 páginas existentes (25 em `src/pages/`, home e demonstração). `avaliar-pedido.html` é referenciada, mas não existe.

## 2. Fluxos e dependências compartilhadas

Fluxo principal: cardápio/promoções → carrinho → login com `redirect=escolher-modalidade.html` → login ou visitante → modalidade → endereço, se entrega → checkout correspondente → gravação → confirmação → abertura opcional do WhatsApp. Cliente logado é encaminhado pelo login para o destino de retorno.

`config.js` declara `CONFIG` e o proxy lazy `SupabaseClient`. O SDK local `libs/supabase.js` deve vir antes das chamadas; auth e scripts de página dependem dessas globais. `common.js` oferece `UI`, `Cart` e `Store`; `validators.js` e `formatters.js` oferecem helpers. Cardápio e personalização compartilham `CARDAPIO` e `PRODUTO_MAP`, sem consulta de produtos ao servidor.

Preservar navegação mobile com overlay/Escape e retorno de foco, bloqueio de scroll, tabs com setas/ARIA, modal de horários, links WhatsApp, badges e barra de pedido, mensagens de erro/estados vazios/carregando, rótulos e foco dos formulários. Fontes Google Fonts, Lucide por `unpkg.com/lucide@latest`, mapa Google e ViaCEP são dependências externas. O link WhatsApp abre uma mensagem preparada; o código não envia mensagem automaticamente.

Configuração compartilhada (`config.js`): chave do carrinho, TTL de 4 horas, chave do cupom, contato e mensagem WhatsApp, endereço/mapa, cidade São Pedro da Aldeia/RJ, tempos de entrega 30 min e retirada/local 20 min, horários de domingo a sábado atualmente 00:01–23:59, bairros/taxas e URL/chave pública do Supabase. Não replicar chave ou contato comercial em fixtures de clientes.

`Store.isOpen()` usa dia/hora do navegador, limites inclusivos e suporta intervalo atravessando meia-noite. A configuração atual quase contínua deve ser revisada como configuração operacional, sem inventar horários novos durante a migração.

## 3. Consultas e gravações no backend

Contrato observado nos consumidores; schema SQL, políticas RLS, triggers e implementação da RPC não constam no repositório. Filtros no frontend não comprovam autorização no servidor.

| Serviço/recurso           | Operações e contrato observado                                                                                                                                                                         | Consumidores                                                               |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| Supabase Auth             | `signInWithPassword`, `signOut`, `getSession`; espelho com id/name/email                                                                                                                               | `auth.js`, `login.js`, área da conta                                       |
| Supabase Auth cadastro    | `signUp` com e-mail/senha e metadata nome/nascimento/telefone/marketing; comentário pressupõe trigger `handle_new_user` criando perfil                                                                 | `cadastro.js`                                                              |
| Supabase Auth recuperação | `resetPasswordForEmail` com `redirectTo`; `setSession` e `updateUser({password})`, logout                                                                                                              | scripts de recuperação/redefinição                                         |
| `profiles`                | GET e atualização de nome/telefone/marketing do usuário autenticado via `/api/account`; nascimento e consentimento não são alterados                                                                   | `/api/account`, `meus-dados.js`                                            |
| `enderecos`               | INSERT no cadastro; SELECT por `user_id`, principal primeiro; edição lê por id + proprietário; UPDATE/DELETE por proprietário; contagem para primeiro endereço; desmarca principais em UPDATE separado | `cadastro.js`, `enderecos.js`, `endereco-entrega.js`, `editar-endereco.js` |
| `pedidos`                 | INSERT para cadastrado: user_id, codigo, status pendente, modalidade, endereco, pagamento, bandeira, observacoes, itens, subtotal, taxa_entrega, desconto, total, cupom_codigo, origem site            | ambos os checkouts                                                         |
| `pedidos_visitantes`      | INSERT: codigo, cliente_nome, cliente_telefone e dados financeiros/logísticos do pedido; sem user_id e sem status explicitamente enviado                                                               | ambos os checkouts                                                         |
| `pedidos` + `avaliacoes`  | SELECT id/numero/status/total/criado_em/itens/subtotal/taxa_entrega/desconto e relação `avaliacoes(nota)`; filtra user_id, ordem decrescente, range de 11 para exibir 10                               | `meus-pedidos.js`                                                          |
| `pedidos` para pontos     | SELECT itens por user_id e status em finalizado/concluido/concluído; soma no navegador                                                                                                                 | `programa-fidelidade.js`                                                   |
| RPC `validate_coupon`     | Parâmetros `p_code`, `p_order_total` (subtotal do carrinho); resposta aceita objeto ou primeiro elemento do array: valid/message/coupon_id/code/discount_type/discount_value/max_discount_value        | `meus-cupons.js`                                                           |
| ViaCEP                    | GET por CEP com 8 dígitos; preenchimento de rua/bairro/cidade/UF; tratamento de erro/CEP não encontrado                                                                                                | `cadastro.js`, `editar-endereco.js`                                        |

Nos endereços, preservar id/user_id/titulo/cep/rua/numero/complemento/bairro/cidade/uf/principal e ordenação por created_at quando aplicada. Checkout usa `endereco` para rua, `taxa` para entrega e cidade formatada.

Pontos a confirmar em ambiente de teste: criação do perfil e defaults (numero/criado_em/status), confirmação de e-mail e permissões do endereço após signup; isolamento de registros por cliente; regras de validade/limites/uso dos cupons; validação financeira do pedido, unicidade do código e política para visitantes. Não há realtime, consulta de estoque, gateway de pagamento ou registro de resgate de pontos nos scripts da aplicação.

## 4. Armazenamento no navegador

| Local/chave                            | Estrutura e duração                                                                                                                                                  | Limpeza/efeitos                                                                                        |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| localStorage `osb_cart`                | `{expiresAt, items: {[produtoId]: {nome,preco,qty,categoriaId,categoriaNome,descPersonalizacao?}}}`; preço textual BRL; TTL renovado a cada save                     | Expirado volta vazio e limpa; remove item com qty zero; confirmação limpa carrinho; logout não o limpa |
| sessionStorage `osb_session`           | `{id,name,email}` espelho do SDK Auth; por aba                                                                                                                       | Login/restauração atualizam; logout/restauração sem sessão/redefinição limpam                          |
| sessionStorage `osb_guest`             | `{nome,telefone}`                                                                                                                                                    | Confirmar pedido limpa                                                                                 |
| sessionStorage `osb_modalidade`        | `{valor,label,destino}`                                                                                                                                              | Confirmar pedido limpa                                                                                 |
| sessionStorage `osb_endereco`          | Rua em `endereco`, numero, complemento, bairro, cidade, taxa; seleção salva pode incluir id                                                                          | Entrega confirmada limpa; retirada/local não limpa essa chave                                          |
| sessionStorage `osb_applied_coupon`    | `{id,code,discountType,discountValue,maxDiscountValue,appliedAt}`                                                                                                    | Logout, sessão ausente e confirmação limpam; carrinho também remove cópia antiga em localStorage       |
| sessionStorage `osb_pedido_confirmado` | Código, cliente, modalidade, pagamento/bandeira, endereço, itens e itensResumo, subtotal/taxa/desconto/total/cupom/criadoEm; mensagem WhatsApp pode ser acrescentada | Mantido na aba após confirmação; sem TTL próprio                                                       |
| Armazenamento do SDK Auth              | Sessão/tokens gerenciados pelo SDK, separados do espelho da aplicação                                                                                                | Conferir configuração do SDK ao migrar; não exportar tokens para fixtures                              |

## 5. Regras de negócio observadas

### Produtos e carrinho

- Catálogo hardcoded em `cardapio.js`: preservar IDs, hierarquia, nomes, preços, descrições e flags/arrays de personalização. Promoções vêm do HTML, prêmios de `programa-fidelidade.js`; são fontes diferentes.
- Cart agrega por ID de produto, sem variantes independentes do mesmo produto; adicionar incrementa 1, remover decrementa 1. Personalizar substitui o produto inteiro preservando quantidade, mínimo 1, e sua descrição.
- Gelados exigem tamanho; tamanhos atuais 200/300/400/500/700 ml e 1 L custam 6/10/12/15/18/23 reais. Até 3 opcionais; Açaí Puro é exclusivo. Até 2 coberturas; Sem Cobertura é exclusiva. Açaí com sorvete permite 1 sabor, Só Sorvete até 2.
- Lanches: ingredientes fixos apenas informativos, remoção por observação; adicionais pagos; observações rápidas + texto livre até 300 caracteres; Leve Também adiciona itens com quantidades independentes.
- Totais multiplicam preço unitário por qty; preço textual é convertido em vários scripts. O parser de checkout/carrinho procura primeiro número com duas casas; ver limitação de milhares abaixo.

### Pedidos, entrega e pagamento

- Modalidades `entrega`, `retirada`, `local`. Cliente pode ser autenticado ou visitante. Nome de visitante e telefone são obrigatórios; cadastro exige nome/sobrenome, nascimento não futuro/idade mínima 5, telefone 10–11 dígitos, CEP 8, endereço completo, e-mail, senha forte e aceite de termos.
- Senha do cadastro: mínimo 8, maiúscula, minúscula, número e caractere em `!@#$%^&*`; confirmação igual. O helper genérico de senha tem mínimo padrão 6; conferir requisito de cada tela, sem uniformizar silenciosamente. Marketing é escolha separada do aceite dos termos.
- Perfil permite alterar nome, telefone opcional validado se preenchido e marketing; e-mail vem da sessão. Signup normaliza e-mail para minúsculas. Falha ao inserir endereço não desfaz conta criada: apenas registra aviso e continua ao login.
- Entrega exige bairro atendido, rua e número; complemento opcional. Endereço salvo é convertido para checkout e sua taxa vem da lista configurada, com comparação normalizada do bairro.
- Taxas em reais: Baleia 3; Base Aero Naval 10; Boqueirão 3; Camerum 4; Centro 5; Estação 10; Fluminense 10; Mossoró 4; Nova São Pedro 5; Poço Fundo 3; Ponta da Areia 3; Porto da Aldeia 4; Praia do Sudoeste 3; São José 10.
- Entrega: `total = max(subtotal + taxa - desconto, 0)`; retirada/local sem taxa. Desconto incide nos produtos, sem reduzir taxa. Pagamentos são presenciais: dinheiro/Pix/crédito/débito com entregador ou pagar no estabelecimento. Bandeiras: Visa, Mastercard, Elo, Hipercard, Amex e Cabal; obrigatória para cartão.
- Pedido tem código gerado no cliente `OSB-<data UTC AAMMDD>-<4 caracteres aleatórios>`, itens e valores calculados no navegador; observações até 300. Sucesso grava confirmação, limpa fluxo/carrinho/cupom e navega; erro informa e reabilita botão, preservando dados para tentar novamente.
- Não há pedido mínimo explícito nos checkouts. Bloqueio de loja fechada fica no carrinho; não há segunda validação de horário no envio.

### Cupons

- Só clientes logados acessam a aplicação de cupom. Trim, maiúsculas e remoção de espaços antes da RPC. Um cupom salvo por aba; nova aplicação substitui anterior.
- `fixed`: menor entre valor e subtotal. `percent`: percentual limitado a 100%, teto positivo opcional e limite do subtotal. Total nunca abaixo de zero.
- RPC valida no momento da aplicação; frontend não revalida após mudança de carrinho ou antes de enviar. Validade, mínimo, elegibilidade e consumo de cupom dependem de backend não versionado.

### Fidelidade

- Regulamento exibido: sanduíches 2 pontos/R$; doces artesanais e brindes 0; outras categorias listadas 1. Cálculo usa `categoriaNome` por substring, arredonda para baixo por item e soma preço × quantidade (ou subtotal do item).
- Só pedidos `finalizado`, `concluido`, `concluído` de cliente autenticado entram. Não desconta cupom nem adiciona entrega à base de pontos. Prêmios e requisitos são o array `PREMIOS` (50 a 2500 pontos); elegível se pontos do prêmio <= saldo.
- A tela lista prêmios alcançáveis; não implementa resgate, débito de pontos, expiração ou extrato de transações. Não transformar essa lista em promessa de resgate funcional.

## 6. Problemas anteriores à migração

Evidência estática: consequências abaixo são derivadas do código, sem execução de pedidos reais. Correções devem ter escopo próprio; não preservar um defeito como regra de negócio.

| ID  | Problema e reprodução/verificação                                                                                                                                                                                                                            | Fonte                                                            |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| P01 | Leve Também soma no preço do lanche em `calcularTotal()` e depois vira item separado em `confirmarPedido()`. Lanche 20 + bebida 6 resulta 26 + 6 = 32; pretendido 26. Quantidade >1 amplia efeito                                                            | `personalizar.js`                                                |
| P02 | Categoria do catálogo usa Artesanais/Tradicionais etc.; multiplicador só reconhece sanduíche/sanduiche. Lanche dessas categorias pontua 1 em vez dos 2 do regulamento. “Doces Artesanais” também não contém substring singular “doce artesanal”, caindo em 1 | `cardapio.js`, `programa-fidelidade.js:obterMultiplicadorPontos` |
| P03 | Pedido finalizado sem nota aponta para `avaliar-pedido.html?id=…`, arquivo ausente; variante concluido não recebe mesmo link                                                                                                                                 | `meus-pedidos.js:htmlAvaliacao`                                  |
| P04 | Guarda síncrona lê espelho antes de `restoreSession()` assíncrona terminar; nova aba pode mandar ao login mesmo com sessão do SDK. Nome editado no perfil pode voltar ao metadata antigo ao restaurar                                                        | `auth.js`, `meus-dados.js`                                       |
| P05 | Se osb_guest antigo coexistir com usuário, `cliente = guest ?? usuario`, mas tipoCliente depende de usuario. INSERT de cadastrado tenta user_id do visitante (ausente)                                                                                       | ambos os checkouts                                               |
| P06 | Cupom não é revalidado no checkout após alterar subtotal; horário também só bloqueia a entrada pelo carrinho. Investigar validação do servidor antes de concluir impacto em produção                                                                         | `meus-cupons.js`, ambos os checkouts                             |
| P07 | Parser `/[\d]+[,.][\d]{2}/` interpreta `R$ 1.234,56` como 1,23; fidelidade/histórico usam parser diferente                                                                                                                                                   | `meu-carrinho.js`, ambos os checkouts                            |
| P08 | Trocar endereço principal envolve UPDATEs separados; falha intermediária pode deixar nenhum principal. Conta criada pode ficar sem endereço quando INSERT falha                                                                                              | `editar-endereco.js`, `cadastro.js`                              |
| P09 | `isSafeRedirectUrl`/`isSafeUrl` só rejeitam prefixos http e //; não validam origem/protocolo por URL. Conferir esquemas alternativos antes de migrar retornos                                                                                                | `auth.js`, `escolher-modalidade.js`                              |
| P10 | Comentários TODO dizem login/checkout simulados, mas implementação usa Auth/INSERT reais; usar código executável como evidência                                                                                                                              | `login.js`, `finalizar-pedido.js`                                |
| P11 | Build atual inclui apenas base.html; publicação de dist não entrega home/páginas de compra                                                                                                                                                                   | `vite.config.ts`, `README.md`                                    |

Não é possível confirmar políticas RLS, trigger de perfil, consistência dos totais no servidor, limites da RPC ou status/defaults sem ambiente de teste. Essas lacunas não são regressões comprovadas.

## 7. Dados de desenvolvimento separados

`docs/fixtures/desenvolvimento.json` contém apenas dados sintéticos para mocks locais, sem usuários, pedidos, tokens, chaves ou contatos copiados de produção. E-mails usam domínio reservado `.invalid`, telefone é placeholder não discável e endereço é fictício. Bairro/cidade são dados públicos de configuração. Não enviar estes exemplos ao backend ou WhatsApp.

Fixtures não são importadas pelo app. Para mockar o carrinho, calcular expiresAt em relação ao relógio do teste; timestamps fixos servem a cenários determinísticos. Para testes de integração, criar contas específicas num ambiente isolado e manter credenciais fora do repositório.

## 8. Lista verificável de preservação

Executar cada cenário no legado e na versão migrada usando mocks/ambiente de teste; registrar resultado, rota, captura e request/payload sem dados pessoais. Para P01–P11, registrar comportamento anterior e correção separadamente.

- [ ] M01: todas as 27 páginas da tabela têm destino equivalente; links, voltar e parâmetros id/redirect/checkout/tab/senha continuam úteis; não criar avaliação fictícia.
- [ ] M02: navegar categorias/subcategorias e buscar com/sem resultados; comparar IDs, nomes, preços e opções de todos os produtos com CARDAPIO e promoções do HTML.
- [ ] M03: adicionar/remover até zero; badge e barra refletem quantidade; recarregar mantém carrinho; relógio > expiresAt esvazia; cada save renova 4 h.
- [ ] M04: gelado sem tamanho não confirma; quarto opcional e terceira cobertura rejeitados; opções exclusivas desmarcam outras; sabores respeitam limites; personalização preserva qty e detalhes.
- [ ] M05: adicionais alteram preço; observações limitam 300; Leve Também vira item independente com cobrança única após correção de P01.
- [ ] M06: relógio de loja aberta/fechada e intervalo noturno; home mostra aviso, carrinho bloqueia quando fechado; horários e tempos vêm da configuração.
- [ ] M07: login válido/inválido, sessão restaurada, logout, acesso protegido e retorno ao checkout; visitante disponível só nos contextos previstos; simular nova aba para P04.
- [ ] M08: cadastro atravessa cinco etapas, valida dados/senha/termos, ViaCEP sucesso/inexistente/erro, signup erro/sucesso/endereço falho; recuperação e redefinição com link válido/inválido.
- [ ] M09: perfil lê/salva e mostra erros; nome e marketing atualizam; telefone vazio permitido; logout limpa sessão/cupom.
- [ ] M10: endereços vazio/lista/principal, criar/editar/excluir, isolamento de cliente e retorno checkout; simular falha entre operações de principal.
- [ ] M11: visitante e cadastrado × entrega/retirada/local (seis combinações); sessão ausente e carrinho vazio; confirmar tabela/payload corretos e prevenir P05.
- [ ] M12: bairro atendido calcula taxa; não atendido rejeita; endereço manual/salvo; crédito/débito exigem bandeira, Pix/dinheiro a limpam; sem pagamento não envia.
- [ ] M13: subtotal 40, taxa 3, cupom 10% → desconto 4, total entrega 39 e retirada/local 36; fixo 50 limita a 40 (entrega total 3); percentual 50% com teto 5 dá desconto 5.
- [ ] M14: cupom normalizado/válido/inválido/erro e nova aplicação substitui anterior; alteração de subtotal e logout têm comportamento documentado.
- [ ] M15: pedido em envio desabilita botão; falha preserva dados; sucesso grava uma vez, limpa fluxo e abre confirmação; WhatsApp codifica itens/endereço/totais; sem confirmação mostra vazio.
- [ ] M16: histórico com zero/10/11 pedidos, carregar mais, ordem decrescente, detalhes, notas/status e falha de backend; nenhuma exposição de outro cliente.
- [ ] M17: pontos excluem pedidos pendentes, incluem três status concluídos; arredondamento por item; categorias 0/1/2 e prêmios limítrofes; preservar regulamento e corrigir P02 explicitamente.
- [ ] M18: menu/Escape/tabs/setas, foco, labels/erros/loading/empty e layout mobile; mapas, área/taxas e textos legais presentes; publicação inclui as rotas migradas.

Etapa 2 concluída como inventário estático e lista verificável. Aprovação funcional da migração exige executar M01–M18 e confirmar os contratos de servidor pendentes; não foi declarada equivalência runtime neste levantamento.

## Migração React — carrinho (etapa 13)

Registro histórico; para cupom/checkout e lacunas atuais, ver T06/T14/T22 da auditoria.

Implementada em `base.html#/carrinho`, com itens, escolhas e preços discriminados,
quantidade, observações, edição das personalizações e remoção por identidade.
O estado vazio oferece retorno ao cardápio. Os valores usam centavos e refletem
as alterações persistidas; falhas de gravação preservam o carrinho anterior.
A edição das escolhas aplica as opções e os preços atuais do catálogo.

O avanço aponta para `#/pedido-visitante` e depois para `#/modalidade`;
a escolha de entrega, retirada ou consumo no local está disponível na base React.
O carrinho React não é encaminhado ao checkout legado, que usa outro contrato.
Cupons, horários e checkout continuam nas etapas próprias da migração.

Validação: lint, formatação, tipos, build e 23 testes automatizados aprovados,
incluindo substituição de personalizações, isolamento entre itens e falha de persistência.

## Migração React — entrega e retirada (etapa 14)

Registro histórico. A afirmação abaixo sobre ausência de autenticação e envio
não se aplica ao código de 12/10/2026: `AuthProvider` fornece token a
`ModalityPage` e `CheckoutPage` envia pedidos. Ver T12–T16 da auditoria.

`base.html#/modalidade` permite entrega, retirada e consumo no local, respeitando
as modalidades habilitadas, loja aberta e aceitação de pedidos. O endereço manual
exige CEP, rua, número e área atendida (bairro, cidade e UF); complemento é opcional.
Taxas vêm da configuração atual em centavos e são recalculadas ao trocar modalidade
ou área. Retirada/local preservam o endereço da loja, prazo de preparo, pagamento
no estabelecimento e taxa zero. A escolha confirmada fica salva na aba em um
contrato React separado, sem taxa persistida.

A seleção de endereços da conta está implementada via `/api/addresses` quando
`ModalityPage` recebe um token de sessão em memória. O App ainda não tem integração
React de autenticação, portanto esse caminho não está acessível na aplicação até
a migração de login. O formulário manual está disponível para visitantes.
A confirmação encerra esta etapa; pagamento e envio de pedido continuam pendentes,
sem encaminhar o carrinho React ao checkout legado.

Validação automatizada cobre endereço incompleto, bairro/cidade/UF fora da área,
loja fechada, modalidade desabilitada e troca entrega/retirada/local com totais.

### Pedido como visitante — identificação migrada

Registro histórico; envio e pagamento hoje existem em `CheckoutPage`. Ver T11/T14/T15.

`base.html#/pedido-visitante` recebe o avanço do carrinho e permite prosseguir
para `#/modalidade` sem criar conta. Nome (mínimo de três caracteres após trim)
e telefone com DDD (10 ou 11 dígitos) são obrigatórios, com máscara, erros por
campo e foco no primeiro campo inválido. Rascunhos são preservados em
sessionStorage (`osb-react-guest-v1`) a cada edição, inclusive antes do avanço;
voltar, navegar e recarregar a aba recuperam os dados. Falhas de armazenamento
exibem feedback e impedem o avanço. A modalidade exibe a identificação válida
e permite editá-la. O envio e pagamento do pedido continuam na etapa seguinte
da migração. As páginas legadas permanecem disponíveis nos caminhos originais.

Verificação automatizada: validação, máscara, normalização, recuperação de
rascunho e tratamento de armazenamento corrompido ou indisponível.

## Restauração do percurso de compra React — 2026-10-12

Registro atual: a entrega volta a ter uma tela própria de endereço, em
`base.html#/endereco-de-entrega`. O percurso é carrinho → login ou identificação
como visitante → modalidade → endereço (entrega) → checkout → confirmação.
Retirada e consumo no local seguem diretamente da modalidade ao checkout.
Este registro substitui as descrições históricas de endereço dentro da modalidade.

| Aspecto do legado                          | Restauração e contrato atual                                                                                                                                                                             |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Coluna estreita, campos e ações para toque | Telas de até 480 px (carrinho até 600 px), sem coluna específica para computadores; formulários e conteúdo continuam roláveis em paisagem.                                                               |
| Escolha de modalidade e Avançar            | Cards com rádio, tempo médio e taxa a calcular; endereço tem rota própria e retorno à modalidade.                                                                                                        |
| Endereço salvo ou manual                   | Cards de endereços da conta, indicação de padrão e área não atendida, formulário manual e ponto de referência; CEP e área continuam obrigatórios conforme validação atual.                               |
| Identificação do visitante                 | Nome e telefone persistidos, Avançar, aviso de fidelidade e acesso ao cadastro.                                                                                                                          |
| Checkout                                   | Observações → modalidade/endereço → pagamento → resumo → Finalizar pedido. Itens podem ser consultados em um resumo expansível.                                                                          |
| Pagamento e bandeiras                      | Entrega: dinheiro, Pix, crédito ou débito com o entregador; seis bandeiras, incluindo American Express (contrato Amex). Retirada/local: pagar no estabelecimento. Troco opcional mantém validação atual. |
| Desconto e taxa                            | Cupom para cliente autenticado; taxa vem da área atual e desaparece na retirada/local. Desconto aparece quando aplicado. Servidor recalcula e valida tudo em centavos.                                   |
| Loja fechada                               | Carrinho bloqueia avanço com modal acessível e acesso aos horários; modalidade e checkout também bloqueiam novo envio. Recuperação de pedido já enviado continua possível, sujeita ao servidor.          |
| Confirmação                                | Indicador de sucesso, código, resumo financeiro e de recebimento, contato com a loja e Fazer outro pedido; registro não é comprovante de pagamento.                                                      |
| Voltar/recarregar/erro                     | Rascunhos de identificação, endereço incompleto e checkout persistem na aba; erro definitivo permite correção. Resposta perdida e sessão expirada conservam payload e chave para nova tentativa.         |

Backend e migrações não foram alterados. A chave idempotente e as validações
financeiras existentes permanecem responsáveis pela integridade do pedido.
A recuperação usa o payload original, mesmo se o carrinho ou a modalidade mudarem;
itens divergentes no carrinho atual não são removidos após essa confirmação.

Validação: testes de serviços e integração com banco isolado, lint, formatação,
tipos e build. Navegador com APIs simuladas para recarga, rascunhos, resposta perdida,
confirmação, modal de loja fechada e larguras 360/390/768/1024 px, incluindo
paisagem com altura de 360/390 px. Não equivale a pedido em produção nem a teste
com teclado virtual de aparelho físico.

Cadastro e gerenciamento de endereços mantêm `checkout=1` para retornar à etapa de
entrega. Login e criação de conta preservam o destino modalidade. A confirmação
foi conferida nas mesmas oito combinações de viewport; 48 testes automatizados passaram.

### Paridade React de autenticação

As quatro telas de autenticação foram comparadas e restauradas. O cadastro React
usa cinco etapas, máscaras, ViaCEP, validações e consentimentos, com Neon Auth e
serviços atuais de perfil/endereço. Consulte [a comparação e validação](paridade-autenticacao.md)
para cenários exercitados e limites da integração em ambiente de teste.

Promoções React (12/10/2026): `#/promocoes` preserva seis cards do legado,
ordem, imagens, textos e inclusão direta com toast. Produtos `promo_1` a `promo_6`
vêm da API atual e usam o carrinho do cardápio. Migração 007 aplica modalidades
permitidas no servidor; preços e disponibilidade são revalidados no checkout.
Ver [validação](validacao-promocoes-react.md).

## Migração de Meus Cupons — 12/10/2026

Tela React em `#/meus-cupons`, protegida por autenticação, com apresentação e
mensagens do legado, normalização de espaços/maiúsculas e retorno ao carrinho.
Menu mantém Meus Cupons entre Meus Pedidos e Minha Conta. O HTML legado permanece
durante a transição dos pontos de entrada.

A validação usa `/api/coupons` e `osb.coupon_discount` do backend atual, em centavos,
com validade, início, mínimo, uso global/por cliente e teto de desconto. Aplicar
substitui o cupom anterior; remover preserva pagamento, observações e endereço.
Carrinho e checkout revalidam ao entrar e quando o subtotal muda; respostas antigas
são descartadas e desconto não confirmado não entra no total. Erros preservam os
dados do cliente e o código salvo; logout/sessão ausente remove apenas o cupom.
O registro do pedido continua revalidando e consumindo o cupom na transação.

### Programa de Fidelidade — migração React

Migrado para `src/pages/account/LoyaltyPage.tsx`, na rota
`base.html#/programa-fidelidade`. O menu inclui Programa de Fidelidade depois de
Minha Conta, antes de Localização. A rota é pública; `?tab=meus-pontos` abre
diretamente os pontos, com convite para login e retorno à mesma aba.
O legado permanece para consumidores das URLs antigas durante a transição.

Prêmios e requisitos vêm de `/api/store` (`osb.rewards`), assim como as categorias
com `pointsPerReal`. Busca, estado vazio, abas acessíveis por setas/Home/End,
carregamento, falha e tentativa de consulta são implementados em React.
O saldo autenticado vem exclusivamente de `/api/loyalty`, sem somar pedidos no navegador.

Regra confirmada em `database/002-commerce.sql`, `osb.set_order_status`:
`sum(floor(line_total_cents * points_per_real / 100))`, creditada somente em
`completed` para clientes cadastrados. O multiplicador é registrado no item ao
criar o pedido; mudanças posteriores na categoria não alteram esses pontos.
Cupom não reduz a base, entrega não pontua e cancelamento estorna o crédito.
O saldo soma o ledger do cliente com isolamento por RLS. O seed atual usa 2 para
Artesanais/Tradicionais, 0 para Doces e 1 nas outras categorias, corrigindo P02
sem replicar a comparação por substring do legado. O regulamento exibe as
categorias reais do backend, inclusive Promoções; não apresenta a tabela antiga
como regra vigente. Não existe operação de resgate: os prêmios alcançáveis são
apenas informativos, sem botão, débito ou promessa de resgate funcional.

Validação: check/build; testes transacionais e de permissões; teste específico
`server/loyalty.test.ts` para 0/1/2, arredondamento, snapshot e estorno.
Interface verificada com API e sessão simuladas para visitante e cliente,
360×800, 390×844, 768×1024, 1024×768, 800×360 e 844×390; abas, busca,
link direto, saldos 0/49/50/2500, falha/repetição e fechamento do menu com Escape.
A validação simulada não representa login em conta real nem consulta ao banco remoto.
