# OpenSourceBurger

Aplicação de pedidos em React + TypeScript + Tailwind CSS, com Vite.

## Público e padrão de interface

O projeto é **mobile-only**, destinado a **smartphones e tablets**, com interação
por toque. As telas devem funcionar em orientação vertical e horizontal.
Implementação e validação visual seguem esse público; computadores não fazem
parte dos critérios de aceitação. Larguras maiores também devem atender tablets.

O [padrão do projeto](AGENTS.md) orienta as próximas alterações. Esse escopo não
implica bloquear o acesso por computador.

## Desenvolvimento

Requer Node.js 22.12+ (ou 24 LTS) e npm.

```sh
npm install
npm run dev
```

O servidor abre `/base.html`, a home React; a biblioteca fica em `/base.html#/componentes`. `/index.html` e os endereços antigos em `/src/pages/` abrem suas telas React equivalentes, mantendo os parâmetros. Os redirecionamentos são gerados pelo Vite, sem depender da implementação legada, que foi removida.

```sh
npm run typecheck
npm run build
npm run preview
```

`dist/` contém a aplicação React comercial e os documentos de compatibilidade dos endereços antigos. Inclui cardápio, personalização, promoções, carrinho, visitante, modalidade, endereço, checkout, confirmação, autenticação, conta, dados pessoais, endereços, pedidos, cupons, fidelidade, localização, áreas de entrega e documentos legais. Não inclui a implementação HTML legada. A publicação precisa servir as pastas geradas e configurar API e Auth separadamente.

## Organização

- `src/app/`: entrada React, composição da aplicação e tema Tailwind.
- `src/pages/<funcionalidade>/`: páginas React; a demonstração está em `component-library/`.
- `src/components/ui/`: componentes tipados de ações, formulários, seleção, busca, quantidade, modal e estados de conteúdo.
- `src/services/`, `src/types/` e `src/utils/`: integrações, contratos compartilhados e funções puras.
- `server/`, `api/` e `database/`: backend, endpoints HTTP, migrações e catálogo inicial.
- `src/assets/`: imagens e ícones compartilhados.

As [convenções de organização React](docs/organizacao-react.md) definem onde implementar
cada funcionalidade, nomes, importações e limites entre frontend e servidor. Use `npm run format`
para formatar o código novo e `npm run check` para verificar estilo, formatação e tipos.

O tema mantém o laranja, os fundos escuros, Nunito e Barlow Condensed. As fontes são carregadas pela API do Google Fonts com `display=swap`; os arquivos locais foram removidos. Sem acesso ao Google Fonts, o navegador usa sans-serif.

Os componentes têm estados de carregamento/desabilitado, associação de rótulos e mensagens de erro, e modal nativo com navegação por teclado. A página de demonstração não faz pedidos nem acessa o backend.

A [base de componentes compartilhados](docs/componentes-ui.md) documenta os contratos,
os tokens visuais e a composição de estados. Em `/base.html#/componentes`, o exemplo
interativo de cardápio combina busca, categoria, adicional, quantidade e total, pronto
como referência dos componentes usados nas telas comerciais.

## Verificação e publicação

`npm run check`, `npm test` e `npm run build` verificam estilo, tipos, regras e
compilação. `npm run test:browser` gera o build e executa autenticação, conta,
localização, documentos legais, compatibilidade de URLs, compras e verificações automatizadas de
acessibilidade. Requer Microsoft Edge e usa a porta local 4174; as evidências
ficam em `tmp/audit/migration`.

A [integração com Neon](docs/backend-neon.md) contém as APIs do React, configurações
de ambiente, tratamento de falhas e permissões. O [banco comercial](docs/banco-de-dados.md)
inclui migrações, catálogo existente, pedidos transacionais, cupons e fidelidade.
Banco remoto, API e Neon Auth precisam estar configurados para validar os fluxos reais.

Os testes usam dados sintéticos e banco descartável, sem carregar `.env.local`.
O catálogo inicial versionado fica em `database/seed.json`; os metadados de
apresentação ficam em `src/services/customization-details.ts`.

1. Validar os fluxos comerciais no ambiente integrado com API, banco e Auth.
2. Configurar API, banco e Auth conforme `.env.example` e a documentação do backend.
3. Publicar a aplicação e verificar os endereços antigos no ambiente hospedado.

Referências: [Vite](https://vite.dev/guide/), [Tailwind com Vite](https://tailwindcss.com/docs/installation/using-vite) e [React com TypeScript](https://react.dev/learn/typescript).

O [plano de rotas e compatibilidade](docs/rotas.md) define os endereços ativos, a página 404, os destinos implementados para as telas antigas e a preservação dos parâmetros e os cenários de validação.

## Licença e termos do serviço

O OpenSourceBurger é um sistema de código fechado com licença proprietária de
uso gratuito exclusivamente pelo site, sem distribuição para instalação ou
hospedagem própria. Consulte a [licença](LICENSE). A gratuidade do software não inclui
produtos, entrega ou serviços adicionais. O nome do projeto não indica uma
licença open source.

Os [Termos de Uso do serviço](src/pages/legal/TermsPage.tsx) são apresentados
na aplicação em `/base.html#/termos-de-uso`; a Política de Privacidade está em
`/base.html#/politica-de-privacidade`.

Direitos validamente concedidos em versões anteriores permanecem preservados.
Dependências e contribuições de terceiros mantêm suas próprias licenças e avisos.

Antes da publicação dos documentos, confirmar a titularidade das contribuições,
os avisos exigidos pelas dependências e a identificação completa do fornecedor
(nome ou razão social, CPF/CNPJ quando aplicável, endereço e contato). O nome do
titular da licença foi mantido conforme o aviso de copyright anterior; isso não
comprova a identidade jurídica do estabelecimento. Recomenda-se revisão jurídica
considerando a operação real e a legislação aplicável.
