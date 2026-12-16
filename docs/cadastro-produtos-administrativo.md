# Cadastro de produtos

Administração → Cadastro de produtos permite buscar, criar e editar nome, descrição, categoria, imagem por referência e arquivamento. Novos produtos são simples e começam pausados, com preço inicial positivo. Configurar opções e adicionais na gestão existente e ativar em Disponibilidade após conferir o cadastro. Preços existentes continuam na gestão própria, sem serem sobrescritos por uma edição de nome ou descrição.

Usar as nove categorias existentes do cardápio. Promoções ficam para a entrega própria: não criar produtos nessa categoria nem mover ofertas por este formulário. Identificadores de produtos são gerados no servidor e preservados nas edições.

## Arquivamento e segurança

- Revisar os dados antes da confirmação. Exigir sessão confirmada, administrador no banco, validações e proteções de origem e limite existentes.
- A versão comercial passa a abranger alterações nos campos do produto, inclusive nome, categoria, imagem, disponibilidade e arquivamento. Bloquear a linha e conferir a versão antes de editar. Gravação, auditoria de antes/depois e tentativa idempotente são transacionais.
- Arquivar força indisponibilidade e preserva o registro e seus identificadores. Uma tentativa de reativar vendas enquanto arquivado é recusada pelo banco, inclusive pela API anterior. Restaurar o cadastro mantém as vendas pausadas até ativação explícita no controle de disponibilidade.
- Não excluir produtos ou reescrever itens, nomes, preços, descontos, resgates ou movimentações dos pedidos anteriores. Produtos arquivados saem da API pública por sua indisponibilidade. Carrinho e finalização revalidam o catálogo atual; registro repete a comparação sob bloqueio.

## Imagens e exibição pública

Aceitar referência opcional no formato `/src/assets/images/products/nome.webp` ou na pasta `promotions`, com nome seguro e extensão webp, png, jpg, jpeg ou svg. Não aceitar URLs externas, dados embutidos, caminhos de API, parâmetros ou travessia de diretórios. A imagem precisa existir no conteúdo publicado. O cadastro oferece prévia; imagem ausente ou referência vazia permite apresentação textual de imagem indisponível.

A migração 024 grava as 87 referências de imagem já existentes em `catalogImages`, sem trocar referências persistidas previamente. O cardápio passa a usar `imageUrl` da API como fonte de imagem, inclusive para produtos novos. Referência vazia não é substituída silenciosamente pela imagem antiga. O mapa local permanece apenas para compatibilidade de respostas antigas sem esse campo; não prevalece sobre a referência informada pela API.

`imageUrl` é dado de apresentação e fica fora da comparação comercial de catálogo usada por `web_order`; o servidor remove somente esse campo antes de enviar a projeção comercial ao banco. Nome, categoria, preço, disponibilidade e opções continuam sujeitos à revalidação existente.

## Validação e ativação

Migração 024 aplicada após autorização explícita em 16/12/2026 somente na branch `validacao-precos-20261216` (`br-young-night-b5hrgylt`), banco `neondb`, projeto `fragrant-smoke-49098728`. Adiciona arquivamento, função administrativa protegida, amplia o trigger de versão e inicializa as referências atuais de imagem. Não muda preços, pedidos ou a disponibilidade dos produtos originais.

Testes SQL aprovados para recusa de funcionário, categorias, cadastro pausado, persistência, repetição, auditoria única, ativação, edição, categoria, remoção de referência de imagem, arquivamento, recusa de reativação indevida, conflito de versão, referências e categorias inválidas, restauração pausada e preservação de pedido anterior. Massa revertida; conferidos 88 produtos, 87 imagens referenciadas, zero arquivados e zero eventos sintéticos de cadastro. API sem INSERT/UPDATE direto, função administrativa executável pela API, ausência de EXECUTE para PUBLIC e remoção de CREATE de osb_writer.

134 testes automatizados aprovados, build concluído, diff conferido e 87 arquivos de imagem encontrados no projeto. Testes locais de servidor usam dependências simuladas; SQL também exercitado na branch isolada. Não houve revisão visual autenticada nem teste simultâneo de duas conexões nesta entrega. Produção e publicação permanecem pendentes. Aplicar as migrações 020 a 024 antes de publicar o conjunto atual.
