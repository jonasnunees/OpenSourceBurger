# Organização do código React

Cada funcionalidade nova deve ser implementada em React + TypeScript. A estrutura
abaixo define a organização da aplicação.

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

| Pasta                         | Responsabilidade                                                       | Exemplo                             |
| ----------------------------- | ---------------------------------------------------------------------- | ----------------------------------- |
| `src/app/`                    | Inicialização, composição da aplicação, providers, rotas e tema global | `App.tsx`, `main.tsx`, `styles.css` |
| `src/pages/<funcionalidade>/` | Tela React e componentes exclusivos dessa tela                         | `catalog/CatalogPage.tsx`           |
| `src/components/ui/`          | Primitivos visuais reutilizáveis                                       | `Button.tsx`, `Input.tsx`           |
| `src/components/<dominio>/`   | Componentes de domínio usados por várias telas                         | `catalog/ProductCard.tsx`           |
| `src/services/`               | Integrações, requisições e persistência                                | `catalog-service.ts`                |
| `src/types/`                  | Contratos e tipos de domínio compartilhados                            | `product.ts`                        |
| `src/utils/`                  | Funções puras, sem rede, DOM ou armazenamento                          | `format-currency.ts`                |
| `src/assets/`                 | Imagens e ícones compartilhados                                        | `images/logo.webp`                  |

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

Agrupar imports nesta ordem:
pacotes externos, módulos internos, assets e estilos. Usar `import type` para tipos
(verificado pelo ESLint). Evitar novos arquivos de reexportação `index.ts`; o índice
existente de UI permanece compatível, mas novos consumidores importam o componente.

`app` compõe páginas; páginas usam componentes, serviços e utilitários. Componentes
compartilhados não importam páginas. Serviços podem usar tipos e utilitários, mas não
importam React ou componentes. Tipos e utilitários não dependem das camadas de UI.
O frontend consome a API por serviços HTTP; não importa módulos do servidor.

## Estilo e verificação

```sh
npm run lint
npm run lint:fix
npm run format
npm run check
npm run build
```

ESLint verifica TypeScript, importações de tipos, regras dos hooks e a separação entre frontend e servidor. Prettier aplica dois espaços, aspas simples, ponto e vírgula, largura de
100 caracteres e final de linha LF. `check` exige lint sem avisos, formatação e tipos
válidos. `build` também verifica tipos e gera a base React.

O Tailwind detecta classes em `src/app/`, `src/components/` e nas páginas `.tsx` de
`src/pages/`. As regras de Git preservam LF nos arquivos verificados, inclusive no Windows.

Os comandos de formatação incluem todos os arquivos TypeScript de `src`, o tema
React e as configurações/documentos desta organização. O TypeScript e o ESLint
incluem automaticamente os novos módulos `.ts` e `.tsx` de `src`.

## Entrada e compatibilidade

`base.html` e `src/app/main.tsx` inicializam a aplicação. O Vite gera os
redirecionamentos de endereços antigos a partir de `src/app/routes.ts`; esses
documentos não dependem de HTML, JavaScript ou CSS legados no repositório.
Consulte [as rotas](rotas.md) para os destinos e parâmetros preservados.
