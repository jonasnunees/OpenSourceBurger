# Qualidade e testes

## Executar

Use `npm test` para verificar regras, contratos das APIs, estrutura das páginas, sintaxe de todos os módulos, isolamento do servidor e geração do site. Os testes usam o executor nativo do Node.js, sem novas dependências e sem alterar dados do banco. Os testes de publicação recriam `dist` e removem o domínio reservado usado nas verificações.

Execute `npm run build` para preparar a publicação. `npm audit --omit=dev` verifica os avisos de dependências quando houver acesso ao registro npm.

## Fluxos cobertos automaticamente

- Restaurar um produto que só existe no banco, adicionar promoção e recalcular o carrinho com preço novo, preservando observações.
- Rejeitar produto indisponível, escolhas inválidas, preços ausentes e excesso de quantidade; agrupar variantes iguais.
- Preservar seleção durante falha da API e após gravação bloqueada; lidar com JSON corrompido e permitir nova consulta.
- Calcular pontos nos limites de arredondamento aprovados e resgates em múltiplos de cinco; paginar mais de quarenta resultados.
- Impedir acesso HTTP a credenciais e backend; rejeitar métodos de gravação e responder HEAD sem corpo.
- Manter páginas com idioma, título único, descrição, um h1, atalho para conteúdo e referências locais existentes.
- Gerar saída limpa e pública, com SEO condicionado ao domínio definitivo, sem indexar páginas privadas ou previews.

## Verificação em navegador — 13/12/2026

Foram conferidos inclusão de promoção, seleção de açaí 500 ml com granola, edição para 700 ml no carrinho, observações, soma dos produtos e acesso ao carrinho pelo login. A fidelidade exibiu os lotes de 10, 20, 30 e 38 prêmios, com transferência de foco ao fim da lista. A aba Meus pontos manteve o aviso e o acesso ao login.

Em 390 × 844 e 844 × 390, as páginas informativas verificadas não apresentaram excesso de largura. Cardápio e Carrinho foram conferidos no fluxo móvel; o editor do carrinho manteve rolagem interna em paisagem. Escape fechou o diálogo e retornou o foco ao acionador. O foco das promoções foi conferido com contorno escuro sobre laranja.

Os privilégios de `osb_api` foram consultados pelo conector do banco, sem alterações: SELECT em produtos/categorias, sem gravação de produtos, CREATE no esquema ou privilégios elevados.

## Limites e verificações antes da publicação

Esta revisão não equivale a certificação WCAG nem a teste com leitor de tela ou aparelhos físicos. Lighthouse, axe e verificação de vulnerabilidades pelo registro npm não foram concluídos: o ambiente recusou o acesso ao registro e a instalação dos verificadores. Não foram adicionadas dependências incompletas.

Os testes de fluxo automatizados exercitam os módulos compartilhados; as interações de DOM foram verificadas no navegador nesta revisão. Ao alterar esses fluxos, repetir também as verificações de interface, rede lenta/offline, zoom e teclado virtual em Android/iOS.

Os cabeçalhos da Vercel entram em vigor no próximo deploy. Configurar `PUBLIC_SITE_URL` de produção antes de habilitar indexação e conferir canonical, sitemap, fontes e mapa na URL publicada. Sem essa configuração, a demonstração permanece fora dos buscadores. Dados estruturados comerciais dependem da confirmação dos dados do estabelecimento.

Falhas do catálogo geram o evento `catalogo_indisponivel` com duração nos logs do servidor. Para investigar, correlacionar com o horário e o status HTTP na hospedagem; não registrar seleções, observações, senhas ou URLs do banco.
