/** @file Cadastro e confirmação de e-mail por etapas. */
import { limparSenha } from "../components/campo-senha.js";
import { solicitarAuth } from "./sessao.js";
import { atualizarFormulario, anunciar } from "./formulario-autenticacao.js";
import { configurarCodigo, configurarEtapas, configurarConfirmacao } from "./etapas-cadastro.js";
import { mountNavigation } from "../components/navegacao.js";
import { validarCadastro, validarSenha, destinoAposCadastro } from "./regras-cadastro.js";

mountNavigation(document.querySelector("[data-navigation]"));

const formulario = document.querySelector(".cadastro-formulario");
const confirmacao = formulario.id === "formulario-confirmacao";

const aviso = document.querySelector(confirmacao ? "#aviso-confirmacao" : "#aviso-cadastro");
const erro = document.querySelector(confirmacao ? "#erro-confirmacao" : "#erro-cadastro");
const reenviar = document.querySelector("#reenviar-codigo");
const concluir = document.querySelector("#concluir-cadastro");
const sair = document.querySelector("#sair-cadastro");
const tentar = document.querySelector("#tentar-cadastro");
const completarPerfil = document.querySelector("#completar-perfil");
let emailPerfil = "";
let ocupado = false;
let pronto = false;
let geracao = 0;
let preparado = "";
let reenvioApos = 0;
let temporizador;

const navegacao = configurarEtapas(formulario, limparErros);
const { etapas, mostrarEtapa, conferirEtapa, atualizarRequisitos } = navegacao;
if (confirmacao) configurarCodigo(formulario, limparErros);
const destino = destinoAposCadastro(new URLSearchParams(location.search).get("destino"));
const continuar = document.querySelector("#continuar-cadastro");
const telaConfirmacao = confirmacao
  ? configurarConfirmacao(formulario, completarPerfil, continuar)
  : null;
const INTERVALO_REENVIO_MS = 60000;

// Consultar antes de avançar também pelo Enter. Falha nunca libera a etapa.
/**
 * Confere os dados antes de avançar.
 * @returns {Promise<void>} Validação concluída.
 */
async function avancarEtapa() {
  if (!pronto || ocupado || navegacao.indice >= etapas.length - 1 || !conferirEtapa()) return;
  if (navegacao.indice !== 0) {
    mostrarEtapa(navegacao.indice + 1);
    return;
  }
  const dados = dadosCadastro();
  const { email } = dados;
  // Só os dados de contato pertencem ao primeiro passo. O aceite vem no terceiro.
  const { erros } = validarCadastro(dados);
  delete erros.aceiteTermos;
  if (Object.keys(erros).length) {
    mostrarErro({ message: Object.values(erros)[0], campos: erros });
    return;
  }
  await executar(async (vigente) => {
    const resultado = await solicitarAuth("verificar-email", { email });
    if (!vigente() || formulario.elements.email.value !== email || navegacao.indice !== 0) return;
    if (resultado.etapa !== "email-disponivel")
      throw new Error("Não foi possível verificar o e-mail. Tente novamente.");
    mostrarEtapa(1);
  }, false);
}
document.querySelector("#avancar-etapa")?.addEventListener("click", () => void avancarEtapa());
document.querySelector("#voltar-etapa")?.addEventListener("click", () => {
  if (pronto && !ocupado && navegacao.indice > 0) {
    limparErros();
    mostrarEtapa(navegacao.indice - 1);
  }
});
/**
 * Sincroniza controles com a operação em curso.
 * @returns {void} Atualiza a interface.
 */
function atualizarBloqueio() {
  atualizarFormulario(formulario, ocupado, pronto);
  if (reenviar) reenviar.disabled = !pronto || ocupado || Date.now() < reenvioApos;
  if (concluir) concluir.disabled = !pronto || ocupado;
  if (sair) sair.disabled = !pronto || ocupado;
  tentar.disabled = ocupado;
  if (completarPerfil) atualizarFormulario(completarPerfil, ocupado, pronto);
  continuar?.setAttribute("aria-disabled", String(ocupado || !pronto));
}

/**
 * Remove mensagens de validação anteriores.
 * @returns {void} Atualiza a interface.
 */
