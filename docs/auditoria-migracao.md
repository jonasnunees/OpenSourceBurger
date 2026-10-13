# Auditoria da migração OpenSourceBurger

Rodada posterior: [validação final local de 12/10/2026](validacao-final-migracao.md), com capturas de navegador, compras descartáveis, correções e evidências por tela. As caixas abaixo permanecem abertas quando a rodada não cobre o critério inteiro; consulte o registro posterior para distinguir cenários executados de pendências.

Data: 12/10/2026. Referência: commit `5fb56bb`, árvore limpa antes desta auditoria. Ponto de partida: [mapa de funcionalidades](mapa-funcionalidades.md). Escopo: 25 HTML em `src/pages/`, `index.html` e `base.html` (27 entradas), todas as páginas React registradas, componentes comerciais, serviços, APIs e SQL versionados.

## Método e limites da evidência

- **E1 — código:** HTML, scripts e CSS legados comparados com `src/app/App.tsx`, `routes.ts`, páginas/componentes React, serviços e handlers. Ausência de rota foi conferida tanto no registro quanto no despacho do App. Diferenças visuais abaixo são estruturais ou de CSS; não são comparação de pixels.
- **E2 — dados locais:** comparação somente em memória de `CARDAPIO` com `database/seed.json`, de atributos `data-promo-*` e de `PREMIOS`. Nenhum seed foi regenerado ou aplicado a banco remoto.
- **E3 — testes desta auditoria:** `npm test`, 44 testes aprovados, zero falhas, zero ignorados. Inclui serviços e handlers reais com PostgreSQL embarcado/PGlite; não automatiza cliques ou renderização React, nem autenticação hospedada.
- **E4 — evidência anterior:** [validação do pedido](validacao-pedido.md), de 07/10/2026, registra dois percursos no navegador com banco local. Não foi repetida aqui e não abrange todas as telas.

Não houve nesta auditoria captura comparativa de navegador, validação de responsividade renderizada, login remoto, recuperação por e-mail, consulta de clientes reais, pedido em produção ou verificação da publicação. Logo, **nenhuma tela recebe status de equivalência concluída**. Código presente, teste de serviço e rota acessível são evidências diferentes. Uma ausência de consumidor React não significa ausência da API.

O `base.html` já era a entrada React de demonstração no inventário inicial; não é uma 27ª tela comercial legada. `avaliar-pedido.html` é apenas referência quebrada do legado, não arquivo existente.

## Inventário completo por tela

Todos os caminhos React abaixo são fragmentos de `/base.html`. HTML sem prefixo está em `/src/pages/`. **Parcial** significa implementação identificada com diferenças ou verificações abertas; **agrupada** significa função deslocada para outra tela/componente; **só legado** significa falta de interface correspondente, ainda que haja API ou dados.

