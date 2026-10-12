# Organização do código React

Cada funcionalidade nova deve ser implementada em React + TypeScript. A estrutura
abaixo é a referência durante a transição.

## Público e validação da interface

O projeto é mobile-only, para smartphones e tablets. Implementar para toque e
validar em orientação vertical e horizontal, tomando como referência larguras
CSS de 360, 390, 768 e 1024 px. Considerar pouca altura disponível, teclado virtual,
áreas de toque, legibilidade e ausência de rolagem horizontal.

Computadores não fazem parte dos critérios de aceitação. Não criar layouts ou
fluxos específicos para desktop nem interpretar automaticamente um breakpoint
amplo como computador: tablets também usam telas largas. Não depender de hover
ou detecção pelo user agent. Preservar acessibilidade e os comportamentos de
foco, teclado e fechamento dos diálogos descritos no [padrão do projeto](../AGENTS.md).

| Pasta                         | Responsabilidade                                                              | Exemplo                             |
| ----------------------------- | ----------------------------------------------------------------------------- | ----------------------------------- |
| `src/app/`                    | Inicialização, composição da aplicação, futuros providers/rotas e tema global | `App.tsx`, `main.tsx`, `styles.css` |
| `src/pages/<funcionalidade>/` | Tela React e componentes exclusivos dessa tela                                | `catalog/CatalogPage.tsx`           |
| `src/components/ui/`          | Primitivos visuais reutilizáveis                                              | `Button.tsx`, `Input.tsx`           |
| `src/components/<dominio>/`   | Componentes de domínio usados por várias telas                                | `products/ProductCard.tsx`          |
| `src/services/`               | Integrações, requisições e persistência                                       | `catalog-service.ts`                |
| `src/types/`                  | Contratos e tipos de domínio compartilhados                                   | `product.ts`                        |
| `src/utils/`                  | Funções puras, sem rede, DOM ou armazenamento                                 | `format-currency.ts`                |
| `src/assets/`                 | Imagens e ícones compartilhados                                               | `images/logo.webp`                  |

Os exemplos de catálogo/produtos indicam onde criar os próximos arquivos; não são
funcionalidades já implementadas. A demonstração existente está em
`src/pages/component-library/ComponentLibraryPage.tsx` e é composta por `App`.
Criar pastas por domínio conforme necessário, sem módulos vazios ou APIs fictícias.

## Nomes e exportações

- Pastas de funcionalidade, serviços, tipos e utilitários: `kebab-case`.
- Componentes e páginas: arquivo e exportação em `PascalCase`; páginas terminam em `Page`.
- Funções, variáveis e props: `camelCase`; tipos e interfaces: `PascalCase`.
- Hooks personalizados: `use` + `PascalCase`, por exemplo `useCart.ts`; manter junto
  da funcionalidade e promover a `src/components/hooks/` se compartilhados por telas.
- Constantes globais imutáveis: `UPPER_SNAKE_CASE`.
- Preferir exportações nomeadas. Props locais ficam no arquivo do componente;
  contratos compartilhados ficam em `src/types/`.
- Usar nomes em inglês no código novo; textos da interface continuam em português.

## Importações e dependências

Usar caminhos relativos, sem aliases configurados. Importar diretamente o arquivo:

```tsx
import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import type { Product } from '../../types/product';
import { getProducts } from '../../services/catalog-service';
import { formatCurrency } from '../../utils/format-currency';
```

O exemplo pressupõe os futuros módulos de catálogo. Agrupar imports nesta ordem:
pacotes externos, módulos internos, assets e estilos. Usar `import type` para tipos
(verificado pelo ESLint). Evitar novos arquivos de reexportação `index.ts`; o índice
existente de UI permanece compatível, mas novos consumidores importam o componente.

`app` compõe páginas; páginas usam componentes, serviços e utilitários. Componentes
compartilhados não importam páginas. Serviços podem usar tipos e utilitários, mas não
importam React ou componentes. Tipos e utilitários não dependem das camadas de UI.
Não importar scripts, HTML ou estilos do legado no React (verificado pelo ESLint).

## Estilo e verificação

```sh
npm run lint
npm run lint:fix
npm run format
npm run check
npm run build
```

ESLint verifica TypeScript, importações de tipos, regras dos hooks e a fronteira com
o legado. Prettier aplica dois espaços, aspas simples, ponto e vírgula, largura de
100 caracteres e final de linha LF. `check` exige lint sem avisos, formatação e tipos
válidos. `build` também verifica tipos e gera a base React.

O Tailwind detecta classes em `src/app/`, `src/components/` e nas páginas `.tsx` de
`src/pages/`. As regras de Git preservam LF nos arquivos verificados, inclusive no Windows.

Os comandos de formatação incluem todos os arquivos TypeScript de `src`, o tema
React e as configurações/documentos desta organização. O TypeScript e o ESLint
incluem automaticamente os novos módulos `.ts` e `.tsx` de `src`.

## Legado durante a transição

| Local                      | Identificação                                          |
| -------------------------- | ------------------------------------------------------ |
| `index.html`               | Home legada                                            |
| `src/pages/*.html`         | Telas legadas, mantidas nos caminhos originais         |
| `src/scripts/**`           | JavaScript legado, incluindo bibliotecas e integrações |
| `src/styles/**`            | CSS legado e reset usado pelo site antigo              |
| `base.html` + `src/app/**` | Entrada e infraestrutura da aplicação React            |

O legado fica fora da formatação e do lint do código novo. Os arquivos mantêm seus
nomes e URLs para não quebrar navegação. Não adicionar funcionalidades React aos
scripts antigos nem duplicar regras sem registrar a migração.

Ao migrar uma tela: consultar [o inventário](mapa-funcionalidades.md), criar sua
página na subpasta da funcionalidade, extrair integrações para serviços e funções
puras para utilitários, validar os cenários do inventário e atualizar seu status.
Remover a tela antiga e seus recursos somente depois de atualizar todos os links
e confirmar que não há consumidores restantes. A publicação completa e o roteamento
continuam sendo etapas posteriores; o build atual gera apenas a base React.
