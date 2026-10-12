# Integração com Neon

Status: esquema de comércio e catálogo aplicados na branch `production` do projeto
Neon `OpenSourceBurger` em 6 de outubro de 2026, após testes na branch temporária
`development`. Permissões e regras de pedidos verificadas no PostgreSQL remoto.
As APIs estão implementadas; a senha/conexão do papel restrito e o provedor de login
ainda precisam ser configurados para validar o fluxo completo da aplicação.

Atualização em 12/10/2026: criada a branch persistente `catalog-development`
(`br-young-sunset-b54bp7v0`) no projeto existente `fragrant-smoke-49098728`.
Migrações até `006-catalog-presentation.sql` e seed aplicados nessa branch;
papel `osb_api` com LOGIN configurado após autorização explícita, conexão local
verificada e Neon Auth (Managed Better Auth) ativado. `.env.local` contém as
conexões somente no servidor e permanece ignorado pelo Git. O catálogo React
foi validado usando esse banco real. A branch `production` não foi atualizada.
Não houve transferência de clientes, sessões ou pedidos do Supabase nesta etapa.
Login/cadastro com uma conta real e publicação continuam sem validação.

## Arquitetura e escopo

React → serviços em `src/services/` → `/api/*` → `server/database.ts` → Neon PostgreSQL.
O navegador nunca recebe a conexão PostgreSQL. As APIs usam o driver oficial do Neon,
SQL parametrizado, TLS, limite de espera e respostas de erro padronizadas com identificação.

Esta etapa prepara a integração do React. As páginas HTML antigas continuam usando
Supabase até a migração de suas funcionalidades. Nenhum dado ou usuário do Supabase
é transferido automaticamente. O build continua contendo somente a aplicação React.

| API                | Permissão    | Resultado                                         |
| ------------------ | ------------ | ------------------------------------------------- |
| GET /api/products  | Público      | Produtos disponíveis; preços em centavos; até 500 |
| GET /api/account   | JWT validado | Perfil do usuário ou null                         |
| GET /api/addresses | JWT validado | Endereços do usuário; até 100                     |
| GET /api/orders    | JWT validado | Pedidos do usuário; até 50 mais recentes          |

As operações de escrita passam por funções transacionais com validação de preços,
descontos, entrega e identidade. A migração `002-commerce.sql` acrescenta o esquema
de comércio completo. Veja [tabelas, operações e instalação](banco-de-dados.md).
A migração das telas e do provedor de login continua separada desta implementação.

## Configuração do banco

1. Criar um projeto Neon para OpenSourceBurger e uma branch de desenvolvimento.
2. Salvar a conexão administrativa da branch como `DATABASE_ADMIN_URL` em `.env.local`
   e executar `npm run db:migrate`, depois `npm run db:seed`. O comando de migrações
   usa histórico, checksums, transações e trava para evitar execuções simultâneas.
   Alternativamente aplicar os SQLs numerados na ordem pelo SQL Editor.
   As migrações criam o schema separado `osb` e o papel restrito `osb_api`.
   Ela não usa nem altera tabelas legadas do Supabase.
3. Definir uma senha forte para o papel criado, exclusivamente no SQL Editor:

   ```sql
   ALTER ROLE osb_api LOGIN PASSWORD '<senha-gerada-privada>';
   ```

4. Obter a conexão do Neon com o usuário `osb_api`, preferencialmente pooled, com
   `sslmode=require`. Se o papel não aparecer no seletor, substituir usuário/senha
   na conexão PostgreSQL pelo papel criado, mantendo host, banco e TLS.
5. Copiar `.env.example` para `.env.local` e preencher `DATABASE_URL` com essa conexão.
   O código rejeita a conexão do proprietário no ambiente da aplicação.
6. Executar `npm run db:verify` com a conexão restrita para conferir o acesso remoto.
   O seed já contém os dados versionados do catálogo, prêmios e entrega, sem clientes
   fictícios. A loja inicia com recebimento de pedidos desabilitado até revisão operacional.

O papel `osb_api` não é proprietário, não ignora RLS e recebe SELECT e EXECUTE somente
nas funções autorizadas. Ele não recebe escrita direta nas tabelas. As políticas
restringem o catálogo a produtos disponíveis e os dados privados ao identificador
verificado no servidor. Esse identificador é definido dentro de uma transação e
apagado ao encerrá-la, evitando vazamento de contexto entre conexões reutilizadas.
Sem contexto, perfis, endereços e pedidos retornam zero linhas; pedidos de visitantes
não são listáveis por clientes.

## Autenticação

