# Gestão da entrega

Administração → Entrega lista áreas ativas e suspensas, com busca por bairro ou cidade. Cadastrar bairro abre o formulário de bairro, cidade, UF, taxa em reais e disponibilidade. Editar área permite corrigir esses dados, alterar a taxa ou suspender/reativar a entrega. Revisar área apresenta a alteração antes de gravar. Taxa zero significa entrega gratuita na área. Não há exclusão de áreas nesta entrega.

## Regras e integração

- Exigir sessão confirmada e administrador autorizado no banco, além das proteções existentes de origem, cabeçalho e limites. Funcionário não pode consultar ou gravar áreas administrativas.
- Taxas são centavos inteiros entre zero e 2147483647. Converter reais sem arredondamentos de casas excedentes. Exigir bairro e cidade de até 150 caracteres e UF brasileira válida.
- Impedir bairro duplicado na mesma cidade e UF, inclusive com diferenças de acentos, maiúsculas e espaços. Permitir bairros de mesmo nome em cidades ou UFs diferentes.
- Cada edição exige a versão consultada. Gravação, auditoria com antes/depois e tentativa idempotente são transacionais. Repetir a mesma chave e conteúdo recupera o resultado; não duplicar criação. Suspender mantém o registro e seu histórico.
- `delivery_areas` é a fonte oficial. `GET /api/entrega` fornece apenas áreas disponíveis, sem dados da equipe. A página pública usa essa consulta, informa carregamento, lista vazia confirmada e falha com nova tentativa. Atualiza ao retornar à página. Remover a antiga configuração estática, sem usá-la como fallback.
- A revisão do pedido consulta taxas no servidor; o navegador não fornece a taxa oficial. Mudança de taxa invalida a revisão assinada e exige nova confirmação. A gravação confere novamente a área e a taxa por trigger, com bloqueio compartilhado que impede manutenção concorrente até terminar o registro. Manutenção usa bloqueio exclusivo. Área suspensa impede novo pedido de entrega; retirada permanece sem taxa.
- Carrinho continua informando que a taxa depende do endereço e da modalidade. A taxa é definida e revalidada na finalização. Falha de consulta preserva a seleção e não significa taxa zero.
- Não modificar endereços salvos de clientes nem os dados comerciais, taxas e endereços históricos dos pedidos. Reenvio de pedido já registrado preserva o resultado original.

## Ativação e validação

Após autorização explícita do usuário, `migrations/022-entrega-administrativa.sql` foi aplicada somente em `validacao-precos-20261216` (`br-young-night-b5hrgylt`), banco `neondb`, projeto `fragrant-smoke-49098728`, em 16/12/2026. Acrescenta versão por área, índice único de identidade normalizada, funções restritas e trigger de conferência de entrega. Não troca bairros ou taxas existentes.

`tests/entrega-banco.sql` passou nessa branch: criação com taxa zero, persistência, recusa de funcionário, auditoria única, repetição, chave divergente, bairro duplicado, edição, conflito, bloqueio de taxa antiga e área suspensa, reativação e preservação de pedido anterior e das áreas existentes. Massa revertida. Conferidos 14 bairros, 88 produtos, zero eventos de teste persistidos, execução administrativa permitida à API, escrita direta bloqueada, ausência de EXECUTE para PUBLIC e remoção de CREATE de osb_writer.

126 testes automatizados aprovados e build concluído. Testes locais de API usam dependências simuladas; a integridade SQL também foi exercitada na branch isolada. Não foi executado teste simultâneo de duas conexões nem revisão visual autenticada nesta entrega. Produção e publicação permanecem pendentes. Aplicar 020, 021 e 022 antes de publicar o conjunto atual, pois as consultas administrativas e públicas dependem dessas funções.
