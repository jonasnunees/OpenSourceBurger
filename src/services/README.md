# Serviços

Integrações, requisições e persistência do React ficam aqui, em arquivos como
`catalog-service.ts`. Serviços não renderizam JSX nem importam páginas/componentes.
Não importar os scripts legados. Veja [as convenções](../../docs/organizacao-react.md).

`api-client.ts` centraliza requisições, timeout, cancelamento e erros. `catalog-service.ts`
consulta os produtos públicos; `account-service.ts` consulta o perfil com sessão JWT.
O acesso direto ao Neon fica exclusivamente em `server/database.ts`, atrás de `api/`.
Veja a [configuração e as permissões](../../docs/backend-neon.md).

`store-service.ts` busca e valida `/api/store`. O `StoreProvider` na raiz compartilha
o resultado entre as páginas React; novos consumidores devem usar `useStore()` em
vez de fazer requisições ou copiar configurações. O layout renderiza os estados de
carregamento, falha com nova tentativa e informações disponíveis em um único lugar.
O estado de abertura vem de `osb.is_open()`, mantendo pausa de pedidos, fuso horário,
dias habilitados e turnos que atravessam a meia-noite. As modalidades refletem as
três opções já aceitas pelo checkout: entrega, retirada e consumo no local.

A migração `003-store-contact.sql` adiciona telefone e endereço ao cadastro da loja.
Campos ainda não cadastrados são apresentados como não informados; não há fallback
para os valores dos scripts legados. Esta integração cobre a aplicação React em
`base.html`; as telas HTML legadas continuam como referência durante a transição.
