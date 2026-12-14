# Cadastro com Neon Auth

## Implementação

O navegador usa somente `/api/auth/*` na própria origem. O backend Node.js usa
`@neon/auth` **0.8.2**, fixado no package.json e no lockfile. O ponto de entrada
independente de framework é `@neon/auth/server`. Não instalar React ou Next.js.

O adaptador usa os componentes públicos `handleAuthRequest`, `parseSetCookies`
e `serializeSetCookie`. Não usa o cache de sessão do SDK: `/get-session` recebe
`disableCookieCache=true` e `disableRefresh=true`, e a aplicação não aceita
cookies de cache/JWT como autenticação. Tokens e respostas brutas do provedor
permanecem no servidor.

1. `POST preparar` valida nome, e-mail, telefone opcional, ofertas e aceite.
   Registra a data no servidor e devolve um rascunho cifrado em cookie HttpOnly
   de 24 horas, sem senha ou código. Isso não cria uma sessão ou um perfil.
2. `POST cadastro` recebe senha e confirmação, repete a validação e chama
   `sign-up/email`. Um contador atômico impede repetir esse cadastro com a mesma
   tentativa, mesmo entre instâncias. A unicidade da conta é aplicada pelo Neon.
   Não há repetição automática após resposta incerta. A senha não é persistida.
3. Após resposta confirmada de criação, a interface abre `confirmar-email.html`.
   `POST reenviar` chama `email-otp/send-verification-otp` com o tipo
   `email-verification`; informa apenas que o serviço aceitou a solicitação,
   sem garantir entrega nem revelar existência da conta.
4. `POST confirmar` chama `email-otp/verify-email`, exige confirmação do resultado
   e consulta a sessão vigente no Neon. Só então associa a identidade validada
   ao perfil da aplicação. Não associa usuários por coincidência de e-mail.
   Comparar o e-mail do rascunho com o da sessão apenas impede aplicar o aceite
   temporário a uma conta diferente; o ID do perfil sempre vem da sessão.
5. A gravação usa `osb.complete_signup`, com `osb.user_id` local à mesma transação.
   Perfis completos são preservados. Se a gravação falhar depois da confirmação,
   `GET estado` identifica a sessão confirmada e oferece `POST concluir`, sem
   repetir a criação ou consumir novamente o código.
6. A conclusão mostra resultado confirmado e um link interno permitido para
   continuar (Minha conta por padrão). O login e Minha conta usam a integração de sessão descrita abaixo;
   este fluxo não habilita pedidos,
   endereços, cupons ou fidelidade. Confirmação sem rascunho volta ao login.

`GET estado` revalida o serviço ao abrir a tela e voltar pelo histórico.
`POST sair` revoga no Neon antes de anunciar saída e remover o rascunho.
O carrinho permanece independente desse fluxo.

Cookies de sessão têm HttpOnly, SameSite=Lax, Path=/ e não têm Domain; usam
Secure em HTTPS. No HTTP local, apenas o nome do cookie é traduzido, pois o
prefixo `__Secure-` exige HTTPS. O backend rejeita sessões com mais de sete dias
desde a criação, mesmo que um cookie seja renovado ou reutilizado.

POSTs exigem Origin exata, JSON e o cabeçalho X-OSB-Request. Não há CORS liberado.
Rotas nativas do provedor não são expostas por um proxy genérico. Respostas são
no-store; erros nunca incluem exceções, cookies, tokens, senhas ou códigos.

## Ativação e pendências

Nenhuma migração ou configuração remota é executada pelo build ou pela API.
Sem configuração explícita, o backend retorna 503 e a interface mantém os
campos bloqueados, com nova tentativa. Para ativar:

- Aplicar uma vez `docs/migrations/20261214-cadastro.sql` no banco neondb da
  branch escolhida. Ela cria a tabela privada de limites e duas funções
  específicas; não concede INSERT/UPDATE direto em perfis ao osb_api.
- No Neon Auth da branch escolhida, manter email/senha e cadastro habilitados,
  selecionar OTP e ativar envio na criação e confirmação obrigatória.
  Manter auto_sign_in_after_verification=true, necessário para verificar a
  sessão e concluir o perfil depois do código. Nenhum outro provedor é ativado.
- Configurar AUTH_ORIGIN, NEON_AUTH_BASE_URL e AUTH_COOKIE_SECRET nos ambientes
  corretos. Usar segredos diferentes em teste e produção. Por último, habilitar
  AUTH_SIGNUP_ENABLED=true somente depois das verificações abaixo.
- Manter o remetente compartilhado somente em testes. Produção depende do
  remetente/SMTP próprio e da revisão de origens/localhost já prevista nas
  diretrizes. Não alterar essa lista ou remover origens automaticamente.

O serviço gerenciado também valida a senha. A aplicação exige 12 a 128
caracteres no cliente e no servidor. A configuração de tamanho mínimo do Neon
não é exposta no contrato de gerenciamento consultado; confirmar que a política
do serviço atende ao mínimo aprovado antes de liberar produção.

## Verificações

