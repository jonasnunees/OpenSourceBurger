# Validação do cardápio React

Validado em 12/10/2026 no navegador, com a API local e o PostgreSQL real do Neon
na branch `catalog-development`. Nenhum pedido foi enviado à loja.

## Catálogo e estrutura

O extrator existente agora preserva IDs e nomes das subcategorias, personalização
e o indicador “a partir de”. Esses metadados ficam na tabela existente `osb.products`,
pela migração 006 e pelo seed existente; o React continua lendo `/api/products`.
Não existe catálogo estático alternativo no frontend. A consulta ordena categorias
pela configuração do banco e produtos pela posição original.

A conferência dos 88 produtos do banco contra o seed extraído encontrou zero
diferenças em nomes, descrições, preços, categoria, posição e subcategoria.
Todos os 88 produtos estavam disponíveis. A API continua aplicando a política
existente que oculta produtos indisponíveis. A categoria de promoções já existente
no banco foi mantida após as categorias do legado.

## Navegador

- Gelados inicia selecionado; abas exibem apenas a categoria escolhida.
- Batatas e Bebidas preservam subcategorias, com a primeira aberta inicialmente.
  Accordions abrem/fecham e preservam o estado ao alternar categorias e buscar.
- Busca “coca” encontra cinco bebidas fora da categoria selecionada; “acai”
  encontra produtos sem exigir acentos. Termo inexistente apresenta estado vazio.
  Limpar a busca restaura categoria, accordions e posição das abas.
- Inclusão direta de Batata Pequena e Coca Cola Lata atualiza quantidade, badge e
  barra Fechar Pedido. Açaí personalizado de 200 ml é incluído por R$ 6,00.
- Fechar Pedido abre o carrinho com três produtos e total R$ 22,00. Remoção
  recalcula valores; após remover os itens de teste, a barra desaparece.
- Escape fecha o modal, restaura foco no botão de inclusão e libera rolagem.
  Em 740 × 360 CSS, o modal permanece rolável, com bloqueio da página de fundo.
- Larguras CSS efetivas 360, 390, 768 e 1024 foram conferidas, incluindo tablet
  vertical 768 × 1024 e horizontal 1024 × 768. Sem rolagem horizontal da página;
  abas mantêm rolagem própria. Controles de quantidade têm áreas de 44 × 44 px.
- Console sem erros ou avisos durante os percursos finais. Teclado virtual físico
  e aparelhos reais não foram usados; pouca altura foi conferida no navegador.

![Cardápio com subcategorias, quantidade e barra de pedido](cardapio-react-celular.png)

## Verificação técnica e limites

`npm run check`, `npm run build` e 44 testes passaram. O teste de migrações foi
executado novamente após acrescentar a conferência da revogação de CREATE.
`db:verify` confirmou conexão, papel restrito e isolamento sem sessão no Neon.
Nenhuma conexão ou senha PostgreSQL foi encontrada nos arquivos públicos do build.
O build apresenta aviso de tamanho do bundle após ativar o SDK de autenticação.

Neon Auth está provisionado e configurado; login/cadastro real não foi testado.
Produção, publicação e transferência de clientes/pedidos do Supabase permanecem
fora desta validação. A produção precisa receber as migrações e o seed antes
de publicar o frontend atualizado.
