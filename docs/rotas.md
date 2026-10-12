# Rotas e compatibilidade

Inventário atualizado em 12/10/2026 a partir de `src/app/routes.ts` e `src/app/App.tsx`.
A entrada React é `/base.html`; sem fragmento abre a home. A biblioteca de componentes
fica em `#/componentes`. O build inclui a aplicação comercial e documentos de
compatibilidade para os HTML antigos. Não contém os scripts e telas HTML do legado.

## Endereços antigos e telas disponíveis

Salvo `/index.html`, os HTML abaixo ficam em `/src/pages/`. Cada documento de
compatibilidade abre `/base.html` com o fragmento correspondente usando
`location.replace`. A mesma tabela atende o desenvolvimento e o build estático.
Compatibilidade significa destino React implementado, não certificação de paridade
visual, de dados legados ou de todos os critérios da [auditoria](auditoria-migracao.md).
Não há destinos reservados para telas futuras.

| HTML antigo                     | Fragmento React              | Componente                                     |
| ------------------------------- | ---------------------------- | ---------------------------------------------- |
| `/index.html`                   | `#/`                         | `HomePage`                                     |
| `cardapio.html`                 | `#/cardapio`                 | `CatalogPage`                                  |
| `personalizar.html?id=…`        | `#/personalizar?id=…`        | `PersonalizationPage` e `ProductCustomization` |
| `promocoes.html`                | `#/promocoes`                | `PromotionsPage`                               |
| `meu-carrinho.html`             | `#/carrinho`                 | `CartPage`                                     |
| `login.html`                    | `#/login`                    | `LoginPage`                                    |
| `cadastro.html`                 | `#/cadastro`                 | `RegisterPage`                                 |
| `recuperar-senha.html`          | `#/recuperar-senha`          | `RecoverPasswordPage`                          |
| `redefinir-senha.html`          | `#/redefinir-senha`          | `ResetPasswordPage`                            |
| `pedido-visitante.html`         | `#/pedido-visitante`         | `GuestPage`                                    |
| `escolher-modalidade.html`      | `#/modalidade`               | `ModalityPage`                                 |
| `endereco-de-entrega.html`      | `#/endereco-de-entrega`      | `DeliveryAddressPage`                          |
| `finalizar-pedido.html`         | `#/finalizar-pedido`         | `CheckoutPage`                                 |
| `finalizar-pedido-entrega.html` | `#/finalizar-pedido-entrega` | `CheckoutPage`                                 |
| `pedido-confirmado.html`        | `#/pedido-confirmado`        | `ConfirmationPage`                             |
| `minha-conta.html`              | `#/minha-conta`              | `AccountPage`                                  |
| `meus-dados.html`               | `#/meus-dados`               | `ProfilePage`                                  |
| `enderecos.html`                | `#/enderecos`                | `AddressListPage`                              |
| `editar-endereco.html`          | `#/editar-endereco`          | `AddressEditorPage`                            |
| `meus-pedidos.html`             | `#/meus-pedidos`             | `OrdersPage`                                   |
| `meus-cupons.html`              | `#/meus-cupons`              | `CouponsPage`                                  |
| `programa-fidelidade.html`      | `#/programa-fidelidade`      | `LoyaltyPage`                                  |
| `localizacao.html`              | `#/localizacao`              | `StorePage`                                    |
| `area-de-entrega.html`          | `#/area-de-entrega`          | `StorePage delivery`                           |
| `termos-de-uso.html`            | `#/termos-de-uso`            | `TermsPage`                                    |
| `politica-de-privacidade.html`  | `#/politica-de-privacidade`  | `PrivacyPage`                                  |

`/base.html` permanece a entrada React. A demonstração inicial foi realocada para
`/base.html#/componentes`, sem redirecionar a home para a biblioteca.

