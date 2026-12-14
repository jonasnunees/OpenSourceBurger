import { protegerPaginaPessoal } from "./acesso-pessoal.js";
// Reutiliza o menu das outras páginas, com abertura e fechamento acessíveis.
// Os acessos pessoais acompanham a sessão validada pelo servidor.
import { mountNavigation } from "../components/navegacao.js";

mountNavigation(document.querySelector("[data-navigation]"));

// Login, carrinho, cardápio e retorno à conta usam os links nativos do HTML.
// Os detalhes usam details e summary, que já permitem expansão pelo teclado.
// Não precisamos interceptar esses comportamentos com eventos de JavaScript.

// Esta prévia não consulta nem armazena pedidos e não transforma a seleção local
// do carrinho em histórico. O aviso permanece visível, e os modelos e o estado
// vazio continuam inativos até existir uma consulta real autorizada no backend.
// A integração futura deve verificar a sessão e limitar a consulta aos pedidos
// da conta autenticada, sem confiar em indicadores do armazenamento local.

// O acesso depende da sessão, mas consultas e gravações desta prévia continuam bloqueadas.
protegerPaginaPessoal();