function limparErros() {
  erro.hidden = true;
  erro.textContent = "";
  for (const campo of document.querySelectorAll(".cadastro-formulario input")) {
    campo.removeAttribute("aria-invalid");
    campo.setCustomValidity("");
  }
}

/**
 * Apresenta a falha da operação.
 * @param {Error} falha Erro recebido.
 * @returns {void} Atualiza a interface.
 */
function mostrarErro(falha) {
  const ativo = completarPerfil && !completarPerfil.hidden ? completarPerfil : formulario;
  for (const [nome, mensagem] of Object.entries(falha.campos || {})) {
    const chave = ativo === completarPerfil && nome === "aceiteTermos" ? "termos" : nome;
    const campo =
      nome === "codigo"
        ? ativo.querySelector("[data-digito-codigo]")
        : ativo.elements.namedItem(chave);
    if (campo instanceof HTMLInputElement) {
      campo.setAttribute("aria-invalid", "true");
      campo.setCustomValidity(mensagem);
    }
  }
  if (etapas.length) {
    const invalido = formulario.querySelector('[aria-invalid="true"]');
    const indice = etapas.findIndex((etapa) => etapa.contains(invalido));
    if (indice >= 0) mostrarEtapa(indice, false);
  }
  anunciar(erro, falha.message || "Não foi possível conferir o resultado. Tente novamente.");
}

/**
 * Coleta os dados do formulário.
 * @param {HTMLFormElement} [origem] Cadastro inicial ou perfil confirmado.
 * @returns {Object} Campos do cadastro.
 */
function dadosCadastro(origem = formulario) {
  const campos = origem.elements;
  return {
    nome: campos.nome.value,
    email: origem === completarPerfil ? emailPerfil : campos.email.value,
    telefone: campos.telefone.value,
    aceiteTermos: (campos.aceiteTermos ?? campos.termos).checked,
    ofertas: campos.ofertas.checked,
    destino,
  };
}

/**
 * Limpa credenciais temporárias.
 * @returns {void} Atualiza a interface.
 */
function limparSegredos() {
  if (confirmacao) {
    formulario.elements.codigo.value = "";
    for (const campo of formulario.querySelectorAll("[data-digito-codigo]")) campo.value = "";
    return;
  }
  limparSenha(formulario.elements.senha);
  limparSenha(formulario.elements.confirmacaoSenha);
  atualizarRequisitos();
}

// O resultado só aparece depois de o backend conferir o serviço e salvar o perfil.
/**
 * Apresenta a próxima ação após a resposta.
 * @param {Object} resultado Resposta da API.
 * @returns {void} Atualiza a interface.
 * @throws {Error} Se a resposta não identificar o resultado do cadastro.
 */
function mostrarResultado(resultado) {
  const pendente = resultado.etapa === "perfil-pendente";
  if (pendente && !resultado.email)
    throw new Error("Não foi possível identificar a conta confirmada.");
  if (!pendente && !["concluido", "email-confirmado"].includes(resultado.etapa))
    throw new Error("O servidor não confirmou a conclusão. Tente novamente.");
  emailPerfil = pendente ? resultado.email : "";
  concluir.hidden = true;
  aviso.hidden = true;
  tentar.hidden = true;
  telaConfirmacao.exibir(emailPerfil, destinoAposCadastro(resultado.destino || destino));
}

/**
 * Coordena bloqueio e tratamento do resultado.
 * @param {Function} operacao Ação assíncrona.
 * @param {boolean} [apagarSegredos] Limpa campos sensíveis.
 * @returns {Promise<void>} Operação tratada.
 */
async function executar(operacao, apagarSegredos = true) {
  if (ocupado || !pronto) return;
  ocupado = true;
  const atual = geracao;
  limparErros();
  atualizarBloqueio();
  try {
    await operacao(() => atual === geracao);
  } catch (falha) {
    if (atual === geracao) mostrarErro(falha);
  } finally {
    if (atual === geracao) {
      if (apagarSegredos) limparSegredos();
      ocupado = false;
      atualizarBloqueio();
    }
  }
}

