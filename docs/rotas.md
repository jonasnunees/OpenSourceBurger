# Rotas e compatibilidade

## Rotas ativas

| Endereço | Página |
| --- | --- |
| `/base.html` ou `/base.html#/` | Início da base React |
| `/base.html#/componentes` | Biblioteca de componentes |
| `/base.html#/<endereço desconhecido>` | Página não encontrada, com retorno ao início |

Nesta etapa usamos fragmentos (`#`) e links nativos. O navegador mantém o histórico e entrega sempre `base.html` ao servidor no acesso direto ou atualização. Não é necessário configurar fallback de SPA. Barra final é aceita; parâmetros após `?` no fragmento não alteram a seleção da página. Caminhos diferenciam maiúsculas e minúsculas. `/base.html` continua sendo uma entrada válida, agora para o início, com acesso à biblioteca pelo menu.

A página 404 é uma tela React; a resposta HTTP de `base.html` continua sendo 200. Endereços inexistentes fora de `base.html#...` dependem do servidor de hospedagem.

## Plano para os links antigos

A home comercial permanece em `/index.html` e as telas HTML continuam nos caminhos atuais durante o desenvolvimento. Não redirecionar telas antes de migrar e validar sua funcionalidade. O build desta etapa contém apenas a base React e não deve substituir o site comercial completo.

A tabela abaixo reserva os endereços das próximas páginas; eles ainda não são rotas ativas. Durante a transição, o destino será `/base.html#` seguido do caminho reservado. Na publicação integral, os caminhos poderão ser expostos sem o fragmento, após configurar fallback do servidor para a entrada React.

| Endereço antigo | Caminho reservado |
| --- | --- |
| `/index.html` | `/` |
| `/src/pages/area-de-entrega.html` | `/area-de-entrega` |
| `/src/pages/cadastro.html` | `/cadastro` |
| `/src/pages/cardapio.html` | `/cardapio` |
| `/src/pages/editar-endereco.html` | `/editar-endereco` |
| `/src/pages/endereco-de-entrega.html` | `/endereco-de-entrega` |
| `/src/pages/enderecos.html` | `/enderecos` |
| `/src/pages/escolher-modalidade.html` | `/escolher-modalidade` |
| `/src/pages/finalizar-pedido-entrega.html` | `/finalizar-pedido-entrega` |
| `/src/pages/finalizar-pedido.html` | `/finalizar-pedido` |
| `/src/pages/localizacao.html` | `/localizacao` |
| `/src/pages/login.html` | `/login` |
| `/src/pages/meu-carrinho.html` | `/meu-carrinho` |
| `/src/pages/meus-cupons.html` | `/meus-cupons` |
| `/src/pages/meus-dados.html` | `/meus-dados` |
| `/src/pages/meus-pedidos.html` | `/meus-pedidos` |
| `/src/pages/minha-conta.html` | `/minha-conta` |
| `/src/pages/pedido-confirmado.html` | `/pedido-confirmado` |
| `/src/pages/pedido-visitante.html` | `/pedido-visitante` |
| `/src/pages/personalizar.html` | `/personalizar` |
| `/src/pages/politica-de-privacidade.html` | `/politica-de-privacidade` |
| `/src/pages/programa-fidelidade.html` | `/programa-fidelidade` |
| `/src/pages/promocoes.html` | `/promocoes` |
| `/src/pages/recuperar-senha.html` | `/recuperar-senha` |
| `/src/pages/redefinir-senha.html` | `/redefinir-senha` |
| `/src/pages/termos-de-uso.html` | `/termos-de-uso` |

Ao concluir cada migração:

1. Atualizar links internos e cadastrar a página React no roteamento.
2. Preservar query strings e fragmentos usados por pedidos, personalização e recuperação de senha; validar esses parâmetros segundo o inventário de funcionalidades.
3. Configurar redirecionamento temporário 302 do endereço antigo para a tela equivalente. Após validar em produção, usar 301 para páginas públicas estáveis; manter URLs sensíveis com redirecionamento temporário e sem registrar tokens.
4. Para hospedagem sem regras de redirecionamento, manter um HTML de compatibilidade com `location.replace`, preservando parâmetros, e um link de recuperação. Não remover os arquivos antigos antes disso.
5. Testar links salvos e externos, acesso direto, atualização e voltar/avançar. Redirecionamentos devem substituir a entrada de histórico para evitar ciclos.

A configuração de publicação e os redirecionamentos das telas comerciais ficam para a migração integral, pois o provedor de hospedagem ainda não está definido.

## Validação

Executar `npm run check` e `npm run build`. No desenvolvimento e em `npm run preview`, verificar:

- Abrir `/base.html#/componentes` diretamente e recarregar: biblioteca visível.
- Abrir `/base.html`: início visível; navegar pelo menu para componentes.
- Voltar e avançar: página e item ativo do menu acompanham o endereço.
- Abrir `/base.html#/nao-existe`: página 404; clicar em voltar ao início.
- Abrir `/base.html#/componentes/` e `/base.html#/componentes?origem=teste`: biblioteca visível.
- O título do documento acompanha a página e o foco vai ao título principal.
- No desenvolvimento, `/index.html` e `/src/pages/cardapio.html` continuam acessíveis.
Validação realizada em 06/10/2026: lint, formatação, tipos e build passaram; seis cenários de resolução de endereço passaram. No navegador, desenvolvimento e preview confirmaram navegação, acesso direto, atualização, voltar/avançar e recuperação da página 404. Barra final e parâmetros também foram aceitos no preview, sem erros de console.
