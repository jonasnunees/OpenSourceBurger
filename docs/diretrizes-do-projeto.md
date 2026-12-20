# Diretrizes do OpenSourceBurger

## Dados temporários do pedido (20/12/2026)

- O aviso de loja fechada usa apenas o instante da exibição em localStorage. A seleção usa sessionStorage da aba com identificador, opções, quantidade e observação de até 500 caracteres por item. Reconstruir os preços pelo catálogo e manter a validação comercial no servidor.
- Transportar o código normalizado do cupom pela aba, mantendo a sugestão de Meus cupons e a alternativa por URL quando a gravação falhar. Remover apenas o parâmetro cupom após o uso, preservando a recuperação por recarga enquanto necessária. A limpeza da URL não apaga requisições anteriores. Descartar o código aplicado ao confirmar ausência da conta ou consumo do benefício.
- Manter chave, segredo, identificação e indicadores de limpeza da tentativa na aba para recuperar o resultado e acompanhar o pedido. Preservar o prazo vigente e o encerramento explícito ao voltar ao início. Não incluir o segredo em links, mensagens ou logs.
- Após confirmação, limpar formulário, endereços e revisão, preservando o comprovante para acompanhamento. A mensagem do WhatsApp contém dados necessários ao atendimento e continua sendo montada a partir do pedido registrado. A autorização de consulta permanece no servidor.

## Mensagem da finalização do pedido (18/12/2026)

- Usar linhas em branco entre identificação, contato, endereço, itens, totais, pagamento e observações. Listar os adicionais abaixo do item, um por linha com o preço unitário validado e registrado pelo servidor. O valor do item e o subtotal já incluem os adicionais. Para comprovantes anteriores, usar a descrição registrada quando não houver preços individuais.

## Andamento na confirmação do pedido (18/12/2026)

- Na confirmação, mostrar as etapas em uma barra horizontal com marcadores e conexões cinza para etapas futuras e laranja para etapas alcançadas. Usar a etapa de entrega ou retirada conforme a modalidade e mostrar o cancelamento quando registrado.
- Atualizar pela consulta autorizada existente para visitantes e contas a cada quinze segundos enquanto a tela estiver visível e o pedido estiver em andamento. Consultar ao voltar à aba, preservar a última situação conhecida em falhas temporárias e repetir automaticamente.
- Retirar os botões de atualização manual e de abertura avulsa da mensagem na confirmação. Preservar a abertura do WhatsApp ao registrar o pedido. A ação “Voltar à página inicial” encerra o acompanhamento dessa tentativa na aba.

## Apresentação do projeto no README (17/12/2026)

- Manter o README da raiz como apresentação do projeto, destacando a proposta, funcionalidades, experiência do cliente e recursos do estabelecimento, com identidade visual, acesso ao site e capturas reais de algumas telas. Usar linguagem acessível, sem transformar o arquivo em manual técnico para desenvolvedores.
- Guardar as capturas usadas nessa apresentação em `docs/images/`, com descrições alternativas e caminhos relativos para exibição no GitHub. Mostrar somente telas públicas sem dados pessoais. Preservar a distinção entre registrar o pedido, enviar a mensagem pelo WhatsApp e obter o aceite da loja.

## Aviso de loja fechada (17/12/2026)

- Em 18/12/2026, o atendimento em produção foi configurado temporariamente para 00h00 a 23h59, todos os dias, para permitir testes enquanto o sistema é finalizado. A pausa manual continua disponível. Ao concluir os testes, restaurar o horário comercial anterior, de 18h00 a 23h59, com fechamento às segundas-feiras.
- Exibir também um aviso na própria finalização assim que o servidor indicar loja fechada ou pedidos pausados, inclusive para quem já viu o modal. Preservar o carrinho e a consulta ao catálogo. A validação na revisão e no registro continua no servidor.
- Fora do atendimento, apresentar o aviso na primeira página acessada, inclusive quando não for index.html. Após a exibição, aguardar uma hora antes de exibir novamente em uma próxima navegação ou recarga. Compartilhar o instante em localStorage entre páginas e abas do mesmo navegador; registrar somente quando o modal realmente abrir. Se o armazenamento estiver indisponível, preservar a navegação e permitir o aviso sem persistência.
- Consultar o atendimento no servidor antes de apresentar o modal. O catálogo continua acessível e o servidor mantém o bloqueio de pedidos. Esta decisão substitui a repetição a cada carregamento.

## Avisos de pedidos indisponíveis (17/12/2026)

- Remover também de Promoções o aviso antigo de que o envio online está indisponível. O aviso de atendimento comunica o fechamento ou a pausa de novos pedidos.
- Remover também da tela inicial o aviso antigo de envio online indisponível, sua referência no link Ver cardápio e o estilo exclusivo sem uso.
- Remover o aviso antigo de indisponibilidade do envio e fechamento, suas referências de acessibilidade, o rótulo "em breve" do carrinho e o estilo sem uso. O fluxo atual permite revisar no carrinho, finalizar, registrar no servidor e abrir a mensagem no WhatsApp. O cliente ainda precisa tocar em Enviar e confirmar o atendimento com a loja. Esta decisão substitui as orientações antigas de manter a finalização desativada.

## Campos de senha (17/12/2026)

- Todo campo de senha deve usar o componente compartilhado `src/components/campo-senha.js` e `src/styles/campo-senha.css`, com olho dentro do input, controle independente, nome acessível e aria-pressed. Aplicar também a modais e administração. Acompanhar o bloqueio do campo e ocultar a senha ao limpar, redefinir o formulário, fechar o modal ou sair da página. Novos campos devem seguir o mesmo padrão.


## Retomar cadastro e identificação da conta (17/12/2026)

- Mostrar o e-mail confirmado, somente leitura, ao completar o perfil. Nome e WhatsApp são dados de contato e podem se repetir em contas diferentes; a identidade de gravação vem exclusivamente da sessão validada. Entrar com outro e-mail encerra a sessão antes de abrir o login.
- POST completar-perfil valida sessão confirmada, confere se o e-mail exibido ainda corresponde à sessão e grava dados e aceite em uma operação, sem depender de um novo cookie de rascunho. Bloquear os controles durante consulta e gravação.
- Corrigida a exigência antiga de nome e sobrenome em osb.complete_signup. Migração 033 aplicada em neondb, production (br-snowy-mud-b52sojmm), projeto fragrant-smoke-49098728. Primeiro nome de 1 a 150 caracteres, sem caracteres de controle; mantidos identidade, consentimento, validação do telefone, proprietário osb_writer e permissões restritas.
- Validação: 163 testes locais aprovados e build concluído. Consulta somente leitura confirmou a definição instalada e permissões. Revisão automática bloqueou teste de execução com perfil real por risco de alteração de aceite; esse teste não foi executado. Validação completa pelo navegador e publicação das alterações da interface/API permanecem pendentes.

## Conta confirmada (17/12/2026)

- Após confirmação real do servidor, mostrar ícone de sucesso, título “E-mail confirmado!”, cabeçalho “Conta criada” e mensagem “Sua conta foi criada com sucesso. Faça login para começar a aproveitar nossos benefícios.”. Exibir somente “Fazer login”, direcionando ao login e preservando o destino validado. Remover o carrinho avulso do cabeçalho, os links Voltar para o login e Preencher dados de cadastro e a ação Sair e limpar cadastro temporário dessa página. Preservar o formulário de código enquanto o e-mail ainda não estiver confirmado.


## Cadastro simplificado (17/12/2026)

- Na confirmação de e-mail, apresentar seis quadrados, um por dígito, com avanço automático, colagem do código completo, preenchimento automático e correção por setas e Backspace. Enviar o código unido à API existente, sem confirmar automaticamente ao preencher.

- No passo 2, usar um botão com ícone de olho dentro de cada campo de senha e confirmação, com visibilidade independente, nome acessível e aria-pressed. Restaurar campos ocultos ao limpar as senhas. Remover o botão textual Mostrar senhas.

- Antes de sair do passo 1, consultar a existência do e-mail no servidor e bloquear contas já cadastradas, orientando login ou recuperação. Falhas de consulta não permitem avançar. Consulta sem criação de conta ou envio de e-mail, com limites por IP/e-mail e resposta sem dados pessoais. Migração 032 fornece somente existência por função restrita. Aplicada em neondb, production (br-snowy-mud-b52sojmm), projeto fragrant-smoke-49098728. Validada detecção das contas existentes, resposta negativa para endereço ausente, execução por osb_api e ausência de EXECUTE público e de CREATE para osb_writer. Código local validado com 156 testes e build; publicação pendente.

- Aceitar apenas o primeiro nome, sem exigir sobrenome. Não solicitar nascimento nem endereço no cadastro; endereço permanece em Minha conta ou na finalização do pedido.
- Senhas de 8 a 128 caracteres, exigindo pelo menos uma letra maiúscula, uma minúscula e um número. Símbolos são opcionais. Marcar cada requisito conforme a digitação no passo 2. Aplicar a mesma política na redefinição.
- Apresentar três etapas: Seus dados (nome, e-mail e WhatsApp), Sua senha e Para concluir (termos e ofertas opcionais). Mostrar progresso, Voltar e Avançar, validar antes de avançar e indicar tamanho mínimo e confirmação da senha em tempo real. Preservar confirmação real por código e validação no servidor.


## Cabeçalho do cadastro (17/12/2026)

- Não exibir o link avulso "Meu carrinho" no cabeçalho da página de criar conta.

## Cupons em Minha conta (17/12/2026)

- Consultar os cupons salvos pela API autorizada da conta. Sem registros, mostrar "Você não possui cupons."; com registros, mostrar o link ativo "Meus cupons" para `meus-cupons.html`, inclusive quando os cupons listados já estiverem usados, expirados ou suspensos. Remover o aviso antigo de indisponibilidade. Tratar carregamento e falha com nova tentativa e invalidar respostas de sessões anteriores.

## Saldo em Minha conta (17/12/2026)

- Substituir o link desativado Meus pontos por texto com o saldo real consultado na API autorizada: "Você ainda não possui pontos disponíveis." para zero ou "Você possui {qtde_pontos} pontos." para saldo positivo, formatado em pt-BR. Mostrar carregamento e falha com nova tentativa sem presumir saldo zero; descartar respostas antigas ao mudar a sessão.

## Exclusão de conta (17/12/2026)

- Na confirmação de exclusão, destacar "Sua conta foi excluída" em laranja, usar `padding-block: 1.5rem` no texto explicativo com margem zero e apresentar "Voltar ao início" como link com aparência de botão laranja centralizado.

- Usuário aprovou exclusão permanente em Minha conta, com senha atual e confirmação explícita das consequências. Bloquear enquanto houver pedido em andamento; permitir novo cadastro com o mesmo e-mail começando do zero.
- Apagar perfil e endereços, encerrar todas as sessões e os benefícios de pontos e cupons. Preservar histórico comercial necessário, retirando vínculos pessoais dispensáveis. Não transferir nem recuperar benefícios no novo cadastro.
- Preservar a proteção já existente do último administrador: transferir a administração para outra conta confirmada antes de excluir a própria conta.
- A senha é conferida por login real no Neon usando exclusivamente o e-mail da sessão original; conferir novamente o identificador e não enviar a sessão temporária ao navegador. A função restrita osb.delete_account remove identidade e cadastro em uma transação; FKs do Neon revogam todas as sessões. Migração 031 também impede novas gravações com identidades excluídas e serializa com a proteção administrativa.
- Manter valores e itens históricos, anonimizando contato, endereço e observações livres. Preservar usos de cupons web sob identificador sem vínculo pessoal para não restaurar limites globais. Encerrar benefícios legados e remover convites destinados ao e-mail. Preservar registros de auditoria necessários.
- Só apresentar sucesso após confirmação do servidor. Falha mantém a conta acessível se a transação não foi concluída; timeout tem resultado incerto e deve orientar conferência. Atualizar outras abas por revalidação da sessão.
- Migração 031 aplicada com autorização explícita em neondb, branch production (br-snowy-mud-b52sojmm), projeto fragrant-smoke-49098728. Migração e primeira validação concluídas na mesma transação; a massa inicial foi revertida por subtransação. A validação ampliada foi executada com ROLLBACK explícito de toda a transação. Este registro substitui a pendência de aplicação e validação SQL; publicação permanece pendente.
- SQL validou bloqueio por pedido em andamento, preservação da conta na recusa, exclusão de perfil e endereço, revogação das duas sessões temporárias, preservação e anonimização do pedido, encerramento dos pontos, preservação do consumo de cupom sem vínculo pessoal, remoção do cupom não usado, público restrito sem o e-mail excluído, isolamento de outra conta, bloqueio de pedido tardio e novo cadastro com o mesmo e-mail. A função foi executada com seu papel definidor osb_writer; uma transação separada como osb_api confirmou recusa de identidade explicitamente vazia e foi revertida.
- Conferência posterior: preservados 88 produtos, um perfil, uma identidade e um pedido existentes; zero identidades e campanhas temporárias. API sem DELETE direto de identidade, função sem EXECUTE público e osb_writer sem CREATE no esquema. Sequências podem avançar nos testes mesmo após reversão.
- Validação local: 154 testes aprovados, incluindo nove testes da API de exclusão e um caso de resposta tardia da sessão; build concluído e diff sem erros de espaços. Revisão visual autenticada, senha real e fluxo completo pelo navegador permanecem pendentes; não confundir validação SQL com aplicação publicada.

## Codificação dos textos (17/12/2026)

- Manter arquivos em UTF-8. O build verifica bytes inválidos e sinais de texto corrompido antes de gerar o site; .editorconfig orienta a gravação pelos editores.
- Usuário autorizou consultar e corrigir os textos públicos em produção. Corrigidos nomes e descrições das cinco promoções em neondb, branch production (br-snowy-mud-b52sojmm), projeto fragrant-smoke-49098728, conforme migração 030. Preservados preços, disponibilidade, imagens e modalidades. Consulta posterior confirmou zero ocorrências dos marcadores verificados nos produtos e prêmios. Não foram alterados registros históricos de pedidos.

## Padronização das promoções (17/12/2026)

- Nas promoções, usar o mesmo ícone de carrinho com contador e a mesma barra inferior “Revisar pedido” do cardápio, contando toda a seleção compartilhada. Reutilizar os estilos em `src/styles/resumo-pedido.css`. Remover a confirmação visual por cartão; manter anúncio acessível e avisos de falha. Posicionar Voltar ao topo acima da barra.

## Carrinho

- Exibir o botão principal “Ir para a finalização” no resumo do carrinho com itens validados. Abrir `finalizar-pedido.html` e levar o cupom aplicado para a revisão.
- Aplicar e remover cupons no carrinho. O acesso de Meus cupons abre o campo no carrinho para confirmação. A finalização revalida o cupom recebido e apresenta o desconto na revisão. Oferecer o botão "Voltar ao carrinho" com seta para a esquerda.
- Substituir o link Meus Cupons no resumo por “Você possui um cupom?”, com campo recolhido e ações de aplicar e remover. Exibir o desconto validado pelo servidor entre subtotal e total dos produtos. Orientar login quando necessário, revalidar quando os itens mudarem e levar o cupom aplicado para a finalização, que confere novamente a validade antes de registrar o pedido.
- Ao clicar em Aplicar, um código elegível ainda não recebido é adicionado à conta pelas regras vigentes da campanha. Revalidar os itens pelo catálogo no servidor, sem aceitar subtotal enviado pelo navegador. Revalidar após alterações no carrinho sem receber novos cupons automaticamente.

- Implementar a interface em `src/scripts/carrinho.js`, consultando `/api/produtos` antes de restaurar a seleção compartilhada. Recalcular preços e descartar produtos/opções inválidos; em falhas da API, preservar o armazenamento e oferecer nova tentativa, sem substituir pelos preços locais.
- Permitir alterar quantidades inteiras de 1 a 99, com limite por produto somando variantes, remover itens e editar opções e observações em diálogo nativo. Preservar observações de até 500 caracteres ao navegar; agrupar somente variantes com opções e observações iguais. Informar falhas de armazenamento sem bloquear a seleção em memória.
- Conectar Meu Carrinho no menu compartilhado e os controles de revisão do cardápio à página do carrinho, substituindo a abertura do resumo local nesses acessos. Restaurar dados ao retornar pelo histórico. Manter finalização desativada e não transmitir pedidos.

- Manter a apresentação em `src/styles/carrinho.css`, reutilizando fontes e cores globais. Usar cartões para itens e resumo, destaque laranja nas ações principais e vermelho na remoção. Adaptar controles a telas estreitas e manter a leitura em uma coluna nas duas orientações, com áreas seguras, foco visível, estados desativados e respeito ao movimento reduzido.

- Usar `carrinho-390x844.webp` e `carrinho-vazio-390x844.webp` como referências para `pages/carrinho.html`. Seguir as etapas HTML, CSS e JavaScript, com concordância antes de cada etapa.
- Preparar estado vazio com acesso ao cardápio, lista de itens com quantidade, detalhes, personalização e remoção, além de resumo com subtotal e total dos produtos. Disponibilizar Adicionar mais produtos pelo cardápio.
- Reutilizar a seleção compartilhada entre cardápio e promoções na etapa de JavaScript, revalidando produtos e preços. Não apresentar itens fictícios nem presumir carrinho vazio antes da leitura. Manter controles dependentes de JavaScript desativados na etapa de HTML.
- Informar que a taxa de entrega depende da modalidade e do endereço. Manter Finalizar pedido desativado enquanto o envio online estiver indisponível.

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

## Organização e separação de responsabilidades

- Padronizar os nomes dos arquivos HTML, CSS e JavaScript em português, sem acentos e com hífens entre palavras quando necessário. Manter os nomes das pastas existentes.

- Manter apenas `index.html` como página HTML na raiz. Organizar todas as demais páginas HTML em `pages/`, mantendo estilos, scripts, componentes e configurações em `src/`.

- Aplicar a separação de responsabilidades em toda implementação ou alteração para facilitar a manutenção e a evolução do projeto.
- Manter o HTML responsável pela estrutura semântica e pelo conteúdo estático, o CSS pela apresentação e o JavaScript pelos comportamentos e pela geração de conteúdo dinâmico.
- Manter configurações da lanchonete em `src/config/`, com uma única fonte para cada informação, sem dependências do DOM. As páginas devem importar esses dados em vez de duplicá-los.
- Separar regras de negócio de renderização e eventos da interface. Regras e cálculos devem poder ser usados sem depender de elementos HTML.
- Organizar funções e módulos por uma responsabilidade clara. Os scripts das páginas devem coordenar a interface e consumir configurações e regras dos módulos correspondentes.
- Compartilhar código usado por mais de uma página por meio de módulos nativos do JavaScript (`export` e `import`), mantendo o código específico próximo da página ou funcionalidade correspondente.
- Criar arquivos e abstrações conforme existirem responsabilidades distintas ou necessidade de reutilização, evitando fragmentação sem benefício para a manutenção.

