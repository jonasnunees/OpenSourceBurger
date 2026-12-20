/** @file Lista e edição dos endereços da conta. */
import { MAX_ENDERECOS } from "../config/limites-comerciais.js";
import { mountNavigation } from "../components/navegacao.js";
import {
  consultarPerfil,
  controleDeRecusa,
  protegerPaginaPessoal,
} from "./acesso-pessoal.js";
import { observarSessao, solicitarAuth } from "./sessao.js";
import {
  camposEndereco,
  validarEndereco,
  idEnderecoValido,
} from "./regras-enderecos.js";
mountNavigation(document.querySelector("[data-navigation]"));
protegerPaginaPessoal({ preservarFormulario: true });
/**
 * Busca um elemento.
 * @param {string} seletor Seletor CSS.
 * @returns {Element|null} Primeiro elemento.
 */
const $ = (seletor) => document.querySelector(seletor);
const form = $(".conta-formulario");
const lista = $("[data-enderecos-lista]");
const dialogo = $("[data-excluir-endereco]");
const id = new URLSearchParams(location.search).get("id");
const recusa = controleDeRecusa();
let titular,
  consultaCep = 0,
  gravacao = 0;
let versao = 0,
  autorizado = false,
  ocupado = false,
  editado = false,
  carregado = false,
  alvo;
/**
 * Localiza um campo.
 * @param {string} nome Nome no formulário.
 * @returns {Element|RadioNodeList|null} Controle encontrado.
 */
const campo = (nome) => form.elements.namedItem(nome);
/**
 * Mostra ou oculta uma mensagem.
 * @param {string} seletor Destino.
 * @param {string} [texto] Mensagem.
 * @returns {void} Atualiza a interface.
 */
function aviso(seletor, texto = "") {
  const el = $(seletor);
  if (el) {
    el.textContent = texto;
    el.hidden = !texto;
  }
}
/**
 * Sincroniza a disponibilidade dos controles.
 * @returns {void} Atualiza a interface.
 */
function bloquear() {
  if (form)
    form.querySelector("fieldset").disabled =
      !autorizado || !carregado || ocupado;
  document
    .querySelectorAll("[data-enderecos-lista] button")
    .forEach(
      (b) =>
        (b.disabled =
          !autorizado ||
          !carregado ||
          ocupado ||
          b.dataset.bloqueado === "true"),
    );
}
// Cada mudança de sessão invalida respostas antigas. Rascunhos não saem da memória.
observarSessao((estado) => {
  autorizado = estado.tipo === "autenticado";
  ++versao;
  carregado = false;
  cancelarCep();
  bloquear();
  if (form) form.hidden = true;
  if (lista) {
    ocultarLista();
    limparCampos();
  }
  fecharExclusao();
  if (autorizado) void carregar();
  else if (["visitante", "pendente"].includes(estado.tipo)) limpar();
});
/**
 * Consulta a lista antes de permitir inclusão ou edição.
 * @returns {Promise<void>} Carregamento concluído.
 */
async function carregar() {
  const atual = ++versao;
  carregado = false;
  bloquear();
  const painel = form || lista;
  painel.setAttribute("aria-busy", "true");
  aviso(
    form ? "[data-endereco-carregando]" : "[data-enderecos-carregando]",
    "Carregando endereços.",
  );
  const erroEl = $(
    form ? "[data-endereco-consulta-erro]" : "[data-enderecos-erro]",
  );
  erroEl.hidden = true;
  try {
    // A lista não traz identidade. Só restauramos o formulário após conferir o perfil.
    if (form) {
      const perfil = await consultarPerfil();
      if (atual !== versao) return;
      if (titular !== perfil.email) limparCampos();
      titular = perfil.email;
    }
    const { enderecos } = await solicitarAuth("enderecos");
    if (atual !== versao) return;
    if (!Array.isArray(enderecos))
      throw new Error("Não foi possível consultar os endereços.");
    if (form) prepararFormulario(enderecos);
    else renderizar(enderecos);
    carregado = true;
    recusa.reiniciar();
  } catch (erro) {
    if (atual !== versao) return;
    erroEl.hidden = false;
    erroEl.querySelector("p").textContent = erro.message;
    const tentar = erroEl.querySelector("button");
    tentar.disabled = false;
    recusa.tratar(erro);
  } finally {
    if (atual === versao) {
      if (!ocupado) painel.removeAttribute("aria-busy");
      aviso(
        form ? "[data-endereco-carregando]" : "[data-enderecos-carregando]",
      );
      bloquear();
    }
  }
}
/** @param {Object[]} enderecos Registros autorizados.
 * @returns {void} Prepara inclusão ou edição sem substituir o rascunho da própria conta.
 * @throws {Error} Se o endereço solicitado não estiver disponível para edição.
 */
