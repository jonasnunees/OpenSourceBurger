# Paridade da área Minha Conta — 12/10/2026

Comparação do HTML e scripts legados com React e as APIs existentes. Não houve
consulta nem gravação de dados de clientes em produção.

| Área              | Legado                                                                                               | Resultado atual                                                                                                                                                                                                                                                                             |
| ----------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Minha Conta       | Nome, dados, pedidos, endereços, cupons, pontos, senha, sair e exclusão incompleta                   | Menu restaurado; nome consultado no perfil, erro e nova tentativa; cadastro incompleto preservado. Logout retorna ao início e informa falhas.                                                                                                                                               |
| Meus Dados        | Nome completo, telefone opcional, consentimento de marketing; e-mail da autenticação somente leitura | `#/meus-dados`: consulta e PUT da API existente; máscara de telefone, validação, sucesso, erro, nova tentativa e bloqueio durante envio. E-mail não é enviado; nascimento e termos não são alterados.                                                                                       |
| Endereços         | Até cinco, principal primeiro, cadastro/edição, principal único, impedir excluir principal           | Fluxos atuais preservados; consulta de CEP pelo serviço ViaCEP existente com preenchimento manual em caso de falha; confirmação acessível de exclusão na lista e também no editor; ID desconhecido/de outro cliente não libera edição. Falha na listagem não se apresenta como lista vazia. |
| Principal         | Definir outro antes de excluir                                                                       | API/banco continuam responsáveis pela atomicidade e pelo limite; interface impede exclusão do principal.                                                                                                                                                                                    |
| Histórico         | Data, código, modalidade, status, total e detalhes expansíveis                                       | Histórico privado, estados vazio/erro/carregando e detalhes por pedido com controle nativo expansível. Itens, opções, observações, subtotais, entrega, desconto, total, pagamento, troco e endereço/referência disponíveis são exibidos.                                                    |
| Cupons            | Página de aplicação, não uma carteira pessoal de cupons                                              | O destino funcional é o checkout, que valida via `/api/coupons`. O menu indica aplicação ao finalizar e leva ao carrinho para seguir o fluxo. Sem link à página Supabase legada e sem inventar listagem de cupons disponíveis.                                                              |
| Fidelidade        | Programa, meus pontos e prêmios estáticos                                                            | `#/programa-fidelidade?tab=meus-pontos` consulta `/api/loyalty` autenticada. Exibe saldo, inclusive zero, erro e nova tentativa. Não anuncia prêmios resgatáveis; não existe API de resgate. A apresentação completa do programa segue pendente.                                            |
| Senha             | Recuperação de senha                                                                                 | Menu usa `#/recuperar-senha`, destino já implementado.                                                                                                                                                                                                                                      |
| Exclusão de conta | Botão chama alert de funcionalidade em desenvolvimento                                               | Limitação visível, sem botão que prometa exclusão. A API de conta aceita GET/POST/PUT, sem DELETE; apagar identidade exige integração de servidor ainda ausente.                                                                                                                            |

## Avaliação: destino ausente confirmado

`src/scripts/meus-pedidos.js`, em `htmlAvaliacao`, monta
`avaliar-pedido.html?id=<pedido>` para pedidos finalizados não avaliados. O arquivo
não existe entre as páginas versionadas. O legado busca estrelas em `avaliacoes`,
mas o histórico atual não retorna a nota. `/api/reviews` e `osb.review_order`
existem para gravação autenticada; a existência da operação não supre página,
consulta da avaliação ou regras de apresentação. A resolução nesta etapa é
registrar a lacuna e não expor link quebrado nem estrelas fictícias. Uma futura
migração precisará definir consulta das notas e interface usando os recursos reais.

## Isolamento

Perfil, endereços, histórico e pontos usam token obtido da sessão vigente. O cliente
não envia ID do proprietário. As leituras filtram pelo usuário autenticado e o banco
mantém RLS; as escritas usam funções autorizadas. A API de perfil permite somente
nome, telefone e marketing no PUT. A árvore de páginas é remontada quando muda o
ID da sessão, descartando estado da conta anterior; visitantes aguardam o
redirecionamento sem montar páginas privadas. Leituras cancelam respostas tardias
quando a página é desmontada. Alterar somente a query do fragmento também atualiza
a aplicação, incluindo o ID do editor.

## Validação

- `npm run check` e `npm run build` passaram. Build mantém aviso de bundle acima de 500 kB.
- `npm test`: 52 testes passaram, incluindo atualização de perfil com campos imutáveis,
  isolamento por cliente com RLS, endereços, pedidos, pontos e bloqueio de visitantes.
- `scripts/account-browser-test.mjs`: dados e autenticação simulados, sem produção.
  Exercita menu, e-mail somente leitura, edição permitida, telefone vazio, consentimento,
  validação, retorno com nome atualizado, saldo, falha/retry e troca Alice → Bob.
  Confere listagem, principal, exclusão confirmada, consulta de CEP, edição e ID estranho.
- Viewports: 360×800, 390×844, 768×1024, 1024×768, 800×360, 844×390 e
  768×360; sem rolagem horizontal em conta, dados, endereços, editor e pedidos.
  Modal com bloqueio de rolagem, Escape e retorno de foco; detalhes expansíveis.
- O teste automatizado não substitui a inspeção em aparelho físico com teclado
  virtual nem comprova a configuração de autenticação e banco da produção.

Para repetir o teste de interface, iniciar Vite na porta 5173 e executar
`node scripts/account-browser-test.mjs`, com `AUTH_TEST_PLAYWRIGHT` apontando para
a instalação de Playwright quando não estiver disponível nas dependências locais.