## Clareza do código e dos comentários

- Escrever código limpo, organizado e fácil de acompanhar, de modo que uma pessoa iniciante em programação consiga entender o que está sendo executado.
- Usar nomes descritivos para variáveis, funções e demais elementos, mantendo funções com responsabilidades claras e evitando soluções desnecessariamente complexas.
- Comentar o código em português, com linguagem clara e acessível, explicando a finalidade de cada parte e o funcionamento das etapas, regras, cálculos e comportamentos implementados.
- Explicar termos técnicos quando forem necessários e tornar explícitos os motivos de decisões que não sejam evidentes pela leitura do código. Evitar comentários vagos ou que apenas repitam a instrução sem ajudar na compreensão.
- Ao alterar uma implementação, atualizar os comentários correspondentes para que continuem corretos e coerentes com o comportamento atual.

## Qualidade do desenvolvimento

- Usar HTML semântico, hierarquia coerente de títulos e elementos nativos adequados à função: links para navegação e botões para ações.
- Garantir nomes acessíveis para controles, alternativas textuais adequadas para imagens e navegação por teclado.
- Manter informações essenciais em texto; ícones decorativos não devem duplicar sua leitura por tecnologias assistivas.
- Configurar idioma, codificação, viewport, título e descrição de cada página.
- Não inventar URLs públicas, informações comerciais ou dados estruturados para SEO.
- Evitar scripts embutidos, manipuladores de eventos no HTML e dependências desnecessárias. Nunca incluir segredos no código público.
- Verificar as telas públicas nas duas orientações móveis, incluindo legibilidade, acesso aos controles e ausência de cortes.

## Identidade visual e CSS

- No login, usar um botão com ícone de olho dentro do campo de senha, com nome acessível e estado de visibilidade. Abaixo de Entrar, apresentar Esqueceu a senha? como link com aparência de botão transparente, borda e texto laranja. Após o formulário, exibir o convite “Ainda não possui uma conta? Crie uma conta grátis agora mesmo e aproveite nossos benefícios!”, vinculando somente “Crie uma conta” ao cadastro. Remover os antigos links avulsos e o aviso inferior de confirmação de e-mail.

- Não aplicar molduras ou bordas decorativas aos títulos. Removidas as molduras do login, cadastro, confirmação de e-mail, recuperação e redefinição de senha, incluindo o título de conclusão.

- Preservar a identidade visual da branch principal: Nunito para textos e navegação (pesos 400 a 800) e Barlow Condensed para títulos e ações de destaque (700 e 800), carregadas pelo Google Fonts com `display=swap` e fallback `sans-serif`.
- Centralizar fontes e cores em variáveis CSS no arquivo `src/styles/global.css`. Manter os estilos específicos da página inicial em `src/styles/inicio.css`.
- Paleta: destaque `#E67E22`, interação `#D35400`, fundo `#060A0F`, superfície `#1A1A1A`, texto `#FFFFFF`, texto secundário `#B3B3B3`, campos `#1E2028`, erro `#EF5350`, aviso `#FFD180` e sucesso `#81C784`. Usar texto escuro `#161616` sobre o laranja para preservar a legibilidade.
- Usar Flexbox ou Grid conforme a necessidade da composição; nenhum substitui o outro. A composição inicial usa Flexbox.

## Referência visual

A imagem `inicio-390x844.webp`, fornecida pelo usuário, é a referência visual da página inicial em retrato. A versão em paisagem deverá adaptar essa composição conforme as regras deste documento.

## Horários de atendimento

- No modal, exibir somente os dias e horários após a consulta bem-sucedida, sem a legenda “Horários de Brasília”. Não inserir legenda nem texto de carregamento ao abrir ou atualizar o modal; indicar a consulta com aria-busy na tabela. Criar aviso somente em caso de falha ou pausa temporária, removendo o elemento quando não houver aviso.

- Destacar em laranja o dia atual e seu horário no modal, inclusive em dias fechados, usando o fuso America/Sao_Paulo. Atualizar ao abrir, retornar à página e a cada minuto enquanto o modal estiver visível; identificar o dia com aria-current="date".
- Atendimento de terça-feira a domingo, das 18h às 23h59. Segunda-feira fechado.
- O intervalo de 00h a 23h59 era exclusivo dos testes e não representa o atendimento.
- A consulta dos horários deve abrir um modal com todos os dias da semana, usando `dialog` nativo, título acessível e botão de fechar.
- Permitir fechar pela tecla Esc, manter o foco no modal enquanto aberto e retornar ao acionador ao fechar.
- O modal deve permitir rolagem em telas baixas, inclusive em paisagem.
- A abertura e o fechamento do modal devem ter transições suaves e curtas, incluindo o fundo escurecido, respeitando a preferência por movimento reduzido.
- Centralizar os dias e intervalos de atendimento em `src/config/estabelecimento.js`, sem dependências do DOM. Importar essa configuração em `src/scripts/inicio.js`, responsável por gerar as linhas da tabela e controlar o modal. O HTML deve manter apenas a estrutura da tabela.
- Usar módulos nativos do JavaScript (`export` e `import`) para compartilhar configurações entre páginas.

## Menu de navegação compartilhado

- Gerar o menu em `src/components/navegacao.js`, por meio de `mountNavigation`, sem duplicar sua estrutura nas páginas HTML. Cada página fornece um contêiner e importa o componente em seu módulo.
- Manter a apresentação em `src/styles/navegacao.css`, carregado pelas páginas que usam o componente.
- O logo do menu deve ser um link acessível para `index.html`, com o destino resolvido a partir do módulo compartilhado para funcionar em qualquer página e em hospedagens com subdiretórios.
- Seguir a referência `menu-navegacao-390x844.webp`: painel lateral com logo, opções com ícones e links legais no rodapé.
- Abrir da esquerda para a direita e fechar no sentido inverso, com transição suave do painel e do fundo escurecido, respeitando movimento reduzido.
- Usar `dialog` nativo para conter o foco; permitir fechar pelo botão, pela tecla Esc e pelo fundo, retornando o foco ao acionador. Permitir rolagem em paisagem.
- Receber os destinos pelo parâmetro `destinations`, usando o texto da opção como chave. Enquanto não houver página ou destino real, manter a opção com `aria-disabled`, sem inventar URLs.

## Pedidos pelo WhatsApp

- Ativar a opção “Pedir pelo WhatsApp” no menu compartilhado de todas as páginas, usando o número `+5522981104103`.
- Centralizar o telefone e o link em `src/config/estabelecimento.js`. Abrir a conversa com uma mensagem de interesse em fazer um pedido; o cliente precisa enviar a mensagem no WhatsApp, e a abertura não confirma o pedido.
- Disponibilizar o acesso Ver cardápio na página inicial. O catálogo permite montar e revisar uma seleção local; o envio de pedidos online continua indisponível nesta versão.

## Termos de Uso

- As páginas de Termos de Uso e Política de Privacidade devem permanecer sempre no modo claro, independentemente da preferência do dispositivo. Aplicar a paleta clara também ao cabeçalho dessas páginas. Manter o painel do menu compartilhado no tema escuro padrão, incluindo textos, ícones, divisórias, foco e estados de interação, centralizando as cores em `src/styles/global.css`.

- Manter o conteúdo estático e semântico em `pages/termos-de-uso.html`, com nove seções baseadas na referência fornecida e no texto da branch principal.
- Reutilizar o menu compartilhado e disponibilizar seu destino nas páginas inicial e de termos. Manter destinos ainda não implementados desativados.
- Não apresentar recursos planejados como disponíveis nem tratar abertura do WhatsApp como confirmação de pedido.
- Manter os estilos de documentos legais em `src/styles/legal.css`, usando a paleta global, numeração em destaque, separadores entre seções e largura de leitura limitada nas duas orientações móveis.
- Manter o cabeçalho compartilhado (`.site-header`) em `src/styles/global.css`, sem depender dos estilos da página inicial.
- Usar o menu compartilhado e o título em Barlow Condensed nos cabeçalhos da loja, inclusive na finalização e na revisão do pedido. Quando houver acesso direto ao carrinho, usar o ícone com nome acessível.

## Política de Privacidade

- Manter o conteúdo estático e semântico em `pages/politica-de-privacidade.html`, com nove seções baseadas na referência fornecida e no texto da branch principal.
- Reutilizar o menu compartilhado e conectar os destinos de Política de Privacidade e Termos de Uso nas páginas implementadas.
- Descrever recursos ainda indisponíveis de forma condicional e informar os serviços externos efetivamente utilizados nesta versão.
- Reutilizar `src/styles/legal.css` para a apresentação, sem duplicar estilos dos documentos legais.

## Voltar ao topo

- Disponibilizar o botão de voltar ao topo nas páginas de Termos de Uso, Política de Privacidade, Programa de Fidelidade e Promoções. Avaliar outras páginas futuramente, conforme a necessidade.
- Exibir o botão após a rolagem de uma altura de tela, com entrada e saída suaves por opacidade e deslocamento, além de rolagem suave. Respeitar a preferência por movimento reduzido e impedir interação e foco enquanto oculto.
- Compartilhar o comportamento em `src/scripts/voltar-ao-topo.js`, manter os estilos compartilhados em `src/styles/voltar-ao-topo.css` e retornar o foco ao título da página ao acionar o botão. Permitir configurar o seletor do título sem duplicar o comportamento.

## Localização

- Centralizar endereço e URLs de mapa e rota em `src/config/estabelecimento.js`, sem duplicar esses dados no HTML.
- Montar o menu compartilhado, preencher o endereço e gerar o link de rota e o mapa em `src/scripts/localizacao.js`.
- Usar o endereço disponível para mostrar a região, sem inventar número ou coordenadas do estabelecimento.
- Disponibilizar Localização no menu de todas as páginas implementadas. O mapa deve ter título acessível e o link de rota deve abrir em nova aba com aviso acessível.

## Área de Entrega

- Manter cidade, bairros e taxas em `src/config/entrega.js`, sem duplicar os dados no HTML.
- Gerar a lista e a contagem em `src/scripts/area-de-entrega.js` e manter a filtragem independente do DOM em `src/scripts/filtro-de-entrega.js`.
- Buscar por parte do nome sem diferenciar maiúsculas ou acentos; informar a quantidade de resultados e quando nenhum bairro for encontrado.
- Reutilizar o menu compartilhado e conectar a página às demais telas implementadas.

## Programa de Fidelidade

- Exibir Escolher prêmio somente com sessão autenticada e saldo confirmado pelo servidor suficiente para o custo atual daquele prêmio. Ocultar durante verificação, carregamento, falha ou saída da conta. Manter espaço entre os pontos e a ação e preservar a área de toque.

- Manter a estrutura e o regulamento em `pages/programa-fidelidade.html`, com três abas: Prêmios, Meus pontos e Regulamento. Usar a imagem `programa-fidelidade-390x844.webp` e a organização da branch principal como referências, priorizando as decisões registradas aqui.
- Mostrar inicialmente 10 prêmios. A cada clique em Mostrar mais prêmios, revelar o próximo lote de até 10 itens com uma animação suave, respeitando a preferência por movimento reduzido. Não carregar automaticamente pela rolagem. Repetir o botão enquanto houver resultados restantes, inclusive se o catálogo ultrapassar 40 itens.
- Manter a pesquisa e aplicá-la a todos os prêmios, inclusive aos que ainda não foram exibidos. Voltar ao limite inicial de 10 resultados quando a busca mudar.
- Ao acessar Meus pontos sem uma sessão autenticada, manter a aba aberta e informar que é necessário estar logado para consultar os pontos, com link para o login. Orientar quem ainda não tem conta a criar uma para acumular pontos. Nunca simular autenticação ou saldo.
- A regra é única para todos os produtos: 1 ponto por R$ 2 completos, após arredondar o valor gasto para reais inteiros. Centavos de 00 a 50 arredondam para baixo; de 51 a 99, para cima. Dividir o valor arredondado por 2 e considerar apenas a parte inteira dos pontos.
- Exemplos aprovados: R$ 1,50 resulta em 0 ponto; R$ 1,51 em 1 ponto; R$ 2,50 em 1 ponto; R$ 3,50 em 1 ponto; R$ 3,51 em 2 pontos.
- Essa regra substitui os multiplicadores por categoria e o arredondamento para baixo por item existentes na branch principal. Não copiar condições adicionais de crédito ou resgate sem definição para esta versão.
- Manter catálogo e configurações fora do HTML, centralizar a regra de cálculo em um módulo sem dependências do DOM e deixar a coordenação da interface para o script da página.
- Na etapa de HTML, manter as três seções disponíveis por âncoras e preparar os contêineres para os dados dinâmicos. Implementar a apresentação e os comportamentos nas respectivas etapas de CSS e JavaScript; não criar links para telas de login ainda inexistentes.
- Implementar a interface em `src/scripts/fidelidade.js`, o catálogo e o tamanho dos lotes em `src/config/fidelidade.js` e o cálculo e a filtragem em `src/scripts/regras-de-fidelidade.js`. Receber valores monetários em centavos inteiros no cálculo.
- Ocultar Mostrar mais prêmios quando todos os resultados estiverem visíveis; ao remover o botão focado, transferir o foco ao primeiro prêmio revelado sem deslocar a página. Manter abas acessíveis por teclado e sincronizadas com o histórico da página.
- Integração pendente: a tela de login é apenas visual; ainda não há autenticação nem consulta de saldo. Informar essa condição sem apresentar saldo fictício. A aba Meus pontos deve oferecer acesso a `pages/login.html`, sem redirecionamento automático.

- Usar uma imagem própria para cada prêmio em `src/assets/images/rewards/`, substituindo emojis. Associar a imagem ao item em `src/config/fidelidade.js`, com URL resolvida a partir do módulo para funcionar em subdiretórios. Usar miniaturas de 256 × 256 px, transparência, carregamento adiado e dimensões explícitas; o nome adjacente já identifica o prêmio para leitores de tela.

### Cálculo automático dos pontos de resgate

- Retorno aprovado de 5% em valor de venda de produtos (500 pontos-base), com pontos de resgate arredondados para cima em múltiplos de 5. Não representa cashback nem garantia sobre a margem.
- Centralizar os parâmetros em `src/config/politica-de-fidelidade.js`. Manter 1 ponto por R$ 2 e o arredondamento de compras já aprovado.
- Usar GET /api/produtos como fonte única dos preços comerciais. src/config/produtos.js permanece somente como referência de testes; nunca deve substituir a API nas páginas.
- Vincular prêmios por identificadores de produto e opção, com quantidade explícita. Para variantes elegíveis de um prêmio genérico, usar o maior preço entre elas. Não reutilizar multiplicadores por categoria da branch principal.
- Calcular os resgates em `src/scripts/regras-de-fidelidade.js`; ordenar os itens disponíveis por pontos e deixar indisponíveis ao final. Preços ausentes ou inválidos nunca geram resgate gratuito.
- Para demonstração, usar preços fictícios próximos ao varejo nos seis itens sem correspondência: paçoca R$ 1,00; cobertura 270g R$ 14,90; copo térmico R$ 39,90; Combo 1 R$ 29,90; fone de ouvido R$ 49,90; caixa de som R$ 49,90. Identificar com `demoPrice` e registrar a referência em `src/config/fidelidade.js`. Substituir pelos valores do cliente real antes do uso comercial; manter a proteção de indisponibilidade para valores ausentes ou inválidos.
- Mudanças nos preços recalculam os pontos exigidos pelos prêmios, preservando o saldo acumulado. Explicar essa condição no regulamento.
- O cálculo atual ocorre ao carregar a página; futura integração administrativa deve recalcular a partir do catálogo atualizado e validar valores no backend ao resgatar.

- No regulamento, distinguir pontos ganhos nas compras de pontos necessários para resgate. Identificar a tabela como exemplos de acúmulo e apresentar separadamente o exemplo de um prêmio de R$ 10 por 100 pontos, alcançado com quatro compras de R$ 50.


## Meus pedidos

- Conectar o menu compartilhado em `src/scripts/meus-pedidos.js`, preservando os acessos pessoais pelo login. Usar navegação nativa para login, carrinho, cardápio e retorno à conta, e expansão nativa com `details` e `summary`. Não consultar nem armazenar pedidos, simular sessão ou transformar a seleção do carrinho em histórico nesta prévia. Manter o aviso visível e os estados de histórico e vazio ocultos até a integração real.
- Manter a apresentação em `src/styles/meus-pedidos.css`, reutilizando fontes e cores globais. Usar cartões escuros com bordas arredondadas, selo de situação em texto e detalhes em laranja com marcador nativo. Adaptar uma coluna às duas orientações móveis, respeitar áreas seguras, foco visível, alvos de toque de pelo menos 44px e movimento reduzido. Preservar o aviso de prévia e os estados ocultos até uma consulta real.
- Usar `meus-pedidos-390x844.webp` e `meus-pedidos-com-pedido-390x844.webp` como referências de `pages/meus-pedidos.html`. Seguir as etapas HTML, CSS e JavaScript, aguardando concordância antes de cada etapa.
- Preparar cabeçalho com contêiner do menu compartilhado e acesso real ao carrinho, histórico em lista, estado vazio com acesso ao cardápio e retorno para Minha conta. Não simular contagem do carrinho.
- Preparar modelos inativos para o cartão e os itens do pedido, com número, data, situação, modalidade e total. Usar `details` e `summary` para os detalhes expansíveis, com quantidade, valores, opções e observações dos itens.
- Enquanto não houver autenticação e consulta reais, apresentar aviso de prévia e acesso ao login. Manter histórico e estado vazio ocultos, sem copiar pedidos de demonstração, afirmar ausência de pedidos ou tratar a seleção local e a abertura do WhatsApp como pedidos confirmados.
- Preservar os acessos pessoais pelo login no menu compartilhado. A futura consulta exige autenticação e autorização no backend; a estrutura da página não concede acesso ao histórico.
- Não indexar Meus pedidos nem incluí-la no sitemap. Preparar região acessível para mensagens e manter comentários claros em português.

## Meus cupons

- Conectar o menu compartilhado em `src/scripts/meus-cupons.js` e impedir o envio nativo do formulário, mantendo campo e aplicação desativados até a integração real. Usar navegação nativa para login, carrinho e promoções, sem armazenar códigos ou consultar dados pessoais nesta prévia. Não alterar a seleção do pedido nem simular descontos.