function prepararFormulario(enderecos) {
  if (id !== null && !idEnderecoValido(id))
    throw new Error("Endereço inválido. Volte à lista.");
  const endereco = enderecos.find((item) => item.id === id);
  if (id && !endereco) throw new Error("Endereço não encontrado na sua conta.");
  if (!id && enderecos.length >= MAX_ENDERECOS)
    throw new Error(
      `Limite de ${MAX_ENDERECOS} endereços atingido. Volte à lista.`,
    );
  if (!editado)
    for (const [nome, [chave]] of Object.entries(camposEndereco))
      campo(nome).value = endereco?.data[chave] || "";
  const obrigatorio = Boolean(endereco?.is_primary || !enderecos.length);
  if (obrigatorio || !editado) campo("padrao").checked = obrigatorio;
  campo("padrao").disabled = obrigatorio;
  if (endereco) {
    $("#titulo-pagina").textContent = "Editar endereço";
    document.title = "Open Source Burger | Editar endereço";
    $(".conta-interna-header > p").textContent = "Editar endereço";
  }
  form.hidden = false;
}
/** @returns {void} Não confunde consulta pendente ou falha com conta sem endereços. */
function ocultarLista() {
  lista.replaceChildren();
  lista.hidden = true;
  for (const seletor of [
    "[data-enderecos-vazio]",
    "[data-enderecos-limite]",
    "[data-endereco-novo]",
  ])
    $(seletor).hidden = true;
}
/** @returns {void} Remove também o resumo pessoal fora da lista. */
function fecharExclusao() {
  dialogo?.close();
  alvo = undefined;
  $("[data-excluir-endereco-resumo]")?.replaceChildren();
  aviso("[data-excluir-endereco-erro]");
}
/**
 * Exibe endereços e o limite de cadastro.
 * @param {Object[]} enderecos Endereços atuais.
 * @returns {void} Atualiza a interface.
 */
function renderizar(enderecos) {
  const fragmento = document.createDocumentFragment();

  for (const endereco of enderecos) {
    const item = $("#modelo-endereco").content.cloneNode(true);
    /** @param {string} chave Identificador do campo.
     * @param {string} texto Valor autorizado.
     * @returns {void} */
    const preencher = (chave, texto) => {
      const el = item.querySelector(`[data-endereco-${chave}]`);
      el.textContent = texto;
      el.hidden = !texto;
    };
    preencher("destinatario", endereco.data.recipient);
    preencher(
      "logradouro",
      `${endereco.data.street}, ${endereco.data.number} — ${endereco.data.neighborhood}, ${endereco.data.city}/${endereco.data.state}`,
    );
    preencher("cep", `CEP ${endereco.data.postalCode}`);
    preencher("complemento", endereco.data.complement);
    preencher("referencia", endereco.data.reference);
    item.querySelector("[data-endereco-padrao]").hidden = !endereco.is_primary;
    item.querySelector("[data-endereco-aviso-padrao]").hidden =
      !endereco.is_primary;
    const editar = item.querySelector("[data-endereco-editar]");
    editar.href = `editar-endereco.html?id=${encodeURIComponent(endereco.id)}`;
    editar.removeAttribute("aria-disabled");
    const padrao = item.querySelector("[data-endereco-definir-padrao]");
    padrao.hidden = endereco.is_primary;
    padrao.addEventListener("click", () => {
      const dados = { id: endereco.id, padrao: true };
      for (const [nome, [chave]] of Object.entries(camposEndereco))
        dados[nome] = endereco.data[chave] || "";
      void gravar("salvar-endereco", dados);
    });
    const excluir = item.querySelector("[data-endereco-excluir]");
    excluir.dataset.bloqueado = String(endereco.is_primary);
    excluir.addEventListener("click", () => {
      if (!autorizado || ocupado || endereco.is_primary) return;
      alvo = endereco;
      $("[data-excluir-endereco-resumo]").textContent =
        `${endereco.data.recipient}: ${endereco.data.street}, ${endereco.data.number}`;
      aviso("[data-excluir-endereco-erro]");
      $("[data-confirmar-exclusao]").disabled = false;
      dialogo.showModal();
    });
    fragmento.append(item);
  }
  lista.replaceChildren(fragmento);
  lista.hidden = !enderecos.length;
  $("[data-enderecos-vazio]").hidden = Boolean(enderecos.length);
  $("[data-enderecos-limite]").hidden = enderecos.length < MAX_ENDERECOS;
  $("[data-endereco-novo]").hidden = enderecos.length >= MAX_ENDERECOS;
}
/**
 * Envia a operação e atualiza a lista.
 * @param {string} acao Operação solicitada.
 * @param {Object} dados Campos enviados.
 * @returns {Promise<void>} Operação tratada.
 */
