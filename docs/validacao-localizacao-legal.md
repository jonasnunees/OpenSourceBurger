# Localização, área de entrega e documentos legais — 12/10/2026

## Migração visual completa de localização

`LocationPage` substitui a composição genérica de `StorePage` para a rota
`#/localizacao`. O legado foi comparado em HTML, CSS e script: título na barra,
endereço centralizado, botão laranja em cápsula com ícone de navegação e mapa
sem margens, cantos arredondados ou limite de largura/altura. Endereço usa
`/api/store` quando preenchido; configuração nula, vazia, em carregamento ou
indisponível preserva `Estr. do Boqueirão, Baleia, São Pedro da Aldeia - RJ` do
legado. Destinos de rota e mapa são os mesmos do legado.

A página preenche a altura disponível abaixo da barra de 72 px. Em orientação
horizontal com pouca altura, permite rolagem e preserva mapa com pelo menos
240 px, em vez de ocultar conteúdo. Estados de carregamento, erro com tentativa
novamente e endereço ausente mantêm mapa e rota disponíveis. `StorePage` agora
atende apenas a área de entrega.

Verificação reproduzível: `node scripts/location-browser-test.mjs`, com Vite na
porta 4174 e Playwright disponível (ou `AUTH_TEST_PLAYWRIGHT` apontando para o
pacote). O teste simula `/api/store` e o documento externo do iframe, compara
endereço e URLs diretamente com o legado, verifica título único, mapa de ponta
a ponta, altura mínima e ausência de overflow nas oito dimensões abaixo. Também
verifica Escape, retorno de foco, bloqueio/liberação de rolagem, fechamento pelo
fundo e pelo link de localização, loading, falha/retry e endereço ausente.
Capturas em `docs/evidencias-migracao/location-react-360x800.png` e
`location-react-1024x768.png` mostram o layout com mapa simulado. O carregamento
externo do Google Maps e os gestos dentro dele não foram comprovados por este teste.

## Comparação e implementação

- Localização: endereço remoto mantido, mapa incorporado recuperado; iframe e
  botão usam exatamente os URLs de `localizacao.html` e `CONFIG.endereco.mapLink`.
  Os destinos ficam em `src/pages/home/store-location.ts`, sem importar o legado.
- Entrega: seletor Cidade/UF, bairros com ícone e taxas em reais, ordenação
  `localeCompare('pt-BR')`, busca exclusivamente por bairro com trim e comparação
  sem distinção de caixa. Acentos permanecem significativos, como no legado:
  `ESTAÇÃO` encontra Estação; `estacao` não encontra Estação.
- Documentos: JSX próprio em `src/pages/legal/`, sem carregar HTML, scripts ou CSS
  legados. Mantidas as nove seções de cada documento, introduções, títulos,
  cláusulas, listas, destaques e data de 1º de janeiro de 2025. Só a hierarquia
  semântica dos títulos e a apresentação foram adaptadas; cláusulas não foram
  reescritas. Esta migração não faz revisão jurídica do conteúdo.
- Navegação: rotas React, menu, consentimento do cadastro e complemento de perfil,
  retorno ao cadastro e links cruzados. Consentimento abre em nova aba, mantendo
  os dados do formulário na aba original. Legado continua disponível nas URLs antigas.

## Evidências no navegador

Validação em Microsoft Edge automatizado:

- Comparação de todos os blocos de texto renderizados dos documentos React e
  legados, normalizando apenas espaços: igualdade integral nos dois documentos.
- Links cruzados Termos ↔ Privacidade, retorno a `#/cadastro` e links do menu
  abrem os destinos React. Os dois links da etapa de consentimento foram clicados;
  cada nova aba exibiu o título correto e o e-mail do formulário original permaneceu.
- Com `/api/store` simulado a partir das 14 áreas de `database/seed.json`, conferidos
  todos os nomes, ordem e valores em reais; busca com espaços, maiúsculas, acentos
  e nenhum resultado. Nenhum erro JavaScript nesses cenários.
- Quatro telas sem rolagem horizontal em 360×800, 390×844, 768×1024, 1024×768,
  800×360, 844×390, 768×360 e 1024×390. Documento legal inspecionado visualmente
  em 390×844; texto legível e conteúdo rolável.
- Menu: Escape fecha, foco volta ao botão e a rolagem do fundo fica bloqueada
  enquanto aberto. Links legais fecham o menu.

Limites: a API local real respondeu 503; a validação dos bairros usou o seed,
sem comprovar disponibilidade do banco. O navegador retornou
`ERR_NETWORK_ACCESS_DENIED` ao abrir Google Maps e o iframe externo; URLs
conferidos contra o legado, mas carregamento externo e destino visual ainda
dependem de validação em uma rede com acesso ao Google. Teclado virtual real
depende de conferência em aparelho físico.

`npm run check` e `npm run build` passaram. O build mantém o aviso de tamanho
do pacote JavaScript acima de 500 kB.
