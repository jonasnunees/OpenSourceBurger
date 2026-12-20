/** @file Mantém a prévia legada dos formulários pessoais com gravação bloqueada. */
import { protegerPaginaPessoal } from "./acesso-pessoal.js";
import { mountNavigation } from "../components/navegacao.js";

const formulario = document.querySelector(".conta-formulario");
const mensagem = document.querySelector("[data-perfil-mensagem], [data-endereco-mensagem]");

// O bloqueio também cobre envios disparados por código ou pela tecla Enter.
// A gravação só poderá ser habilitada com autenticação e autorização no servidor.
if (formulario) {
  formulario.addEventListener("submit", (evento) => {
    evento.preventDefault();
    if (mensagem) {
      mensagem.textContent = "Nenhum dado foi salvo. Este recurso estará disponível após a integração do login.";
    }
  });
}

// Limpa a prévia ao sair e ao retornar pelo histórico, inclusive quando o navegador
// restaura a página do cache. Não consulta nem persiste dados pessoais ou IDs da URL.
/**
 * Evita restaurar valores pessoais em controles da prévia.
 * @returns {void} Mantém o formulário inativo.
 */
function limparPrevia() {
  if (formulario) {
    formulario.reset();
    formulario.querySelectorAll("fieldset, input, button").forEach((controle) => {
      controle.disabled = true;
    });
  }
  document.querySelectorAll(".conta-interna [role='status']").forEach((regiao) => {
    regiao.textContent = "";
  });
}

limparPrevia();
window.addEventListener("pagehide", limparPrevia);
window.addEventListener("pageshow", limparPrevia);

// O componente atualiza os acessos pessoais a partir da sessão.
// Novo endereço, Cancelar e Voltar usam os links nativos já preparados no HTML.
mountNavigation(document.querySelector("[data-navigation]"));

// O acesso depende da sessão, mas consultas e gravações desta prévia continuam bloqueadas.
protegerPaginaPessoal();
