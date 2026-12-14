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
   continuar (Minha conta por padrão). As telas pessoais e o login seguem com
   as limitações de suas próprias etapas; este fluxo não habilita pedidos,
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
e login reais são etapas separadas e não devem ser anunciados como validados.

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