async function gravar(acao, dados) {
  if (!autorizado || !carregado || ocupado) return;
  cancelarCep();
  aviso("[data-enderecos-mensagem]");
  const sessao = versao;
  ocupado = true;
  const atual = ++gravacao;
  bloquear();
  if (form) form.setAttribute("aria-busy", "true");
  const erroSeletor = form
    ? "[data-endereco-gravacao-erro]"
    : dialogo?.open
      ? "[data-excluir-endereco-erro]"
      : "[data-enderecos-gravacao-erro]";
  aviso(erroSeletor);
  const processamento = form
    ? "[data-endereco-salvando]"
    : "[data-enderecos-processando]";
  aviso(processamento, "Salvando alterações.");
  if (dialogo?.open) {
    $("[data-confirmar-exclusao]").disabled = true;
    dialogo.querySelector("button[type=submit]").disabled = true;
  }
  try {
    const resultado = await solicitarAuth(acao, dados);
    if (sessao !== versao || atual !== gravacao || !autorizado) return;
    if (resultado.etapa !== "endereco-atualizado")
      throw new Error("Não foi possível confirmar a gravação.");
    if (form) {
      editado = false;
      aviso("[data-endereco-sucesso]", "Endereço salvo com sucesso.");
      location.assign("enderecos.html");
    } else {
      fecharExclusao();
      ocultarLista();
      aviso("[data-enderecos-mensagem]", "Alteração salva com sucesso.");
      await carregar();
    }
  } catch (erro) {
    if (sessao === versao && atual === gravacao && autorizado) {
      aviso(erroSeletor, erro.message);
      recusa.tratar(erro);
    }
  } finally {
    if (atual === gravacao) {
      ocupado = false;
      bloquear();
      (form || lista).removeAttribute("aria-busy");
      aviso(processamento);
      if (dialogo) {
        $("[data-confirmar-exclusao]").disabled = !autorizado;
        dialogo.querySelector("button[type=submit]").disabled = false;
      }
    }
  }
}
$("[data-enderecos-tentar], [data-endereco-tentar]")?.addEventListener(
  "click",
  () => {
    if (autorizado && !ocupado) {
      recusa.reiniciar();
      void carregar();
    }
  },
);
$("[data-confirmar-exclusao]")?.addEventListener("click", () => {
  if (alvo && dialogo.open) void gravar("excluir-endereco", { id: alvo.id });
});
dialogo?.addEventListener("cancel", (evento) => {
  if (ocupado) evento.preventDefault();
});
dialogo?.addEventListener("close", () => {
  if (!dialogo.open) fecharExclusao();
});
if (form) {
  form.querySelectorAll("button").forEach((b) => (b.disabled = false));
  form.addEventListener("input", () => {
    cancelarCep();
    editado = true;
    aviso("[data-endereco-sucesso]");
  });
  form.addEventListener("submit", (evento) => {
    evento.preventDefault();
    if (!carregado || !autorizado || ocupado) return;
    const dados = { padrao: campo("padrao").checked, ...(id ? { id } : {}) };
    for (const nome of Object.keys(camposEndereco))
      dados[nome] = campo(nome).value;
    const { erros } = validarEndereco(dados);
    for (const nome of Object.keys(camposEndereco))
      campo(nome).setAttribute("aria-invalid", String(Boolean(erros[nome])));
    if (Object.keys(erros).length) {
      aviso("[data-endereco-gravacao-erro]", "Confira os campos do endereço.");
      form.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }
    void gravar("salvar-endereco", dados);
  });
  $("[data-consultar-cep]").addEventListener("click", preencherCep);
}
/** @returns {void} Uma edição manual tem prioridade sobre a consulta pendente. */
function cancelarCep() {
  ++consultaCep;
  if (!form) return;
  aviso("[data-cep-mensagem]");
  $("[data-consultar-cep]").disabled = false;
}
/** @param {string} cep Código com oito dígitos.
 * @returns {Promise<Object>} Campos postais ou indicação de CEP inexistente.
 * @throws {Error} Se a consulta falhar ou a resposta postal estiver incompleta.
 */
