/** @file Gestão de campanhas e suspensão de cupons. */
import { $, data } from "./interface-administrativa.js";
import { lerCentavos } from "./validacoes-comerciais.js";
import { solicitarAuth } from "./sessao.js";
import { validarCampanha, normalizarCodigo } from "./regras-cupons.js";
import { dinheiro } from "./mensagem-pedido.js";
const form = $("[data-campanha-form]");
let geracao = 0,
  consulta = 0,
  pendente,
  ocupado = false;
let revisarSuspensao, revogar, podeOperar;
/** Vincula a revisão à confirmação administrativa.
 * @param {Function} preparar Abre a revisão da operação.
 * @param {Function} aoNegar Limpa o painel em caso de revogação.
 * @param {Function} autorizado Verifica a disponibilidade do painel.
 * @returns {void}
 */
export function iniciarSuspensaoCupons(preparar, aoNegar, autorizado) {
  revisarSuspensao = preparar;
  revogar = aoNegar;
  podeOperar = autorizado;
}
/** Informa o resultado junto à lista.
 * @param {string} t Mensagem.
 * @returns {void}
 */
const aviso = (t) => {
  $("[data-campanha-aviso]").textContent = t;
};

/** Converte valores sem aceitar espaços externos na campanha.
 * @param {string} v Valor em reais.
 * @returns {number}
 * @throws {Error} Se o valor monetário tiver formato ou precisão inválidos.
 */
function centavos(v) {
  const valor = lerCentavos(v);
  if (valor === null || v !== v.trim())
    throw new Error("Informe valores com até duas casas decimais.");
  return valor;
}
/** Descreve os limites e o público para revisão.
 * @param {Object} c Campanha.
 * @returns {string}
 */
function resumo(c) {
  return `${c.codigo}: ${c.tipo === "fixo" ? dinheiro(c.valor) : `${c.valor / 100}%`}\nMínimo: ${dinheiro(c.minimo)}; teto: ${dinheiro(c.teto)}\nLimite global: ${c.limite ?? "sem limite"}\nDistribuição: ${data(c.inicio)} até ${data(c.distribuicaoFim)}\nUso até: ${data(c.usoFim)}\nPúblico: ${c.publico.length ? c.publico.join(", ") : "todas as contas confirmadas"}`;
}
// Campanhas podem conter o público por e-mail. Limpar também o diálogo evita
// deixar esses dados no histórico da página ou após revogação do acesso.
/** Descarta os dados da visita anterior.
 * @returns {void}
 */
export function limparCampanhas() {
  geracao++;
  consulta++;
  pendente = null;
  ocupado = false;
  form.reset();
  $("[data-campanha-confirmar]").disabled = false;
  $("[data-campanhas-lista]").replaceChildren();
  aviso("");
  $("[data-campanha-dialog]").close();
  $("[data-campanha-resumo]").textContent = "";
  $("[data-campanha-retorno]").textContent = "";
}
/** Descarta respostas superadas por outra consulta ou sessão.
 * @returns {Promise<boolean|undefined>}
 */
export async function carregarCampanhas() {
  const atual = geracao,
    numero = ++consulta;
  aviso("Carregando campanhas.");
  try {
    const { resultado } = await solicitarAuth("cupons", { acao: "campanhas" });
    if (atual !== geracao || numero !== consulta) return;
    $("[data-campanhas-lista]").replaceChildren();
    for (const c of resultado) {
      const li = document.createElement("li"),
        texto = document.createElement("p"),
        uso = document.createElement("p"),
        botao = document.createElement("button");
      texto.textContent = resumo(c);
      uso.textContent = `${c.suspensa ? "Suspensa" : "Ativa"} — ${c.recebimentos} recebimento(s), ${c.usos} uso(s)${c.limite !== null ? `, ${Math.max(0, c.limite - c.usos)} uso(s) restante(s)` : ""}.`;
      botao.type = "button";
      botao.textContent = c.suspensa ? "Retomar campanha" : "Suspender campanha";
      botao.setAttribute("aria-label", `${botao.textContent}: ${c.codigo}`);
      botao.addEventListener("click", () =>
        revisarSuspensao?.(
          {
            acao: "suspender_cupom",
            codigo: c.codigo,
            versao: c.versao,
            suspensa: !c.suspensa,
          },
          `${c.suspensa ? "Retomar" : "Suspender"} ${c.codigo}? ${c.suspensa ? "Validade, elegibilidade e limites originais continuam valendo." : "Novos recebimentos e aplicações serão bloqueados, inclusive cupons já recebidos."} Pedidos registrados e descontos anteriores permanecem preservados.`,
        ),
      );
      li.append(texto, uso, botao);
      $("[data-campanhas-lista]").append(li);
    }
    aviso(resultado.length ? "Campanhas atualizadas." : "Nenhuma campanha cadastrada.");
    return true;
  } catch (e) {
    if (atual !== geracao || numero !== consulta) return;
    if ([401, 403].includes(e.status)) {
      revogar(e);
      return;
    }
    aviso(e.message + " Use Atualizar campanhas para tentar novamente.");
    return false;
  }
}
form.addEventListener("submit", (e) => {
  e.preventDefault();
  if (ocupado || !podeOperar()) return;
  try {
    const f = Object.fromEntries(new FormData(form));
    // Converter Brasília explicitamente evita usar o fuso do dispositivo da equipe.
    pendente = {
      acao: "criar",
      codigo: normalizarCodigo(f.codigo),
      tipo: f.tipo,
      valor: centavos(f.valor),
      minimo: centavos(f.minimo),
      teto: centavos(f.teto),
      limite: f.limite ? Number(f.limite) : null,
      inicio: new Date(f.inicio + "-03:00").toISOString(),
      distribuicaoFim: new Date(f.distribuicaoFim + "-03:00").toISOString(),
      usoFim: new Date(f.usoFim + "-03:00").toISOString(),
      publico: f.publico.trim() ? f.publico.split(",").map((v) => v.trim().toLowerCase()) : [],
    };
    validarCampanha(pendente);
    $("[data-campanha-retorno]").textContent = "";
    $("[data-campanha-resumo]").textContent = resumo(pendente);
    $("[data-campanha-dialog]").showModal();
  } catch (e) {
    aviso(e.message);
  }
});
$("[data-campanha-dialog]").addEventListener("cancel", (evento) => {
  if (ocupado) evento.preventDefault();
});
$("[data-campanha-voltar]").addEventListener("click", () => {
  if (!ocupado) $("[data-campanha-dialog]").close();
});
$("[data-campanha-confirmar]").addEventListener("click", async () => {
  if (ocupado || !pendente || !podeOperar()) return;
  ocupado = true;
  const atual = geracao;
  $("[data-campanha-confirmar]").disabled = true;
  try {
    await solicitarAuth("cupons", pendente);
    if (atual !== geracao) return;
    $("[data-campanha-dialog]").close();
    form.reset();
    pendente = null;
    const atualizada = await carregarCampanhas();
    if (atual !== geracao || !atualizada) return;
    aviso("Campanha criada. O código pode ser divulgado ao público definido.");
  } catch (e) {
    if (atual === geracao) {
      if ([401, 403].includes(e.status)) {
        revogar(e);
        return;
      }
      const mensagem =
        e.message + " Repita a confirmação para conferir a mesma configuração sem duplicar.";
      aviso(mensagem);
      $("[data-campanha-retorno]").textContent = mensagem;
    }
  } finally {
    if (atual === geracao) {
      ocupado = false;
      $("[data-campanha-confirmar]").disabled = false;
    }
  }
});