| ID / HTML de origem                 | Destino e estado                                       | Aparência e conteúdo                                                                                                                                                                                                                           | Navegação                                                                                                                                                     | Dados e regras / evidência React                                                                                                                                                                                                                           |
| ----------------------------------- | ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T01 `index.html`                    | `#/`, parcial                                          | Logo e CTA mantidos no código; título principal oculto, textos/ícones e aviso de fechamento mudaram. Não há o modal legado de loja fechada; há aviso textual e modal de horários.                                                              | Menu compartilhado perdeu promoções, cupons e fidelidade.                                                                                                     | `CONFIG` → `/api/store`; horário do servidor/fuso configurado, em vez do relógio do navegador. `HomePage`, `StoreInformation`.                                                                                                                             |
| T02 `base.html`                     | `#/componentes`, demonstração realocada                | Biblioteca ampliada de controles, estados e composição de produto; entrada agora abre home comercial.                                                                                                                                          | Biblioteca tem rota, mas não item no menu comercial.                                                                                                          | Dados demonstrativos, sem enviar pedidos na biblioteca. `ComponentLibraryPage`, `App`.                                                                                                                                                                     |
| T03 `cardapio.html`                 | `#/cardapio`, parcial                                  | Accordions/subcategorias e tabs sticky viraram seções/grid e botões de filtro; emojis viraram “Sem imagem”; controles +/- no produto viraram abertura de modal. Barra fixa de fechar pedido ausente; resumo editável aparece no topo.          | Busca global presente; todos os produtos abrem modal, inclusive simples. Acesso ao carrinho pelo cabeçalho.                                                   | Hardcoded → `/api/products`; filtro disponível padrão. API só retorna disponíveis (até 500), logo desmarcar filtro não recupera indisponíveis. `CatalogPage`, `CategorySection`, `ProductCard`, `CartSummary`, `readProducts`.                             |
| T04 `personalizar.html?id=…` | Modal `ProductCustomization`, apresentação recuperada | Abas com tamanho/opcionais/coberturas/sabores, ingredientes fixos, observações rápidas/livres, adicionais e Leve Também. Rodapé permanece acessível com conteúdo rolável. | Catálogo e carrinho abrem o modal; confirmar salva e retorna ao carrinho. Links antigos por ID permanecem no legado. | Limites/exclusividade e grupos obrigatórios preservados; edição mantém identidade e outras variantes. Acompanhamentos usam preço atual, quantidades independentes e gravação atômica, corrigindo P01. |
| T05 `promocoes.html`                | Só legado como tela; dados agrupados no catálogo       | Seis cards, títulos comerciais, descrições, imagens/decoração e revelação no scroll não foram migrados como página.                                                                                                                            | Sem rota/menu `#/promocoes`; produtos podem aparecer na categoria Promoções quando disponíveis na API.                                                        | Seed tem `promo_1`…`promo_6`, nome e preço, mas descrição vazia/imagem nula. Não confundir inclusão de produtos com migração dos cards. `extract-seed.ts`, `CatalogPage`.                                                                                  |
| T06 `meu-carrinho.html`             | `#/carrinho`, parcial                                  | Cards com preço base/opções e edição de texto; resumo em coluna desktop. Cupom, estimativas e modais de horários/fechamento do carrinho legado ausentes.                                                                                       | Avanço sempre “Continuar como visitante”, inclusive com sessão; não oferece login com retorno nesta tela.                                                     | Linhas independentes, limite 99, sem TTL de 4 h, armazenamento incompatível com legado. Loja fechada bloqueia modalidade/checkout/SQL, mas não o link do carrinho. `CartPage`, `cart-service`.                                                             |
| T07 `login.html`                    | `#/login`, parcial                                     | Formulário simplificado, feedback global; sem mostrar/ocultar senha e sem mensagem para `senha=redefinida`.                                                                                                                                    | `redirect` no fragmento aceito se começa por `/`; sem link visitante contextual. Usuário logado é redirecionado.                                              | Supabase Auth → Neon Auth; validação local exige 8 caracteres, diferente do helper legado mínimo 6. Compatibilidade de credenciais não comprovada. `LoginPage`, `auth-service`.                                                                            |
| T08 `cadastro.html`                 | `#/cadastro` + complemento em `#/minha-conta`, parcial | Cinco etapas viraram formulário de nome/e-mail/senha/confirmação; nascimento/telefone/consentimentos aparecem depois, se perfil ausente. Sem medidor de força, máscaras do cadastro, ViaCEP ou endereço nessa sequência.                       | Registro vai à conta se sessão existir; legado voltava ao login. Sem links aos documentos legais no complemento de perfil.                                    | Mínimo 8 sem exigência local de maiúscula/minúscula/número/especial. Conta Auth pode existir sem perfil; endereço passa a cadastro separado. Não assumir transação única. `RegisterPage`, `AccountPage`, `save_profile`.                                   |
| T09 `recuperar-senha.html`          | `#/recuperar-senha`, parcial                           | Painel ilustrado/sucesso do legado virou formulário e Feedback; limpa e-mail após solicitação.                                                                                                                                                 | Retorno ao login; `redirectTo` aponta a fragmento React.                                                                                                      | SDK Neon em vez de Supabase; resposta evita confirmar existência de conta. Entrega do e-mail/link real pendente. `RecoverPasswordPage`, `recoverPassword`.                                                                                                 |
| T10 `redefinir-senha.html`          | `#/redefinir-senha?token=…`, parcial                   | Sem medidor/toggle; ausência do token desabilita botão, sem painel legado de link inválido.                                                                                                                                                    | Retorno temporizado para login com `senha=redefinida`, que não é exibido pelo login.                                                                          | Token do Neon no fragmento não é sessão/tokens Supabase legados; apenas mínimo 8 e confirmação. Não há logout explícito após reset; Provider relê sessão. `ResetPasswordPage`, `AuthProvider`, `resetPassword`.                                            |
| T11 `pedido-visitante.html`         | `#/pedido-visitante`, parcial                          | Formulário com máscara/erros por campo/foco no primeiro inválido; título/textos reorganizados.                                                                                                                                                 | Sempre avança à modalidade; não propaga `redirect` do legado.                                                                                                 | Nome mínimo 3, telefone 10–11; rascunho salvo a cada edição em chave React separada. Sucesso do pedido não limpa visitante. `GuestPage`, `guest-service`, `CheckoutPage`.                                                                                  |
| T12 `escolher-modalidade.html`      | `#/modalidade`, parcial                                | Cards de escolha viraram radios e resumo; endereço manual/salvo aparece na mesma tela.                                                                                                                                                         | `/escolher-modalidade` não é alias ativo; parâmetro `redirect` ignorado.                                                                                      | Modalidades em inglês no contrato; guarda contra fechamento/pausa e modalidade desabilitada. API atualmente declara as três modalidades fixas, não há configuração individual no SQL consultado. `ModalityPage`, `fulfillment-service`, `readStore`.       |
| T13 `endereco-de-entrega.html`      | Bloco de `#/modalidade`, agrupada e parcial            | Lista de endereços salvos virou select; cidade/bairro viraram área única, CEP agora obrigatório também no manual.                                                                                                                              | Sem rota autônoma; gerenciar endereços sai do fluxo e não transporta `checkout=1`.                                                                            | Taxa derivada da área atual, não persistida. Match bairro/cidade/UF; sessão fornece endereços pela API. Não é o modal genérico de UI. `ModalityPage`, `address-service`.                                                                                   |
| T14 `finalizar-pedido.html`         | `#/finalizar-pedido`, parcial                          | Resumo/observações e pagamento local presentes, desenho recomposto; cupom agora no checkout para autenticados.                                                                                                                                 | Sem redirecionamento automático do carrinho vazio; bloqueio com feedback. URL não determina modalidade, estado salvo determina.                               | `/api/checkout` recalcula preços/horário/cupom, SQL transacional e idempotente. Autenticado exige perfil. `CheckoutPage`, `checkout-service`, `place_order`.                                                                                               |
| T15 `finalizar-pedido-entrega.html` | `#/finalizar-pedido-entrega`, parcial                  | Pagamentos/bandeiras preservados no código; campo opcional de troco acrescentado. Modal legado de convite ao cadastro ausente.                                                                                                                 | Compartilha componente com T14; trocar endereço volta à modalidade, não abre cadastro em modal. Abrir URL de entrega com estado retirada exibe retirada.      | Área/valores validados no servidor; bandeira obrigatória, troco deve cobrir total. `CheckoutPage`, `paymentError`, `place_order`.                                                                                                                          |
| T16 `pedido-confirmado.html`        | `#/pedido-confirmado`, parcial                         | Comprovante inclui status, data, opções, valores e aviso de pagamento; CTA WhatsApp/mensagem preparada ausentes.                                                                                                                               | Retorno ao catálogo; consulta ao montar e botão de tentar novamente em erro, sem atualização contínua.                                                        | Legado lia snapshot na aba; React guarda chave e consulta `/api/order-confirmation`. Cliente autenticado/visitante têm autorização distinta. Guest/modalidade permanecem salvos. `ConfirmationPage`, `loadConfirmation`, `order_confirmation`.             |
| T17 `minha-conta.html`              | `#/minha-conta`, parcial                               | Hub de atalhos virou identificação/perfil ou complemento de cadastro. Saudação usa nome da sessão, não `profile.name`.                                                                                                                         | Só endereços/pedidos e logout; sem dados/cupons/pontos.                                                                                                       | API lê/cria perfil; perfil existente não pode ser editado nessa UI. `AccountPage`, `account-service`.                                                                                                                                                      |
| T18 `meus-dados.html`               | Só legado como edição                                  | Sem formulário React de nome/telefone/marketing/e-mail. Completar cadastro de T17 não edita perfil existente.                                                                                                                                  | Sem rota/atalho `#/meus-dados`.                                                                                                                               | `updateProfile` e PUT `/api/account` existem, sem consumidor de edição nas páginas. Dados não são automaticamente expostos como funcionalidade.                                                                                                            |
| T19 `enderecos.html`                | `#/enderecos`, parcial                                 | Lista/cards com selo Padrão, definir padrão e exclusão direta; não só links de edição.                                                                                                                                                         | Links para editor e conta, sem contexto de checkout.                                                                                                          | UI limita 5, SQL `save_address` não aplica esse limite; UI impede excluir padrão, SQL permite e promove outro. Mudança de regra e divergência entre camadas. `AddressListPage`, `save_address`, `delete_address`.                                          |
| T20 `editar-endereco.html`          | `#/editar-endereco?id=…`, parcial                      | Título de endereço selecionável virou destinatário/identificação; referência adicionada. Sem ViaCEP/máscara visual; exclusão deslocada para lista.                                                                                             | `id` no fragmento; `checkout=1` ignorado, salva/cancela para lista.                                                                                           | Principal agora atualizado em transação; campos em JSON `data`, sem importação comprovada de endereços antigos. `AddressEditorPage`, `address-service`, `save_address`.                                                                                    |
| T21 `meus-pedidos.html`             | `#/meus-pedidos`, parcial                              | Detalhes visíveis em cards, incluindo entrega/pagamento; nota existente/atalho avaliar ausentes.                                                                                                                                               | Sem carregar mais/paginação; referência quebrada de avaliação não foi substituída por tela.                                                                   | Supabase range de 10 → API limitada aos últimos 50, status em inglês, data exibida em São Paulo. `OrdersPage`, `orders-service`, `readCustomerRows`.                                                                                                       |
| T22 `meus-cupons.html` | React em `#/meus-cupons`; legado mantido durante transição | Entrada, normalização, mensagens e apresentação migradas. Autenticação obrigatória. | Menu entre Meus Pedidos e Minha Conta, conta/carrinho/checkout com atalhos; aplicação retorna ao carrinho. | `/api/coupons` e `coupon_discount`; cupom no rascunho da aba, revalidado na entrada e ao mudar carrinho. Remoção/erro preservam dados do cliente; backend revalida e consome no pedido. |
| T23 `programa-fidelidade.html`      | Só legado como interface                               | Sem abas prêmios/regulamento/pontos, busca ou lista de elegíveis.                                                                                                                                                                              | Sem rota/menu; `tab=meus-pontos` sem consumidor React.                                                                                                        | Prêmios no seed e `/api/store`; saldo em `/api/loyalty`, ledger SQL, sem página consumidora. Multiplicador por categoria corrige P02 no modelo novo; cancelamento estorna pontos. Não existe fluxo de resgate demonstrado.                                 |
| T24 `localizacao.html`              | `#/localizacao`, parcial                               | Endereço/botão presentes; iframe do mapa e layout de mapa ocupando viewport ausentes.                                                                                                                                                          | Google Maps search construído do endereço, em vez do `CONFIG.endereco.mapLink`.                                                                               | Contato/endereço remoto, com fallback; não comprova destino cartográfico idêntico. `StorePage`, `StoreInformation`.                                                                                                                                        |
| T25 `area-de-entrega.html`          | `#/area-de-entrega`, parcial                           | Select Cidade retirado; cidade mostrada por linha, sem ícones legados; busca/vazio presentes.                                                                                                                                                  | Filtro pesquisa bairro e cidade; React não faz trim, legado fazia.                                                                                            | 14 áreas no seed, taxa em centavos; API filtra disponíveis, ordem SQL em vez de `localeCompare('pt-BR')`. `StorePage delivery`, `readStore`.                                                                                                               |
| T26 `termos-de-uso.html`            | Só legado                                              | Nove seções legais e rodapé não têm contraparte React.                                                                                                                                                                                         | Sem rota/links no formulário React; aceite textual em T17 sem acesso ao documento.                                                                            | Texto versionado não foi migrado nem confrontado com operação atual. Sem declaração de adequação jurídica.                                                                                                                                                 |
| T27 `politica-de-privacidade.html`  | Só legado                                              | Nove seções (coleta, uso, bases, compartilhamento, direitos, retenção, segurança, alterações e contato) ausentes no React.                                                                                                                     | Sem rota ou link cruzado para termos/cadastro.                                                                                                                | Sem migração do conteúdo; revogação de marketing por edição do perfil não está disponível em UI React. Sem declaração de adequação jurídica.                                                                                                               |

