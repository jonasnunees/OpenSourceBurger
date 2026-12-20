/** @file Exibe os benefícios da sessão e encaminha somente o código escolhido. */
import { normalizarCodigo } from "./regras-cupons.js";
import { protegerPaginaPessoal } from "./acesso-pessoal.js";
import { mountNavigation } from "../components/navegacao.js";
import { solicitarAuth, observarSessao } from "./sessao.js";
import { dinheiro } from "./formatacao.js";
mountNavigation(document.querySelector("[data-navigation]"));
/** @param {string} s Seletor local.
 * @returns {?Element} Controle encontrado.
 */
const $ = (s) => document.querySelector(s);
const form = $(".cupons-resgate form");
let geracao = 0,
  consulta = 0,
  ocupado = false;
/** @param {string} t Aviso público.
 * @returns {void}
 */
const mensagem = (t) => {
  $("[data-cupom-mensagem]").textContent = t;
};
// A sessão e cada consulta têm versões próprias: uma resposta antiga nunca
// repõe cupons após sair da conta ou iniciar outra consulta.
/** Descarta a lista da sessão anterior.
 * @returns {void}
 */
function limpar() {
  $("[data-cupons-carregando]").hidden = true;
  geracao++;
  consulta++;
  ocupado = false;
  form.querySelector("button").disabled = false;
  $("[data-cupons-lista]").replaceChildren();
  $("[data-cupons-lista]").hidden = true;
  $("[data-cupons-vazio]").hidden = true;
  $("[data-cupons-tentar]").hidden = true;
  mensagem("");
}
/**
 * @param {Object} cupom Registro da conta.
 * @returns {boolean} Se a API enviou valores e estados utilizáveis.
 */
function cupomValido(cupom) {
  return (
    !!normalizarCodigo(cupom?.codigo) &&
    ["fixo", "percentual"].includes(cupom.tipo) &&
    [cupom.valor, cupom.minimo, cupom.teto].every(
      (valor) => Number.isSafeInteger(valor) && valor >= 0,
    ) &&
    cupom.valor > 0 &&
    cupom.teto > 0 &&
    typeof cupom.expiraEm === "string" &&
    Number.isFinite(Date.parse(cupom.expiraEm)) &&
    [cupom.usado, cupom.expirado, cupom.suspenso].every(
      (valor) => typeof valor === "boolean",
    )
  );
}

/**
 * @param {Object} c Cupom validado.
 * @returns {HTMLLIElement} Registro com acesso ao carrinho quando aplicável.
 */
function criarItem(c) {
  const situacao = c.usado
    ? "Já utilizado."
    : c.expirado
      ? "Expirado."
      : c.suspenso
        ? "Campanha suspensa."
        : "Disponível, sujeito às condições e limite da campanha.";

  const li = document.createElement("li"),
    titulo = document.createElement("h3"),
    p = document.createElement("p");
  const codigo = normalizarCodigo(c.codigo);
  titulo.textContent = codigo;
  p.textContent = `${c.tipo === "fixo" ? dinheiro(c.valor) : `${c.valor / 100}%`} de desconto; mínimo ${dinheiro(c.minimo)} em produtos; teto ${dinheiro(c.teto)}. Validade: ${new Date(c.expiraEm).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}. ${situacao}`;
  li.append(titulo, p);
  if (c.suspenso && !c.usado) {
    const aviso = document.createElement("p");
    aviso.textContent =
      "Campanha suspensa. Este cupom não pode ser aplicado enquanto a suspensão estiver ativa.";
    li.append(aviso);
  }
  if (!c.usado && !c.expirado && !c.suspenso) {
    const a = document.createElement("a");
    a.href = `carrinho.html?cupom=${encodeURIComponent(codigo)}`;
    a.textContent = "Usar no carrinho";
    li.append(a);
  }

  return li;
}

/** @returns {Promise<void>} Atualiza somente a lista da sessão vigente. */
async function carregar() {
  const atual = geracao,
    numero = ++consulta;
  /** @returns {boolean} Se a resposta ainda pertence à consulta atual. */
  const vigente = () => atual === geracao && numero === consulta;
  $("[data-cupons-carregando]").hidden = false;
  $("[data-cupons-vazio]").hidden = true;
  $("[data-cupons-tentar]").hidden = true;
  $("[data-cupons-lista]").replaceChildren();
  try {
    const { resultado } = await solicitarAuth("cupons", { acao: "listar" });
    if (!vigente()) return;
    if (!Array.isArray(resultado) || !resultado.every(cupomValido))
      throw new Error("Resposta de cupons inválida.");
    const fragmento = document.createDocumentFragment();
    for (const cupom of resultado) fragmento.append(criarItem(cupom));
    $("[data-cupons-lista]").replaceChildren(fragmento);
    $("[data-cupons-lista]").hidden = !resultado.length;
    $("[data-cupons-vazio]").hidden = !!resultado.length;
  } catch (e) {
    if (vigente()) {
      mensagem(e.message);
      $("[data-cupons-tentar]").hidden = false;
    }
  } finally {
    if (vigente()) $("[data-cupons-carregando]").hidden = true;
  }
}
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (ocupado) return;
  const atual = geracao;
  ocupado = true;
  form.querySelector("button").disabled = true;
  mensagem("Adicionando cupom.");
  try {
    const enviado = $("#codigo-cupom").value;
    const { resultado } = await solicitarAuth("cupons", {
      acao: "receber",
      codigo: enviado,
    });
    if (atual !== geracao) return;
    if (
      !normalizarCodigo(enviado) ||
      resultado?.codigo !== normalizarCodigo(enviado) ||
      typeof resultado.expiraEm !== "string" ||
      !Number.isFinite(Date.parse(resultado.expiraEm))
    ) {
      throw new Error(
        "Não foi possível confirmar o recebimento. Confira seus cupons.",
      );
    }
    // O recebimento confirmado não consome o benefício. Isso só ocorre no pedido.
    if ($("#codigo-cupom").value === enviado) form.reset();
    mensagem("Cupom adicionado à conta. Use no carrinho.");
    await carregar();
  } catch (e) {
    if (atual === geracao) mensagem(e.message);
  } finally {
    if (atual === geracao) {
      ocupado = false;
      form.querySelector("button").disabled = false;
    }
  }
});
$("[data-cupons-tentar]").addEventListener("click", () => {
  mensagem("");
  void carregar();
});
protegerPaginaPessoal({ preservarFormulario: true });
observarSessao((estado) => {
  limpar();
  if (["visitante", "pendente"].includes(estado.tipo)) form.reset();
  if (estado.tipo === "autenticado") void carregar();
});
window.addEventListener("pagehide", () => {
  limpar();
  form.reset();
});