// Instala o bloqueio de envio antes de habilitar os campos. A validação nativa
// mostra erros por campo; as mesmas regras voltam a ser verificadas no servidor.
formulario.addEventListener("submit", (evento) => {
  evento.preventDefault();
  if (ocupado || !pronto || formulario.hidden) return;
  limparErros();
  if (etapas.length && navegacao.indice < etapas.length - 1) {
    void avancarEtapa();
    return;
  }
  if (etapas.length) {
    const invalido = [...formulario.querySelectorAll("input")].find(
      (campo) => !campo.checkValidity(),
    );
    if (invalido) {
      mostrarEtapa(etapas.findIndex((etapa) => etapa.contains(invalido)));
      invalido.reportValidity();
      return;
    }
  } else if (!formulario.reportValidity()) return;
  if (confirmacao) {
    const dados = {
      email: formulario.elements.email.value,
      codigo: formulario.elements.codigo.value.trim(),
    };
    void executar(async (vigente) => {
      const resultado = await solicitarAuth("confirmar", dados);
      if (vigente()) mostrarResultado(resultado);
    });
    return;
  }
  enviarCadastro();
});

/**
 * Revalida as três etapas antes de preparar o rascunho sem senha.
 * @returns {void}
 */
function enviarCadastro() {
  const dados = dadosCadastro();
  const validacao = validarCadastro(dados);
  const senha = formulario.elements.senha.value;
  const confirmacaoSenha = formulario.elements.confirmacaoSenha.value;
  const erroSenha = validarSenha(senha, confirmacaoSenha);
  if (erroSenha) validacao.erros.senha = erroSenha;
  if (Object.keys(validacao.erros).length) {
    mostrarErro({ message: Object.values(validacao.erros)[0], campos: validacao.erros });
    return;
  }
  void executar(async (vigente) => {
    const assinatura = JSON.stringify(dados);
    if (preparado !== assinatura) {
      const resultado = await solicitarAuth("preparar", dados);
      if (!vigente()) return;
      if (resultado.etapa !== "preparado") throw new Error("Não foi possível preparar o cadastro.");
      preparado = assinatura;
    }
    if (!vigente()) return;
    let resultado;
    try {
      resultado = await solicitarAuth("cadastro", { senha, confirmacaoSenha });
    } catch (falha) {
      if (falha.status && falha.status < 500) throw falha;
      throw new Error(
        "Não foi possível confirmar a criação da conta. Confira seu e-mail antes de repetir.",
      );
    }
    if (resultado.etapa !== "confirmar" || resultado.contaCriada !== true)
      throw new Error(
        "O serviço não confirmou a criação da conta. Confira seu e-mail antes de repetir.",
      );
    if (vigente())
      location.assign(`confirmar-email.html?destino=${encodeURIComponent(dados.destino)}`);
  });
}

formulario.addEventListener("input", limparErros);
/**
 * Recalcula o prazo ao voltar pelo histórico, sem repetir o envio.
 * @returns {void}
 */
function agendarReenvio() {
  clearTimeout(temporizador);
  const restante = reenvioApos - Date.now();
  if (restante > 0) temporizador = setTimeout(agendarReenvio, restante);
  atualizarBloqueio();
}

reenviar?.addEventListener("click", () => {
  if (Date.now() < reenvioApos) return;
  const email = formulario.elements.email.value;
  if (!formulario.elements.email.reportValidity()) return;
  void executar(async (vigente) => {
    const resultado = await solicitarAuth("reenviar", { email });
    if (resultado.etapa !== "codigo-solicitado")
      throw new Error("O serviço não confirmou a solicitação do código.");
    if (!vigente()) return;
    anunciar(aviso, resultado.mensagem);
    reenvioApos = Date.now() + INTERVALO_REENVIO_MS;
    agendarReenvio();
  });
});

concluir?.addEventListener(
  "click",
  () =>
    void executar(async (vigente) => {
      const resultado = await solicitarAuth("concluir", {});
      if (vigente()) mostrarResultado(resultado);
    }),
);
/**
 * A confirmação pode abrir uma sessão. Só segue para o login após a saída confirmada.
 * @param {string} url Login com destino previamente validado.
 * @param {string} mensagem Falha específica da ação solicitada.
 * @param {boolean} [substituir] Evita voltar ao rascunho descartado.
 * @returns {Promise<void>} Encerramento tratado.
 */
