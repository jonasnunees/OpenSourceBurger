# Diretrizes do OpenSourceBurger

Este documento reúne as decisões aprovadas para o desenvolvimento do projeto. Deve ser consultado antes de implementar ou alterar telas. Novas decisões devem ser registradas aqui; propostas ainda não aprovadas não devem ser tratadas como regras.

## Dispositivos e orientação

- Todas as telas públicas serão desenvolvidas exclusivamente para dispositivos móveis.
- As telas públicas devem funcionar nas orientações vertical (retrato) e horizontal (paisagem).
- Não será desenvolvido um layout específico para desktop nas telas públicas.
- Não bloquear a orientação do dispositivo nem impedir o zoom.
- Adaptar o conteúdo à largura e à altura disponíveis, permitindo rolagem vertical quando necessário e evitando cortes de conteúdo ou rolagem horizontal da página.
- As telas de administração estão fora da restrição de dispositivos móveis. Seus layouts serão definidos conforme as necessidades da área administrativa.

## Tecnologias e etapas

- Usar HTML, CSS e JavaScript puros.
- Desenvolver uma página por vez, começando pela página inicial.
- Começar pela estrutura e pelo conteúdo em HTML; depois implementar a apresentação em CSS e os comportamentos necessários em JavaScript.
- Antes de implementar uma etapa, explicar o que será feito e por quê e aguardar a concordância do usuário.

## Qualidade do desenvolvimento

- Usar HTML semântico, hierarquia coerente de títulos e elementos nativos adequados à função: links para navegação e botões para ações.
- Garantir nomes acessíveis para controles, alternativas textuais adequadas para imagens e navegação por teclado.
- Manter informações essenciais em texto; ícones decorativos não devem duplicar sua leitura por tecnologias assistivas.
- Configurar idioma, codificação, viewport, título e descrição de cada página.
- Não inventar URLs públicas, informações comerciais ou dados estruturados para SEO.
- Evitar scripts embutidos, manipuladores de eventos no HTML e dependências desnecessárias. Nunca incluir segredos no código público.
- Verificar as telas públicas nas duas orientações móveis, incluindo legibilidade, acesso aos controles e ausência de cortes.

## Referência inicial

A imagem `inicio-390x844.webp`, fornecida pelo usuário, é a referência visual da página inicial em retrato. A versão em paisagem deverá adaptar essa composição conforme as regras deste documento.
