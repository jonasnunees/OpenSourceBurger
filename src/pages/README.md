# Páginas e transição

Novas páginas React ficam em subpastas por funcionalidade, com arquivos PascalCase:
`catalog/CatalogPage.tsx`. Componentes usados apenas pela página ficam junto dela.

Os arquivos `.html` diretamente nesta pasta são **LEGADO**. Permanecem no caminho
original para preservar links durante a migração. Não criar novas funcionalidades neles.
Veja [as convenções e o mapa do legado](../../docs/organizacao-react.md).
