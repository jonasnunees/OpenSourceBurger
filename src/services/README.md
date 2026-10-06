# Serviços

Integrações, requisições e persistência do React ficam aqui, em arquivos como
`catalog-service.ts`. Serviços não renderizam JSX nem importam páginas/componentes.
Não importar os scripts legados. Veja [as convenções](../../docs/organizacao-react.md).

`api-client.ts` centraliza requisições, timeout, cancelamento e erros. `catalog-service.ts`
consulta os produtos públicos; `account-service.ts` consulta o perfil com sessão JWT.
O acesso direto ao Neon fica exclusivamente em `server/database.ts`, atrás de `api/`.
Veja a [configuração e as permissões](../../docs/backend-neon.md).