- Manter a apresentação em `src/styles/meus-cupons.css`, reutilizando fontes e cores globais, cartão escuro, campo com borda e ação laranja. Adaptar uma coluna às duas orientações móveis, respeitar áreas seguras, foco visível e alvos de toque de pelo menos 44px. Preservar o aviso de prévia e a legibilidade dos controles desativados; não revelar o estado vazio apenas para reproduzir a imagem.

- Usar `meus-cupons-390x844.webp` como referência de `pages/meus-cupons.html`. Seguir as etapas HTML, CSS e JavaScript, aguardando concordância antes de cada etapa.
- Preparar cabeçalho com contêiner do menu compartilhado e link real para o carrinho, formulário de código, lista de cupons e estado vazio com acesso às promoções. Não simular contagem de itens.
- Enquanto login e validação de descontos não estiverem integrados, informar que a página é uma prévia e manter campo e aplicação desativados. Não simular sessão, cupons ou descontos, nem afirmar que a conta está sem cupons antes de uma consulta real; deixar o estado vazio preparado e oculto.
- Preservar os acessos pessoais pelo login no menu compartilhado. A futura consulta e aplicação exigem autenticação e validação no backend.
- Não indexar Meus cupons nem incluí-la no sitemap. Manter HTML semântico, comentários claros e região acessível para mensagens futuras.

## Minha conta

- Conectar o menu compartilhado em `src/scripts/minha-conta.js`, preservando os acessos pessoais pelo login. Usar navegação nativa para login, carrinho e Meus pontos; não simular sessão, carregar dados pessoais ou habilitar Sair antes da integração real de autenticação e autorização no backend.
- Manter a apresentação em `src/styles/minha-conta.css`, com cartões escuros, acessos em laranja e ações contornadas, reutilizando as variáveis globais. Preservar uma coluna nas duas orientações, áreas seguras, foco visível e controles com área de toque mínima de 44px. Manter os avisos da prévia legíveis e os recursos indisponíveis identificados.
- Usar `minha-conta-390x844.webp` como referência de `pages/minha-conta.html`. Seguir as etapas HTML, CSS e JavaScript, aguardando concordância antes de cada etapa.
- Preparar nome, e-mail e telefone para dados reais, sem copiar os dados de demonstração da imagem. Enquanto não houver autenticação, apresentar aviso de prévia e acesso ao login.
- Incluir acessos a Meus dados, Meus pontos, Meus cupons, Alterar senha, Gerenciar endereços e Ver meus pedidos. Conectar Meus pontos à aba existente; manter destinos ainda inexistentes indisponíveis, sem inventar URLs.
- Manter Sair desativado enquanto não houver sessão real. A estrutura pública da página não concede acesso a dados pessoais. A exclusão passa a seguir a seção Exclusão de conta (17/12/2026), substituindo o aviso provisório de indisponibilidade.
- Não indexar Minha conta nem incluí-la no sitemap. Preparar o contêiner do menu compartilhado e o link real para o carrinho, sem simular contagem de itens.

## Login e acesso à conta

- Usar `login-390x844.webp` como referência visual de `pages/login.html`, com adaptações para celular em retrato e paisagem.
- Implementar por etapas: HTML, CSS e JavaScript, aguardando concordância antes de cada etapa.
- Apresentar logo com acesso à página inicial, e-mail, senha, controle Mostrar senha, botão Entrar e opções Criar conta e Esqueci a senha.
- Nesta versão, o login é apenas visual. Informar que autenticação, cadastro e recuperação de senha ainda não estão disponíveis; não enviar credenciais nem simular sessão. Na etapa de HTML, manter os campos e botões desativados para impedir envio acidental do formulário.
- Não criar destinos inexistentes para cadastro, recuperação de senha ou carrinho. Comunicar a indisponibilidade dessas opções.
- Na etapa de JavaScript, conectar Minha Conta, Meus Cupons e Meus Pedidos no menu compartilhado à tela de login enquanto não houver autenticação. A futura integração deve verificar a sessão real antes de permitir acesso às páginas da conta; links de navegação não substituem autorização no backend.
- Em Meus pontos, apresentar aviso de que é preciso entrar para consultar os pontos, link para o login e orientação para criar uma conta e acumular pontos.

- Na etapa de JavaScript do login, habilitar a interação local somente depois de bloquear o envio do formulário. Entrar deve explicar que o acesso está indisponível; Mostrar senha alterna a visibilidade e comunica seu estado. Não persistir os valores e limpar a prévia ao sair ou retornar pelo histórico. Manter cadastro e recuperação desativados até existirem destinos reais.

- Apresentar o acesso ao login em Meus pontos como um botão de destaque laranja, seguindo o estilo das ações do programa. Manter o elemento como link para preservar a navegação nativa.

## Cardápio

- Usar `cardapio-390x844.webp` como referência visual e consultar a branch principal para as demais categorias e produtos.
- Implementar em etapas: HTML, CSS e JavaScript, aguardando concordância antes de cada etapa.
- Manter a estrutura em `pages/cardapio.html`, com as categorias Gelados, Artesanais, Tradicionais, Batatas, Bebidas, Sorvetes, Picolés, Kibon e Doces. Promoções pertencem a uma página própria, como na branch principal, e não devem aparecer como aba ou resultado da busca do cardápio.
- Na etapa de HTML, disponibilizar categorias por âncoras, listas vazias para conteúdo dinâmico e um modelo de produto com imagem, nome, preço, descrição e controles de quantidade. Manter pesquisa e ações dependentes de JavaScript desativadas.
- Consumir os preços de GET /api/produtos, compartilhados com Promoções, Carrinho e Fidelidade. Manter dados comerciais fora do HTML.
- Reaproveitar as imagens existentes que correspondam aos produtos e criar imagens para os itens restantes, sem duplicar arquivos. Preparar imagens com dimensões explícitas, carregamento adiado e alternativa textual adequada.
- Reutilizar o menu compartilhado na etapa de JavaScript. Preparar a contagem do carrinho sem simular itens selecionados e não criar destinos inexistentes para o carrinho ou fechamento do pedido.
- Manter os estilos do cardápio em `src/styles/cardapio.css`, usando as fontes e cores globais. Permitir rolagem horizontal apenas na faixa de categorias, com destaque de uma única aba por vez. Organizar imagem, informações e quantidade em Grid; em paisagem, posicionar os controles ao lado das informações quando houver largura suficiente. Reservar espaço para a barra de pedido fixa no rodapé, respeitar áreas seguras do celular e a preferência por movimento reduzido.
- Implementar a interface em `src/scripts/cardapio.js`, a apresentação e o vínculo das imagens em `src/config/cardapio.js` e as regras sem DOM em `src/scripts/regras-cardapio.js`. Buscar nomes e descrições em todas as categorias, sem diferenciar caixa ou acentos. Manter abas acessíveis por teclado e sincronizadas com o histórico, com uma única seleção visual.
- No catálogo, apresentar o menor preço válido dos tamanhos disponíveis para itens personalizáveis. Validar escolhas obrigatórias, limites e opções exclusivas antes de adicionar à seleção; calcular valores em centavos a partir da fonte compartilhada.
- Usar arquivos individuais para as imagens dos produtos, com enquadramento completo e sem partes de produtos vizinhos. Reaproveitar as imagens individuais existentes e manter as demais em `src/assets/images/products/`. Não usar painéis com vários produtos nem recortes por índices de célula no CSS ou JavaScript.
- Permitir montar e revisar a seleção local em modais nativos, com retorno de foco, rolagem interna, fechamento por Esc e transições que respeitem movimento reduzido. Persistir a seleção no sessionStorage da aba, revalidando opções e recalculando preços ao restaurar. O armazenamento pode falhar sem impedir a seleção em memória.
- Nesta versão, a barra apresenta Revisar pedido e abre o resumo local, sem transmitir ou confirmar pedidos. Mostrar o total dos produtos sem incluir taxa de entrega. Disponibilizar Cardápio no menu compartilhado e o acesso Ver cardápio na página inicial, mantendo explícita a indisponibilidade do envio online.

- Manter Promoções como opção independente no menu, sem apontar para o cardápio. Enquanto a página própria não estiver implementada nesta branch, manter a opção indisponível, sem criar um destino inexistente.

## Promoções

- Recriar a página independente em `pages/promocoes.html`, usando `main:src/pages/promotions/PromotionsPage.tsx` e `promotion-content.ts` como referências, sem inserir promoções nas abas ou na busca do cardápio.
- Seguir as etapas HTML, CSS e JavaScript. Na etapa de HTML, preparar cabeçalho, contêiner do menu compartilhado, lista de ofertas, modelos dos cartões e das imagens, estado vazio e região de mensagens acessíveis. Manter ações dependentes de JavaScript desativadas.
- Preservar cinco ofertas e suas condições de entrega e retirada: picolés, Super Combo, Combo Família, açaí e sanduíche duplo. Remover a pizza: os lanches salgados deste projeto são hambúrgueres e batata frita. Na etapa de JavaScript, manter apresentação fora do HTML e consultar preços em GET /api/produtos, vinculando os identificadores `promo_1`, `promo_2`, `promo_3`, `promo_4` e `promo_6`.
- Conectar o destino Promoções no menu compartilhado na etapa de JavaScript. Não simular envio ou confirmação de pedidos e não anunciar validade diária sem uma regra de vigência definida nesta versão.

- Manter a apresentação em `src/styles/promocoes.css`, reutilizando fontes e cores globais: coluna de cartões com imagem na proporção 2:1, títulos em destaque, selo de entrega/retirada e ação na base. Em paisagem com largura suficiente, posicionar imagem ao lado do conteúdo. Respeitar áreas seguras, foco visível, estados desativados e movimento reduzido.

- Implementar a interface em `src/scripts/promocoes.js` e os textos em `src/config/promocoes.js`. Usar uma imagem individual por promoção em `src/assets/images/promotions/`, vinculada na configuração. Não usar recortes ou ampliações do painel de produtos na página de promoções.
- Compartilhar leitura, validação e gravação da seleção em `src/scripts/selecao-pedido.js`. A revisão do cardápio deve incluir promoções, preservando a exclusão delas nas abas e na pesquisa. Recalcular preços ao restaurar, limitar a 99 unidades por produto e atualizar o estado ao voltar pelo histórico.
- Adicionar ofertas apenas à seleção local, sem exibir o link “Ir ao cardápio e revisar o pedido” no final da página. Se o armazenamento falhar, informar que a seleção pode ser perdida ao navegar. Ofertas sem preço válido permanecem desativadas.

- Reproduzir a entrada dos cartões durante a rolagem da branch principal: deslocamento vertical de 40px com transição de 800ms, observado por `IntersectionObserver` com limiar de 15% e margem inferior de -50px. Animar uma vez por cartão; manter o primeiro visível, revelar ao receber foco e dispensar o efeito quando houver preferência por movimento reduzido ou o navegador não suportar o observador.

- Na página de Promoções, reutilizar o botão e os estilos compartilhados de voltar ao topo, apontando o retorno de foco para `#titulo-promocoes`. Reservar espaço inferior para o botão não encobrir a última ação da lista ao chegar ao final.

## Conexão com o banco de dados

- Reutilizar o projeto Neon OpenSourceBurger e o banco neondb. A conexão fica exclusivamente no backend Node.js, em server/, e usa o papel restrito osb_api, com SSL. Nunca colocar credenciais em src/, HTML ou respostas públicas.
- Manter DATABASE_URL em .env.local no desenvolvimento e nas variáveis do servidor na hospedagem. Não versionar segredos. Usar api/ para as rotas e scripts/ para execução local, geração do site e verificação do banco, mantendo JavaScript puro.
- Nesta etapa, disponibilizar somente a conexão e a verificação de leitura. Integrar as páginas por funcionalidade; revisar as regras antigas antes de habilitar gravações, especialmente fidelidade. Não reaplicar migrações ou a carga inicial da main automaticamente.
- Publicar somente index.html, pages/ e src/ como arquivos estáticos em dist/. As funções da API executam separadamente. Consultar docs/conexao-com-banco.md para execução e hospedagem.

### Cardápio conectado

- Carregar produtos disponíveis por GET /api/produtos, consultando o Neon exclusivamente no backend. Nomes, descrições, preços em centavos, disponibilidade e opções vêm do banco; preservar as imagens individuais locais por identificador. Produtos novos sem imagem devem mostrar aviso textual.
- Excluir promoções das abas e da pesquisa do cardápio. A API inclui as ofertas existentes para revalidar a seleção compartilhada, exceto a pizza removida desta versão.
- Restaurar a seleção do cardápio com os produtos recebidos da API, recalculando preços e descartando itens ou opções que não existem mais. Nunca usar os preços locais silenciosamente após falha de carregamento.
- Apresentar carregamento, catálogo vazio e falha com botão Tentar novamente. Habilitar pesquisa e revisão somente após carregar o catálogo. Pedidos continuam restritos à seleção local, sem envio.

## Auditoria e prevenção de regressões — 13/12/2026

- A autorização desta revisão abrange HTML, CSS, JavaScript, testes e configuração de publicação, conforme aprovado pelo usuário.
- Exigir catálogo explícito ao restaurar a seleção. Revalidar preços e disponibilidade com a API nas páginas de produtos, promoções, carrinho e prêmios. Retornos pelo histórico devem buscar dados atuais; falhas não podem substituir preços por dados locais nem apagar a seleção salva.
- Preservar a seleção em memória quando a gravação falhar, mesmo se a leitura de um valor antigo continuar disponível; avisar sobre possível perda ao navegar.
- Compartilhar a criação e os limites das opções em src/scripts/opcoes-produto.js, a paginação sem DOM em src/scripts/paginacao.js e os destinos comuns no componente de navegação.
- Manter link de pular para o conteúdo, foco contrastante e acesso ao carrinho também no login. Priorizar a primeira imagem visível e reservar as dimensões do logo.
- Gerar dist limpo e exclusivamente público. Compartilhar os cabeçalhos de segurança entre servidor local e Vercel; registrar falhas do catálogo sem detalhes internos nem dados de clientes.
- Login e Carrinho não devem ser indexados. Gerar canonical, Open Graph, robots.txt e sitemap.xml a partir de PUBLIC_SITE_URL HTTPS configurada. Sem domínio configurado e em previews da Vercel, manter o build fora dos buscadores. Não inventar dados estruturados comerciais.
- Na Vercel, PUBLIC_SITE_URL está configurada somente para produção com a origem https://open-source-burger.vercel.app. A configuração entra em vigor no próximo deploy de produção.
- Executar npm test e npm run build antes de concluir alterações; cobrir regras de fidelidade, paginação acima de 40 itens, restauração entre páginas, falhas de rede/armazenamento e isolamento de arquivos privados. Validar interfaces móveis nas duas orientações.

## Recuperação e redefinição de senha

- Usar as referências recuperar-senha-390x844.webp e redefinir-senha-390x844.webp para pages/recuperar-senha.html e pages/redefinir-senha.html. Implementar HTML, CSS e JavaScript em etapas, com concordância antes de cada etapa.
- Conectar Esqueci a senha no login e oferecer retorno ao login e solicitação de novo link. Preparar e-mail cadastrado, nova senha e confirmação com rótulos e autocomplete apropriados.
- Na etapa de HTML, manter controles desativados e o formulário de nova senha oculto; apresentar o estado de link inválido ou expirado. Reservar o contêiner do menu compartilhado para a etapa de JavaScript. Não simular envio de e-mail, validar tokens apenas no navegador nem anunciar alteração de senha sem integração real.
- Manter as duas páginas fora do sitemap e dos buscadores. Na redefinição, usar no-referrer para não transmitir o endereço do link na navegação.

- Compartilhar a apresentação das telas de senha em src/styles/senha.css, usando fontes e cores globais, título com borda laranja, cartão de formulário e ação principal laranja. Preservar avisos da prévia e contraste dos controles desativados, áreas de toque, foco visível e rolagem nas duas orientações, sem alturas fixas.

- Compartilhar o comportamento em src/scripts/senha.js: montar o menu, bloquear o envio antes de habilitar a prévia de recuperação e informar explicitamente que nenhum e-mail foi enviado. Não consultar existência de conta, enviar ou armazenar dados. Limpar os campos ao sair e voltar pelo histórico.
- Enquanto não houver validação pelo backend, manter a redefinição oculta e desativada, independentemente de parâmetros ou fragmentos da URL. Não simular link válido ou alteração de senha.

## Personalização e alteração de itens

- Usar a implementação anterior em `71f7417:src/components/catalog/ProductCustomization.tsx` e `CustomizationNotes.tsx`, incluindo as regras introduzidas em `2dbaca0`, como referência funcional. O print produto-personalizacao-modal-390x844.webp é uma referência visual complementar.
- Seguir as etapas HTML, CSS e JavaScript, com concordância antes de cada etapa. Evoluir o editor existente do carrinho sem interromper a edição atual durante as etapas intermediárias.
- Preparar seções conforme os dados disponíveis: ingredientes, grupos de opções, adicionais, observações rápidas e livres e Leve Também. Não inventar ingredientes, sugestões ou vínculos de acompanhamentos ausentes no catálogo atual.
- Na etapa de JavaScript, restaurar as escolhas do item, permitir alterar quantidade, recalcular o total e salvar alterações preservando variantes distintas. Validar limites com os produtos e preços atuais da API; acompanhamentos entram como itens separados, sem cobrança duplicada.
- Preservar o limite atual de 500 caracteres para observações, incluindo sugestões rápidas. Manter as novas estruturas ocultas e os novos controles desativados até sua integração; não simular funcionamento.

- Manter os estilos do editor em `src/styles/carrinho.css`: modal com altura da área visível, cabeçalho e rodapé fora da área rolável, abas com rolagem horizontal e destaque por `aria-selected`, ação principal laranja e campos com cores globais. Respeitar áreas seguras, foco visível, movimento reduzido e espaços menores em paisagem.

- Recuperar os dados de apresentação do histórico em `src/config/personalizacao.js`, sem preços locais: ingredientes, observações rápidas e identificadores de acompanhamentos já existentes na versão anterior. Exibir acompanhamentos somente quando encontrados na API atual; opções obrigatórias exigem a personalização própria do produto.
- Coordenar as seções e abas acessíveis em `src/scripts/editor-personalizacao.js` e a alteração atômica sem DOM em `src/scripts/regras-personalizacao.js`. Validar todas as escolhas antes de substituir a seleção, limitar o produto a 99 unidades somando variantes, e incluir acompanhamentos separadamente uma única vez ao salvar. Cancelar não altera o carrinho.

## Dados pessoais e endereços da conta