Os testes automatizados usam respostas controladas do provedor para cobrir
validação, duplicidade concorrente, CSRF, cookies, prazo de sessão, identidade,
erros, reenvio, conclusão após falha de perfil e ausência de credenciais em JSON.
Eles não comprovam envio ou entrega de e-mail real.

Depois da ativação, validar com conta de teste e e-mail autorizado: criação,
recebimento, código errado/expirado/reutilizado, reenvio limitado, recarga e
histórico, conclusão do perfil após falha, logout e revogação. Conferir em local
e em preview HTTPS da Vercel, com dois usuários distintos. Recuperação de senha
é uma etapa separada. O login está implementado, mas a execução com contas
reais ainda não foi validada neste ambiente.

Limitação do SDK: `handleAuthRequest` ainda não encaminha AbortSignal. A aplicação
limita a espera da resposta a 12 segundos; uma operação remota pode continuar
após esse prazo, portanto o cadastro incerto não é reenviado automaticamente.

## Registro de aplicação — 14/12/2026

- Aplicação autorizada expressamente pelo usuário na branch `production`
  (`br-snowy-mud-b52sojmm`), banco `neondb`, projeto `fragrant-smoke-49098728`.
- Migração aplicada em uma transação. A conferência corrigiu os delimitadores
  de término das funções e incluiu CREATE temporário no schema para permitir
  transferir a propriedade para osb_writer. Essa permissão foi revogada antes
  do commit; o papel continua sem CREATE no schema.
- SHA-256 do SQL aplicado:
  `7328598a14093a6526b164898859fe8093ae8e1afbf2524bb085b843e6913dc2`.
- Neon Auth relido após a alteração: confirmação obrigatória ativa, método OTP,
  envio de confirmação na criação ativo e entrada após confirmação mantida ativa.
  Envio no login, revogação no reset, SMTP e origens foram preservados.
- Conferidas as funções com proprietário osb_writer, SECURITY DEFINER e
  search_path fixo; execução permitida a osb_api e bloqueada para PUBLIC.
  osb_api continua sem INSERT/UPDATE direto em profiles e sem leitura ou escrita
  direta na tabela de limites, sem herdar osb_writer.
- Teste real no banco com o papel osb_api: gravação sem identidade recusada;
  primeira tentativa permitida e segunda bloqueada pelo contador. O contador
  de teste foi revertido em uma subtransação, sem criar perfis ou contas.
- Esta aplicação não configura variáveis locais/Vercel, não publica o site
  nem comprova entrega de e-mail. A liberação da interface continua dependente
  da configuração do backend e das verificações reais descritas acima.


## Login, manutenção de sessão e logout

A tela de login chama `POST /api/auth/entrar`. O servidor valida dados, origem,
JSON e X-OSB-Request, aplica limites atômicos de 30 tentativas por IP e 10 por
email a cada 15 minutos e encaminha somente email, password e rememberMe=false
para `sign-in/email`. Um resultado de login isolado não basta: a sessão seguinte
precisa existir, estar no prazo e ter e-mail confirmado. O navegador recebe apenas
a confirmação, o prazo efetivo e um destino da lista permitida.

`GET /api/auth/sessao` retorna 401 para sessão ausente/expirada, 403 para confirmação
pendente e 503 para indisponibilidade. `GET /api/auth/conta` aplica a mesma guarda
antes de ler o perfil. O identificador não é recebido da URL ou do formulário:
`osb.user_id` é definido a partir do Neon, localmente à transação da consulta.
O filtro explícito e a RLS existente restringem o perfil ao proprietário.
Um perfil ausente retorna 404 e permite retomar o cadastro sem inventar aceite.
Não há novas APIs de pedidos, cupons, endereços ou saldo nesta etapa.

O módulo compartilhado consulta a sessão na abertura, histórico, foco e retorno
à aba; enquanto ativa, confere também a cada minuto e no prazo de expiração.
A consulta não renova a sessão: prevalece o menor prazo entre Neon e sete dias
da criação. Ao ocultar ou abandonar a página, limpa/oculta os dados. Respostas
antigas não restauram uma interface invalidada. Mensagens entre abas pedem nova
validação, sem carregar credenciais ou conceder autorização.

Sair exige `success=true` do Neon. Só então expira o cookie de sessão e remove o
rascunho. Uma falha não encaminha nem mesmo um cookie de exclusão eventualmente
recebido na resposta de erro, permitindo repetir a revogação. O carrinho é
independente e permanece preservado.

Os destinos são caminhos exatos em `destinos-autenticacao.js`, incluindo as seis
páginas pessoais, carrinho, programa de fidelidade e sua âncora Meus pontos.
Parâmetros livres, IDs de endereços, escapes e URLs externas são rejeitados.

### Validação desta integração

- Testes de servidor com respostas controladas: login, cookie entre chamadas,
  sessão vencida/revogada/pendente, identidade e recurso alheio, erros sem segredos,
  CSRF, métodos, limites compartilhados e revogação confirmada/falha.
- Testes do módulo real de interface: consultas concorrentes, histórico e resposta
  atrasada, rede/503, confirmação pendente, logout duplicado/falho, troca de aba e
  expiração programada.
