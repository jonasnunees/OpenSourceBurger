# Localização, área de entrega e documentos legais — 12/10/2026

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