## Componentes, modais e funcionalidades sem página

| Função                                    | Local real                                                     | Limite de cobertura                                                                                       |
| ----------------------------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Personalizar/adicionar/editar item        | `ProductCustomization`, chamado por `ProductCard` e `CartPage` | Modal; não preserva URL de produto, tabs, observações rápidas ou Leve Também.                             |
| Horários                                  | `HomePage` abre `Modal` com `StoreInformation`                 | Não substitui modal de loja fechada nem os modais do carrinho legado.                                     |
| Endereço de entrega                       | Formulário embutido em `ModalityPage`                          | Não é página independente nem modal; endereço da conta usa editor separado.                               |
| Cupom                                     | `CheckoutPage`                                                 | Não é modal nem tela da conta; sem persistência do cupom aplicado entre páginas.                          |
| Complementar perfil                       | `AccountPage` quando não existe perfil                         | Não é edição de Meus Dados; criação Auth antecede consentimentos e endereço.                              |
| Resumo/editoração do carrinho no catálogo | `CartSummary`                                                  | Complementa T06; sem CTA de fechar pedido da barra legada.                                                |
| Menu mobile                               | `AppLayout`, `<dialog>`                                        | Código trata Escape/overlay/foco e bloqueia scroll; links comerciais faltantes.                           |
| Saldo, prêmios e avaliação                | `/api/loyalty`, `/api/store`, `/api/reviews` e SQL             | Backend existente, interface ausente. Biblioteca de componentes não é interface comercial dessas funções. |