- Navegador com `node tests/fixtures/servidor-sessao.mjs`: dados fictícios Ana/Bia,
  senha incorreta, entrada, perfil, recarga, menu, retorno para cupons, logout e
  retorno pelo histórico sem conteúdo pessoal. Conferidas larguras 390×844 e
  844×390, sem rolagem horizontal nos estados observados. A fixture escuta somente
  em 127.0.0.1, não consulta Neon/banco e não é publicada pelo build.
- Metadados do Neon conferidos por leitura: RLS habilitada/forçada e política
  profiles_read por identidade; osb_api tem SELECT e não tem gravação direta.
- Pendência: AUTH_ORIGIN, NEON_AUTH_BASE_URL e AUTH_COOKIE_SECRET não estão
  configuradas localmente e AUTH_SIGNUP_ENABLED está desabilitado. A integração
  real permanece bloqueada com 503 até configurar o ambiente. Reiniciar o servidor
  local depois de configurar ou modificar o backend. Não alteramos origens,
  SMTP, contas, permissões ou serviços externos nesta tarefa.
- Ainda validar com duas contas reais em ambiente de teste e preview HTTPS da
  Vercel: cookie real, retorno após confirmação, expiração e revogação no provedor.
  Recuperação/redefinição e revogação após reset permanecem na etapa própria.

## Recuperação e redefinição

As telas usam POST /api/auth/recuperar-senha e /api/auth/redefinir-senha.
O serviço oficial recebe request-password-reset com email e redirectTo fixo;
reset-password recebe token e newPassword, sem cookies da sessão atual.
Não usar resetPasswordForEmail da camada de compatibilidade.

A habilitação exige AUTH_PASSWORD_RESET_ENABLED=true, além das variáveis de
autenticação já existentes. Antes disso, ativar e conferir
revoke_sessions_on_password_reset na branch correspondente. O reset oficial
revoga sessões na mesma transação quando essa opção está ativa. O backend não
consegue substituir essa garantia revogando apenas a sessão do navegador.

Verificação real pendente: em ambiente configurado, solicitar para uma conta de
teste, receber o e-mail, abrir o link, trocar a senha, recusar o mesmo link e um
link expirado, conferir login com nova senha e recusa da antiga, e conferir que
sessões abertas em dois navegadores são recusadas. Não usar contas pessoais de
clientes. Falhas ou timeout não têm repetição automática nem sucesso presumido.
O recebimento de e-mail, HTTPS publicado e comportamento real do provedor não
são comprovados pelos testes com respostas simuladas.

Referências: https://neon.com/docs/auth/guides/password-reset e contratos locais
em @neon/auth/dist/server.js e better-auth/dist/api/routes/password.mjs.

### Estado externo confirmado em 14/12/2026

Ativada, com autorização do usuário, a opção revoke_sessions_on_password_reset
na branch production (br-snowy-mud-b52sojmm), projeto fragrant-smoke-49098728.
Uma nova leitura confirmou true, mantendo confirmação obrigatória por OTP.

A inspeção das chaves na Vercel confirmou ausência das cinco variáveis exigidas:
AUTH_ORIGIN, NEON_AUTH_BASE_URL, AUTH_COOKIE_SECRET, AUTH_SIGNUP_ENABLED e
AUTH_PASSWORD_RESET_ENABLED. A revisão automática bloqueou sua criação por
considerar a autorização limitada à revogação no Neon. Nenhuma dessas variáveis
foi criada pela tentativa. É necessária autorização específica para gravar um
segredo novo no backend de produção e habilitar cadastro/recuperação. Depois,
publicar a revisão atual e testar com uma conta de teste e e-mail acessível.
Não considerar o fluxo completo validado enquanto essas etapas não ocorrerem.

### Configuração de produção autorizada e aplicada - 14/12/2026

Após autorização específica do usuário, criadas e conferidas na Vercel, somente
para production: AUTH_ORIGIN=https://open-source-burger.vercel.app,
NEON_AUTH_BASE_URL apontando para a integração existente, AUTH_COOKIE_SECRET
novo marcado como sensitive, AUTH_SIGNUP_ENABLED=true e
AUTH_PASSWORD_RESET_ENABLED=true. O segredo não foi registrado no código nem
nesta documentação. Mantidas as variáveis de banco existentes.

A configuração deixa de estar pendente; o registro anterior descreve o bloqueio
antes desta autorização. A tentativa de publicar o commit 6c7bbbc foi recusada
porque ele ainda não existe no GitHub. A branch remota continua em d785a48;
foi iniciada uma reconstrução dessa revisão com as novas variáveis, deployment
dpl_CuTuzM6f4ChkMBMjPRjY7NHCtQmm. Ela não contém o fluxo novo de recuperação.
Os três commits locais de HTML, CSS e integração precisam ser enviados com
`git push origin rebuild/html-css-js`. A conexão Git com o GitHub está bloqueada
neste ambiente. Após o envio, conferir o deploy automático e executar o fluxo
com e-mail real, incluindo reutilização do link e revogação das sessões.
