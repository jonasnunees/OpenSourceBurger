# Base de componentes React

A biblioteca interativa está em `/base.html#/componentes`. Ela demonstra a composição
para a primeira tela de cardápio: busca e categoria filtram um produto local, checkbox
altera um adicional, quantidade respeita os limites e o total acompanha a seleção.
Os dados são demonstrativos; não há integração nem envio de pedidos.

Importar componentes diretamente de `src/components/ui/<Componente>`.

| Componente      | Uso e contrato                                                                                                                                                                      |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Button          | Variantes primary, secondary, ghost e danger; loading bloqueia cliques, anuncia aria-busy e aceita loadingLabel. Tipo padrão button.                                                |
| Input           | Label obrigatório, hint, warning, error; erro tem prioridade, mensagens associadas ao campo. Aceita atributos nativos, ref, disabled e required.                                    |
| Card            | Contêiner visual neutro; aceita atributos nativos, children e className. Títulos e estados são compostos pelo consumidor.                                                           |
| Modal           | open/onClose controlados; título, descrição opcional e footer opcional. Escape, foco contido e devolução ao controle de origem.                                                     |
| Checkbox        | Label, hint e error; checked/onChange ou defaultChecked e atributos nativos.                                                                                                        |
| Select          | Seleção nativa com label, hint/error e opções como children.                                                                                                                        |
| SearchInput     | Input de busca; value/onChange ou defaultValue, atributos e mensagens de Input. Filtragem fica na tela.                                                                             |
| QuantityControl | value/onChange controlados; inteiros entre min (1) e max (99), limites inclusivos; disabled bloqueia todos os controles. O consumidor mantém value dentro dos limites e min <= max. |
| Feedback        | Aviso, erro ou sucesso com title, children e action; erro usa alert, demais status.                                                                                                 |
| LoadingState    | Mensagem anunciada por status; animação respeita preferência de movimento reduzido.                                                                                                 |
| EmptyState      | Título, explicação e ação opcionais para ausência de dados ou resultados.                                                                                                           |

Os tokens React ficam em `src/app/styles.css`: cores semânticas, fontes, tamanhos de
texto, raios e unidade de espaçamento de 4px. Usar a escala Tailwind: gap-2 (8px),
gap-3 (12px), gap-4 (16px), p-6 (24px), space-y-8 (32px). A classe ui-field centraliza
altura, fundo, bordas, foco e desabilitação dos campos. Nunito serve à leitura e
Barlow Condensed aos títulos. O tema global fica em `src/app/styles.css`, com
estilos específicos junto aos componentes e páginas correspondentes.

Para conteúdo assíncrono, renderizar LoadingState enquanto carrega, Feedback com
uma ação de nova tentativa em erro, EmptyState em resultado vazio e Card no sucesso.
Não renderizar todos simultaneamente. Validação e requisições pertencem à tela ou
serviço, não aos componentes visuais.

Verificação: `npm run check` e `npm run build`. Na biblioteca, experimentar filtros,
limites 1/5, adicional, controles desabilitados e modal via Tab, Shift+Tab e Escape.
