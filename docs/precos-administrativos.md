# Preços administrativos

Em Administração, cada produto apresenta seu preço atual e um campo de novo preço em reais. Produtos cujo tamanho ou variante substitui o preço base apresentam um campo por variante, inclusive as pausadas. Adicionais não são alterados nesta entrega.

Revisar preço abre a confirmação existente, com produto, variante, valor anterior e novo. O servidor aceita apenas centavos inteiros positivos dentro do limite do campo integer do banco. Não arredonda valores com mais de duas casas decimais. Um valor igual ao atual não gera alteração.

## Segurança e consistência

- A API exige sessão confirmada, origem própria e os controles existentes de proteção e limites. A função `osb.admin_prices_web` relê o vínculo administrativo; funcionário e cliente não podem consultar essa listagem ou gravar preços.
- A listagem retorna a versão comercial do produto. Alterações de preço ou grupos de opções incrementam essa versão por trigger, inclusive se o preço retornar ao valor anterior. A escrita bloqueia o produto e exige a versão e o preço anterior da leitura.
- A chave de tentativa segue o mecanismo administrativo existente: repetir mesma identidade e conteúdo recupera o resultado; outra entrada com a mesma chave é recusada. A gravação e a auditoria são transacionais.
- Valores de variantes são localizados pelos identificadores no catálogo bloqueado. Não aceitar índices fornecidos pelo navegador nem edição de preço base que seria substituído por variante.
- Atualizar somente `products.price_cents` ou o preço da opção substitutiva em `products.option_groups`. Não modificar pedidos, descontos, saldo ou movimentações antigas. A API pública já usa esses campos; carrinho recalcula com catálogo remoto e revisão assinada de pedido exige nova confirmação quando os valores mudam. Resgates continuam calculados a partir dos preços comerciais vigentes.

## Ativação e validação

Aplicar `migrations/020-precos-administrativos.sql` antes de publicar o código que consulta a nova função. Não publicar apenas o frontend: a listagem administrativa passa a depender dessa migração. A migração não troca preços comerciais existentes; acrescenta versão, trigger e função protegida.

Migração aplicada somente em `validacao-precos-20261216` (`br-young-night-b5hrgylt`), filha de production do projeto `fragrant-smoke-49098728`, banco `neondb`. `tests/precos-banco.sql` valida preço base e variante, persistência, versão, recusa de funcionário, repetição, chave divergente, conflito e preço zero. Os dados de teste são revertidos no próprio bloco.

117 testes automatizados aprovados, build concluído e diff sem erros de espaços. Testes de API usam dependências simuladas; testes SQL usam a branch isolada. Não houve validação visual autenticada, teste publicado nem aplicação da migração em production nesta entrega. A concorrência é protegida pelo bloqueio e versão no banco; não foi executado teste simultâneo de duas conexões nesta entrega.
