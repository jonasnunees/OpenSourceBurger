# Revisão dos documentos legais — 1º de novembro de 2026

## Escopo e resultado

Revisão informativa dos Termos de Uso e da Política de Privacidade com base no
código disponível e em fontes oficiais brasileiras. Foram atualizadas as páginas
React e as versões HTML antigas, preservando URLs, hierarquia de títulos e estilos.
A data dos documentos passou de 01/01/2025 para 01/11/2026.
Esta análise não constitui parecer de advogado habilitado nem certifica conformidade
da operação real: contratos, configuração da infraestrutura e rotinas internas não
foram auditados.

## Correções realizadas

- Cancelamento: removida a vedação absoluta após início do preparo. Preservados os
  direitos por vício, atraso e descumprimento de oferta e o arrependimento quando
  legalmente cabível, sem criar uma exceção automática para alimentos.
- Problemas no pedido: restituição e abatimento incluídos nas soluções legais;
  crédito futuro depende da concordância do consumidor.
- Oferta: alterações posteriores não modificam unilateralmente pedidos confirmados;
  substituições dependem de concordância, com informação de preços e taxas.
- Fidelidade: removida a autorização genérica para retirar benefícios a critério
  exclusivo do estabelecimento; alterações e ajustes exigem condições claras.
- Privacidade: incluídos pedidos de convidados, dados da modalidade de pagamento,
  troco, bandeira, avaliações, autenticação e armazenamento no navegador.
- Integrações: descritas consulta ao ViaCEP, incorporação do Google Maps e abertura
  de WhatsApp, além das categorias de prestadores de infraestrutura.
- Bases legais relacionadas a finalidades; marketing opcional e separado do aceite
  contratual. Direitos do titular ampliados e prazo de acesso tratado conforme a LGPD.
- Removidas promessas não comprovadas de apagamento em 30 dias, exclusão pelo
  perfil e “criptografia de senhas”. O perfil permite editar dados e marketing;
  solicitações adicionais são direcionadas ao atendimento.
- Atualizações não implicam renúncia por uso continuado nem consentimento genérico.

## Pendências que impedem considerar a revisão definitiva

1. **Identificação do fornecedor/controlador:** confirmar razão social ou nome civil,
   CNPJ/CPF aplicável, endereço completo (número, complemento e CEP) e endereço
   eletrônico de atendimento. Não encontrados no material revisado. O nome de
   fantasia, WhatsApp e endereço de referência publicados não substituem esses dados.
   Confirmar também que o telefone do código continua sendo canal oficial monitorado.
2. **Encarregado:** identificar e divulgar o encarregado e seu contato, ou documentar
   eventual dispensa legal aplicável e manter canal efetivo. Não chamar o canal de
   “DPO” sem verificar a indicação. Avaliar a Resolução CD/ANPD nº 18/2024 e as
   regras para agentes de pequeno porte conforme o enquadramento real.
3. **Crianças e adolescentes:** `RegisterPage.tsx` aceita data com idade mínima de
   5 anos, sem fluxo de verificação do responsável identificado nesta revisão.
   Definir público e adequar cadastro, necessidade da data de nascimento e bases
   legais ao melhor interesse e ao art. 14 da LGPD. Revisar também a incidência da
   Lei nº 15.211/2025 (ECA Digital) e sua regulamentação vigente. Uma cláusula de
   assistência do responsável não resolve essa lacuna técnica e operacional.
4. **Fornecedores e exterior:** o React contém autenticação e banco Neon e o legado
   referencia Supabase. Confirmar quais versões são efetivamente servidas, nomes
   jurídicos dos fornecedores, países, suboperadores, contratos e mecanismos de
   transferência; complementar a política com informações concretas. O texto
   condicional não comprova a existência de garantias contratuais válidas.
5. **Retenção e direitos:** aprovar tabela por categoria, obrigação/prazo, descarte de
   backups, verificação de identidade e rotina para acesso e exclusão. Os textos
   não implementam uma fila de solicitações nem eliminam dados por si mesmos.
6. **Cookies e integrações:** inventariar o comportamento real em produção,
   principalmente Google Maps, autenticação e recursos externos do legado. Avaliar
   bloqueio prévio ou carregamento mediante escolha quando houver tratamento não
   necessário dependente de consentimento. Não foi acrescentado banner genérico.
7. **Operação:** confirmar atendimento, prazos de restituição, alergênicos, regras de
   pontos e comunicação de incidentes. Treinar a equipe para cumprir o texto.
   O histórico de aceite existente deve ser revisto para registrar versão e data
   dos documentos e informar alterações relevantes aos usuários existentes.

## Referências oficiais consultadas

- [LGPD, texto atualizado — Câmara dos Deputados](https://www2.camara.leg.br/legin/fed/lei/2018/lei-13709-14-agosto-2018-787077-normaatualizada-pl.html):
  princípios, bases legais, transparência, menores, conservação, direitos e segurança
  (arts. 6º–9º, 14–20, 33–36, 41 e 46–48).
- [CDC, texto atualizado — Câmara dos Deputados](https://www2.camara.leg.br/legin/fed/lei/1990/lei-8078-11-setembro-1990-365086-normaatualizada-pl.html):
  informação, vícios, oferta, restituição e cláusulas abusivas (arts. 6º, 18–20,
  25, 30, 35, 49 e 51).
- [Decreto nº 7.962/2013 — Presidência da República](https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2013/decreto/d7962.htm):
  identificação do fornecedor e atendimento no comércio eletrônico (arts. 2º, 4º e 5º).
- [Resolução CD/ANPD nº 19/2024](https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/resolucao-cd-anpd-no-19-de-23-de-agosto-de-2024):
  mecanismos para transferências internacionais; não se presume cláusula contratual
  implementada sem examinar o contrato.

## Validação

`npm run check` e `npm run build` passaram. Verificação React: conteúdo estático,
sem novos estados, efeitos, dependências ou inserção de HTML; títulos e links
semânticos preservados, conforme a skill de boas práticas React.

Validação móvel reproduzível: com Vite em `127.0.0.1:4174`, executar
`node scripts/legal-browser-test.mjs`. Compara o texto das nove seções React/HTML,
data, links cruzados e retorno ao cadastro, ausência de rolagem horizontal e acesso
ao rodapé em 360×800, 390×844, 768×1024, 1024×768, 800×360, 844×390, 768×360 e
1024×390. Não comprova cookies de terceiros, atendimento real ou teclado virtual físico.

O relatório de migração de 12/10/2026 descreve a versão anterior e permanece como
registro histórico; a igualdade com o texto de janeiro de 2025 foi superada por esta revisão.