## Dados, navegação e regras transversais

### Reconciliação local dos dados (E2)

Foram comparados todos os 82 produtos de 9 categorias do `CARDAPIO`: ID, categoria, nome, descrição, imagem e preço convertido a centavos; adicionais por ID/nome/preço; grupos de tamanho/opcionais/cobertura/sorvete, quantidade de opções, limites máximos e opções por ID/nome/preço/exclusividade. Nenhuma diferença nesses campos. Os 6 produtos promocionais têm ID/nome/preço correspondentes ao HTML; os 38 prêmios têm nome/pontos correspondentes ao array legado. O seed tem 88 produtos, 10 categorias (inclui Promoções), 38 prêmios, 14 áreas e 7 horários. Isso prova apenas o subconjunto de campos comparado nos arquivos locais, não a resposta de uma API publicada.

Perdas de modelagem identificadas em `scripts/extract-seed.ts`: 5 subcategorias achatadas; `fixos`, `observacoes`, `leveTambem`, emojis e flag `personalizavel` não são transferidos como campos próprios. Vinte lanches têm observações rápidas no legado. Promoções preservam o nome do atributo de compra, não necessariamente o título visível do card; descrições/imagens dos cards não são extraídas. Confirmar também mínimos dos grupos e semântica de substituição do preço com casos executados, não apenas contagem de opções.

As 14 taxas e os sete intervalos 00:01–23:59 correspondem às entradas de configuração legadas por inspeção. Cidade deixa de ser string `São Pedro da Aldeia/RJ` e passa a cidade/UF separados. Contato/endereço e aceitação de pedidos dependem de configuração operacional no banco; defaults/seeds não comprovam valores atualmente publicados.