- Usar as referências meus-dados-390x844.webp, enderecos-390x844.webp e editar-endereco-390x844.webp para pages/meus-dados.html, pages/enderecos.html e pages/editar-endereco.html. Basear campos e fluxo em 71f7417:src/pages/account/ProfilePage.tsx e AddressPages.tsx. Seguir as etapas HTML, CSS e JavaScript com concordância antes de cada etapa.
- Preparar nome completo, e-mail somente leitura, WhatsApp com DDD obrigatório e preferência por ofertas. No endereço, preparar destinatário, CEP, consulta de CEP, rua, número, complemento, bairro, cidade, UF, referência e opção de padrão.
- Preservar como referência funcional o limite de 5 endereços, edição, definição de padrão e exclusão confirmada. O endereço padrão exige outro padrão antes da exclusão; aplicar e validar essas regras no backend na futura integração.
- Na etapa de HTML, manter formulários, consulta de CEP e gravações desativados, com aviso de prévia e acesso ao login. Preparar lista, modelo de cartão e estados de carregamento, falha e vazio ocultos. Não copiar dados fictícios, presumir lista vazia ou simular sessão e persistência.
- Conectar Meus dados e Gerenciar endereços em Minha conta e permitir navegação entre lista e formulário. Preparar o contêiner do menu compartilhado para JavaScript. Não consultar dados pessoais nesta etapa; acessos pessoais do menu continuam pelo login.
- Manter as três páginas fora dos buscadores e do sitemap. A futura leitura e alteração exigem autenticação e autorização no servidor, sem confiar em identificadores recebidos pela URL.

- Compartilhar a apresentação de Meus dados, Meus endereços e Novo/editar endereço em src/styles/dados-conta.css. Usar cartões escuros, campos arredondados e ações principais laranja com variáveis globais. Preservar avisos, estados ocultos e controles desativados; manter uma coluna nas duas orientações, áreas seguras, foco visível e alvos de toque de pelo menos 44px, sem alturas fixas ou animações desnecessárias.

- Compartilhar o comportamento das três telas em src/scripts/dados-conta.js: montar o menu, impedir envio dos formulários e limpar os campos ao sair e retornar pelo histórico. Manter campos, consulta de CEP e gravações desativados até integração real. Não consultar APIs pessoais, armazenar dados, simular sessão ou confiar em IDs da URL; manter navegação nativa nos acessos existentes.
## Arquitetura de autenticação real aprovada — 14/12/2026

Esta seção define a arquitetura das próximas integrações. Não torna disponíveis os recursos de conta que ainda são prévias. A aprovação autoriza este registro; alterações no banco e nas configurações externas dependem de autorização específica. Manter as etapas de implementação previstas neste documento.

### Serviço e integração

- Reutilizar o Neon Auth existente (Better Auth gerenciado), no projeto OpenSourceBurger e banco neondb, preservando contas e identificadores existentes. Não criar um sistema próprio de senhas nem reaplicar migrações antigas.
- Manter HTML, CSS e JavaScript puros, backend Node.js e funções da Vercel. O navegador deve consumir `/api/auth/*` na mesma origem; o backend integra o serviço gerenciado pelos componentes oficiais do SDK.
- Usar a implementação de `71f7417` como referência de fluxos e autorização, sem copiar métodos internos ou antigos como `createInternalNeonAuth`, `adapter` e `getJWTToken`. Confirmar os contratos públicos da versão escolhida antes de implementar.
- O adaptador de servidor independente de framework está em beta. Fixar uma versão compatível e validar encaminhamento de cookies, renovação, revogação e execução local e na Vercel antes de conectar as telas. Não introduzir React ou Next.js para essa integração.
- Dependências externas previstas: Neon Auth, Neon Postgres, Vercel e SMTP próprio para produção. Não adicionar outro provedor de identidade, login social ou Data API nesta etapa. Manter segredos somente no servidor e fora do Git.

### Cadastro, confirmação e acesso

- Oferecer cadastro público por nome, e-mail, senha e confirmação da senha, com aceite dos termos registrado no servidor. WhatsApp com DDD obrigatório, ofertas desmarcadas por padrão e sem exigir nascimento.
- Exigir senha com pelo menos 12 caracteres, validada também pelo serviço. Permitir colar e usar gerenciadores de senhas; não armazenar ou registrar senhas na aplicação.
- Exigir confirmação de e-mail por código validado pelo Neon, com reenvio limitado. Contas sem confirmação, inclusive existentes, ficam restritas à confirmação, reenvio e saída, sem acesso aos dados pessoais da aplicação.
- Fazer login pelo serviço gerenciado e retornar somente a destinos internos permitidos, rejeitando redirecionamentos externos ou manipulados.
- Recuperação deve apresentar resposta neutra sobre a existência da conta. O Neon envia o link; a aplicação não emite tokens próprios.
- Redefinir senha somente com token temporário, de uso único e validado pelo serviço. Revogar todas as sessões após a redefinição e exigir novo login. Não considerar parâmetros da URL como prova de validade; manter `no-referrer` na página de redefinição e não registrar tokens.

### Sessão, expiração e saída

- Usar cookies de sessão `HttpOnly`, `Secure` em produção, `SameSite=Lax`, restritos ao host e com prazo limitado. Não expor credenciais em JSON ou ao JavaScript do navegador. O tratamento local de HTTP deve ficar restrito ao desenvolvimento.
- Limitar cada login a no máximo sete dias, sem renovação ilimitada; respeitar expiração anterior do Neon. Validar os controles de expiração e renovação do serviço e do adaptador antes de habilitar o fluxo. A validade do cookie isoladamente não comprova uma sessão válida.
- Conferir a sessão vigente no provedor antes de operações pessoais; um JWT ainda válido ou um cache de interface não basta para ignorar revogação, logout ou redefinição de senha.
- Restaurar a interface por consulta ao servidor ao abrir páginas e retornar pelo histórico; manter dados pessoais ocultos até a validação. Nunca usar flags ou indicadores de `localStorage` ou `sessionStorage` como autenticação ou autorização.
- Logout revoga a sessão atual no serviço, remove cookies e limpa dados pessoais da interface, preservando o carrinho. Não anunciar saída concluída quando a revogação falhar.

### Identidade e autorização dos dados

- Associar a identidade validada `neon_auth.user.id` ao perfil `osb.profiles.id` e aos campos `user_id` dos recursos pessoais. Preservar IDs existentes; não vincular contas por coincidência de e-mail nem aceitar a identidade enviada pelo navegador.
- Criar ou completar o perfil de forma idempotente após autenticação confirmada, registrando o aceite efetivo dos termos sem sobrescrever dados existentes indevidamente. Falhas devem permitir nova tentativa sem recriar a conta nem inventar consentimento.
- Reutilizar o papel restrito `osb_api`. Definir `osb.user_id` exclusivamente no backend, a partir da sessão validada, com contexto local à mesma transação da consulta para evitar vazamento pelo pool.
- Revisar permissões, funções e políticas de segurança por linha antes de habilitar cada leitura ou gravação pessoal. Não conceder ao backend público acesso irrestrito de escrita nem acesso aos segredos do esquema de autenticação.
- Proteger Minha conta, Meus dados, endereços, pedidos e cupons por sessão e confirmação de e-mail. Manter Meus pontos como aba pública com aviso para visitantes e consulta de saldo protegida.
- Páginas estáticas podem conter apenas a estrutura pública da interface. A proteção real fica nas APIs; redirecionamentos e ocultação no navegador são complementares. Revalidar ao retornar pelo histórico e limpar dados pessoais ao perder a sessão.
- Autorizar cada recurso pelo proprietário, inclusive quando o ID vier na URL; retornar `404` para recursos alheios. Não conceder acesso administrativo por ter uma conta de cliente.
- Respostas pessoais e de sessão devem usar `Cache-Control: no-store`. Alterações exigem método apropriado, validação de origem e proteção contra CSRF. Limitar tentativas de login, cadastro e envio de e-mails no servidor, de forma compartilhada entre instâncias.

### Erros e verificações

- Distinguir `401` (sessão ausente ou expirada), `403` (acesso restrito, inclusive confirmação pendente), `404` (recurso indisponível ao usuário), `429` (limite de tentativas) e `503` (indisponibilidade temporária), sem expor detalhes internos.
- Não interpretar falha de rede como logout nem apagar o carrinho. Bloquear acesso pessoal enquanto a sessão não puder ser conferida e oferecer nova tentativa. Não registrar senhas, códigos, tokens ou cookies.
- Antes de disponibilizar a integração, verificar cadastro, confirmação e reenvio, login incorreto, restauração após recarga e histórico, expiração, logout, recuperação, token inválido/expirado/reutilizado e revogação após redefinição. Testar chamadas diretas às APIs sem sessão, isolamento entre dois usuários, CSRF, limites de tentativas e falhas de rede.

### Configurações externas pendentes

- Confirmar a origem pública definitiva; a proposta é `https://open-source-burger.vercel.app`. Revisar a lista de previews permitidos e separar testes da autenticação de produção. Não permitir localhost na configuração de produção.
- Definir remetente e provedor SMTP para produção. O remetente compartilhado existente do Neon pode ser usado em testes de confirmação por código e recuperação; não representa a configuração final de envio.
- A confirmação obrigatória e a revogação após redefinição estavam desativadas na consulta de 14/12/2026. Configurá-las somente em etapa autorizada, sem desativar proteções existentes ou recriar o serviço.
- Referências técnicas: https://neon.com/docs/auth/production-checklist, https://neon.com/docs/auth/guides/email-verification, https://neon.com/docs/auth/guides/password-reset e https://github.com/neondatabase/neon-js/blob/main/packages/auth/BUILDING-AN-ADAPTER.md. Conferir a documentação da versão escolhida na implementação.

## Cadastro e confirmação de e-mail — etapa de HTML

- Preparar a estrutura em pages/cadastro.html e pages/confirmar-email.html, com acesso Criar conta no login e retorno ao login. Seguir as etapas HTML, CSS e JavaScript com concordância antes de cada etapa.
- Usar nome completo, e-mail, senha de pelo menos 12 caracteres e confirmação, WhatsApp com DDD obrigatório, aceite obrigatório dos termos e ofertas desmarcadas. Não solicitar nascimento ou endereço no cadastro.
- Preparar confirmação por código e solicitação de novo código, sem fixar formato ou prazo antes de conferir o contrato do Neon. Não tratar navegação ou parâmetros como prova de envio ou confirmação.
- Nesta etapa, manter campos e ações em fieldsets desativados, sem scripts de envio e com avisos de prévia. Preparar mensagens acessíveis de erro e resultado, inicialmente ocultas. O menu compartilhado será conectado na etapa de JavaScript.
- Manter ambas as páginas fora dos buscadores e do sitemap, inclusive no build com domínio público configurado. Não anunciar cadastro, envio ou confirmação concluídos sem resposta real do serviço.

- Compartilhar a apresentação do cadastro e da confirmação em src/styles/cadastro.css, com cores e fontes globais, cartões escuros, campos arredondados e ação principal laranja. Manter uma coluna nas duas orientações, rolagem livre, áreas seguras, foco visível e áreas de toque de pelo menos 44px. Preservar avisos legíveis, estados ocultos e bloqueio dos fieldsets até integração real.

### Integração do cadastro — JavaScript e backend

- Fixar o SDK oficial `@neon/auth` em 0.8.2, sem frameworks, usando o encaminhador público de `@neon/auth/server`. O pacote antigo `@neondatabase/auth` não deve ser reintroduzido.
- Coordenar as duas telas em `src/scripts/cadastro.js`, compartilhar a validação sem DOM em `regras-cadastro.js` e repetir a validação no backend. Não anunciar sucesso por navegação ou parâmetros de URL.
- Separar preparo do aceite, criação, confirmação e conclusão do perfil. O rascunho cifrado em cookie HttpOnly dura 24 horas, não contém senha/código e não concede acesso pessoal. Aplicar o aceite somente à identidade validada pelo Neon; preservar perfis completos e permitir retomar falhas sem recriar conta.
- Consultar a sessão vigente sem cache e sem renovação na leitura. Limitar a sessão no backend a sete dias da criação. Respostas públicas não contêm credenciais. Manter rotas do provedor fechadas e aceitar apenas as ações de cadastro implementadas.
- Manter a integração bloqueada até configurar explicitamente o ambiente, aplicar a migração autorizada e conferir a confirmação obrigatória por OTP. A implementação não modifica configurações externas nem migra o banco automaticamente. Ver requisitos e limitações em `docs/cadastro-autenticacao.md`.

### Migração e confirmação no Neon — aplicadas em 14/12/2026

- Com autorização expressa do usuário, aplicada `docs/migrations/20261214-cadastro.sql` no banco neondb da branch production (`br-snowy-mud-b52sojmm`) do projeto OpenSourceBurger. As funções pertencem a osb_writer; osb_api recebe apenas execução e permanece sem gravação direta em perfis ou acesso direto à tabela de limites.
- Ativadas a confirmação obrigatória por OTP e a solicitação de envio na criação da conta. Mantida a entrada automática após confirmação. Não alterar SMTP, origens ou outras opções sem a definição correspondente.
- Verificados no banco o bloqueio de gravação sem identidade e o limite de tentativas usando osb_api, com reversão dos dados de teste. Configuração de ambiente, publicação e recebimento/retorno de e-mail real continuam pendentes; não tratar esta aplicação da migração como validação completa do cadastro.


## Login, sessão e logout - etapa de HTML

- Preparar no login regiões acessíveis para erros gerais e por campo, processamento, sessão expirada, retorno à página solicitada, nova tentativa e sessão reconhecida. A integração real e a validação do destino interno pertencem à etapa de JavaScript/backend; manter os avisos de prévia até essa conexão.
- Preparar Minha conta, Meus dados, endereços, edição de endereço, pedidos e cupons com estado público de sessão e conteúdo pessoal em `data-sessao-conteudo`, oculto pelo atributo `hidden`. A futura integração deve revelar esse conteúdo somente após validação no servidor, ocultá-lo ao sair e revalidar no histórico.
- Preparar confirmação pendente, falha com nova tentativa e saída, mantendo os novos botões desativados nesta etapa. O botão Sair de Minha conta terá mensagem acessível e estado de processamento; não anunciar saída sem revogação confirmada.
- Preservar avisos de indisponibilidade das consultas e gravações ainda não integradas. A estrutura HTML não concede autorização nem substitui a proteção das APIs. Não alterar CSS ou JavaScript nesta etapa.


### Login, sessão e logout - apresentação em CSS

- Compartilhar os estilos dos estados de sessão em `src/styles/sessao.css`, carregado pelo login e pelas seis páginas pessoais. Usar cartões com paleta global, mensagens de erro e expiração, ações com área de toque de pelo menos 44px, foco global visível e quebra de textos longos.
- Complementar `src/styles/login.css` com erros por campo e apresentação de processamento e controles desativados. Preservar o atributo `hidden` e os bloqueios da etapa de HTML; CSS não valida nem libera sessões.
- Manter conteúdo em uma coluna, sem alturas fixas ou animações de carregamento, com espaçamento reduzido em telas estreitas e paisagem. Estilizar Sair como ação sensível e preservar o espaçamento dos cartões dentro do contêiner pessoal.


### Login, sessão e logout - integração JavaScript e backend

- Conectar a tela existente a `POST /api/auth/entrar`, com validação no cliente e servidor, mensagens neutras para credenciais inválidas, processamento e bloqueio de envio duplicado. Não aplicar retroativamente o mínimo de criação de senha ao login de contas existentes.
- Reutilizar o SDK oficial fixado, o gate de configuração existente e o contador compartilhado da migração de cadastro: limitar login por IP e por e-mail. Login só tem sucesso depois de consultar a sessão vigente no Neon; não enviar tokens ou respostas brutas ao navegador.
- Centralizar destinos em `src/scripts/destinos-autenticacao.js`, com lista exata compartilhada pelo cadastro e login. Incluir as páginas pessoais, carrinho e Meus pontos, rejeitando URLs externas, escapes, parâmetros livres e IDs de recursos. Preservar o destino nos links de login, cadastro e confirmação.
- Disponibilizar `GET /api/auth/sessao` e `GET /api/auth/conta`, com `no-store`. A conta exige sessão e e-mail confirmado antes da leitura. Usar `server/sessao.js` para conferir o provedor e consultar o perfil com identidade local à mesma transação e filtro por proprietário. Não habilitar outras APIs pessoais nesta etapa.
- Compartilhar o ciclo visual em `src/scripts/sessao.js` e o acesso às seis páginas pessoais em `acesso-pessoal.js`. Conferir ao abrir, retornar pelo histórico, focar ou voltar à aba, no prazo de expiração e no máximo a cada minuto enquanto ativa. Não guardar credenciais ou indicadores de autorização no armazenamento do navegador.
- Ocultar e limpar dados pessoais em `pagehide`, ao ocultar a aba e durante nova validação. Ignorar respostas antigas depois de mudanças de estado. Falha de rede bloqueia a interface e permite nova tentativa, sem afirmar logout.
- O menu usa links diretos somente após validação da sessão; visitantes seguem ao login com destino preservado. Acesso direto às páginas pessoais mantém estado público com orientação de entrada, confirmação ou nova tentativa. Minha conta consulta o perfil real; formulários, pedidos, cupons e saldo continuam com suas limitações explícitas.
- Sair revoga no provedor antes de expirar cookies e anunciar sucesso. Falha conserva os cookies para permitir repetir a revogação; a interface mantém os dados ocultos. Avisar outras abas para revalidarem, sem transmitir dados pessoais. Preservar o carrinho.
- Conferidos no Neon, somente por leitura: RLS de profiles habilitada e forçada, política de leitura por `osb.user_id`, SELECT concedido e gravação direta recusada para osb_api. Nenhuma migração ou configuração externa alterada nesta tarefa.
- Validações automatizadas e de interface com provedor simulado não comprovam execução com contas reais. Ambiente local continua sem AUTH_ORIGIN, NEON_AUTH_BASE_URL, AUTH_COOKIE_SECRET e habilitação; validar em ambiente de teste configurado e HTTPS na Vercel antes de liberar produção.


## Recuperação e redefinição reais de senha - etapa de HTML

- Reutilizar as duas telas existentes, com mensagens acessíveis de processamento, erro e resultado. A resposta de recuperação não revela se o e-mail pertence a uma conta.
- Preparar verificação do link, falha com nova tentativa, link inválido/expirado/utilizado e conclusão. Somente a integração oficial poderá validar o link e anunciar sucesso ou revogação das sessões.
- Informar senha mínima de 12 caracteres, confirmação e novo login após revogação das sessões. Preservar no-referrer, exclusão dos buscadores e controles bloqueados.
- Desconectar temporariamente o script de prévia, que habilitava controles sem serviço real. Reconectar o módulo na etapa de JavaScript/backend. Seguir com CSS e integração somente após concordância para cada etapa.

