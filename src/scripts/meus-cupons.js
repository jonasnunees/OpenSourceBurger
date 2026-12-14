import { protegerPaginaPessoal } from "./acesso-pessoal.js";
// Reutiliza o menu e seus destinos, incluindo os acessos pessoais pelo login.
import { mountNavigation } from "../components/navegacao.js";

mountNavigation(document.querySelector("[data-navigation]"));

const formulario = document.querySelector(".cupons-resgate form");
const mensagem = document.querySelector("[data-cupom-mensagem]");

// Os controles continuam desativados no HTML. Este bloqueio também impede
// o envio nativo caso um envio seja acionado por outro código da página.
formulario.addEventListener("submit", (evento) => {
  evento.preventDefault();
  mensagem.textContent = "A aplicação de cupons ainda não está disponível. Nenhum desconto foi aplicado.";
});

// Login, carrinho e promoções usam os links nativos, sem interceptar a navegação.
// Não consultamos nem salvamos códigos e cupons nesta prévia. A integração futura
// deve verificar a sessão e validar o desconto no backend antes de alterar o pedido.
// O estado vazio permanece oculto até uma consulta real confirmar a ausência de cupons.

// O acesso depende da sessão, mas consultas e gravações desta prévia continuam bloqueadas.
protegerPaginaPessoal();