### Persistência e identidade

| Contrato legado                                                               | React                                                             | Diferença / conclusão exigida                                                                                                                     |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `osb_cart`, mapa por produto, TTL 4 h                                         | `osb-react-cart-v1`, array de linhas/versão/updatedAt             | Sem importação nem expiração. Definir destino dos carrinhos ativos; documentar escolha de variantes independentes e teto 99.                      |
| `osb_session` + SDK Supabase                                                  | Neon Auth e sessão no `AuthProvider`, JWT obtido pelo SDK         | Identidade e credenciais antigas não têm correspondência comprovada; autorização SQL nova não migra usuários.                                     |
| `osb_guest`                                                                   | `osb-react-guest-v1`                                              | Rascunho independente; não limpo ao concluir pedido no código atual.                                                                              |
| `osb_modalidade` + `osb_endereco`                                             | `osb-react-fulfillment-v1`                                        | Modalidade/endereço em um objeto; taxa derivada, estado mantido após sucesso.                                                                     |
| `osb_applied_coupon` na aba                                                   | Estado `applied` do checkout                                      | Não sobrevive à desmontagem/reload; remover cupom e logout precisam de cenário específico.                                                        |
| `osb_pedido_confirmado`, snapshot                                             | `osb-react-order-receipt-v1`, chave de consulta                   | Requer API disponível; sem importação do comprovante legado.                                                                                      |
| Sem chave idempotente do fluxo legado                                         | `osb-react-checkout-request-v1`                                   | Retentativa repete payload/chave; edição bloqueada enquanto envio incerto. Não testar só clique duplo.                                            |
| `profiles`, `enderecos`, `pedidos`, `pedidos_visitantes`, avaliações Supabase | Schema `osb`, pedidos unificados, JSON/snapshots, status e ledger | SQL versionado cria estrutura nova. Testes/seed não demonstram transferência do histórico, cupons, consentimentos ou saldo por cliente do legado. |

O SQL novo escolhe perfil quando há usuário autenticado, mesmo que visitante permaneça na aba; o checkout envia dados do visitante mas o servidor usa o perfil. Isso trata o cenário P05 no contrato novo, porém o texto visitante exibido na modalidade pode divergir do cliente efetivo. Testar sessão + visitante antigo. Perfil faltante bloqueia pedidos autenticados no servidor; o carrinho não orienta essa recuperação.

### Aparência e compatibilidade compartilhadas

Fontes Nunito/Barlow Condensed, cor principal `#e67e22`, fundo `#060a0f` e topbar 72 px correspondem nos estilos. React usa Tailwind separado do CSS legado: borda de 15% versus bordas legadas de 8–10%, raios e cores de sucesso/erro diferentes, títulos no conteúdo além do cabeçalho, largura geral máxima de 5xl e grids desktop. Tokens comuns não demonstram equivalência visual. Faltam capturas pareadas por tela, estado e viewport.

Menu React oferece cardápio/carrinho/pedidos/conta/localização/área/WhatsApp, omitindo promoções/cupons/fidelidade. WhatsApp do menu usa telefone remoto com alternativa para o contato legado quando indisponível, inclui a mensagem inicial “Olá! Gostaria de fazer um pedido.” e fecha o menu ao abrir a nova aba; confirmação não gera link/mensagem. React usa SVG nativo para alguns ícones; não replica integralmente Lucide/emojis do legado.

`App` espera restauração de sessão nas páginas dependentes e protege conta/endereços/editor/pedidos. `getRoutePath` ignora query na seleção da página; a query não participa do snapshot de navegação. Troca somente de `id`/`redirect` deve ser testada em tela já montada; não assumir que reabre/carrega o registro novo. Aliases `/meu-carrinho`, `/escolher-modalidade`, `/endereco-de-entrega` e `/personalizar` não são ativos.

`vite.config.ts` continua gerando só `base.html`; HTML legados no repositório não significam presença no `dist`. Nenhum redirecionamento legado → React é demonstrado pela configuração examinada. Links HTML antigos e parâmetros `id`, `redirect`, `checkout=1`, `tab=meus-pontos`, `senha=redefinida` e tokens de recuperação precisam de política explícita de compatibilidade.

### Regras alteradas e riscos prioritários