### Recuperação e redefinição reais de senha - apresentação em CSS

- Reutilizar src/styles/senha.css para processamento, resposta neutra, erros gerais e por campo, política de senha, falha de verificação com nova tentativa e conclusão. Usar cores globais, texto explicativo e bordas, sem depender somente da cor.
- Preservar hidden e controles desativados. Manter mensagens com quebra de texto, cartões sem altura fixa, uma coluna nas duas orientações e botão de nova tentativa com área de toque mínima de 44px. Usar foco global e processamento sem animação.

### Recuperação e redefinição - JavaScript e backend

- Conectar as telas em src/scripts/senha.js às ações POST recuperar-senha e redefinir-senha, com JSON, validação de origem, cabeçalho próprio, no-store e limites compartilhados no banco. Reutilizar o encaminhador público do SDK 0.8.2 para request-password-reset e reset-password.
- O retorno é fixado pelo servidor em /pages/redefinir-senha.html na origem configurada. O Neon envia o link, valida o callback e consome o token ao salvar. A presença de token permite preencher o formulário, sem anunciar validade; a submissão oficial decide validade, expiração e uso único.
- Remover consulta e fragmento por replaceState antes de montar componentes; manter token somente na memória e descartá-lo em pagehide e sucesso. Não registrar exceções, senhas ou tokens. Preservar no-referrer, limpar campos no histórico, bloquear duplicidade e ignorar respostas antigas.
- Aplicar a regra compartilhada de senha de 12 a 128 caracteres e confirmação no cliente e servidor. Após sucesso oficial, expirar cookies locais de sessão e cadastro, avisar outras abas para revalidar e exigir novo login. Não alterar carrinho.
- Em 14/12/2026, com autorização expressa do usuário, ativado e confirmado por nova consulta revoke_sessions_on_password_reset=true na branch production br-snowy-mud-b52sojmm do projeto fragrant-smoke-49098728. Mantidas as demais opções de autenticação. Isso encerra todas as sessões da conta quando uma redefinição for concluída no serviço; não encerra sessões imediatamente pela mudança da configuração.
- A Vercel ainda não possui AUTH_ORIGIN, NEON_AUTH_BASE_URL, AUTH_COOKIE_SECRET, AUTH_SIGNUP_ENABLED e AUTH_PASSWORD_RESET_ENABLED para produção. A tentativa de cadastrá-las foi rejeitada pela revisão automática por exigir autorização específica para configuração de produção e gravação do segredo. Nenhuma variável foi criada pela tentativa. Publicação e validação com e-mail real continuam pendentes.

### Configuração de produção autorizada e aplicada - 14/12/2026

Após autorização específica do usuário, criadas e conferidas na Vercel, somente
para production: AUTH_ORIGIN=https://open-source-burger.vercel.app,
NEON_AUTH_BASE_URL apontando para a integração existente, AUTH_COOKIE_SECRET
novo marcado como sensitive, AUTH_SIGNUP_ENABLED=true e
AUTH_PASSWORD_RESET_ENABLED=true. O segredo não foi registrado no código nem
nesta documentação. Mantidas as variáveis de banco existentes.

A configuração deixa de estar pendente; o registro anterior descreve o bloqueio
antes desta autorização. A tentativa de publicar o commit 6c7bbbc foi recusada
porque ele ainda não existe no GitHub. A branch remota continua em d785a48;
foi iniciada uma reconstrução dessa revisão com as novas variáveis, deployment
dpl_CuTuzM6f4ChkMBMjPRjY7NHCtQmm. Ela não contém o fluxo novo de recuperação.
Os três commits locais de HTML, CSS e integração precisam ser enviados com
`git push origin rebuild/html-css-js`. A conexão Git com o GitHub está bloqueada
neste ambiente. Após o envio, conferir o deploy automático e executar o fluxo
com e-mail real, incluindo reutilização do link e revogação das sessões.

### Compatibilidade do roteamento de autenticação na Vercel

- Permitir na URL interna apenas o parâmetro de rota acao quando ele corresponde exatamente à ação do caminho, sem duplicidade. A plataforma pode acrescentá-lo ao resolver api/auth/[...acao].js. Continuar recusando parâmetros arbitrários, divergentes e credenciais na consulta.
- Reproduzida em produção a resposta Recurso indisponível na consulta de sessão, antes da autenticação. Adicionado teste para o parâmetro de rota; a correção precisa ser publicada e reconferida em produção antes de considerar o incidente resolvido.

- Após publicação de 324905c, o erro persistiu em produção. Substituído o catch-all api/auth/[...acao].js por api/auth.js e reescrita explícita /api/auth/:acao. A entrada normaliza a ação para o handler compartilhado e conserva parâmetros estranhos para rejeição. A publicação e a revalidação continuam necessárias.

### Revisão do endereço na recuperação de senha

- Após solicitação aceita, manter preenchido o e-mail normalizado enviado e incluí-lo na mensagem neutra, orientando conferir a digitação e o spam. Informar envio de link condicionado à existência da conta, sem revelar cadastro nem garantir entrega.
- Inserir o endereço somente como texto, sem HTML, logs ou armazenamento. Ao editar o campo, ocultar e limpar o resultado anterior; ao sair, limpar também o endereço da mensagem e do formulário. Preservar os bloqueios contra duplicidade e a validação real pelo Neon.


## Consulta e edição do perfil - etapa de HTML

- Preparar Meus dados para consulta, falha com nova tentativa, processamento, erro de gravação e confirmação acessível. Manter controles bloqueados até a integração real; não anunciar gravação por navegação.
- Editar nome completo, WhatsApp com DDD obrigatório e preferência por ofertas; manter e-mail somente leitura. A integração deverá preservar valores em falhas e ignorar respostas atrasadas.
- Em Minha conta, manter Meus dados e redefinição por e-mail; identificar como indisponíveis as consultas de pontos, cupons, endereços e pedidos ainda sem backend. Preservar a saída real.
- Seguir com CSS e JavaScript/backend após concordância para cada etapa.

### Consulta e edição do perfil - apresentação em CSS

- Complementar dados-conta.css com estados de consulta, processamento, erros por campo e de gravação e confirmação. Usar variáveis globais, mensagens em texto e bordas; preservar hidden e os bloqueios dos controles até a integração real.
- Diferenciar e-mail somente leitura, campos inválidos e gravação em andamento. Manter quebra de mensagens e botões, foco global, áreas de toque e uma coluna sem altura fixa nas duas orientações.
- Em minha-conta.css, apresentar acessos indisponíveis com texto secundário sem sublinhado. Nenhum estilo concede acesso ou anuncia sucesso sem resposta do backend.

### Consulta e edição do perfil - integração

- GET /api/auth/conta inclui a preferência por ofertas. POST /api/auth/atualizar-conta aceita exclusivamente nome, telefone e ofertas, valida no servidor e exige sessão confirmada, origem própria, cabeçalho de proteção e limite por usuário. O e-mail vem do Neon e permanece somente leitura.
- Reutilizar osb.update_profile(text,text,boolean), já existente e conferida em 14/12/2026: execução concedida a osb_api, proprietário osb_writer, identidade de osb.current_customer() e filtro pelo próprio perfil. Definir osb.user_id na mesma transação da gravação. Nenhuma migração ou configuração externa aplicada.
- Coordenar Meus dados em meus-dados.js, preservando rascunho em memória nas falhas e revalidações transitórias, bloqueando duplicidade e descartando respostas antigas. Limpar na navegação e sessão encerrada; ocultar durante revalidação. Endereços continuam com o módulo de prévia existente.
- Verificados 80 testes automatizados, incluindo validação, autorização, recusa de identidade/e-mail no corpo, CSRF e falha de gravação. A validação com duas contas reais e revisão visual em navegador continuam pendentes; testes com dependências simuladas não comprovam o fluxo publicado.


### WhatsApp obrigatório - decisão aprovada

- Exigir WhatsApp com DDD no cadastro e na edição de Meus dados, validando 10 ou 11 dígitos no cliente e no backend. O campo continua armazenado como telefone; a validação de formato não comprova que o número possui WhatsApp.
- Contas existentes sem telefone continuam podendo entrar e consultar a conta. Antes de finalizar um pedido, deverão completar o WhatsApp. Aplicar essa exigência também no backend quando a finalização de pedidos for implementada; ela permanece indisponível nesta versão.
- Esta decisão substitui a regra anterior de telefone opcional. Não alterar a preferência facultativa por ofertas nem tornar o e-mail editável.


## Gerenciamento real de endereços - etapa de HTML

- Decisão aprovada: o primeiro endereço é automaticamente o padrão. Mesmo quando único, não pode ser excluído antes de cadastrar outro e defini-lo como padrão; permanece editável. Manter limite de cinco endereços e aplicar ambas as regras no servidor na integração.
- Preparar lista e formulário com estados de consulta, nova tentativa, endereço não encontrado, processamento, falha de gravação e confirmação. Exclusão exige diálogo de confirmação, com resumo e retorno de erro.
- Explicar campos obrigatórios e permitir correção manual dos dados do CEP, inclusive quando a consulta não encontrar resultado ou estiver indisponível.
- Nesta etapa manter controles bloqueados e avisos de prévia, sem alterar CSS ou JavaScript. A identificação da URL não autoriza acesso; a integração usará a conta autenticada. Seguir para CSS e JavaScript/backend após concordância para cada etapa.


### Gerenciamento real de endereços - apresentação em CSS

- Complementar dados-conta.css com estados de consulta, processamento, falhas e confirmação, orientações de CEP, limite e padrão. Usar paleta global, texto e bordas para comunicar estados, preservando hidden e controles bloqueados.
- Permitir quebra de mensagens e ações, manter áreas de toque de pelo menos 44px e diálogo de exclusão com rolagem em telas baixas e áreas seguras. Reutilizar foco global, coluna única e adaptação móvel existentes.
- A integração JavaScript/backend continua pendente e depende da concordância para a próxima etapa; estilos não concedem acesso nem comprovam gravação.


### Gerenciamento real de endereços - integração JavaScript/backend

- Conectar enderecos.js às ações GET enderecos e POST salvar-endereco/excluir-endereco do backend de autenticação. Exigir sessão confirmada, no-store, origem própria, proteção de requisição e limite por usuário. Identidade vem exclusivamente do provedor; IDs são seletores filtrados pelo proprietário.
- Reutilizar osb.save_address e osb.delete_address, conferidas por leitura no Neon em 14/12/2026. Aplicar no backend limite de cinco e recusa da exclusão do padrão na mesma transação da escrita, serializando operações por conta com pg_advisory_xact_lock. Preservar padrão existente ao editar sem selecionar outro. Nenhuma migração ou configuração externa aplicada.
- Compartilhar validação em regras-enderecos.js. Consultar ViaCEP com timeout, sem cookies ou referência da conta; permitir preenchimento e correção manual e ignorar respostas quando o formulário ou a sessão mudar.
- Preservar formulário em falha de gravação, bloquear duplicidade, invalidar respostas antigas em mudanças de sessão e limpar dados ao sair da página. Recarregar lista após alterações e voltar à lista após gravação confirmada. Liberar Gerenciar endereços em Minha conta.
- Verificados 81 testes, build e diff. Testes do handler usam dependências simuladas; validação visual e operações com duas contas reais, concorrência no banco e fluxo publicado permanecem pendentes. Não interpretar esses testes como comprovação de produção.

## Finalização e operação de pedidos - decisões de 15/12/2026

Esta seção registra definições para implementação futura; não habilita a finalização atual.

- Permitir pedido com conta ou como visitante, exigindo nome e WhatsApp. Oferecer histórico e endereços salvos à conta e acesso privado ao acompanhamento para visitante, com autorização no servidor.
- Modalidades: entrega e retirada, sem consumo no local nesta etapa. Retirada sem taxa; entrega conforme a tabela atual de cidades, bairros e taxas, validada no servidor. Endereço padrão inicia selecionado, sujeito à confirmação; preservar cópia do endereço no pedido. Não aceitar taxa calculada pelo navegador nem deduzir cobertura somente pelo CEP.
- Não há pedido mínimo por enquanto. Omitir esse aviso na finalização. Apresentar "Revisão" com seta para a direita, fundo laranja e texto preto, ao lado de "Voltar ao carrinho", com fundo transparente e contorno laranja. Usar a mesma largura e altura para os dois botões.
- Bloquear novos pedidos fora do atendimento (terça a domingo, 18h às 23h59, America/Sao_Paulo; segunda fechado), inclusive no servidor. Ao entrar fora do horário, apresentar modal informando que a loja está fechada e o delivery indisponível, mantendo livre a consulta ao catálogo. Não habilitar agendamento. Pausa manual ainda depende de definição.
- Aceitar dinheiro, Pix, crédito e débito tanto na entrega quanto na retirada, com pagamento no recebimento/retirada, sem cobrança online nesta etapa. Aceitar as principais bandeiras; lista nominal ainda precisa ser fechada. Para dinheiro, perguntar se precisa de troco e, quando sim, para quanto; validar valor suficiente para o total.
- Manter observações por item de até 500 caracteres e observação geral de até 300.
- Todo pedido deve ter suas informações encaminhadas pelo cliente ao WhatsApp da loja (+5522981104103). Preparar mensagem com número, itens, opções, observações, modalidade, endereço quando aplicável, valores e pagamento. Abertura da conversa não comprova envio, recebimento nem aceite. O mecanismo e a sequência exata entre registro e encaminhamento ainda serão fechados; não prometer envio automático via link comum.
- Cancelamento deve ser solicitado à loja pelo WhatsApp ou presencialmente; não oferecer cancelamento autônomo pelo cliente.
- Desenvolver a área administrativa por último. Preparar separação entre registro no banco, reconhecimento pela equipe e confirmação de aceite. Preservar regras de autorização, histórico de operações e situações propostas (aguardando confirmação, confirmado, em preparo, saiu para entrega ou pronto para retirada, concluído, cancelado). Não simular atualizações da equipe enquanto não existir mecanismo autorizado. Operação e acompanhamento antes do painel ainda precisam ser definidos.
- Revalidar produtos, opções, preços, taxas e condições no servidor antes do registro. Indisponibilidade exige revisão; mudança de valor exige apresentar a diferença e nova concordância. Não substituir itens automaticamente.
- Registrar atomicamente e prevenir duplicidade no servidor/banco com chave única da tentativa. Repetição da mesma tentativa retorna o mesmo pedido; mesma chave com conteúdo diferente deve ser recusada. Em resposta perdida, consultar o resultado antes de reenviar. Preservar dados em falhas e limpar a seleção enviada somente após comprovação de registro, sem apagar inclusões posteriores.
- Cupons poderão ser acumulados e terão validade. Permanecem pendentes: significado de acúmulo (guardar cupons ou aplicar vários na mesma compra), prazo, limites, cálculo conjunto e combinação com promoções/resgates. Não habilitar descontos com regras presumidas. Restrições por modalidade das promoções atuais também precisam de definição explícita; as regras antigas não são aprovação automática.

### Complementos aprovados para cupons e encaminhamento

As definições abaixo resolvem as pendências correspondentes da seção anterior.

- O cliente pode guardar vários cupons, mas aplicar somente um por pedido. O prazo de validade continua pendente: a recomendação de 30 dias após o recebimento ainda não foi aprovada. Limites de uso e combinação com promoções/resgates também permanecem pendentes; não presumir regras.
- Primeiro registrar o pedido no banco; somente após comprovação do registro, abrir o WhatsApp da loja com a mensagem completa e o número atribuído. Informar que o cliente precisa tocar em Enviar no WhatsApp. Permitir abrir novamente a mensagem do mesmo pedido, sem registrar outro; retorno à página e novas tentativas devem recuperar o registro existente.
- Enquanto não houver área administrativa, a loja comunica recebimento, aceite e andamento pelo WhatsApp. No site, apresentar “Registrado — confirme o atendimento pelo WhatsApp”, sem afirmar recebimento ou aceite pela loja. Não inferir essas etapas pela abertura da conversa, pelo retorno ao site nem por ação do cliente. O acesso privado do visitante e o histórico da conta mostram o registro e seu resumo, sem simular acompanhamento operacional em tempo real.

### Definições comerciais finais aprovadas

- Guardar vários cupons e usar somente um por pedido. Aprovação de validade de 30 dias após o recebimento, um uso por cupom recebido e possibilidade de desconto sobre promoções, sem combinação com resgates nesta primeira etapa. A concessão e o valor dos cupons serão definidos em tarefa própria; manter aplicação, consulta e resgates indisponíveis enquanto essa integração não existir.
- Todas as ofertas atuais permitem entrega e retirada. Essa decisão substitui os rótulos e restrições por modalidade do legado; não reaplicar os gatilhos antigos na finalização nova.
- Bandeiras aceitas nesta etapa: Visa, Mastercard, Elo, American Express e Hipercard, sujeitas à disponibilidade da maquininha.
- Pausa manual ficará para a área administrativa; por enquanto o bloqueio considera o horário aprovado, sem agendamento.
- O usuário autorizou implementar todas as etapas dos fluxos definidos nesta conversa, dispensando novas confirmações separadas de HTML, CSS e JavaScript nesta tarefa. Pagamento online, emissão/aplicação de cupons e administração continuam fora desta implementação.

### Finalização integrada - 16/12/2026

- Verificar a sessão antes de mostrar a identificação. Usar automaticamente a conta confirmada e carregar nome, WhatsApp e endereços salvos. Exibir a opção de entrar e a ação explícita de revisar como visitante quando a consulta confirmar ausência de sessão válida. Falha de consulta permite nova tentativa. Uma tentativa já iniciada mantém a identificação original.

