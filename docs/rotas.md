# Rotas e compatibilidade

Inventário conferido em 12/10/2026 contra `src/app/routes.ts` e o despacho de
`src/app/App.tsx`. Rota implementada não comprova equivalência com o legado;
ver [auditoria por tela e critérios de conclusão](auditoria-migracao.md).

## Rotas ativas

Todos os fragmentos usam a entrada `/base.html`.

| Fragmento                    | Página/componente      | Observação                                                |
| ---------------------------- | ---------------------- | --------------------------------------------------------- |
| `#/`                         | `HomePage`             | Entrada sem fragmento também abre home React.             |
| `#/cardapio`                 | `CatalogPage`          | Personalização em modal; promoções como categoria da API. |
| `#/carrinho`                 | `CartPage`             | `/meu-carrinho` não é alias ativo.                        |
| `#/pedido-visitante`         | `GuestPage`            | Não consome `redirect`.                                   |
| `#/modalidade`               | `ModalityPage`         | Inclui endereço de entrega manual/salvo.                  |
| `#/finalizar-pedido`         | `CheckoutPage`         | Modalidade vem do estado salvo.                           |
| `#/finalizar-pedido-entrega` | `CheckoutPage`         | Mesmo componente; URL não força entrega.                  |
| `#/pedido-confirmado`        | `ConfirmationPage`     | Consulta API por chave na aba.                            |
| `#/localizacao`              | `StorePage`            | Sem iframe do mapa legado.                                |
| `#/area-de-entrega`          | `StorePage delivery`   | Busca/lista de áreas.                                     |
| `#/login`                    | `LoginPage`            | `redirect` no fragmento; sem visitante contextual.        |
| `#/cadastro`                 | `RegisterPage`         | Complemento de perfil na conta.                           |
| `#/recuperar-senha`          | `RecoverPasswordPage`  | Neon Auth.                                                |
| `#/redefinir-senha`          | `ResetPasswordPage`    | Espera `token` na query do fragmento.                     |
| `#/minha-conta`              | `AccountPage`          | Protegida; menu e complemento do cadastro.                |
| `#/meus-dados`               | `ProfilePage`          | Protegida; consulta e edição dos campos permitidos.       |
| `#/programa-fidelidade`      | `LoyaltyPage`          | Protegida; consulta real do saldo, sem resgate.           |
| `#/enderecos`                | `AddressListPage`      | Protegida.                                                |
| `#/editar-endereco`          | `AddressEditorPage`    | Protegida; `id` opcional e retorno `checkout=1`.          |
| `#/meus-pedidos`             | `OrdersPage`           | Protegida; últimos 50, sem paginação.                     |
| `#/componentes`              | `ComponentLibraryPage` | Demonstração; sem item no menu comercial.                 |
| `#/<endereço desconhecido>`  | `NotFoundPage`         | 404 visual; HTTP da entrada continua 200.                 |

Fragmentos mantêm histórico sem exigir fallback de SPA. Barra final é aceita;
queries não alteram seleção da página; maiúsculas/minúsculas diferenciam caminhos.
Páginas leem queries individualmente. O snapshot do App inclui o fragmento completo para reagir também a mudanças
de query na mesma rota.

O App aguarda sessão nas telas dependentes e redireciona visitantes das seis
rotas protegidas ao login. Cada componente/serviço aplica suas validações de compra.

## Correspondência com os caminhos antigos

Tabela de destinos candidatos, não redirecionamentos instalados. Ver T01–T27 na
[auditoria](auditoria-migracao.md). HTML sem prefixo está em `/src/pages/`.

| HTML antigo                         | Destino atual ou lacuna                              |
| ----------------------------------- | ---------------------------------------------------- |
| `/index.html`                       | `#/`                                                 |
| `/base.html` (demonstração inicial) | `#/componentes`; entrada atual abre home             |
| `cardapio.html`                     | `#/cardapio`                                         |
| `personalizar.html?id=…`            | Modal no catálogo/carrinho; sem URL equivalente      |
| `promocoes.html`                    | Sem página; dados no catálogo                        |
| `meu-carrinho.html`                 | `#/carrinho`                                         |
| `login.html`                        | `#/login`; retorno precisa de conversão de formato   |
| `cadastro.html`                     | `#/cadastro` + complemento na conta                  |
| `recuperar-senha.html`              | `#/recuperar-senha`                                  |
| `redefinir-senha.html`              | `#/redefinir-senha`; formato de tokens mudou         |
| `pedido-visitante.html`             | `#/pedido-visitante`; sem transporte de `redirect`   |
| `escolher-modalidade.html`          | `#/modalidade`; sem transporte de `redirect`         |
| `endereco-de-entrega.html`          | Bloco de `#/modalidade`                              |
| `finalizar-pedido.html`             | `#/finalizar-pedido`                                 |
| `finalizar-pedido-entrega.html`     | `#/finalizar-pedido-entrega`                         |
| `pedido-confirmado.html`            | `#/pedido-confirmado`; snapshot antigo não importado |
| `minha-conta.html`                  | `#/minha-conta`                                      |
| `meus-dados.html`                   | `#/meus-dados`; nome, telefone e marketing           |
| `enderecos.html`                    | `#/enderecos`                                        |
| `editar-endereco.html`              | `#/editar-endereco?id=…`; retorno checkout ausente   |
| `meus-pedidos.html`                 | `#/meus-pedidos`                                     |
| `meus-cupons.html`                  | Campo no checkout; sem página própria                |
| `programa-fidelidade.html`          | `#/programa-fidelidade?tab=meus-pontos`; saldo       |
| `localizacao.html`                  | `#/localizacao`                                      |
| `area-de-entrega.html`              | `#/area-de-entrega`                                  |
| `termos-de-uso.html`                | Sem destino React                                    |
| `politica-de-privacidade.html`      | Sem destino React                                    |

`/meu-carrinho`, `/escolher-modalidade`, `/endereco-de-entrega`, `/personalizar`,
`/promocoes`, `/meus-cupons`,
`/termos-de-uso` e `/politica-de-privacidade` não são rotas ativas.
`avaliar-pedido.html` não existe no legado; `/api/reviews` não cria uma tela.

## Publicação e validação pendentes

`vite.config.ts` gera somente `base.html`. HTML legados continuam no repositório,
mas não são incluídos no build completo. Nenhuma regra de redirect foi comprovada
na configuração examinada. A API precisa de hospedagem/configuração além do proxy
local de desenvolvimento.

- [ ] Aprovar/implementar destino dos caminhos antigos e parâmetros `id`, `redirect`, `checkout`, `tab`, `senha` e recuperação; preservar histórico sem ciclos e sem registrar tokens.
- [ ] Decidir aliases para carrinho/modalidade e links de personalização/endereço agrupados.
- [ ] Testar acesso direto, reload, voltar/avançar e troca somente de query em tela montada, por rota, no build servido.
- [ ] Conferir navegação do menu/conta/cadastro e páginas sem destino; manter legado até validar cobertura.
- [ ] Executar C01–C05 e critérios por tela da auditoria, com capturas/logs e decisões registradas.

O registro de testes de roteamento de 06/10/2026 abrangia home/biblioteca/404;
não deve ser extrapolado às rotas comerciais acrescentadas desde então.

Meus Dados e Meus Pontos têm rotas protegidas próprias. Ver [paridade da conta](paridade-conta.md).