Também são aceitos fragmentos antigos, como `#/meu-carrinho`,
`#/escolher-modalidade`, `#/src/pages/meus-dados.html` e `#/personalizar.html?id=…`.
A normalização substitui a entrada atual do histórico, é idempotente e não cria ciclos.
Caminhos desconhecidos continuam em `NotFoundPage`, com 404 visual (entrada HTTP 200).
Não existe tela `avaliar-pedido.html`; não há alias para essa referência quebrada.
Barras finais são aceitas; maiúsculas e minúsculas diferenciam caminhos.
As rotas comerciais usam fragmentos; não há promessa de URLs limpas sem `/base.html#`.

## Parâmetros e sessão

- Queries são transportadas dos HTML para o fragmento, incluindo `id`, `checkout`,
  `tab`, `senha` e `redirect`. Mudanças somente de query também atualizam o App.
- Personalização usa `id` do produto da API e o formulário compartilhado. ID ausente,
  desconhecido, indisponível ou falha de API mostra mensagem; não redireciona em ciclo.
  O formulário mantém as regras atuais do carrinho; IDs/estado do carrinho legado
  não são importados automaticamente.
- O editor mantém `id` e `checkout=1`; nesse contexto retorna ao endereço de entrega.
- `redirect` aceita destinos internos implementados, inclusive HTML relativo ou
  `/src/pages/*.html`, convertendo-os e preservando a query do destino. Destinos
  externos, autenticação, retorno à própria rota e cadeias aninhadas são descartados.
  Login mantém o destino também quando a query muda na mesma tela. A guarda das
  páginas da conta substitui a entrada por login e conserva o retorno completo.
- Visitante respeita o retorno para modalidade, endereço e checkout; outros destinos
  usam modalidade. Modalidade conserva o retorno ao voltar para identificação e o
  utiliza ao avançar; sem retorno segue o destino da modalidade selecionada.
  Cada etapa continua aplicando suas validações de compra.
- Recuperação aceita o `token` atual na query externa ou do fragmento e o retira da
  URL antes de renderizar, mantendo-o apenas em memória. Atualizar depois da captura
  exige novo link. Credenciais antigas `access_token`/`refresh_token` são removidas,
  mas não convertidas em sessão Neon: a tela orienta solicitar novo link.
- `senha=redefinida` mantém o aviso no login. A modalidade do checkout continua
  vindo do estado salvo; a URL de entrega não força modalidade nem importa pedido antigo.

As páginas Minha Conta, Meus Dados, Endereços, Editor de Endereço, Meus Pedidos e
Meus Cupons têm guarda no App. Fidelidade trata sessão no próprio componente.
Rotas presentes não garantem APIs configuradas: o preview estático precisa da
hospedagem da API e do Auth para os fluxos comerciais completos.

## Validação

`npm test` inclui testes de roteamento que conferem todos os 25 HTML comerciais e
`index.html`, destinos existentes, aliases, preservação de queries e normalização
sem ciclos. Os testes de autenticação verificam segurança do retorno e limpeza dos tokens.

No build servido em 12/10/2026 foram verificados acesso direto pelo HTML do carrinho,
reload e navegação carrinho → cardápio → voltar → avançar. O preview sem API mostra
falha de carregamento do catálogo, sem perder a rota. Também passaram o alias
`#/meu-carrinho`, a guarda de edição com `id` e `checkout=1`, o retorno legado do
login com aviso `senha=redefinida`, a remoção de token sintético e a mensagem de
personalização sem ID. O carrinho vazio não apresentou rolagem horizontal em
360×780, 390×844, 768×1024, 1024×768, 768×360 e 1024×390 CSS px.
Login real, recuperação por
e-mail, gravação de endereço e pedidos exigem ambiente integrado e não são
certificados por esse teste de roteamento.

Para repetir: `npm run check`, `npm test`, `npm run build`, `npm run preview`.
Validar também os aliases, retorno protegido com query, produtos válidos/inválidos,
recuperação e query alterada na mesma tela. Para a interface, usar smartphones e
tablets nas larguras 360, 390, 768 e 1024 px, em vertical e horizontal, inclusive
com pouca altura; conferir foco, rolagem e fechamento do modal.

A publicação deve servir `base.html`, os assets e os documentos de compatibilidade
nas pastas geradas. Não reescrever indiscriminadamente caminhos desconhecidos para
home. A API e suas credenciais precisam de configuração própria.
