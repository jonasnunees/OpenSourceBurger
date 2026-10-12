# Validação da estrutura compartilhada e da home React

Comparação realizada em 12/10/2026 entre `/index.html` e `/base.html`, no navegador, com tamanhos solicitados de 1440 × 900 e 390 × 844. A escala do navegador pode alterar as dimensões CSS efetivas.

- Cabeçalho de 72 px, título Barlow Condensed, cores, logo original, botão de pedido, informações comerciais e espaçamentos comparados ao legado. O carrinho adicional foi retirado apenas do cabeçalho da home.
- Menu com ícones SVG locais, largura máxima de 320 px, ordem relativa dos destinos implementados e créditos. Promoções, cupons e fidelidade não foram adicionados porque não possuem páginas React implementadas.
- Horário de hoje obtido dos dados da API no fuso da loja. Modal apresenta domingo a sábado, dias desabilitados e horários não informados; intervalos noturnos indicam o dia seguinte.
- Aviso de loja fechada conferido com dados de teste. A indicação de abertura não promete que a loja ainda abrirá hoje; pausas de pedidos têm mensagem própria.
- Escape, clique no fundo, retorno de foco e restauração da rolagem conferidos nos diálogos. Sem rolagem horizontal na home móvel.
- O CSS legado referencia `src/styles/assets/fundo.jpg`, ausente no repositório. A busca por imagens encontrou apenas logo, favicon e artefatos de documentação; nenhuma fotografia de fundo foi criada ou substituída. Mantido o gradiente escuro visível no legado.

A API do ambiente existente não carregou as informações da loja. A comparação dos estados aberta e fechada utilizou um servidor HTTP isolado com dados de teste equivalentes ao legado; não valida conexão com o banco remoto. O estado de erro e a opção de tentar novamente foram conferidos no ambiente existente.

Verificações aprovadas: `npm run check`, `npm run build`, seis testes de configurações da loja e regras compartilhadas, e `git diff --check`.

![Home React em celular](home-react-celular.png)
