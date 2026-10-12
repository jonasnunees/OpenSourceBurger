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

O servidor abre `/base.html`, o início da base React; a biblioteca fica em `/base.html#/componentes`. A home antiga continua em `/index.html`, e as demais telas em `/src/pages/`, disponíveis durante o desenvolvimento.

```sh
npm run typecheck
npm run build
npm run preview
```

Nesta etapa, `dist/` contém somente a biblioteca React; não substitui o site completo e não inclui as telas legadas. A migração das páginas e a configuração de publicação serão feitas nas próximas etapas.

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
para servir de base à primeira tela real.

## Próximas etapas

A [integração com Neon](docs/backend-neon.md) contém as APIs do React, configurações
de ambiente, tratamento de falhas e permissões. O [banco comercial](docs/banco-de-dados.md)
inclui migrações, catálogo existente, pedidos transacionais, cupons e fidelidade.
Criar/configurar o banco remoto e migrar o login são pendências antes de validar o acesso real.

O [inventário de funcionalidades para a migração](docs/mapa-funcionalidades.md) registra páginas, integrações, armazenamento, regras, problemas anteriores e cenários de preservação. Os [dados sintéticos de desenvolvimento](docs/fixtures/desenvolvimento.json) são exclusivos para mocks locais.

1. Migrar cardápio e componentes de produtos, mantendo os dados existentes.
2. Migrar as primeiras telas usando as rotas e o menu compartilhado existentes.
3. Migrar carrinho e checkout, com testes dos fluxos e regras de negócio.
4. Migrar autenticação e área da conta.

Referências: [Vite](https://vite.dev/guide/), [Tailwind com Vite](https://tailwindcss.com/docs/installation/using-vite) e [React com TypeScript](https://react.dev/learn/typescript).

O [plano de rotas e compatibilidade](docs/rotas.md) define os endereços ativos, a página 404, os destinos reservados para as telas antigas e os cenários de validação.
