/** @file Consulta de atendimento e aviso informativo da página inicial. */
const chaveAviso = "osb:aviso-loja-fechada:exibido-em";
const intervaloAviso = 60 * 60 * 1000;

let consultaAtendimento;
/** @returns {Promise<Object>} Situação compartilhada somente enquanto a consulta está em curso. */
export function consultarSituacaoAtendimento() {
  consultaAtendimento ??= (async () => {
    const resposta = await fetch("/api/atendimento", {
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (!resposta.ok) throw new Error("Atendimento indisponível.");
    return resposta.json();
  })().finally(() => {
    consultaAtendimento = undefined;
  });
  return consultaAtendimento;
}

/** @returns {boolean} Indica se o intervalo de uma hora ainda está em vigor. */
function avisoRecente() {
  try {
    const instante = Number(localStorage.getItem(chaveAviso));
    const decorrido = Date.now() - instante;
    return instante > 0 && decorrido >= 0 && decorrido < intervaloAviso;
  } catch {
    return false;
  }
}

// A hora vem do servidor. O aviso não impede consultar o catálogo nem concede autorização para pedir.
/** @returns {Promise<void>} Conclui a tentativa sem interromper a navegação. */
export async function avisarLojaFechada() {
  if (document.querySelector("[data-loja-fechada]") || avisoRecente()) return;
  try {
    const d = await consultarSituacaoAtendimento();
    if (d.aberta !== false) return;
    // Reconfere o intervalo após a consulta, inclusive se outra aba exibiu o aviso.
    if (
      avisoRecente() ||
      document.querySelector("[data-loja-fechada]") ||
      document.querySelector("dialog[open]")
    )
      return;
    const dialogo = document.createElement("dialog");
    dialogo.className = "loja-fechada";
    dialogo.dataset.lojaFechada = "";
    dialogo.setAttribute("aria-labelledby", "titulo-loja-fechada");
    const titulo = document.createElement("h2");
    titulo.id = "titulo-loja-fechada";
    titulo.textContent = "Estamos fechados";
    const texto = document.createElement("p");
    texto.textContent =
      "Nosso delivery está descansando agora, mas você já pode explorar o cardápio! Os novos pedidos estarão disponíveis quando abrirmos. 🍔";
    const horarios = document.createElement("p");
    horarios.className = "loja-fechada-horarios";
    horarios.textContent =
      d.aceitando === false
        ? "Novos pedidos estão temporariamente pausados. Os pedidos já registrados continuam em atendimento."
        : "Consulte os horários atualizados na página inicial.";
    const botao = document.createElement("button");
    botao.type = "button";
    botao.textContent = "OK, vou dar uma olhada!";
    const foco = document.activeElement;
    botao.addEventListener("click", () => dialogo.close());
    dialogo.addEventListener("close", () => {
      if (foco?.isConnected) foco.focus();
    });
    dialogo.append(titulo, texto, horarios, botao);
    document.body.append(dialogo);
    try {
      dialogo.showModal();
      try {
        localStorage.setItem(chaveAviso, String(Date.now()));
      } catch {
        /* Armazenamento indisponível não bloqueia o aviso. */
      }
    } catch {
      dialogo.remove();
    }
  } catch {
    /* Falha do aviso não bloqueia navegação. O checkout valida no servidor. */
  }
}