- Implementar pages/finalizar-pedido.html e módulos próprios de regras, mensagem e coordenação, usando a seleção compartilhada do carrinho. Nome e WhatsApp são obrigatórios; na conta, exigir também WhatsApp preenchido no perfil. Visitante é uma escolha explícita; sessão vencida não deve ser convertida silenciosamente em pedido visitante.
- Na entrega com conta, consultar os endereços salvos, mostrar os detalhes do endereço padrão primeiro e exigir confirmação explícita do endereço escolhido. Permitir selecionar outro endereço salvo ou cadastrar um novo na finalização. Informar quando a conta estiver sem endereços e exigir a gravação antes de revisar o pedido. Distinguir falha na consulta de lista vazia e respeitar o limite de cinco. Na revisão e no registro, conferir se o endereço escolhido ainda pertence à conta e corresponde ao endereço confirmado. O pedido preserva uma cópia do endereço.
- Visitante informa o endereço de entrega manualmente, sem precisar criar conta. Retirada dispensa endereço. Campos do CEP permanecem corrigíveis. GET /api/cep consulta ViaCEP no servidor sem encaminhar identidade; tratar CEP inválido, inexistente, indisponível e respostas atrasadas.
- Após confirmar ausência de sessão válida, oferecer “Continuar sem conta” e “Entrar na minha conta” antes do formulário. Na entrega como visitante, sugerir o nome informado como destinatário e permitir edição. Explicar que o endereço vale para o pedido atual. Manter a mesma revisão, pagamento, registro e encaminhamento ao WhatsApp usados por quem está logado.
- Informar no carrinho que cupons exigem conta confirmada e limpar códigos remanescentes ao iniciar a finalização sem sessão válida. Pedidos de visitante seguem à revisão sem cupom.
- POST /api/auth/finalizar oferece revisar, registrar e consultar, com origem própria, proteção por cabeçalho, limite persistente por IP, corpo limitado e no-store. GET /api/auth/pedidos exige sessão confirmada e consulta somente os 50 registros mais recentes da conta autenticada. O contexto de proprietário vem exclusivamente do provedor.
- A revisão usa catálogo e taxa no servidor; assinatura com prazo de dez minutos vincula dados, identidade e valores. Mudança ou expiração exige nova revisão. No registro, comparar novamente o catálogo sob bloqueio e gravar atomicamente. Aceitar pagamentos apenas no recebimento/retirada, sem marcar o pedido como pago.
- Apresentar a revisão como a última etapa da finalização, com resumo conferido no servidor, opção de editar os dados e ação para registrar e abrir a mensagem no WhatsApp. Informar junto ao botão Revisão quando faltar confirmar ou salvar o endereço e quando a conferência estiver em andamento ou falhar.
- A migração migrations/015-pedidos-web.sql cria osb.web_orders e osb.web_order, separadas das funções legadas que aplicavam condições não aprovadas. A tabela não oferece leitura ou escrita direta a osb_api/PUBLIC; somente a função de operações concede o acesso necessário. A função usa proprietário de contexto, capacidade aleatória e chave de tentativa, serializando reenvios. Não há endpoint público para alterar situação.
- Registro usa chave UUID e segredo aleatório de 256 bits; guardar somente esse acesso e marcadores da tentativa no sessionStorage da aba, nunca na URL, WhatsApp ou logs. No banco, persistir somente o hash do segredo. Conta exige sessão correspondente além desse acesso; visitante consulta somente o pedido autorizado pela capacidade. Fechar a aba pode perder o acesso do visitante: orientar guardar o número e a mensagem do pedido.
- Resposta incerta exige consultar a tentativa existente. Mesmo sem registro encontrado, conservar a chave ao revisar e repetir, evitando duplicidade por chamada antiga ainda em trânsito. Não reaproveitar chave com conteúdo diferente de um pedido já registrado.
- Depois do registro comprovado, apresentar resumo e encaminhar para o WhatsApp. Reabrir a mensagem não grava outro pedido. Manter a informação de que o cliente precisa tocar em Enviar e confirmar o atendimento. Falha de atualização do carrinho não invalida o registro; avisar e exigir conferência antes de outro pedido. Remover somente quantidades e variantes enviadas; marcadores impedem repetir a limpeza ao retornar.
- Históricos e comprovantes mostram apenas registro, sem inferir recebimento, aceite, preparo, entrega, pagamento ou cancelamento. Essas etapas são comunicadas pela loja no WhatsApp até a implementação administrativa. Cancelamentos são solicitados pelo WhatsApp ou presencialmente. Pedidos legados não são misturados ao histórico novo.
- GET /api/atendimento fornece horário do servidor e estado atual. O menu compartilhado exibe modal nativo fora do atendimento, a cada carregamento da página enquanto a loja estiver fechada, permitindo fechar e continuar navegando. O bloqueio efetivo permanece no servidor e no registro do banco. Os intervalos do bloqueio SQL espelham a configuração aprovada e precisam acompanhar futuras alterações de horário.
- Ocultar e limpar comprovantes no histórico do navegador; revalidar a conta e ignorar respostas antigas. Conteúdo e mensagem são inseridos como texto, sem HTML interpretado. Finalização não deve ser indexada nem entrar no sitemap.
- Migração validada na branch isolada validacao-finalizacao-20261215 (br-icy-band-b5tgwbs3). Testes de registro usaram relógio controlado somente nessa branch, dentro da transação de teste, com restauração imediata da função e reversão dos registros. Verificados registro, repetição sem duplicidade, conteúdo alterado, segredo incorreto, conta diferente, histórico e catálogo alterado. A aplicação em production é registrada no resultado final desta tarefa.
- A rede do executor local não alcança o Neon. As verificações de banco usam o conector; o navegador de revisão está indisponível. Não interpretar testes automatizados e de banco como comprovação visual ou validação publicada com duas contas reais e envio efetivo pelo WhatsApp.

- Migração final aplicada e conferida em 16/12/2026 na branch production br-snowy-mud-b52sojmm do projeto fragrant-smoke-49098728. Confirmados ausência de registros de teste, relógio real, recusa de SELECT/INSERT direto para osb_api, execução da função permitida e ausência da permissão transitória de criação no schema para osb_writer. Não houve publicação de código nem envio de mensagem à loja nesta tarefa.

- Verificação final do código: 88 testes automatizados aprovados, build concluído e git diff --check sem erros. Incluídos testes de horário de Brasília, taxa, retirada, indisponibilidade, quantidades somadas, troco, assinatura da revisão, resposta perdida, autorização e mensagem do pedido. Revisão visual em retrato/paisagem e teste publicado com contas reais permanecem pendentes pela indisponibilidade do navegador e da rede local ao Neon; o código não foi publicado nesta sessão.

## Mensagens de commit

- Usar título objetivo no padrão Conventional Commits, seguido de um corpo curto em português com as principais alterações e seus efeitos no funcionamento do projeto.
- Desenvolver um pouco além do título: explicar os pontos relevantes de forma concreta, preferencialmente em três a seis tópicos curtos, conforme a complexidade da alteração. Evitar mensagens extensas, detalhes repetitivos e relato cronológico do trabalho.
- Abranger as alterações que serão incluídas no commit, incluindo documentação quando aplicável. Mencionar validações somente quando realizadas, sem afirmar publicação ou testes pendentes como concluídos.


## Administração - etapa de HTML (16/12/2026)

- O usuário aprovou o HTML do painel em pages/administracao.html, com acesso da equipe, pedidos com filtros e paginação, detalhes completos, histórico e confirmação de alterações. A página não integra o menu público, não deve ser indexada nem entrar no sitemap.
- Ao abrir a administração sem acesso autorizado, apresentar o login sem avisos operacionais ou erro automático de sessão. Depois de uma tentativa explícita de login, comunicar eventual falha junto ao formulário. As orientações operacionais ficam na aba Pedidos.
- Organizar o painel em abas, com Pedidos selecionada ao abrir e um painel visível por vez. Usar a mesma faixa das categorias do cardápio, em uma única linha com rolagem horizontal e destaque laranja sob a aba ativa. Manter as abas administrativas restritas ao papel de administrador e permitir navegação por teclado.
- Na lista e nos detalhes do painel, exibir a situação do pedido por extenso com a mesma cor em ambos: amarelo para aguardando confirmação, verde para confirmado, azul para em preparo, roxo para saiu para entrega, ciano para pronto para retirada, verde-água para concluído e vermelho para cancelado.
- Preparar seções exclusivas de administrador para resumo de pedidos, disponibilidade do cardápio, permissões da equipe e histórico de operações. Funcionários terão acesso à operação de pedidos; permissões exigem autorização no servidor em cada chamada, nunca apenas ocultação no navegador.
- Usar como referência o painel legado de 71f7417 e sua documentação, adaptando para HTML/CSS/JavaScript puros e os novos pedidos web. Não reutilizar senhas de demonstração, conclusão com crédito legado de fidelidade ou regras antigas de cupons. O mecanismo de acesso será integrado na etapa de backend.
- Preparar as situações já definidas: registrado (aguardando confirmação), confirmado, em preparo, saiu para entrega ou pronto para retirada, concluído e cancelado. A etapa de integração deverá validar sequência e modalidade no servidor, registrar autor, data e motivo de cancelamento e recusar alterações concorrentes desatualizadas. Não criar pagamento online ou reembolso.
- Nesta etapa, formulários e ações permanecem desativados, conteúdo operacional oculto e modelos vazios; não consultar pedidos, enviar credenciais ou simular operações. CSS e JavaScript/backend dependem das próximas aprovações. O resumo de pedidos não representa pagamento comprovado; cupons continuam em tarefa própria.


### Administração - apresentação em CSS

- Aplicar src/styles/administracao.css, com as fontes e cores globais, cartões escuros e ações principais em laranja. Usar uma coluna em telas estreitas, duas em tablets e três em telas largas, sem restringir o painel a dispositivos móveis.
- Preparar acesso da equipe, navegação com quebra de linhas, filtros, pedidos, disponibilidade, permissões, histórico e diálogos com rolagem em telas baixas. Manter foco visível, controles de pelo menos 48px, campos legíveis, respeito ao movimento reduzido e mensagens em texto com borda.
- Preservar hidden e controles desativados nesta etapa. CSS não autoriza acesso, não consulta dados nem confirma operações; a integração JavaScript/backend depende da próxima aprovação. Não considerar verificações automatizadas como revisão visual em navegador.


### Administração - integração JavaScript/backend (16/12/2026)

- Integrar pages/administracao.html a POST /api/auth/administracao, com autenticação real pelo Neon, autorização relida no banco em cada chamada, origem própria, cabeçalho de proteção, limites persistentes e no-store. Não reutilizar senhas nem acessos de demonstração. Funcionário opera pedidos; administrador também consulta resumo, disponibilidade, equipe e auditoria.
- A migração 016-administracao-web.sql adiciona versão do pedido, histórico e tentativas idempotentes. Verificar versão e sequência sob bloqueio: registrado → confirmado → em_preparo → saiu_entrega (entrega) ou pronto_retirada (retirada) → concluido. Cancelamento pela equipe exige motivo e só ocorre antes de uma situação terminal. Não saltar etapas nem reabrir concluídos/cancelados.
- Cada escrita usa chave UUID; repetição do mesmo autor/conteúdo recupera resultado, sem duplicar eventos. Confirmar apenas após resposta real. Em resposta incerta, conservar a chave e o conteúdo para repetição segura. Disponibilidade/permissões verificam valor anterior; mudanças de equipe são serializadas. Registrar autor, data e conteúdo das mudanças, preservando o pedido comercial.
- O primeiro administrador é autorizado por convite provisionado no banco para e-mail aprovado pelo usuário; somente uma conta confirmada no provedor consome o convite ao acessar o painel. Não existe cadastro público de administrador. Não permitir alterar o próprio acesso nem remover o último administrador real. Ver docs/administracao.md para ativação e operação.
- Mostrar situações reais da equipe em Meus pedidos e na consulta privada da finalização. Manter WhatsApp após registro, sem inferir envio/recebimento/aceite pela abertura do link. Consultar detalhes não confirma aceite. Não criar cobrança online, reembolso, cupons ou crédito de pontos nessa integração.
- Descartar respostas atrasadas e limpar dados ao ocultar/sair da página. Revalidar acesso ao retornar e a cada minuto enquanto visível. Preservar contexto e chave da operação incerta em memória; não persistir pedidos ou credenciais administrativos no navegador.
- Migração validada na branch isolada validacao-administracao-20261216, com transições, idempotência, autorizações, histórico, capacidade de visitante e concorrência entre duas escritas. Revisão visual da tela de acesso realizada em desktop e nas duas orientações móveis; painel autenticado e fluxo publicado com contas reais continuam pendentes.
- A primeira aplicação da migração de segurança em production foi bloqueada pela revisão automática. Após autorização explícita do usuário, a migração 016 e o convite inicial foram aplicados em 16/12/2026 na branch production br-snowy-mud-b52sojmm do projeto fragrant-smoke-49098728. Conferidos bloqueio de acesso não autorizado, permissões restritas, relógio real, zero pedidos web e preservação de 88 produtos e 38 prêmios. A publicação do código, a criação e confirmação da conta e o consumo do convite continuam pendentes; banco configurado não significa painel publicado.
- Limpeza de testes aprovada pelo usuário: conta não confirmada excluída pelo provedor; seis pedidos cancelados de teste, perfil e vínculos de demonstração removidos com filtros específicos após conferência de autoria/referências. Preservados 88 produtos, 38 prêmios, preços, configurações, migrações e limites de segurança. A primeira exclusão ampla foi bloqueada; a operação restrita foi aceita e conferida. A conta do administrador deverá ser cadastrada e confirmada novamente.

- Verificação final desta etapa: 96 testes automatizados aprovados, build concluído e git diff --check sem erros. Os testes de API usam dependências simuladas; as regras SQL também foram exercitadas no Neon isolado. A validação publicada com conta real, consumo do convite e painel autenticado permanece pendente da ativação aprovada.

## Histórico e detalhes de pedidos - 16/12/2026

- Usuário autorizou HTML, CSS e JavaScript desta etapa. Reutilizar os modelos da tela com número, data em Brasília, situação real, modalidade, itens, quantidades, personalizações, observações, endereço, pagamento e valores registrados. Nunca recalcular o histórico pelo catálogo atual.
- Manter GET /api/auth/pedidos com sessão confirmada e filtro de proprietário no banco. Mostrar os 50 pedidos web mais recentes, sem misturar legado. Lista vazia somente após resposta válida; falhas oferecem nova tentativa, sem apresentar resultados parciais.
- Limpar dados e invalidar respostas ao mudar de sessão/ocultar a página; revalidar ao retornar. Menu e Minha conta mantêm os acessos existentes. WhatsApp reabre a mensagem do registro sem criar pedido; cancelamento é solicitado à loja, sem ação autônoma do cliente.

## Cupons - regras comerciais aprovadas em 16/12/2026

Esta seção consolida as decisões de cupons e substitui as pendências comerciais anteriores sobre os mesmos assuntos. Por solicitação do usuário, esta etapa registra somente as regras; a implementação permanece para as próximas etapas previstas neste documento.

- Elegibilidade: exigir conta autenticada e e-mail confirmado. Cada campanha pode restringir o público; sem restrição explícita, qualquer conta confirmada pode receber o cupom. Visitantes não usam cupons nesta etapa.
- Recebimento: digitar um código válido adiciona o cupom à conta, uma única vez por campanha. O cliente pode guardar vários cupons, mas aplicar somente um por pedido.
- Validade: cada código tem período próprio de distribuição. O cupom recebido vence em 30 dias após o recebimento, limitado à data de encerramento de uso informada pela campanha.
- Benefício: configurar por campanha desconto fixo ou percentual, valor mínimo de produtos e teto de desconto. Não criar automaticamente valores, campanhas ou cupons comerciais.
- Limites: permitir um recebimento e um uso por conta por campanha, com limite global opcional definido na campanha. Aplicar ou remover o cupom no carrinho ou na revisão não consome o benefício; o consumo ocorre no registro consistente do pedido.
- Base de cálculo: aplicar sobre o subtotal dos produtos, incluindo adicionais e preços promocionais. Limitar o desconto ao subtotal elegível, sem gerar valor negativo. Calcular valores monetários em centavos no servidor.
- Modalidades: aceitar em entrega e retirada. Não descontar a taxa de entrega nesta etapa.
- Acúmulo de benefícios: permitir cupom sobre promoções, sem combinar com resgates de fidelidade. Quando o crédito real de pontos for implementado, usar o valor dos produtos após o desconto, excluindo a entrega, respeitando a regra de pontuação vigente.
- Cancelamento: não devolver automaticamente o cupom consumido quando o pedido for cancelado nesta etapa.
- Administração: configurar e distribuir campanhas pelo painel administrativo, com código, benefício, datas, público e limites. A autorização dessas operações deve ser verificada no servidor.
- Integração futura: consultar somente os cupons da conta autenticada; validar códigos e permitir aplicação e remoção no carrinho ou na finalização. Revalidar no servidor quando o pedido mudar e novamente no registro, impedindo consumo duplicado ou acima dos limites, inclusive em concorrência e novas tentativas.
- Interface futura: apresentar desconto e total atualizado; tratar códigos inválidos, expirados, já utilizados e pedidos que deixaram de atender às condições. Não apresentar aplicação ou consumo como concluídos antes do resultado real do servidor.

### Cupons - integração preparada em 16/12/2026

- O usuário autorizou HTML, CSS e JavaScript desta etapa. Integrar Meus cupons e a aplicação/remoção na finalização às APIs reais; manter o subtotal do carrinho sem descontos e apresentar o benefício validado na revisão e nos comprovantes. Não criar ofertas comerciais de exemplo.
- POST /api/auth/cupons usa sessão confirmada, identidade do provedor, proteção de origem/cabeçalho, limites persistentes e no-store. A listagem consulta somente recebimentos da conta; falhas não representam lista vazia. Descartar respostas atrasadas e limpar dados ao mudar de sessão/ocultar a página.
- Administração permite criar campanhas com revisão e confirmação de código, tipo, valor, mínimo, teto, limite opcional, datas de Brasília e público por e-mail. Configurações criadas permanecem definitivas nesta etapa: repetir a mesma configuração/código recupera o resultado, e configuração divergente é recusada. Somente administrador autorizado no banco pode consultar/criar campanhas; registrar auditoria. A divulgação do código é feita pela loja.
- Migração 017-cupons-web.sql mantém campanhas e recebimentos sem acesso direto de osb_api/PUBLIC. Revisão assinada inclui o benefício real. O registro revalida e um trigger consome na mesma transação do pedido, sob bloqueio de campanha, protegendo usos individuais e limite global inclusive em concorrência. Falhas revertem pedido e consumo; reenvio do pedido existente não consome novamente. O histórico conserva desconto e condições registrados.
- Validado na branch isolada validacao-cupons-20261216 (br-small-butterfly-b5dnqndi): validade, público, mínimo, teto, arredondamento, autorização, recebimento idempotente, isolamento de contas e reversão de consumo com total inválido. Duas compras concorrentes para uma campanha de limite um produziram um pedido e um consumo; a segunda foi recusada. A massa concorrente permanece somente nessa branch de validação.
- A aplicação da migração em production foi bloqueada pela revisão automática por exigir autorização explícita para alterar schema, permissões, funções e trigger de pedidos em produção. A migração está preparada, mas não aplicada em production; não houve publicação de código nem criação de campanha comercial nesta tarefa.
- Revisão visual do acesso protegido em retrato e paisagem realizada. A rede local impediu validar a sessão real no Neon: conteúdo autenticado, criação de campanha pelo navegador e compra publicada com conta real permanecem pendentes. Ver docs/cupons.md e tests/cupons-banco.sql para operação e validação.