| Prioridade | Constatação verificável                                                                                  | Próximo critério                                                                                     |
| ---------- | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Alta       | Cadastro Auth ocorre antes dos consentimentos/perfil; senha forte local virou apenas mínimo 8.           | Decidir sequência e exigências; verificar conta sem perfil, e-mail confirmado e retomada após falha. |
| Alta       | Edição de perfil/marketing sem interface; textos legais sem rotas.                                       | Disponibilizar edição e documentos; testar leitura/alteração e revogação da preferência.             |
| Alta       | Histórico truncado em 50, sem paginação; migração de dados/identidades não demonstrada.                  | Reconciliação por cliente e acesso a pedidos além do limite.                                         |
| Alta       | URLs e carrinhos antigos não têm conversão; build não inclui legado.                                     | Testar links externos/retornos e definir continuidade dos dados em publicação isolada.               |
| Média      | Personalização sem Leve Também/observações rápidas/ingredientes fixos; promoções sem conteúdo dos cards. | Restaurar ou aprovar explicitamente cada diferença, sem reproduzir cobrança dupla P01.               |
| Média      | UI de endereços impõe 5 e bloqueia excluir padrão; SQL não limita 5 e permite excluir padrão.            | Unificar contrato ou justificar diferenças; testar diretamente API e UI.                             |
| Média      | Cart não bloqueia loja fechada; modalidade/SQL bloqueiam. API lista três modalidades fixas.              | Confirmar posição desejada do bloqueio e mecanismo real de desabilitar modalidade.                   |
| Média      | Cupom não persiste; normalização interna difere; confirmação sem WhatsApp.                               | Testar reload/navegação/código com espaços e recuperar mensagem/link comercial.                      |

Melhorias comprováveis no código novo não tornam a tela equivalente: centavos substituem parsers (P07); transação/lock do principal trata P08; perfil prevalece sobre visitante em SQL (P05); preço/cupom/horário validados no envio tratam parte de P06; pontos por categoria tratam P02; idempotência evita repetição do pedido. E3 comprova cenários locais desses contratos, não comportamento de servidor Supabase antigo ou banco Neon remoto. P01 não está demonstrado como experiência corrigida de Leve Também, pois a UI correspondente falta. P03 continua sem tela de avaliação. P04/P09 exigem testes de sessão/retornos no navegador. P10 é problema de comentários históricos; P11 continua limitação do build.

## Critérios de conclusão por tela

Cada caixa começa **pendente**, inclusive onde existe código ou teste de serviço. Para concluir uma tela, executar os critérios específicos e os comuns C01–C05. Diferença intencional pode ser aceita com decisão registrada e resultado esperado atualizado; não marcar preservação quando a função foi simplesmente retirada.

### Critérios comuns

- [ ] C01: anexar capturas legado/React em 360×800 e 1440×900, com mesmos dados/estado; conferir textos, ícones, contraste, quebras, rolagem, foco e ausência de sobreposição. Registrar diferenças aceitas.
- [ ] C02: acessar diretamente, recarregar, voltar/avançar e usar links internos/externos e queries relevantes; destino correto, título/foco e ausência de 404/ciclo.
- [ ] C03: testar teclado, Tab/Shift+Tab/Escape, retorno de foco, rótulos e anúncio de erros/estados; scroll bloqueado quando necessário. Caso não aplicável, registrar justificativa.
- [ ] C04: registrar carregando/erro/sem dados/sucesso e retry conforme cada tela; anexar request/resposta sintética e comparar conteúdo/valores com a origem. Telas estáticas registram não aplicável para rede.
- [ ] C05: validar no build servido com API de teste configurada; registrar origem dos dados, identidade/autorização quando aplicável e diferenças de regras aceitas. Não usar produção nem dados pessoais como fixture.

### T01 — Home

- [ ] T01.1: comparar logo/CTA, telefone discável, endereço/destino de mapa, tempos 30/20, horário do dia e semana, menu e WhatsApp/mensagem inicial.
- [ ] T01.2: simular aberta/fechada/pausa e erro de configuração; conferir aviso/modal e calendário noturno com fuso diferente do navegador.

### T02 — Demonstração/base

- [ ] T02.1: registrar entrada home e destino componentes; demonstrar cada controle/estado e modal por teclado, sem pedidos/API comerciais na biblioteca.
- [ ] T02.2: garantir acesso direto à biblioteca e retorno à home, identificando dados demonstrativos.

### T03 — Cardápio

- [ ] T03.1: confrontar resposta API de teste com todos os 88 produtos locais e opções; conferir ordem, 9 categorias originais, Promoções e decisão sobre 5 subcategorias.
- [ ] T03.2: buscar com/sem acentos, limpar filtros, zero resultados, indisponível e API falha/vazia; verificar efeito real de desmarcar disponíveis.
- [ ] T03.3: adicionar produto simples/personalizado; confirmar badge/resumo e acesso a fechar pedido; registrar mudança de controles, imagens e barra fixa.

### T04 — Personalização

- [ ] T04.1: testar tamanho obrigatório/substituição de base, limites 3/2/1 ou 2 sabores, exclusividade Açaí Puro/Sem Cobertura e escolhas indisponíveis.
- [ ] T04.2: conferir ingredientes fixos, atalhos de observação, texto até 300 e adicionais; Leve Também com qty 1/2 deve virar linha independente cobrada uma vez (P01).
- [ ] T04.3: editar uma entre duas variantes sem alterar outra; salvar/cancelar/fechar/recarregar e abrir URL antiga por ID válido/ausente/desconhecido, com política de destino registrada.

### T05 — Promoções

- [ ] T05.1: conferir os seis títulos, descrições, imagens e preços visíveis, não apenas atributos `data-promo-*`; decidir página própria versus categoria e documentar acesso.
- [ ] T05.2: adicionar cada `promo_1`…`promo_6`, conferir preço/quantidade/feedback/carrinho e link HTML antigo.

