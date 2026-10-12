# Padrão de interface do projeto

O OpenSourceBurger é mobile-only: o público usa smartphones e tablets.

- Projetar e implementar telas para interação por toque, em smartphones e tablets.
- Validar ambos em orientação vertical e horizontal. Usar como referência larguras
  CSS de 360, 390, 768 e 1024 px, incluindo telas com pouca altura em orientação horizontal.
- Computadores não fazem parte do público nem dos critérios de aceitação. Não criar
  layouts ou fluxos específicos para desktop; largura maior também pode ser tablet.
- Não depender de hover, mouse ou detecção de dispositivo pelo user agent.
- Preservar acessibilidade: foco visível, navegação por teclado, Escape, retorno de
  foco, bloqueio de rolagem e fechamento pelo fundo nos menus e modais.
- Conferir áreas de toque, legibilidade, ausência de rolagem horizontal, teclado
  virtual, conteúdo rolável e ações acessíveis em telas pequenas.

Este padrão define o público e a validação; não exige bloquear acesso por computador.
As convenções de código estão em `docs/organizacao-react.md`.
