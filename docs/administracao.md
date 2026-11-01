# Administração para portfólio

Acesse `#/administracao`. A equipe entra com **usuário e senha**, separadamente do login dos clientes. Não usa nem compartilha o e-mail pessoal do proprietário.

| Usuário | Permissões |
| --- | --- |
| `admin` | Pedidos, dashboard, cupons, disponibilidade do cardápio, equipe e auditoria |
| `funcionario` | Consultar pedidos, preparar, despachar, concluir e cancelar com motivo |

O funcionário não recebe faturamento agregado, cupons, disponibilidade de produtos, equipe ou auditoria. Os valores individuais dos pedidos ficam visíveis para atendimento e cobrança.

## Configuração

1. Execute `npm run staff:setup -- "SENHA_DO_ADMIN" "SENHA_DO_FUNCIONARIO"`, com senhas diferentes de pelo menos 12 caracteres. O comando preserva as demais configurações de `.env.local` e grava hashes scrypt e uma chave aleatória. Trocar a chave invalida as sessões anteriores.
2. Aplique `npm run db:migrate` primeiro em uma branch Neon de desenvolvimento, valide e depois aplique na produção. A migração 011 cria os vínculos das duas contas de demonstração; nenhuma senha está no banco ou no código.
3. Na hospedagem, configure `STAFF_SESSION_SECRET`, `STAFF_ADMIN_PASSWORD_HASH` e `STAFF_EMPLOYEE_PASSWORD_HASH` usando os valores gerados, sem publicar `.env.local`.

As senhas locais iniciais desta demonstração foram configuradas como `AdminPortfolio!2026` e `EquipePortfolio!2026`. São credenciais de demonstração; não reutilize senhas pessoais. Essas senhas não habilitam nenhum acesso antes de configurar os hashes e aplicar as migrações.

O cookie de sessão é HttpOnly, SameSite=Strict, Secure em HTTPS e expira em uma hora. Permissões são lidas no banco em cada chamada. Há limite persistente de dez tentativas de login por usuário a cada quinze minutos. Alterar o papel ou remover o vínculo revoga a autorização imediatamente, mesmo com sessão ativa.

Contas individuais do login de clientes também podem receber vínculo administrativo em **Equipe**, pelo identificador validado do provedor. Não é permitido alterar o próprio papel. O login por nome da demonstração tem dois usuários fixos; para uma operação real, prefira contas individuais.

## Critérios dos relatórios

Datas usam Brasília e término inclusivo. Atalhos de hoje e últimos 7/30 dias, período personalizado e paginação de 50 pedidos. Faturamento considera pedidos concluídos pela data de criação, inclui frete e desconta cupons. Categorias usam a categoria atual do produto, excluem frete e rateiam descontos proporcionalmente; pode haver diferença de centavos por arredondamento. Cancelamentos não realizam reembolsos financeiros.

Cupons têm início e término com horário, padrão de 24 horas, percentual ou centavos, compra mínima e limites de uso. O formulário usa o fuso do aparelho e envia instantes absolutos. Edição preserva o histórico de usos. Não há exclusão de pedidos ou cupons.

Pedidos finalizados não podem ser reabertos pela equipe. Concluir um pendente passa pelo preparo na mesma transação e aplica as regras existentes de fidelidade. Motivos e autores ficam no histórico.

Verificação: `npm test`, `npm run check`, `npm run build`, `npm run test:admin:browser` (com Vite local na porta 4174).