Conectar GitHub à conta Neon autentica o desenvolvedor, não os clientes da loja.
Ative Managed Auth no Neon Console e copie a Auth Base URL para `VITE_NEON_AUTH_URL`.
O React usa `@neondatabase/auth` para cadastro, login, sessão, recuperação de senha e
obtenção do JWT atualizado em cada chamada privada. O token não é copiado para o
armazenamento próprio da aplicação.

Configure `AUTH_JWKS_URL`, `AUTH_ISSUER` e `AUTH_AUDIENCE` no servidor com os valores
oficiais apresentados para o JWT do projeto Neon Auth. A API verifica assinatura,
emissor, audiência, expiração e identificador; não use o ID enviado pelo navegador.
Ausência de configuração bloqueia o acesso privado. GitHub OAuth para acesso ao Neon
não substitui a autenticação dos clientes da loja.

Para Managed Better Auth, o JWKS fica em `<Auth Base URL>/.well-known/jwks.json`;
emissor e audiência são a **origem** da Auth Base URL (sem `/neondb/auth`), conforme
a [documentação oficial de JWT](https://neon.com/docs/auth/guides/plugins/jwt).

Após autenticar, o cliente completa o perfil comercial com telefone, nascimento e
aceite dos termos. O perfil é necessário para salvar endereços e realizar pedidos
autenticados. A recuperação de senha usa o e-mail do Neon Auth; configure o envio e o
domínio de redirecionamento no provedor antes de publicar.

## Ambientes e credenciais

| Variável                                    | Local                          | Navegador                                       |
| ------------------------------------------- | ------------------------------ | ----------------------------------------------- |
| DATABASE_URL                                | Servidor, papel restrito       | Nunca                                           |
| DATABASE_ADMIN_URL                          | Somente manutenção/verificação | Nunca; não configurar nas Functions             |
| AUTH_JWKS_URL / AUTH_ISSUER / AUTH_AUDIENCE | Verificação no servidor        | Não são segredos, mas não precisam ser expostos |
| VITE_NEON_AUTH_URL                          | Auth Base URL público          | Configuração pública do SDK Neon Auth           |
| API_PROXY_TARGET                            | Proxy local do Vite            | Não é segredo                                   |

Nenhuma variável `VITE_*` deve conter senha, conexão PostgreSQL ou token administrativo:
o Vite incorpora essas variáveis no código público. `.env*` e `.vercel/` são ignorados
pelo Git, com exceção do exemplo vazio. Use conexões distintas para desenvolvimento,
preview e produção; preview nunca deve apontar para dados reais de clientes.

## Desenvolvimento e verificação

Em dois terminais:

```sh
npm run dev:api
npm run dev
```

O Vite encaminha `/api` ao servidor local em `127.0.0.1:3000`. O servidor carrega
`.env.local`, se existir. Sem configuração, o catálogo retorna 503 e os recursos
privados sem sessão retornam 401; isso não deve ser tratado como lista vazia.

Na configuração atual de desenvolvimento, `PORT=3001` e
`API_PROXY_TARGET=http://localhost:3001` evitam conflito com a porta 3000.
O executor de migrações concede CREATE no schema ao papel interno `osb_writer`
somente dentro da transação de manutenção, para transferir a propriedade de
novas funções, e revoga essa permissão antes do commit. Isso foi conferido no Neon.
Depois da migração 006, execute também `npm run db:seed` para carregar subcategorias
e os indicadores de personalização/preço inicial; preços e disponibilidade
operacionais existentes permanecem preservados.

```sh
npm run check
npm test
npm run build
```

Os testes de permissões executam a migração em PostgreSQL isolado em memória (PGlite),
verificam isolamento entre dois clientes, ausência de acesso sem contexto, produtos
indisponíveis, pedidos de visitantes, limpeza do contexto e rejeição de escritas.
Não acessam o Neon nem comprovam que a configuração remota foi aplicada.

Para concluir a etapa, executar no ambiente Neon configurado: leitura do catálogo real,
sessão válida, rejeição de sessão inválida, leitura apenas dos registros do cliente,
bloqueio de outro cliente e conferência do papel `osb_api` sem BYPASSRLS. Confirmar
também que nenhuma conexão/credencial aparece nos arquivos públicos de `dist/`.

Na Vercel, `/api/*.ts` usa os handlers Web do runtime Node.js. Configurar as variáveis
secretas no projeto e escolher a mesma região do banco para as funções quando possível.
O deploy e a publicação completa permanecem etapas posteriores.

Referências: [driver Neon](https://github.com/neondatabase/serverless),
[armazenamento na Vercel](https://vercel.com/docs/storage),
[Functions Node.js](https://vercel.com/docs/functions/runtimes/node-js).