function sairParaLogin(url, mensagem, substituir = false) {
  return executar(async (vigente) => {
    const resultado = await solicitarAuth("sair", {});
    if (!vigente()) return;
    if (resultado.etapa !== "saiu") throw new Error(mensagem);
    if (substituir) location.replace(url);
    else location.assign(url);
  });
}

sair?.addEventListener(
  "click",
  () => void sairParaLogin("login.html", "Não foi possível confirmar a saída.", true),
);

/**
 * Consulta o estado atual do cadastro.
 * @returns {Promise<void>} Consulta concluída.
 */
async function conferirEstado() {
  if (ocupado) return;
  const atual = ++geracao;
  pronto = false;
  ocupado = true;
  atualizarBloqueio();
  limparErros();
  aviso.textContent = "Conferindo a disponibilidade do cadastro…";
  try {
    const resultado = await solicitarAuth("estado");
    if (atual !== geracao) return;
    if (
      !["cadastro", "confirmar", "concluir", "email-confirmado", "perfil-pendente"].includes(
        resultado.etapa,
      )
    )
      throw new Error("Não foi possível conferir o cadastro.");
    pronto = true;
    tentar.hidden = true;
    if (confirmacao && ["email-confirmado", "perfil-pendente"].includes(resultado.etapa)) {
      mostrarResultado(resultado);
      return;
    }
    if (confirmacao) {
      formulario.elements.email.value = resultado.email || "";
      formulario.elements.email.readOnly = Boolean(resultado.email);
      concluir.hidden = resultado.etapa !== "concluir";
      formulario.hidden = resultado.etapa === "concluir";
      aviso.textContent =
        resultado.etapa === "concluir"
          ? "Seu e-mail está confirmado. Conclua a gravação do cadastro abaixo; não é necessário criar outra conta."
          : "Informe o código recebido por e-mail. Você também pode solicitar um novo código.";
    } else {
      aviso.textContent =
        "Preencha os dados e aceite os termos. Após a criação, confirme seu e-mail por código.";
    }
  } catch (falha) {
    if (atual !== geracao) return;
    pronto = false;
    aviso.textContent =
      "O cadastro está temporariamente indisponível. Nenhum novo envio foi realizado nesta consulta.";
    tentar.hidden = false;
    mostrarErro(falha);
  } finally {
    if (atual === geracao) {
      ocupado = false;
      atualizarBloqueio();
    }
  }
}

tentar.addEventListener("click", () => void conferirEstado());
window.addEventListener("pageshow", () => {
  agendarReenvio();
  void conferirEstado();
});
window.addEventListener("pagehide", () => {
  geracao++;
  pronto = false;
  ocupado = false;
  preparado = "";
  formulario.reset();
  aviso.hidden = false;
  emailPerfil = "";
  telaConfirmacao?.restaurar();
  mostrarEtapa(0, false);
  limparSegredos();
  limparErros();
  clearTimeout(temporizador);
  aviso.textContent = "Conferindo a disponibilidade do cadastro…";
  formulario.hidden = false;
  if (concluir) concluir.hidden = true;

  atualizarBloqueio();
});

// Recupera somente dados informados e consentimento explícito; não recria identidade.
completarPerfil?.addEventListener("submit", (evento) => {
  evento.preventDefault();
  if (ocupado || !pronto || completarPerfil.hidden || !completarPerfil.reportValidity()) return;
  const dados = dadosCadastro(completarPerfil);
  const { erros } = validarCadastro(dados);
  if (Object.keys(erros).length) {
    mostrarErro({ message: Object.values(erros)[0], campos: erros });
    return;
  }
  void executar(async (vigente) => {
    const resultado = await solicitarAuth("completar-perfil", dados);
    if (vigente()) mostrarResultado(resultado);
  }, false);
});
completarPerfil?.addEventListener("input", limparErros);
document
  .querySelector("#trocar-conta")
  ?.addEventListener(
    "click",
    () =>
      void sairParaLogin(
        `login.html?destino=${encodeURIComponent(destino)}`,
        "Não foi possível trocar de conta. Tente novamente.",
      ),
  );

continuar?.addEventListener("click", (evento) => {
  evento.preventDefault();
  void sairParaLogin(
    evento.currentTarget.href,
    "Não foi possível preparar o login. Tente novamente.",
  );
});
