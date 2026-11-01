# OpenSourceBurger

Migração gradual de HTML/CSS/JavaScript para React + TypeScript + Tailwind CSS, com Vite.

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

O servidor abre `/base.html`, a home React; a biblioteca fica em `/base.html#/componentes`. `/index.html` e os HTML antigos em `/src/pages/` abrem suas telas React equivalentes, mantendo os parâmetros. O código legado permanece no repositório como referência.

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
- `src/pages/*.html`, `src/scripts/` e `src/styles/`: telas e código **legado** durante a migração.
- `src/assets/`: imagens e ícones compartilhados.

As [convenções de organização React](docs/organizacao-react.md) definem onde implementar
cada funcionalidade, nomes, importações e limites com o legado. Use `npm run format`
para formatar o código novo e `npm run check` para verificar estilo, formatação e tipos.

O tema mantém o laranja, os fundos escuros, Nunito e Barlow Condensed. As fontes são carregadas pela API do Google Fonts com `display=swap`; os arquivos locais foram removidos. Sem acesso ao Google Fonts, o navegador usa sans-serif.

Os componentes têm estados de carregamento/desabilitado, associação de rótulos e mensagens de erro, e modal nativo com navegação por teclado. A página de demonstração não faz pedidos nem acessa o backend.

A [base de componentes compartilhados](docs/componentes-ui.md) documenta os contratos,
os tokens visuais e a composição de estados. Em `/base.html#/componentes`, o exemplo
interativo de cardápio combina busca, categoria, adicional, quantidade e total, pronto
como referência dos componentes usados nas telas comerciais.

## Próximas etapas

A [auditoria de 01/11/2026](docs/auditoria-2026-11-01.md) registra correções,
verificações do banco configurado, limites de segurança/SEO e como repetir a
regressão. `npm run test:browser` gera o build e executa autenticação, conta,
localização, comparação com o legado, compras e verificações automatizadas de
acessibilidade. Requer Microsoft Edge e usa a porta local 4174; as evidências
ficam em `tmp/audit/migration`.

A [integração com Neon](docs/backend-neon.md) contém as APIs do React, configurações
de ambiente, tratamento de falhas e permissões. O [banco comercial](docs/banco-de-dados.md)
inclui migrações, catálogo existente, pedidos transacionais, cupons e fidelidade.
Banco remoto, API e Neon Auth precisam estar configurados para validar os fluxos reais.

O [inventário de funcionalidades para a migração](docs/mapa-funcionalidades.md) registra páginas, integrações, armazenamento, regras, problemas anteriores e cenários de preservação. Os [dados sintéticos de desenvolvimento](docs/fixtures/desenvolvimento.json) são exclusivos para mocks locais.

1. Validar os fluxos comerciais no ambiente integrado com API, banco e Auth.
2. Concluir os critérios de paridade e reconciliar os dados legados conforme a auditoria.
3. Publicar a aplicação e verificar os endereços antigos no ambiente hospedado.

Referências: [Vite](https://vite.dev/guide/), [Tailwind com Vite](https://tailwindcss.com/docs/installation/using-vite) e [React com TypeScript](https://react.dev/learn/typescript).

O [plano de rotas e compatibilidade](docs/rotas.md) define os endereços ativos, a página 404, os destinos implementados para as telas antigas e a preservação dos parâmetros e os cenários de validação.