### T06 — Carrinho

- [ ] T06.1: vazio, edição, remoção, quantidades 1/99/zero, duas variantes, sincronização entre abas e falha de armazenamento com totais corretos.
- [ ] T06.2: decidir TTL 4 h e importação de `osb_cart`; verificar sessão autenticada e visitante com caminhos explícitos para login/checkout.
- [ ] T06.3: validar loja fechada/pausada, horários/tempos e cupom no ponto escolhido; confirmar bloqueio e mensagens antes do envio.

### T07 — Login

- [ ] T07.1: credenciais válidas/inválidas, senha 6/7/8, toggle, feedback por campo e `senha=redefinida`; registrar decisões de validação.
- [ ] T07.2: sessão restaurada em nova aba, expiração/logout, usuário já logado, destino `redirect`, visitante contextual e retorno à mesma compra, sem perder query.

### T08 — Cadastro

- [ ] T08.1: executar sequência completa e comparar nome/sobrenome, idade mínima 5, telefone, endereço/ViaCEP, senha forte/confirmação, termos e marketing separado.
- [ ] T08.2: falha de Auth/perfil/endereço, confirmação de e-mail e retomada de conta incompleta; comprovar associação de perfil/endereço ao usuário e destino final aprovado.

### T09 — Recuperação

- [ ] T09.1: e-mail inválido/válido/desconhecido, erro/retry e sucesso sem enumerar contas; conferir conteúdo e retorno ao login.
- [ ] T09.2: receber link em conta sintética isolada e provar que abre T10 com token no formato esperado pelo provedor atual.

### T10 — Redefinição

- [ ] T10.1: token ausente/inválido/expirado/usado/válido, senha forte/confirmação/toggle e erros; testar URL recebida pelo e-mail e link legado.
- [ ] T10.2: provar troca de senha e destino ao login, aviso de sucesso e encerramento ou política explícita da sessão de recuperação.

### T11 — Visitante

- [ ] T11.1: nome curto/espaços, telefone 10/11 e inválido, máscara/foco, rascunho/reload/armazenamento indisponível e destino `redirect` aprovado.
- [ ] T11.2: cliente logado com rascunho antigo; identidade mostrada e gravada devem corresponder; definir limpeza após sucesso/logout.

### T12 — Modalidade

- [ ] T12.1: entrega/retirada/local, nenhuma seleção, modalidade realmente desabilitada na fonte, fechado/pausado e carrinho vazio; prazos e taxa zero corretos.
- [ ] T12.2: trocar modalidade com endereço/cupom e voltar/avançar; comprovar destino, persistência e compatibilidade de `/escolher-modalidade` e `redirect`.

### T13 — Endereço de entrega

- [ ] T13.1: manual/salvo/principal, CEP inválido, rua/número ausentes, complemento, bairro/cidade/UF fora da área; conferir 14 taxas e seleção canônica.
- [ ] T13.2: API de salvos lenta/falha, cadastrar/editar no contexto de checkout e retornar com endereço selecionado; decidir exigência nova de CEP e destino do HTML antigo.

### T14 — Checkout retirada/local

- [ ] T14.1: visitante/cadastrado × retirada/local, perfil ausente, sessão expirada, carrinho vazio e observações 300/301; pagamento local e totais exatos.
- [ ] T14.2: preço alterado/loja fechada durante revisão, cupom revalidado e respostas perdidas antes/depois da gravação; um pedido/evento, identidade correta e limpeza aprovada.

### T15 — Checkout entrega

- [ ] T15.1: visitante/cadastrado, endereço/taxa e dinheiro/Pix/crédito/débito; seis bandeiras, troca de método e troco menor/igual/maior que total.
- [ ] T15.2: endereço forjado/desatualizado, cupom/horário alterados, sessão expirada, envio repetido e editar endereço/cadastro; conferir destino URL versus modalidade salva.

### T16 — Confirmação

- [ ] T16.1: sem chave, chave inválida, API falha/retry, reload e comprovante de visitante/cadastrado; valores/opções/notas/status idênticos ao registro, sem acesso de outro cliente.
- [ ] T16.2: link e mensagem WhatsApp com cliente/endereço/itens/totais corretamente codificados, somente abertura voluntária; registrar decisão se função retirada.
- [ ] T16.3: verificar limpeza de itens enviados, preservação de itens novos em outra aba, visitante/modalidade/cupom e política de atualização do status.

### T17 — Minha conta

- [ ] T17.1: guarda/loading/erro/retry, perfil existente/ausente, nome da API versus sessão, atalhos de dados/endereços/pedidos/cupons/pontos e logout.
- [ ] T17.2: completar perfil com nascimento/telefone/termos/marketing e retomar pedido; não oferecer novamente criação após perfil salvo.

### T18 — Meus dados

- [ ] T18.1: disponibilizar formulário/rota ou edição equivalente explícita; ler nome/telefone/marketing e e-mail da sessão, salvar e refletir nome na interface.
- [ ] T18.2: telefone vazio/válido/inválido, opt-in e revogação, erro/retry e sessão expirada; impedir alteração de nascimento/e-mail/consentimento pela operação de edição.