async function consultarCep(cep) {
  // A mesma rota da finalização consulta o ViaCEP sem encaminhar dados da conta.
  const resposta = await fetch("/api/cep?cep=" + cep, {
    credentials: "omit",
    referrerPolicy: "no-referrer",
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (!resposta.ok) throw new Error();
  const dados = await resposta.json();
  if (dados.erro !== true && !dados.uf) throw new Error();
  return dados;
}
/** @returns {Promise<void>} Preenche somente a consulta ainda válida. */
async function preencherCep() {
  if (!autorizado || !carregado || ocupado) return;
  const cep = campo("cep").value;
  const destino = "[data-cep-mensagem]";
  if (!/^\d{8}$/.test(cep)) {
    aviso(destino, "Informe os 8 números do CEP.");
    return;
  }
  const atual = ++consultaCep;
  const botao = $("[data-consultar-cep]");
  botao.disabled = true;
  aviso(destino, "Consultando CEP.");
  try {
    const dados = await consultarCep(cep);
    if (atual !== consultaCep) return;
    if (dados.erro) {
      aviso(
        destino,
        "CEP não encontrado. Confira o CEP ou preencha manualmente.",
      );
      return;
    }
    for (const [nome, chave] of Object.entries({
      rua: "logradouro",
      bairro: "bairro",
      cidade: "localidade",
      uf: "uf",
    })) {
      const valor = dados[chave];
      if (typeof valor === "string")
        campo(nome).value = valor.slice(0, campo(nome).maxLength);
    }
    editado = true;
    aviso(
      destino,
      "Dados preenchidos. Confira e corrija se necessário. Informe número e complemento.",
    );
  } catch {
    if (atual === consultaCep)
      aviso(
        destino,
        "Consulta indisponível. Tente novamente ou preencha manualmente.",
      );
  } finally {
    if (atual === consultaCep) botao.disabled = false;
  }
}
/** @returns {void} Descarta dados e mensagens da conta anterior. */
function limparCampos() {
  ++gravacao;
  titular = undefined;
  editado = ocupado = carregado = false;
  form?.reset();
  form
    ?.querySelectorAll("[aria-invalid]")
    .forEach((controle) => controle.removeAttribute("aria-invalid"));
  if (dialogo) dialogo.querySelector("button[type=submit]").disabled = false;
  for (const seletor of [
    "[data-endereco-gravacao-erro]",
    "[data-endereco-sucesso]",
    "[data-endereco-salvando]",
    "[data-enderecos-processando]",
    "[data-enderecos-mensagem]",
    "[data-enderecos-gravacao-erro]",
  ])
    aviso(seletor);
  bloquear();
}
/** @returns {void} Impede restauração de dados pessoais pelo histórico. */
function limpar() {
  ++versao;
  cancelarCep();
  fecharExclusao();
  limparCampos();
  if (lista) ocultarLista();
}
window.addEventListener("pagehide", limpar);
