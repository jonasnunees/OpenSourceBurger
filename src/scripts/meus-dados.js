import { mountNavigation } from "../components/navegacao.js";
import { protegerPaginaPessoal } from "./acesso-pessoal.js";
import { observarSessao, solicitarAuth, verificarSessao } from "./sessao.js";
import { validarPerfil } from "./regras-perfil.js";

mountNavigation(document.querySelector("[data-navigation]"));
protegerPaginaPessoal({ preservarFormulario: true });
const formulario = document.querySelector("[data-perfil-formulario]");
const conjunto = formulario.querySelector("fieldset");
const campo = nome => formulario.elements.namedItem(nome);
const regiao = nome => document.querySelector(`[data-perfil-${nome}]`);
let versao = 0;
let editado = false;
let carregado = false;
let salvando = false;
let autorizado = false;
let operacao = 0;
function mensagem(nome, texto = "") {
  regiao(nome).textContent = texto;
  regiao(nome).hidden = !texto;
}
function erros(campos = {}) {
  for (const nome of ["nome", "telefone"]) {
    campo(nome).setAttribute("aria-invalid", String(Boolean(campos[nome])));
    mensagem(`erro-${nome}`, campos[nome] || "");
  }
}
async function carregar() {
  const atual = ++versao;
  const gravacaoInicial = operacao;
  conjunto.disabled = true;
  mensagem("erro");
  regiao("tentar").hidden = true;
  mensagem("carregando", "Carregando seus dados.");
  try {
    const dados = await solicitarAuth("conta");
    if (atual !== versao) return;
    // Revalidações periódicas não substituem o rascunho já digitado.
    if (!editado && !salvando && gravacaoInicial === operacao) {
      campo("nome").value = dados.nome || "";
      campo("telefone").value = dados.telefone || "";
      campo("ofertas").checked = dados.ofertas;
    }
    campo("email").value = dados.email;
    carregado = true;
    conjunto.disabled = salvando;
  } catch (erro) {
    if (atual !== versao) return;
    mensagem("erro", erro.message);
    regiao("tentar").hidden = false;
    regiao("tentar").disabled = false;
    if ([401, 403].includes(erro.status)) void verificarSessao();
  } finally {
    if (atual === versao) mensagem("carregando");
  }
}
observarSessao(estado => {
  autorizado = estado.tipo === "autenticado";
  ++versao;
  conjunto.disabled = true;
  if (autorizado) { void carregar(); return; }
  // Rascunhos ficam apenas em memória durante verificações transitórias.
  // Sessão encerrada e navegação descartam qualquer dado pessoal.
  if (["visitante", "pendente"].includes(estado.tipo)) limpar();
});
function limpar() {
  ++versao;
  ++operacao;
  formulario.reset();
  editado = carregado = salvando = false;
  conjunto.disabled = true;
  formulario.removeAttribute("aria-busy");
  erros();
  for (const nome of ["mensagem", "erro", "erro-gravacao", "preservado", "processando", "carregando"]) mensagem(nome);
}
formulario.addEventListener("input", () => {
  editado = true;
  mensagem("mensagem");
});
regiao("tentar").addEventListener("click", () => { if (autorizado) void carregar(); });
formulario.addEventListener("submit", async evento => {
  evento.preventDefault();
  if (!autorizado || !carregado || conjunto.disabled || salvando) return;
  const entrada = { nome: campo("nome").value, telefone: campo("telefone").value, ofertas: campo("ofertas").checked };
  const validacao = validarPerfil(entrada);
  erros(validacao.erros);
  mensagem("mensagem");
  mensagem("erro-gravacao");
  mensagem("preservado");
  if (Object.keys(validacao.erros).length) { formulario.querySelector('[aria-invalid="true"]')?.focus(); return; }
  salvando = true;
  const atual = ++operacao;
  conjunto.disabled = true;
  formulario.setAttribute("aria-busy", "true");
  mensagem("processando", "Salvando suas alterações.");
  try {
    const resultado = await solicitarAuth("atualizar-conta", entrada);
    if (atual !== operacao) return;
    if (resultado.etapa !== "perfil-salvo") throw new Error("Não foi possível confirmar a gravação.");
    editado = false;
    mensagem("mensagem", "Dados salvos com sucesso.");
  } catch (erro) {
    if (atual !== operacao) return;
    erros(erro.campos);
    mensagem("erro-gravacao", erro.message);
    mensagem("preservado", "Suas alterações continuam no formulário. Confira os dados e tente salvar novamente.");
    if ([401, 403].includes(erro.status)) void verificarSessao();
  } finally {
    if (atual === operacao) {
      salvando = false;
      conjunto.disabled = !autorizado;
      formulario.removeAttribute("aria-busy");
      mensagem("processando");
    }
  }
});
window.addEventListener("pagehide", limpar);