### T19 — Lista de endereços

- [ ] T19.1: vazio/loading/erro, principal primeiro e ordenação; criar até 5/tentar 6 pela UI e API; registrar política única de limite.
- [ ] T19.2: definir padrão e excluir padrão/não padrão com confirmação; operações concorrentes devem preservar principal único; validar isolamento por usuário e retorno ao checkout.

### T20 — Editor de endereço

- [ ] T20.1: criar/editar por ID, ID inexistente/de outro cliente e troca apenas de query sem desmontagem; título/destinatário, referência, máscara/ViaCEP sucesso/inexistente/erro.
- [ ] T20.2: salvar/cancelar/excluir, principal/primeiro endereço e falha transacional; testar `checkout=1` e seleção/retorno ao checkout.

### T21 — Histórico

- [ ] T21.1: 0/10/11/50/51 pedidos, ordem decrescente, acesso a todo histórico por paginação, totais/status/data/itens/opções; reconciliar registros legados por cliente.
- [ ] T21.2: notas existentes e avaliação de concluído, falha/retry/sessão expirada/isolamento; não criar link para tela ausente.

### T22 — Cupons

- [ ] T22.1: código trim/uppercase/espaços internos, válido/inválido/expirado/mínimo/limites de uso, usuário/visitante e nova aplicação substituindo anterior.
- [ ] T22.2: subtotal 40 + taxa 3 − 10% = 39; fixo 50 limita desconto a 40 e total a 3; 50% com teto 5 dá total 38; conferir arredondamento em centavos.
- [ ] T22.3: alterar carrinho, navegar/reload/logout, expirar entre aplicar/enviar e consumo uma única vez; definir caminho equivalente à tela antiga e persistência aprovada.

### T23 — Fidelidade

- [ ] T23.1: interface de prêmios/regulamento/pontos, busca/vazio, convite login e `tab=meus-pontos`; conferir 38 prêmios e limiares 50–2500.
- [ ] T23.2: categorias 0/1/2, arredondamento por item, qty, concluídos versus pendentes e cancelamento; registrar correção P02 e reconciliação do saldo antigo com ledger.
- [ ] T23.3: distinguir elegibilidade de resgate; não prometer troca/debito de pontos sem implementação e evidência.

### T24 — Localização

Atualização de 12/10/2026: layout legado migrado para `LocationPage`, com mapa
ocupando largura inteira e altura restante, título único na barra, endereço e
CTA centralizados. Destinos cartográficos idênticos ao legado. O teste específico
`scripts/location-browser-test.mjs` cobre oito dimensões, endereço ausente,
loading/erro/retry e menu. A carga externa do Google Maps permanece pendente;
por isso T24.1 não está integralmente encerrado. Detalhes em
[validação de localização](validacao-localizacao-legal.md).

- [ ] T24.1: endereço configurado/ausente, destino do botão e mapa incorporado ou mudança aprovada; comparar área visual do mapa e carga externa.
- [ ] T24.2: erro/loading/retry de configuração, retorno/menu e link HTML salvo, sem confundir Google search com localização comprovada.

### T25 — Área de entrega

- [ ] T25.1: todas as 14 áreas/taxas/cidade/UF, ordem pt-BR, disponibilidade e decisão sobre seletor de cidade.
- [ ] T25.2: bairro/cidade, busca com espaços e acentos, nenhum resultado, erro/retry; valores exibidos devem coincidir com modalidade/checkout.

### T26 — Termos

- [ ] T26.1: disponibilizar documento React ou destino explícito servido no build; comparar integralmente nove seções, datas, listas, títulos e links.
- [ ] T26.2: abrir a partir do aceite, voltar ao cadastro sem perder dados e navegar à privacidade; registrar revisão do conteúdo em relação às regras migradas.

### T27 — Privacidade

- [ ] T27.1: disponibilizar documento e comparar integralmente nove seções, datas, direitos/retencão/contato e navegação cruzada.
- [ ] T27.2: abrir pelo cadastro/conta, voltar com dados preservados; conferir se promessas de alteração/revogação de marketing têm caminho funcional.

## Como registrar a conclusão

Para cada `Txx.n` e `Cxx`, registrar: resultado (passou/falhou/não aplicável), commit, data, URL legada/React, cenário e dados sintéticos, captura pareada ou log/request redigido, comportamento esperado/obtido, diferença aprovada e responsável pela validação. Um teste de serviço aprovado pode apoiar um critério, mas não preencher automaticamente sua parte de interface.

Exemplo de registro a preencher:

| Critério        | Resultado | Commit/data/ambiente | Evidência | Diferença aceita / pendência |
| --------------- | --------- | -------------------- | --------- | ---------------------------- |
| Txx.n + C01–C05 | Pendente  | —                    | —         | —                            |

Encerrar uma tela somente quando todos os seus critérios e os comuns tiverem evidência ou justificativa de não aplicabilidade. Encerrar a migração somente após compatibilidade/publicação e reconciliação de identidades, dados comerciais e histórico; testes locais e inventário não autorizam remover o legado.
