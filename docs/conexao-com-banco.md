# Conexão com o banco

O projeto reutiliza o banco `neondb` do projeto Neon `OpenSourceBurger`, na branch `production`. A base foi verificada sem alterar tabelas ou dados. A branch Git `rebuild/html-css-js` continua independente da branch do banco.

## Executar localmente

Use Node.js 22 ou superior. Execute `npm install`, configure `DATABASE_URL` em `.env.local` conforme `.env.example` e execute `npm run db:verificar`. A conexão deve usar o papel existente `osb_api`, com SSL e preferencialmente o endereço com `-pooler`. Não use a conta proprietária.

Execute `npm run dev` e abra `http://127.0.0.1:3000`. O site e a API funcionam na mesma origem. `/api/conexao` retorna somente a disponibilidade do banco; `npm run db:verificar` confirma o banco, o papel e a quantidade de produtos pelo terminal.

O servidor local disponibiliza apenas `index.html`, `pages/` e `src/`. `.env.local` é ignorado pelo Git e não deve ser compartilhado. Credenciais nunca devem ficar em JavaScript do navegador.

## Hospedagem

`npm run build` copia os arquivos públicos para `dist/`. Na Vercel, `api/conexao.js` é uma função Node.js separada do site estático. Configure `DATABASE_URL` no ambiente apropriado da Vercel antes de testar a rota publicada. Não é necessário publicar para verificar a conexão localmente. Hospedagens exclusivamente estáticas não executam a API.

## Escopo desta etapa

A conexão e a verificação estão disponíveis. Cardápio, Promoções, Carrinho e prêmios de Fidelidade consultam o catálogo remoto; o login continua visual. Produtos, autenticação, pedidos e fidelidade serão integrados por funcionalidade, com validação e autorização no backend. As regras antigas do banco, especialmente as de fidelidade, precisam ser revisadas antes de habilitar gravações na nova versão. Não executar as migrações ou a carga inicial da `main` automaticamente sobre a base existente.

## Cardápio conectado

O cardápio agora consulta `GET /api/produtos`. Execute `npm run dev` e acesse `/pages/cardapio.html`; abrir o HTML diretamente ou pelo Live Server não executa o backend. Na Vercel, configure DATABASE_URL para que a função possa consultar o Neon.

A API retorna apenas os dados comerciais dos produtos disponíveis. As imagens individuais continuam locais. Na falha de rede, o cardápio permite tentar novamente e não oferece preços locais como substitutos. A restauração da seleção usa os preços e opções recebidos do banco.

Cardápio, Promoções, Carrinho e prêmios de Fidelidade compartilham GET /api/produtos. Textos, imagens e referências de demonstração dos brindes continuam nas configurações locais. Nenhuma compra, autenticação ou gravação foi habilitada.

## Publicação, SEO e diagnóstico

Configure PUBLIC_SITE_URL com a origem HTTPS definitiva no ambiente de produção da Vercel (exemplo de formato: https://seu-dominio). O build gera canonical, Open Graph, robots.txt e sitemap.xml sem inventar domínio. Sem essa variável, e nos previews, o build fica com noindex. Login e Carrinho permanecem fora do sitemap e com noindex em todos os ambientes.

O build limpa dist antes da cópia. Nunca coloque credenciais em src. Os cabeçalhos em server/cabecalhos.js são replicados em vercel.json e verificados pelos testes. Falhas de /api/produtos registram somente catalogo_indisponivel e duracaoMs nos logs da função, sem detalhes do driver ou credenciais.

A auditoria de 13/12/2026 confirmou via consulta somente de leitura que osb_api não tem privilégios elevados, CREATE no esquema osb nem INSERT/UPDATE/DELETE/TRUNCATE em osb.products; possui SELECT em produtos e categorias. Nenhum privilégio foi alterado.
