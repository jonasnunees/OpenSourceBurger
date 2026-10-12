# Paridade dos fluxos de autenticação

Comparação: `src/pages/{login,cadastro,recuperar-senha,redefinir-senha}.html`, seus scripts e estilos versus as páginas React em `src/pages/account/`.

| Fluxo legado | Restauração React |
| --- | --- |
| Login | Logo, boas-vindas, benefício de fidelidade, mostrar/ocultar senha, feedback de senha redefinida, envio e erros, retorno ao destino com parâmetros e visitante no acesso direto ou checkout. |
| Cadastro | Cinco etapas: dados pessoais, contato, endereço, credenciais e consentimentos; voltar preserva valores; foco na etapa e primeiro campo inválido; máscaras de telefone/CEP, ViaCEP com cancelamento e preenchimento manual, idade mínima, nome/sobrenome, senha forte e confirmação exata. |
| Consentimentos | Termos e privacidade obrigatórios, com links para leitura; marketing opcional, desmarcado inicialmente. O serviço atual registra o aceite de termos após ambos os consentimentos; não há coluna separada para o aceite de privacidade no esquema atual. |
| Persistência | Neon Auth cria a identidade; serviços atuais salvam perfil e endereço principal. Falha parcial mantém a identidade já criada e oferece retentativa sem repetir signup. |
| Recuperação | E-mail validado, mensagem sem revelar existência da conta, painel de sucesso e orientação para verificar spam; destino preservado na volta ao login. |
| Redefinição | Token do provedor atual recebido na query ou rota, retirado da URL antes do React e mantido apenas em memória; requisitos e confirmação, sucesso no login, link ausente/inválido e solicitação de novo link. Links antigos de Supabase são limpos e não estabelecem sessão Neon. Recarregar após limpar a URL exige reabrir o link do e-mail. |

## Validação em ambiente de teste

- `npm run check`: lint, formatação e tipos aprovados.
- `npm run build`: aprovado; aviso existente de tamanho do bundle.
- Suíte existente: 48 testes aprovados. Quatro testes novos cobrem regras, destinos, remoção do token e CEP; incluídos em `npm test`.
- Navegador Edge headless, com substitutos explícitos para autenticação e APIs: quatro páginas em 360×800, 390×844, 768×1024, 1024×768, 800×360 e 844×390, sem rolagem horizontal.
- Percurso de cadastro em cinco etapas, erro de dados pessoais, máscara, ViaCEP, senha, consentimentos e chamadas de perfil/endereço aprovados.
- Recuperação com painel de sucesso, redefinição com token de query removido, senha redefinida no login, senha incorreta, retorno à modalidade, link expirado e ausência de visitante no acesso privado aprovados.

O teste de navegador está em `scripts/auth-browser-test.mjs`. Ele requer Playwright (ou `AUTH_TEST_PLAYWRIGHT` apontando para o módulo disponível), Edge instalado e Vite em `127.0.0.1:4174`. Usa somente dados fictícios e não registra credenciais. A integração real com Neon, entrega do e-mail e teclado virtual físico não foram exercitados; a validação do navegador usa serviços simulados. As APIs e persistência do projeto também foram verificadas pela suíte isolada existente.
