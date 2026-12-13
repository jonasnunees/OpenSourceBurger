# Conexão com o banco

O projeto reutiliza o banco `neondb` do projeto Neon `OpenSourceBurger`, na branch `production`. A base foi verificada sem alterar tabelas ou dados. A branch Git `rebuild/html-css-js` continua independente da branch do banco.

## Executar localmente

Use Node.js 22 ou superior. Execute `npm install`, configure `DATABASE_URL` em `.env.local` conforme `.env.example` e execute `npm run db:verificar`. A conexão deve usar o papel existente `osb_api`, com SSL e preferencialmente o endereço com `-pooler`. Não use a conta proprietária.

Execute `npm run dev` e abra `http://127.0.0.1:3000`. O site e a API funcionam na mesma origem. `/api/conexao` retorna somente a disponibilidade do banco; `npm run db:verificar` confirma o banco, o papel e a quantidade de produtos pelo terminal.

O servidor local disponibiliza apenas `index.html`, `pages/` e `src/`. `.env.local` é ignorado pelo Git e não deve ser compartilhado. Credenciais nunca devem ficar em JavaScript do navegador.

## Hospedagem

`npm run build` copia os arquivos públicos para `dist/`. Na Vercel, `api/conexao.js` é uma função Node.js separada do site estático. Configure `DATABASE_URL` no ambiente apropriado da Vercel antes de testar a rota publicada. Não é necessário publicar para verificar a conexão localmente. Hospedagens exclusivamente estáticas não executam a API.

## Escopo desta etapa

A conexão e a verificação estão disponíveis. As páginas ainda usam as configurações locais e o login continua visual. Produtos, autenticação, pedidos e fidelidade serão integrados por funcionalidade, com validação e autorização no backend. As regras antigas do banco, especialmente as de fidelidade, precisam ser revisadas antes de habilitar gravações na nova versão. Não executar as migrações ou a carga inicial da `main` automaticamente sobre a base existente.

## Cardápio conectado

O cardápio agora consulta `GET /api/produtos`. Execute `npm run dev` e acesse `/pages/cardapio.html`; abrir o HTML diretamente ou pelo Live Server não executa o backend. Na Vercel, configure DATABASE_URL para que a função possa consultar o Neon.

A API retorna apenas os dados comerciais dos produtos disponíveis. As imagens individuais continuam locais. Na falha de rede, o cardápio permite tentar novamente e não oferece preços locais como substitutos. A restauração da seleção usa os preços e opções recebidos do banco.

Esta etapa integra o cardápio. As páginas de promoções e fidelidade ainda usam suas configurações locais; sua migração será feita separadamente. Nenhuma compra, autenticação ou gravação foi habilitada.