- Verificação final dos cupons: 104 testes automatizados aprovados, build concluído e git diff --check sem erros. A validação SQL foi executada no Neon isolado; a ativação e o teste publicado com conta real continuam pendentes da aplicação autorizada da migração.

- Ativação de cupons autorizada explicitamente pelo usuário: migração 017-cupons-web.sql aplicada em 16/12/2026 na branch production br-snowy-mud-b52sojmm do projeto fragrant-smoke-49098728. Conferidos trigger ativo, RLS nas duas tabelas, bloqueio de leitura/escrita direta para osb_api, execução da função pública somente pela API autorizada, ausência de EXECUTE para PUBLIC e remoção da permissão transitória CREATE de osb_writer. Consulta sem identidade recusada. Preservados 88 produtos; zero campanhas, recebimentos e pedidos, sem massa de testes em produção. Esta confirmação substitui a pendência anterior de aplicação da migração; publicação do código e validação publicada com conta real continuam pendentes.

## Fidelidade - saldo e acúmulo: regras aprovadas em 16/12/2026

Esta seção consolida as decisões de saldo e acúmulo real de pontos. Por solicitação do usuário, esta etapa registra somente as regras; a implementação permanece para as próximas etapas do projeto.

- Base de cálculo: usar o valor dos produtos e adicionais após descontos, incluindo preços promocionais e excluindo a taxa de entrega, conforme a regra já aprovada para cupons. Considerar os valores comerciais registrados no pedido, sem recalcular pelo catálogo atual.
- Pontuação: manter 1 ponto por R$ 2 completos. Aplicar o arredondamento uma única vez sobre o valor elegível total do pedido: centavos de 00 a 50 arredondam para baixo; de 51 a 99, para cima. Dividir os reais inteiros resultantes por 2 e descartar a fração de ponto. Calcular valores monetários em centavos inteiros no servidor.
- Exemplo: produtos de R$ 45,00, desconto de R$ 5,49 e entrega de R$ 8,00 resultam em base elegível de R$ 39,51, arredondada para R$ 40, e crédito de 20 pontos.
- Momento do crédito: creditar somente quando a equipe marcar o pedido como concluído. Registro, confirmação e demais situações anteriores à conclusão não geram pontos.
- Elegibilidade: somente pedidos vinculados à conta autenticada e com e-mail confirmado. Pedidos de visitante não geram crédito retroativo.
- Validade: os pontos não vencem nesta etapa.
- Mudanças de situação: situações anteriores à conclusão não alteram o saldo; pedidos cancelados não geram pontos. Preservar a regra administrativa que impede reabrir pedidos concluídos ou cancelados.
- Correções posteriores: não implementar ajustes manuais nesta etapa. Uma futura correção deverá registrar movimentação compensatória, preservando o histórico, sem apagar ou sobrescrever a movimentação original.
- Consistência e rastreabilidade: permitir um único crédito por pedido, registrado de forma consistente junto da conclusão, com identificação da conta, pedido de origem, valor elegível, quantidade de pontos e data. Repetições, novas tentativas e operações concorrentes não podem duplicar o crédito.
- Consulta futura: o saldo oficial e as movimentações devem ser mantidos no servidor, com consulta autorizada somente para a própria conta. Não usar saldo calculado ou armazenado apenas no navegador como fonte oficial.
- Interface futura: conectar a aba Meus pontos à conta real, com estados de carregamento, saldo zero confirmado, falha e nova tentativa. Não apresentar saldo fictício nem tratar falha como saldo zero.

## Fidelidade - integração de saldo e crédito (16/12/2026)

- O usuário autorizou as etapas de HTML, CSS, JavaScript e servidor. Reutilizar a apresentação existente, incluir nova tentativa e publicar no regulamento a base líquida, o crédito na conclusão, a elegibilidade e a ausência de vencimento.
- GET /api/auth/pontos exige sessão confirmada, limita consultas e usa no-store. A identidade é definida pelo provedor na transação, sem aceitar identificador do cliente. Limpar o saldo ao mudar/ocultar a sessão e descartar respostas atrasadas; falhas nunca representam saldo zero.
- Migração 018-fidelidade-web.sql cria livro independente do legado, sem leitura/escrita direta para osb_api/PUBLIC. Trigger na conclusão registra pedido único, conta, base líquida, pontos e data na mesma transação administrativa. A chave primária impede segundo crédito inclusive sob concorrência; repetições de conclusão sem mudança não geram movimentação. Sem crédito retroativo ou ajustes manuais.
- Migração aplicada e validada somente na branch isolada validacao-fidelidade-20261216 (br-tiny-morning-b5ktsele). Testados crédito líquido de 20 pontos, conclusão repetida, recusa de segundo crédito, isolamento entre contas, saldo zero, visitante sem crédito, arredondamento e consulta anônima recusada. Massa revertida; zero movimentações persistidas. Leitura direta da API bloqueada e execução da consulta permitida.
- Aplicação em production e publicação ainda pendentes. Não considerar testes de API com dependências simuladas e testes SQL como validação visual ou compra publicada com conta real. Não houve revisão visual em navegador nesta etapa.
- Verificação final: 109 testes automatizados aprovados, build concluído e git diff --check sem erros. CSS existente reutilizado; sem novas regras de apresentação necessárias. A migração 018 está pronta para aplicação em production após autorização explícita do alvo exigida pela ferramenta de banco.

- Ativação de fidelidade autorizada explicitamente pelo usuário: migração 018-fidelidade-web.sql aplicada em 16/12/2026 na branch production br-snowy-mud-b52sojmm, banco neondb, projeto fragrant-smoke-49098728. Conferidos trigger ativo, RLS habilitada, leitura e escrita diretas bloqueadas para osb_api, execução da consulta permitida e remoção da permissão transitória CREATE de osb_writer. Consulta sem identidade recusada com UNAUTHORIZED. Preservados 88 produtos; zero pedidos e movimentações, sem massa de teste em produção. Esta confirmação substitui a pendência anterior de aplicação da migração; publicação do código e validação publicada com conta real continuam pendentes.
## Fidelidade - resgate de prêmios: regras aprovadas em 16/12/2026

Por solicitação do usuário, esta etapa registra somente as decisões aprovadas. A implementação do resgate permanece para as próximas etapas previstas neste documento.

- Custo: preservar o cálculo automático a partir dos preços comerciais atuais da API, com retorno de 5% e arredondamento para cima em múltiplos de 5 pontos, conforme a política centralizada existente. Nunca confiar no custo enviado pelo navegador.
- Recebimento e vínculo: incluir o prêmio na revisão de um novo pedido. Efetivar o resgate e debitar os pontos junto do registro do pedido, sem gerar voucher separado.
- Modalidades: permitir entrega e retirada. A entrega segue a área atendida e a taxa normal; retirada não tem taxa. Respeitar as condições e os horários vigentes para registro de pedidos.
- Pedido somente com prêmio: permitir sem exigir produtos pagos. Na entrega, o cliente paga a taxa.
- Limites: permitir um prêmio por pedido, na quantidade definida pelo catálogo, sem limite diário adicional e sempre respeitando o saldo disponível.
- Escolhas: exigir a escolha da variante quando houver. Permitir somente opções incluídas no prêmio, sem adicionais pagos nesta etapa.
- Disponibilidade: bloquear o resgate quando o prêmio ou a variante estiver indisponível. Itens com preços fictícios ou sem vínculo comercial válido não permitem resgate real. Não substituir automaticamente o prêmio.
- Mudança de custo: apresentar o novo custo e exigir nova confirmação antes de efetivar o registro, inclusive quando o custo diminuir.
- Cancelamento: devolver integralmente os pontos na mesma operação de cancelamento do pedido, uma única vez. Preservar o débito original e registrar movimentação de estorno vinculada ao resgate e ao pedido, mantendo a rastreabilidade. Respeitar a regra administrativa que impede reabrir pedidos concluídos ou cancelados.
- Operação do estabelecimento: mostrar o prêmio e os pontos utilizados nos detalhes do pedido para cliente e equipe. Seguir as situações e ações administrativas existentes.
- Benefícios: não combinar cupom e resgate no mesmo pedido. O prêmio não gera pontos; produtos pagos no mesmo pedido seguem a regra vigente de acúmulo sobre seu valor elegível, excluindo a taxa de entrega.
- Validação futura: exigir sessão válida e conta confirmada; validar no servidor a identidade, o saldo, a disponibilidade, as escolhas e o custo atual. Registrar pedido, resgate e débito na mesma transação, impedindo saldo negativo inclusive em operações concorrentes.
- Idempotência e histórico: repetições e novas tentativas devem recuperar o mesmo resultado sem duplicar pedido, resgate ou débito. Preservar a identificação da conta, do pedido e do prêmio, as escolhas, o custo efetivamente confirmado e a data das movimentações.
- Interface futura: apresentar confirmação somente após sucesso real do servidor, identificando o prêmio e os pontos utilizados, e atualizar o saldo oficial. Não apresentar seleção local como resgate concluído.

## Escolha do prêmio de fidelidade (18/12/2026)

- Iniciar a escolha exclusivamente em Programa de fidelidade, com saldo suficiente confirmado. A finalização comum não exibe seletor de prêmios. Quando aberta para um resgate, apresenta somente o prêmio escolhido, com suas opções e a revisão do custo, após consultar novamente o saldo e a disponibilidade.

## Fidelidade - implementação do resgate (16/12/2026)

- O usuário autorizou a implementação completa desta etapa. Integrar escolha de um prêmio e variante à finalização, inclusive sem produtos pagos, com revisão assinada do custo atual e nova confirmação quando os valores mudarem. Conta confirmada obrigatória; sem cupom ou adicionais pagos. Preços fictícios e itens sem vínculo comercial permanecem sem resgate real.
- Separar o prêmio em dados.resgate, preservando subtotal dos produtos pagos, taxa normal de entrega e acúmulo vigente. Mostrar prêmio, escolhas e pontos na revisão, comprovante, mensagem de WhatsApp, Meus pedidos e detalhes administrativos; consultar o saldo oficial após o registro. Não tratar abertura do WhatsApp como aceite.
- Migração 019-resgates-web.sql mantém definições comerciais versionadas, débitos por pedido e movimentações compensatórias únicas no cancelamento. Recalcular o custo no banco com o catálogo bloqueado, validar conta e saldo, serializar débitos por conta e gravar junto do pedido. Reutilizar a chave idempotente do registro para impedir duplicidade em reenvios. Bloquear acesso direto às tabelas pela API e PUBLIC.
- Migração aplicada e validada somente na branch isolada validacao-resgates-20261216 (br-fragrant-morning-b5mvbd3p). Validados débito, saldo insuficiente, custo alterado, isolamento de contas, estorno único e preservação do histórico. Duas operações concorrentes com saldo para um prêmio produziram um débito e saldo zero; a segunda foi recusada. Massa concorrente permanece somente nessa branch isolada. Ver docs/resgates.md e tests/resgates-banco.sql.
- O navegador confirmou estado de falha ao carregar catálogo/sessão por indisponibilidade de rede local, sem confirmação fictícia. Revisão visual dos campos nas duas orientações e fluxo publicado autenticado permanecem pendentes. Produção não recebeu a migração 019; publicação do código também permanece pendente.
- Verificação final do resgate: 114 testes automatizados aprovados, build concluído e git diff --check sem erros. Testes de regras/API usam dependências simuladas; integridade transacional e concorrência também foram exercitadas no Neon isolado. A ativação em produção exige aplicar a migração 019 ao alvo aprovado antes de publicar o fluxo.

- Ativação dos resgates autorizada explicitamente pelo usuário: migração 019-resgates-web.sql aplicada em 16/12/2026 na branch production br-snowy-mud-b52sojmm, banco neondb, projeto fragrant-smoke-49098728. Conferidos triggers de débito e estorno ativos, RLS nas três tabelas, leitura/escrita diretas bloqueadas para osb_api, consulta de saldo autorizada e remoção da permissão transitória CREATE de osb_writer. Consulta anônima recusada com UNAUTHORIZED. Preservados 88 produtos e cadastradas 38 definições de prêmios; zero resgates e estornos, sem massa de testes em produção. Esta confirmação substitui a pendência anterior de aplicação da migração 019. Publicação do código e validação publicada com conta real permanecem pendentes.
# Administração - escopo de manutenção aprovado (16/12/2026)

Por solicitação do usuário, registrar primeiro o escopo e a ordem das entregas. Este registro não inicia a implementação nem autoriza alterações no banco ou publicação. Implementar uma funcionalidade por vez, seguindo as etapas e concordâncias de HTML, CSS e JavaScript previstas neste documento.

## Entregas necessárias, em ordem de prioridade

1. Disponibilidade: listar e buscar produtos; pausar e reativar vendas.
2. Preços: alterar preços dos produtos, com revisão antes de salvar.
3. Atendimento: editar horários semanais e pausar temporariamente novos pedidos.
4. Entrega: cadastrar bairros, alterar taxas e suspender áreas atendidas.
5. Opções e adicionais: editar escolhas, preços, obrigatoriedade e limites; desativar opções.
6. Cadastro de produtos: criar e editar nome, descrição, categoria e imagem por referência; arquivar produtos.
7. Promoções: administrar ofertas existentes, textos, preços, disponibilidade e modalidades permitidas.
8. Cupons: consultar campanhas e utilização; suspender novas aplicações sem alterar descontos históricos. Reaproveitar a criação de campanhas existente.
9. Prêmios: ativar, desativar e vincular prêmios a produtos e variantes reais, preservando o cálculo automático dos pontos com os preços atuais da API e a política de fidelidade aprovada.

## Regras comuns das entregas

- Reaproveitar a operação de pedidos e o controle de acesso da equipe existentes. Consultar o histórico do Git como referência, adequando o reaproveitamento à arquitetura atual.
- Exigir sessão válida e autorização administrativa no servidor em toda consulta ou alteração protegida. Validar os dados no servidor, registrar auditoria e impedir gravações sobre registros alterados desde a leitura.
- Preservar pedidos, valores comerciais registrados, descontos, resgates e movimentações históricas. Desativar ou arquivar produtos e opções já utilizados, sem apagar referências históricas.
- Conectar cada gestão à fonte efetivamente consumida pelas páginas públicas e pelo servidor. Para horários e entrega, integrar os dados persistidos em substituição às configurações estáticas correspondentes, evitando fontes comerciais divergentes.
- As páginas devem consultar as configurações vigentes ao carregar. Revalidar disponibilidade, opções, preços e condições pertinentes no carrinho e novamente na finalização; validar horários, área atendida e taxa no servidor antes do registro.
- Mudanças de preço ou de custo de resgate exigem nova revisão e confirmação conforme os fluxos aprovados. Preservar a seleção em falhas de consulta, sem usar dados locais como autorização ou fonte oficial de valores.
- Finalizar cada entrega com as validações pertinentes, resultados e limitações reais, além de mensagem de commit explicando as alterações. Não considerar testes simulados como validação publicada com conta real.

## Entrega 1 - disponibilidade de produtos (16/12/2026)

- Usuário autorizou HTML, CSS e JavaScript da primeira funcionalidade. A revisão identificou listagem, escrita protegida, confirmação, idempotência e auditoria já implementadas na administração; reaproveitar essa infraestrutura sem nova migração.
- Corrigir a busca que permanecia desativada após autorização. Permitir filtrar todos os produtos, disponíveis ou pausados, atualizar o catálogo protegido e informar contagem e ausência de resultados. Identificar ações como Pausar vendas e Reativar vendas, com nome acessível por produto e diferenciação visual da situação.
- Bloquear controles durante operações, descartar respostas de outra geração da sessão e limpar busca, filtro e contagem ao ocultar ou sair. A confirmação existente continua exigindo o estado anterior e a mesma chave nas novas tentativas.
- A API pública já exclui produtos pausados e não usa preços locais como substituto. Carrinho reconsulta catálogo e finalização revalida disponibilidade; o banco compara o catálogo sob bloqueio antes do registro. Pedidos existentes e movimentações permanecem preservados.
- Validação: suíte existente com 114 testes aprovada, build concluído e teste adicional administrativo aprovado junto dos outros oito testes desse arquivo. O teste adicional verifica booleanos, mudança real, recusa de identidade injetada, acesso negado e conflito, com dependências simuladas. Não houve escrita comercial no banco, publicação ou validação visual do painel autenticado nesta entrega.

## Entrega 2 - preços administrativos (16/12/2026)

- Usuário autorizou seguir com a funcionalidade de preços. Permitir revisar e alterar preços base e preços de tamanhos ou variantes que substituem o preço base; manter preços de adicionais para a etapa de opções. Não oferecer edição de preço base sem efeito comercial em produto com variante substitutiva.
- Informar preço atual e novo em reais na revisão antes de salvar. Converter em centavos exatos, exigir valor positivo dentro do limite integer do banco e recusar frações adicionais, valor inalterado e entradas inválidas.
- Reutilizar sessão, proteção de origem, limites e confirmação administrativa. Migração 020 acrescenta função exclusiva para administrador, versão comercial incrementada por trigger, bloqueio do produto, conferência de versão e preço anterior, idempotência e auditoria transacional. Não reescrever pedidos ou movimentações históricas.
- Manter preços comerciais na fonte atual da API pública. Carrinho e finalização seguem revalidação existente; alterações afetam novos valores e custo automático dos resgates, sem alterar saldos ou registros anteriores.
- Migração aplicada e SQL validado somente na branch isolada validacao-precos-20261216 (br-young-night-b5hrgylt). 117 testes aprovados, build concluído e diff conferido. Validação visual autenticada, teste publicado e ativação em production permanecem pendentes. Aplicar a migração antes de publicar este código, pois a listagem administrativa passa a depender da nova função. Ver docs/precos-administrativos.md e tests/precos-banco.sql.

## Entrega 3 - atendimento administrativo (16/12/2026)

- Usuário autorizou seguir com atendimento. Implementar edição da agenda semanal e pausa temporária de novos pedidos, com revisão e confirmação, permissão exclusiva de administrador, versão, idempotência e auditoria. Pausar preserva a agenda e os pedidos registrados; retomar obedece ao horário vigente.
- Usar um intervalo por dia civil com precisão de minutos, abertura anterior ao fechamento, inclusive o minuto final, e dias fechados; manter America/Sao_Paulo. Horários especiais e intervalos que atravessam a madrugada ficam fora desta entrega.
- A partir da ativação, substituir as antigas regras de horário estáticas por opening_hours e store_settings, consultados pela API pública e pelo servidor. Retirar a cópia da agenda em estabelecimento.js e os textos fixos do aviso de fechamento. Preservar destaque do dia atual e atualização ao abrir/retornar e a cada minuto do modal visível. Falha de consulta não significa loja aberta nem usa agenda local substituta.
- Revisão de pedido consulta o atendimento no servidor; registro repete a conferência no banco, sob bloqueio da configuração. Recuperar tentativas já registradas antes de bloquear por horário ou pausa. Não alterar pedidos ou movimentações anteriores.
- Migração 021 preparada para iniciar a gestão com a agenda oficial já aprovada (segunda fechada, terça a domingo 18h–23h59), substituindo horários antigos de teste encontrados no banco. A aplicação na branch isolada disponível foi bloqueada pela revisão automática por exigir autorização explícita do alvo; criar outra branch também foi impedido pelo limite do projeto. Nenhuma alteração da 021 foi aplicada. Não considerar a migração validada no banco.
- 121 testes locais aprovados, build concluído e diff conferido. SQL de testes preparado, mas execução no banco, validação visual autenticada, ativação e publicação permanecem pendentes. Aplicar 020 e 021 antes de publicar o conjunto atual; ver docs/atendimento-administrativo.md e tests/atendimento-banco.sql.

## Entrega 4 - gestão da entrega (16/12/2026)

- Entrega 4 - gestão da entrega (16/12/2026): usuário autorizou implementar cadastro e edição de bairros, cidades/UF, taxas e suspensão/reativação, com revisão antes de salvar. Exigir administrador no servidor, versão, auditoria e idempotência; impedir duplicados na mesma cidade/UF com normalização de acentos, maiúsculas e espaços. Taxa zero representa entrega gratuita. Suspender sem excluir referências históricas.
- Substituir a configuração estática de entrega por delivery_areas e GET /api/entrega. Mostrar somente áreas disponíveis no público, com carregamento, vazio confirmado e falha com nova tentativa. Revisão do pedido consulta a taxa no servidor; gravação revalida área e taxa sob bloqueio compartilhado contra manutenção concorrente. Mudança de taxa exige nova confirmação; preservar pedidos e endereços já registrados. Retirada continua sem taxa.
- Migração 022 aplicada com autorização explícita somente na branch isolada validacao-precos-20261216 (br-young-night-b5hrgylt), banco neondb, projeto fragrant-smoke-49098728. Testes SQL aprovados para cadastro, taxa zero, autorização, auditoria, repetição, duplicidade, edição, conflito, suspensão/reativação, taxa desatualizada e preservação histórica. Massa revertida; preservados 14 bairros e 88 produtos. Conferidas permissões restritas, ausência de EXECUTE para PUBLIC e remoção de CREATE de osb_writer.
- 126 testes locais aprovados e build concluído. Revisão visual autenticada, teste simultâneo de duas conexões, produção e publicação permanecem pendentes. Aplicar 020, 021 e 022 antes de publicar o conjunto atual. Ver docs/entrega-administrativa.md e tests/entrega-banco.sql.

## Entrega 5 - opções e adicionais (16/12/2026)

- Usuário autorizou implementar edição de grupos e escolhas, preços, obrigatoriedade, limites e disponibilidade, além da inclusão de escolhas e grupos aditivos. Revisar antes de confirmar. Desativar sem remover identificadores existentes ou reescrever pedidos e movimentações.
- Mínimo zero torna o grupo opcional. Validar até 20 grupos por produto, até 30 opções por grupo, nomes de até 100 caracteres, preços inteiros em centavos e combinação possível das escolhas disponíveis. Escolhas isoladas não combinam com outras do mesmo grupo. Variantes substitutivas mantêm exatamente uma escolha e preço positivo; adicionais podem ser gratuitos. Não mudar o tipo de grupo existente.
- Reutilizar versão comercial da migração 020, bloqueio do produto, autorização de administrador, validação no servidor, idempotência e auditoria de antes/depois. Alterações de preço ou opções invalidam escritas com versão anterior. A API, o carrinho, a finalização e o resgate continuam usando option_groups e revalidam suas regras atuais; adicionais pagos não são incluídos em prêmios.
- Inspeção encontrou adicionais legados em 20 produtos fora da API atual. Migração 023 integra esses dados em grupos aditivos opcionais, preservando identificadores, valores e situações. A regra de escolhas independentes e sem duplicação foi conferida no histórico do Git. Preservar add_ons apenas como referência, com manutenção comercial exclusivamente em option_groups.
- Migração 023 aplicada com autorização explícita somente na branch isolada validacao-precos-20261216 (br-young-night-b5hrgylt), banco neondb, projeto fragrant-smoke-49098728. SQL aprovado para autorização, edição, versão, auditoria, repetição, conflito, proteção de identificadores, limites, criação de grupo e preservação histórica. Massa revertida; 88 produtos preservados, 20 conjuntos de adicionais integrados e zero eventos de teste. Conferidas permissões restritas e remoção de CREATE de osb_writer.
- 130 testes locais aprovados, build concluído e diff conferido. Revisão visual autenticada, concorrência simultânea, produção e publicação permanecem pendentes. Aplicar 020 a 023 antes de publicar o conjunto atual. Ver docs/opcoes-administrativas.md e tests/opcoes-banco.sql.

## Entrega 6 - cadastro de produtos (16/12/2026)

- Usuário autorizou seguir com cadastro. Implementar busca, criação e edição de nome, descrição, categoria, imagem por referência e arquivamento, com revisão antes da gravação. Novos produtos começam simples e pausados, com preço inicial positivo; ativar explicitamente em Disponibilidade após conferir opções e preço. Edição de dados não altera preços existentes.
- Usar as nove categorias atuais do cardápio; deixar a gestão de promoções para sua etapa. Gerar identificadores no servidor e preservá-los nas edições. Arquivar sem excluir, forçando indisponibilidade e impedindo reativação por outras rotas enquanto arquivado. Restaurar mantém vendas pausadas até ativação explícita.
- Exigir administrador no servidor, validação, versão, bloqueio, idempotência e auditoria. A versão comercial passa a cobrir também nome, categoria, descrição, imagem, disponibilidade e arquivo. Não reescrever pedidos, resgates ou movimentações históricas. Revalidar produtos pelo catálogo atual no carrinho e na finalização.
- Aceitar referência opcional de imagem publicada em /src/assets/images/products/ ou promotions/, com nome seguro e extensão permitida; sem URLs externas, dados embutidos, parâmetros ou travessia de diretórios. Exibir prévia e aviso textual quando ausente. Migração 024 grava as 87 referências existentes, preservando a aparência atual. Imagem da API prevalece no cardápio; retirar somente imageUrl da projeção comercial comparada pelo banco.
- Migração 024 aplicada com autorização explícita somente na branch isolada validacao-precos-20261216 (br-young-night-b5hrgylt), banco neondb, projeto fragrant-smoke-49098728. SQL validou cadastro pausado, autorização, edição, auditoria, repetição, conflito, arquivo/restauração, bloqueio de reativação, referências inválidas e preservação histórica. Massa revertida; 88 produtos, 87 imagens, zero arquivados e zero eventos de teste. Conferidas permissões restritas e remoção de CREATE de osb_writer.
- 134 testes locais aprovados, build concluído, diff conferido e 87 arquivos de imagem encontrados. Revisão visual autenticada, teste simultâneo, produção e publicação permanecem pendentes. Aplicar 020 a 024 antes de publicar o conjunto atual. Ver docs/cadastro-produtos-administrativo.md e tests/cadastro-produtos-banco.sql.

## Entrega 7 - promoções administrativas (16/12/2026)

- Usuário autorizou gerir as cinco ofertas existentes: título, descrição, imagem local por referência, preço, disponibilidade e modalidades de entrega/retirada, com revisão antes da gravação. Preservar exclusão de promo_5 (pizza). Novas ofertas, composição automática e agendamento ficam fora desta entrega.
- Fonte única em products e promotion_rules; remover configuração estática de promoções. Migração 025 preserva textos públicos existentes, preços e modalidades comerciais. Corrigir os rótulos da página para refletir as restrições reais: promo_2/promo_6 retirada, promo_4 entrega, promo_1/promo_3 ambas.
- Exigir administrador, validar preço e pelo menos uma modalidade válida, conferir versão, bloquear produto e regras, registrar auditoria e chave idempotente na mesma transação. Alteração somente de modalidade incrementa versão. Escrita direta permanece bloqueada à API.
- Revisão e registro revalidam modalidade e disponibilidade. Registrar descrição e modalidades junto do item sem alterar pedidos anteriores. Projeção comercial do catálogo omite imageUrl/modalidades; regras de modalidade são revalidadas por trigger durante o registro, enquanto valores e demais dados continuam comparados pela função existente.
- Migração 025 aplicada com autorização explícita somente na branch isolada validacao-precos-20261216 (br-young-night-b5hrgylt), banco neondb, projeto fragrant-smoke-49098728. SQL aprovado para autorização, edição, repetição, auditoria, conflitos, pausa, modalidades e preservação histórica. Massa revertida; preservados 88 produtos e cinco ofertas. Conferidas permissões restritas e remoção de CREATE de osb_writer.
- 137 testes locais aprovados e build concluído. Revisão visual autenticada, teste simultâneo, produção e publicação permanecem pendentes. Aplicar 020 a 025 antes de publicar o conjunto atual. Ver docs/promocoes-administrativas.md e tests/promocoes-banco.sql.

## Entrega 8 - consulta e suspensão de cupons (16/12/2026)

- Usuário autorizou seguir com cupons. Reaproveitar criação de campanhas e acrescentar situação, recebimentos, usos e saldo do limite global. Suspender novos recebimentos e aplicações, inclusive cupons já recebidos, com revisão e confirmação. Retomar preserva validade, encerramento, público e limites originais; não renova recebimentos nem autoriza reutilização.
- Manter configurações comerciais definitivas, sem exclusão de campanhas ou alterações retroativas de descontos. Exigir administrador no servidor, validação de código/versão/situação/tentativa, bloqueio da campanha, auditoria e idempotência. O registro revalida a suspensão na mesma transação do consumo.
- Meus cupons informa campanha suspensa e retira o acesso de aplicação, preservando o recebimento. Finalização orienta remover o cupom e revisar o total quando suspenso. A consulta da conta permanece filtrada pela identidade autenticada; corrigir a colisão de nomes da consulta anterior identificada no SQL de validação.
- Migração 026 aplicada com autorização explícita somente na branch isolada validacao-precos-20261216 (br-young-night-b5hrgylt), banco neondb, projeto fragrant-smoke-49098728. SQL aprovado para criação/recebimento, utilização, autorização, suspensão, repetição, conflito, sinalização ao cliente, bloqueio de compra, retomada sem prorrogação de validade e preservação histórica. Massa revertida.
- 139 testes locais aprovados, build concluído e diff conferido. Revisão visual autenticada, teste simultâneo, produção e publicação permanecem pendentes. Aplicar 020 a 026 antes de publicar o conjunto atual. Ver docs/suspensao-cupons.md e tests/suspensao-cupons-banco.sql.

## Entrega 9 - gestão de prêmios (16/12/2026)

- Usuário autorizou seguir com prêmios. Gerenciar ativação/desativação, nome, quantidade e vínculos com produtos e variantes reais, com revisão antes de salvar. Preservar custo automático pelos preços atuais, retorno de 5% e arredondamento para cima em múltiplos de cinco; usar maior preço entre variantes elegíveis. Não permitir custo manual.
- web_reward_definitions passa a ser fonte oficial também para programa público e finalização, por GET /api/premios. Servidor consulta definições vigentes antes de revisar o resgate. Manter referência local apenas para compatibilidade e testes, sem fallback comercial em falhas.
- Desativar inicialmente os seis prêmios com preço fictício até receberem vínculo real. Ativar exige produtos/opções disponíveis, não arquivados, fora de promoções e com preço positivo. Variantes substitutivas precisam de vínculo explícito. Desativados podem manter vínculo pendente de correção.
- Exigir administrador, validação, versão, bloqueio, idempotência e auditoria. Registro repete a conferência de situação ativa sob bloqueio da definição e preserva o cálculo e débito transacionais existentes. Não alterar saldos, resgates ou estornos anteriores. Preservar proibição de adicionais pagos no prêmio e de combinação com cupom.
- Migração 027 aplicada com autorização explícita somente na branch isolada validacao-precos-20261216 (br-young-night-b5hrgylt), banco neondb, projeto fragrant-smoke-49098728. SQL aprovado para autorização, desativação/reativação, repetição, conflito, variante, vínculo real, bloqueio de resgate e preservação histórica. Massa revertida; 88 produtos e 38 prêmios preservados, 32 ativos e seis fictícios desativados.
- 142 testes locais aprovados, build concluído e diff conferido. Revisão visual autenticada, teste simultâneo, produção e publicação permanecem pendentes. Aplicar 020 a 027 antes de publicar o conjunto atual. Ver docs/premios-administrativos.md e tests/premios-banco.sql.

## Validação adicional do atendimento


- Validação autorizada do atendimento em 16/12/2026: migração 021 aplicada somente na branch isolada validacao-precos-20261216 (br-young-night-b5hrgylt), banco neondb, projeto fragrant-smoke-49098728. SQL validou recusa de funcionário, pausa, persistência, auditoria única, repetição, conflito e bloqueio de novo pedido durante pausa. Massa revertida; preservados 88 produtos, versão zero e zero eventos de teste. Conferidas execução pela API, escrita direta bloqueada, ausência de EXECUTE para PUBLIC e remoção de CREATE de osb_writer. Este registro substitui a pendência de aplicação e teste nesse alvo; produção, publicação e revisão visual autenticada continuam pendentes.

## Correção da consulta pública do catálogo (16/12/2026)

- A consulta de modalidades acrescentada ao catálogo exigia leitura de promotion_rules, ausente para osb_api inclusive na branch isolada. O erro SQLSTATE 42501 interrompia toda a listagem de produtos.
- Migração 028-leitura-modalidades-catalogo.sql aplicada em neondb nas branches validacao-precos-20261216 (br-young-night-b5hrgylt) e production (br-snowy-mud-b52sojmm), projeto fragrant-smoke-49098728. Concede SELECT exclusivamente em product_id e allowed_fulfillments, dados comerciais públicos, sem escrita direta. Consulta com osb_api confirmou 87 itens disponíveis em ambos os alvos. Produtos e preços não foram alterados.
- Esta correção não aplica as migrações administrativas 020 a 027 na produção. Atendimento, entrega, prêmios e novas operações administrativas continuam dependendo dessa atualização. A consulta SQL real não substitui a validação da aplicação publicada pelo navegador.

## Diagnóstico das imagens do catálogo (16/12/2026)

- Consulta somente de leitura confirmou 88 produtos e nenhuma referência image_url preenchida em production. O código atual usa a referência persistida; a migração 024 que preenche 87 imagens ainda não foi aplicada nesse alvo. A exclusão das cinco branches isoladas não alterou esses campos na produção.
- Corrigida a validação pública para aceitar também os caminhos históricos /src/assets/images/rewards/reward-N.png. A edição administrativa mantém os diretórios previamente aprovados; URLs externas, travessia e parâmetros continuam recusados.
- Migração 029-referencias-imagens-catalogo.sql aplicada com autorização expressa do usuário em neondb, production (br-snowy-mud-b52sojmm), projeto fragrant-smoke-49098728. Preenchidas 87 referências nulas com o mesmo mapeamento da 024, sem aplicar as demais mudanças administrativas. Consulta com osb_api confirmou 88 produtos, 87 referências e zero produtos disponíveis sem imagem. Os 87 arquivos existem e passam na validação pública. Preços, disponibilidade e referências já cadastradas foram preservados. A publicação da correção de JavaScript continua pendente; o banco atualizado não comprova o carregamento visual no site publicado.

## Melhorias futuras, fora do escopo mínimo

- Estoque por quantidade, alterações em lote, agendamento de promoções, horários especiais por data, upload de imagens e relatórios gerenciais.
- Ajustes compensatórios de pontos dependem de definição e aprovação futuras; não alterar a política vigente de pontuação nesta sequência.

## Ativação das migrações administrativas em produção (16/12/2026)

- Usuário autorizou explicitamente aplicar 020 a 027 na branch production (br-snowy-mud-b52sojmm), banco neondb, projeto fragrant-smoke-49098728. Aplicadas em ordem numa única transação, concluída com sucesso. Este registro substitui as pendências anteriores de aplicação dessas migrações em produção.
- Consulta real como osb_api confirmou 88 produtos, 87 referências de imagem, 14 bairros e 32 prêmios ativos. Preservadas as correções 028 e 029. Os seis prêmios com preço fictício permanecem desativados conforme aprovado.
- A ausência de osb.rewards_web(), criada pela 027, impedia a API de prêmios. Após a aplicação, verificada a página publicada: 10 de 32 prêmios exibidos inicialmente e 20 de 32 após Mostrar mais prêmios. Nenhuma alteração adicional de código foi necessária para recuperar a listagem.
- Validação local desta etapa: 143 testes aprovados e build concluído. A validação de consultas públicas e paginação não substitui revisão visual autenticada de todas as operações administrativas ou testes concorrentes.


## Revisão do aviso de recuperação de senha (16/12/2026)

- Remover a indicação antiga de prévia do login e das mensagens iniciais de recuperação/redefinição. Sem JavaScript, orientar ativação; a integração real continua responsável pelos resultados.
- Conferida a tela de recuperação em produção e a aceitação da solicitação pela API, inclusive para a conta indicada pelo usuário. Isso comprova disponibilidade da solicitação, mas não comprova recebimento do e-mail nem redefinição concluída. Esses dois passos aguardam verificação pelo titular.
- Sete testes de recuperação/redefinição aprovados e build concluído. A remoção dos avisos está no código local e depende da publicação dessa revisão.


## Integridade da confirmação e acesso ao login (17/12/2026)

- Confirmação do e-mail sem rascunho não comprova existência do perfil. Consultar o perfil autorizado antes de anunciar conta criada. Se faltar, permitir informar nome, WhatsApp, aceite e ofertas opcionais na própria página, usando a sessão confirmada para concluir sem recriar identidade nem repetir código. Não inventar dados ou aceite.
- Ao acionar Fazer login após o sucesso, encerrar a sessão aberta pela confirmação e somente navegar após sucesso da saída, preservando o destino validado. Falha oferece nova tentativa.
