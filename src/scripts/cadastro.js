/** @file Cadastro e confirmação de e-mail por etapas. */
import { MIN_SENHA } from "../config/limites-comerciais.js";
import "../components/campo-senha.js";
import { mountNavigation } from "../components/navegacao.js";
import { validarCadastro, validarSenha, destinoAposCadastro } from "./regras-cadastro.js";

mountNavigation(document.querySelector("[data-navigation]"));

const formulario = document.querySelector(".cadastro-formulario");
const confirmacao = formulario.id === "formulario-confirmacao";
const campos = formulario.querySelector("fieldset");
const aviso = document.querySelector(confirmacao ? "#aviso-confirmacao" : "#aviso-cadastro");
const erro = document.querySelector(confirmacao ? "#erro-confirmacao" : "#erro-cadastro");
const reenviar = document.querySelector("#reenviar-codigo");
const concluir = document.querySelector("#concluir-cadastro");
const sair = document.querySelector("#sair-cadastro");
const tentar = document.querySelector("#tentar-cadastro");
const completarPerfil = document.querySelector('#completar-perfil');
let emailPerfil = '';
let ocupado = false;
let pronto = false;
let geracao = 0;
let preparado = "";
let reenvioApos = 0;
let temporizador;

// Os seis campos formam um único código para a API. Colar e autofill
// distribuem os números; setas e Backspace permitem corrigir pelo teclado.
const digitosCodigo = [...formulario.querySelectorAll('[data-digito-codigo]')];
/**
 * Reúne os dígitos da confirmação.
 * @returns {void} Atualiza a interface.
 */
function sincronizarCodigo() {
  if (digitosCodigo.length) formulario.elements.codigo.value = digitosCodigo.map(campo => campo.value).join('');
}
/**
 * Distribui os dígitos a partir da posição selecionada.
 * @param {string} texto Código informado.
 * @param {number} inicio Posição inicial.
 * @returns {void} Atualiza a interface.
 */
function preencherCodigo(texto, inicio) {
  const numeros = texto.replace(/\D/g, '').slice(0, 6);
  if (!numeros) return;
  if (numeros.length === 6) inicio = 0;
  [...numeros].slice(0, 6 - inicio).forEach((numero, i) => { digitosCodigo[inicio + i].value = numero; });
  sincronizarCodigo();
  digitosCodigo[Math.min(inicio + numeros.length, 5)].focus();
}
digitosCodigo.forEach((campo, indice) => {
  campo.addEventListener('focus', () => campo.select());
  campo.addEventListener('input', () => {
    const valor = campo.value;
    campo.value = '';
    preencherCodigo(valor, indice);
    sincronizarCodigo();
  });
  campo.addEventListener('paste', evento => {
    evento.preventDefault();
    limparErros();
    preencherCodigo(evento.clipboardData.getData('text'), indice);
  });
  campo.addEventListener('keydown', evento => {
    if (evento.key === 'ArrowLeft' || evento.key === 'ArrowRight') {
      evento.preventDefault();
      digitosCodigo[Math.max(0, Math.min(5, indice + (evento.key === 'ArrowLeft' ? -1 : 1)))].focus();
    } else if (evento.key === 'Backspace' && !campo.value && indice > 0) {
      evento.preventDefault();
      digitosCodigo[indice - 1].value = '';
      digitosCodigo[indice - 1].focus();
      sincronizarCodigo();
      limparErros();
    }
  });
});


// Só o cadastro usa etapas; a confirmação de e-mail mantém seu fluxo próprio.
const etapas = [...formulario.querySelectorAll('[data-etapa]')];
let etapaAtual = 0;
/**
 * Exibe a etapa e ajusta o progresso.
 * @param {number} indice Posição da etapa.
 * @param {boolean} [focar] Move o foco.
 * @returns {void} Atualiza a interface.
 */
function mostrarEtapa(indice, focar = true) {
  if (!etapas.length) return;
  etapaAtual = indice;
  etapas.forEach((etapa, i) => { etapa.hidden = i !== indice; });
  const progresso = document.querySelector('#progresso-cadastro');
  progresso.value = indice + 1;
  progresso.textContent = `${indice + 1} de ${etapas.length}`;
  document.querySelector('#passo-cadastro').textContent = `Passo ${indice + 1} de ${etapas.length} — ${['Seus dados', 'Sua senha', 'Para concluir'][indice]}`;
  document.querySelector('#voltar-etapa').hidden = indice === 0;
  document.querySelector('#avancar-etapa').hidden = indice === etapas.length - 1;
  formulario.querySelector('[type="submit"]').hidden = indice !== etapas.length - 1;
  if (focar) etapas[indice].querySelector('h2').focus();
}
/**
 * Confere os campos visíveis.
 * @returns {boolean} Validade da etapa.
 */
function conferirEtapa() {
  limparErros();
  if (etapaAtual === 1) {
    formulario.elements.confirmacaoSenha.setCustomValidity(validarSenha(formulario.elements.senha.value, formulario.elements.confirmacaoSenha.value));
  }
  return [...etapas[etapaAtual].querySelectorAll('input')].every(campo => campo.reportValidity());
}
/**
 * Apresenta os requisitos da nova senha.
 * @returns {void} Atualiza a interface.
 */
function atualizarRequisitos() {
  if (!etapas.length) return;
  const senha = formulario.elements.senha.value;
  for (const [id, atendido, texto] of [
    ['requisito-tamanho', senha.length >= MIN_SENHA, `Pelo menos ${MIN_SENHA} caracteres`],
    ['requisito-maiuscula', /\p{Lu}/u.test(senha), 'Uma letra maiúscula'],
    ['requisito-minuscula', /\p{Ll}/u.test(senha), 'Uma letra minúscula'],
    ['requisito-numero', /[0-9]/.test(senha), 'Um número'],
    ['requisito-confirmacao', senha.length > 0 && senha === formulario.elements.confirmacaoSenha.value, 'As senhas devem coincidir'],
  ]) {
    const item = document.getElementById(id);
    item.textContent = `${atendido ? '✓' : '○'} ${texto}`;
    item.classList.toggle('concluido', atendido);
  }
}
// Consultar antes de avançar também pelo Enter. Falha nunca libera a etapa.
/**
 * Confere os dados antes de avançar.
 * @returns {Promise<void>} Validação concluída.
 */
async function avancarEtapa() {
  if (!pronto || ocupado || !conferirEtapa()) return;
  if (etapaAtual !== 0) { mostrarEtapa(etapaAtual + 1); return; }
  const email = formulario.elements.email.value;
  await executar(async (vigente) => {
    const resultado = await solicitar("verificar-email", { email });
    if (!vigente() || formulario.elements.email.value !== email || etapaAtual !== 0) return;
    if (resultado.etapa !== "email-disponivel") throw new Error("Não foi possível verificar o e-mail. Tente novamente.");
    mostrarEtapa(1);
  }, false);
}
document.querySelector('#avancar-etapa')?.addEventListener('click', () => void avancarEtapa());
document.querySelector('#voltar-etapa')?.addEventListener('click', () => {
  if (pronto && !ocupado) { limparErros(); mostrarEtapa(etapaAtual - 1); }
});
formulario.addEventListener('input', atualizarRequisitos);


// JSON com credenciais somente em cookies HttpOnly. Não há autenticação ou
// dados pessoais em localStorage/sessionStorage nem repetição automática de POST.
/**
 * Consulta a API de autenticação.
 * @param {string} acao Operação solicitada.
 * @param {Object} [dados] Corpo da requisição.
 * @returns {Promise<Object>} Resposta da API.
 * @throws {Error} Falha na solicitação.
 */
async function solicitar(acao, dados) {
  const resposta = await fetch(`/api/auth/${acao}`, {
    method: dados === undefined ? "GET" : "POST",
    credentials: "same-origin", cache: "no-store", redirect: "error",
    headers: dados === undefined ? {} : { "Content-Type": "application/json", "X-OSB-Request": "1" },
    ...(dados === undefined ? {} : { body: JSON.stringify(dados) }),
    signal: AbortSignal.timeout(20000),
  });
  const resultado = await resposta.json();
  if (!resposta.ok) {
    const falha = new Error(resultado.mensagem || "Não foi possível concluir a solicitação.");
    falha.campos = resultado.campos;
    throw falha;
  }
  return resultado;
}

/**
 * Sincroniza controles com a operação em curso.
 * @returns {void} Atualiza a interface.
 */
function atualizarBloqueio() {
  campos.disabled = !pronto || ocupado;
  formulario.setAttribute("aria-busy", String(ocupado));
  if (reenviar) reenviar.disabled = !pronto || ocupado || Date.now() < reenvioApos;
  if (concluir) concluir.disabled = !pronto || ocupado;
  if (sair) sair.disabled = !pronto || ocupado;
  tentar.disabled = ocupado;
  if (completarPerfil) completarPerfil.querySelector('fieldset').disabled = !pronto || ocupado;
}

/**
 * Remove mensagens de validação anteriores.
 * @returns {void} Atualiza a interface.
 */
function limparErros() {
  erro.hidden = true;
  erro.textContent = "";
  formulario.querySelectorAll('[aria-invalid="true"]').forEach((campo) => campo.removeAttribute("aria-invalid"));
  formulario.querySelectorAll("input").forEach((campo) => campo.setCustomValidity(""));
}

/**
 * Apresenta a falha da operação.
 * @param {Error} falha Erro recebido.
 * @returns {void} Atualiza a interface.
 */
function mostrarErro(falha) {
  erro.textContent = falha.message || "Não foi possível conferir o resultado. Verifique sua conexão e tente novamente. Se já enviou o cadastro, confira seu e-mail antes de repetir.";
  erro.hidden = false;
  for (const [nome, mensagem] of Object.entries(falha.campos || {})) {
    const campo = formulario.elements.namedItem(nome);
    if (campo instanceof HTMLInputElement) {
      campo.setAttribute("aria-invalid", "true");
      campo.setCustomValidity(mensagem);
    }
  }
  if (etapas.length) {
    const invalido = formulario.querySelector('[aria-invalid="true"]');
    const indice = etapas.findIndex(etapa => etapa.contains(invalido));
    if (indice >= 0) mostrarEtapa(indice, false);
  }
  erro.focus();
}

/**
 * Coleta os dados do formulário.
 * @returns {Object} Campos do cadastro.
 */
function dadosCadastro() {
  return {
    nome: formulario.elements.nome.value,
    email: formulario.elements.email.value,
    telefone: formulario.elements.telefone.value,
    aceiteTermos: formulario.elements.aceiteTermos.checked,
    ofertas: formulario.elements.ofertas.checked,
    destino: destinoAposCadastro(new URLSearchParams(location.search).get("destino")),
  };
}

/**
 * Limpa credenciais temporárias.
 * @returns {void} Atualiza a interface.
 */
function limparSegredos() {
  formulario.querySelectorAll('input[type="password"], input[autocomplete="new-password"], input[autocomplete="one-time-code"], input[data-digito-codigo]').forEach((campo) => {
    campo.value = "";
    if (campo.autocomplete === "new-password") campo.type = "password";
  });
  atualizarRequisitos();

}

// O resultado só aparece depois de o backend conferir o serviço e salvar o perfil.
/**
 * Apresenta a próxima ação após a resposta.
 * @param {Object} resultado Resposta da API.
 * @returns {void} Atualiza a interface.
 */
function mostrarResultado(resultado) {
  if (resultado.etapa === 'perfil-pendente') {
    emailPerfil = resultado.email;
    completarPerfil.elements.email.value = emailPerfil;
    formulario.hidden = true;
    concluir.hidden = true;
    completarPerfil.hidden = false;
    document.querySelector('#titulo-confirmacao').textContent = 'E-mail confirmado!';
    document.querySelector('#rotulo-confirmacao').textContent = 'Concluir cadastro';
    document.querySelector('#descricao-confirmacao').textContent = 'Seu e-mail já foi confirmado. Complete os dados abaixo para concluir sua conta.';
    aviso.hidden = true;
    return;
  }
  if (completarPerfil) completarPerfil.hidden = true;
  if (!["concluido", "email-confirmado"].includes(resultado.etapa)) throw new Error("O servidor não confirmou a conclusão. Tente novamente.");
  pronto = true;
  formulario.hidden = true;
  concluir.hidden = true;
  // A confirmação real substitui a introdução e todas as ações anteriores.
  document.querySelector('#titulo-confirmacao').textContent = 'E-mail confirmado!';
  document.querySelector('#descricao-confirmacao').textContent = 'Sua conta foi criada com sucesso. Faça login para começar a aproveitar nossos benefícios.';
  document.querySelector('#rotulo-confirmacao').textContent = 'Conta criada';
  document.querySelector('#icone-confirmacao').hidden = false;
  document.title = 'Open Source Burger | Conta criada';
  aviso.hidden = true;
  tentar.hidden = true;
  if (sair) sair.hidden = true;
  const continuar = document.querySelector('#continuar-cadastro');
  continuar.href = `login.html?destino=${encodeURIComponent(destinoAposCadastro(resultado.destino || new URLSearchParams(location.search).get('destino')))}`;
  continuar.hidden = false;
  document.querySelector('#titulo-confirmacao').focus();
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
    if (apagarSegredos) limparSegredos();
    if (atual === geracao) {
      ocupado = false;
      atualizarBloqueio();
    }
  }
}

// Instala o bloqueio de envio antes de habilitar os campos. A validação nativa
// mostra erros por campo; as mesmas regras voltam a ser verificadas no servidor.
formulario.addEventListener("submit", (evento) => {
  evento.preventDefault();
  if (ocupado || !pronto) return;
  limparErros();
  if (etapas.length && etapaAtual < etapas.length - 1) {
    void avancarEtapa();
    return;
  }
  if (etapas.length) {
    const invalido = [...formulario.querySelectorAll('input')].find(campo => !campo.checkValidity());
    if (invalido) {
      mostrarEtapa(etapas.findIndex(etapa => etapa.contains(invalido)));
      invalido.reportValidity();
      return;
    }
  } else if (!formulario.reportValidity()) return;
  if (confirmacao) {
    const dados = { email: formulario.elements.email.value, codigo: formulario.elements.codigo.value.trim() };
    void executar(async (vigente) => {
      const resultado = await solicitar("confirmar", dados);
      if (vigente()) mostrarResultado(resultado);
    });
    return;
  }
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
      const resultado = await solicitar("preparar", dados);
      if (resultado.etapa !== "preparado") throw new Error("Não foi possível preparar o cadastro.");
      preparado = assinatura;
    }
    if (!vigente()) return;
    const resultado = await solicitar("cadastro", { senha, confirmacaoSenha });
    if (resultado.etapa !== "confirmar" || resultado.contaCriada !== true) throw new Error("O serviço não confirmou a criação da conta. Confira seu e-mail antes de repetir.");
    if (vigente()) location.assign(`confirmar-email.html?destino=${encodeURIComponent(dados.destino)}`);
  });
});

formulario.addEventListener("input", limparErros);
// Cada olho controla somente seu campo, com estado e nome acessíveis.


reenviar?.addEventListener("click", () => {
  if (Date.now() < reenvioApos) return;
  const email = formulario.elements.email.value;
  if (!formulario.elements.email.reportValidity()) return;
  void executar(async (vigente) => {
    const resultado = await solicitar("reenviar", { email });
    if (resultado.etapa !== "codigo-solicitado") throw new Error("O serviço não confirmou a solicitação do código.");
    if (!vigente()) return;
    aviso.textContent = resultado.mensagem;
    aviso.focus();
    reenvioApos = Date.now() + 60000;
    clearTimeout(temporizador);
    temporizador = setTimeout(atualizarBloqueio, 60000);
  });
});

concluir?.addEventListener("click", () => void executar(async (vigente) => {
  const resultado = await solicitar("concluir", {});
  if (vigente()) mostrarResultado(resultado);
}));
sair?.addEventListener("click", () => void executar(async (vigente) => {
  const resultado = await solicitar("sair", {});
  if (resultado.etapa !== "saiu") throw new Error("Não foi possível confirmar a saída.");
  if (vigente()) location.replace("login.html");
}));

/**
 * Consulta o estado atual do cadastro.
 * @returns {Promise<void>} Consulta concluída.
 */
async function conferirEstado() {
  const atual = ++geracao;
  pronto = false;
  ocupado = true;
  atualizarBloqueio();
  limparErros();
  aviso.textContent = "Conferindo a disponibilidade do cadastro…";
  try {
    const resultado = await solicitar("estado");
    if (atual !== geracao) return;
    if (!["cadastro", "confirmar", "concluir", "email-confirmado", "perfil-pendente"].includes(resultado.etapa)) throw new Error("Não foi possível conferir o cadastro.");
    pronto = true;
    tentar.hidden = true;
    if (confirmacao && ['email-confirmado', 'perfil-pendente'].includes(resultado.etapa)) { mostrarResultado(resultado); return; }
    if (confirmacao) {
      formulario.elements.email.value = resultado.email || "";
      formulario.elements.email.readOnly = Boolean(resultado.email);
      concluir.hidden = resultado.etapa !== "concluir";
      formulario.hidden = resultado.etapa === "concluir";
      aviso.textContent = resultado.etapa === "concluir" ? "Seu e-mail está confirmado. Conclua a gravação do cadastro abaixo; não é necessário criar outra conta." : "Informe o código recebido por e-mail. Você também pode solicitar um novo código.";
    } else {
      aviso.textContent = "Preencha os dados e aceite os termos. Após a criação, confirme seu e-mail por código.";
    }
  } catch (falha) {
    if (atual !== geracao) return;
    aviso.textContent = "O cadastro está temporariamente indisponível. Nenhum novo envio foi realizado nesta consulta.";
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
window.addEventListener("pageshow", () => void conferirEstado());
window.addEventListener("pagehide", () => {
  geracao++;
  pronto = false;
  ocupado = false;
  preparado = "";
  formulario.reset();
  mostrarEtapa(0, false);
  limparSegredos();
  limparErros();
  clearTimeout(temporizador);
  aviso.textContent = "Conferindo a disponibilidade do cadastro…";
  formulario.hidden = false;
  if (concluir) concluir.hidden = true;
  document.querySelector("#continuar-cadastro")?.setAttribute("hidden", "");
  atualizarBloqueio();
});

// Recupera somente dados informados e consentimento explícito; não recria identidade.
completarPerfil?.addEventListener('submit', evento => {
  evento.preventDefault();
  if (!completarPerfil.reportValidity()) return;
  void executar(async vigente => {
    completarPerfil.querySelector('fieldset').disabled = true;
    try {
      const resultado = await solicitar('completar-perfil', { nome: completarPerfil.elements.nome.value, email: emailPerfil, telefone: completarPerfil.elements.telefone.value, aceiteTermos: completarPerfil.elements.termos.checked, ofertas: completarPerfil.elements.ofertas.checked, destino: destinoAposCadastro(new URLSearchParams(location.search).get('destino')) });
      if (vigente()) mostrarResultado(resultado);
    } finally { completarPerfil.querySelector('fieldset').disabled = false; }
  }, false);
});
// A confirmação pode abrir uma sessão no provedor. Encerre-a antes do login solicitado.
document.querySelector('#trocar-conta')?.addEventListener('click', () => void executar(async vigente => {
  const resultado = await solicitar('sair', {});
  if (resultado.etapa !== 'saiu') throw new Error('Não foi possível trocar de conta. Tente novamente.');
  if (vigente()) location.assign(`login.html?destino=${encodeURIComponent(destinoAposCadastro(new URLSearchParams(location.search).get('destino')))}`);
}, false));

document.querySelector('#continuar-cadastro')?.addEventListener('click', evento => {
  evento.preventDefault();
  const destino = evento.currentTarget.href;
  void executar(async vigente => {
    const resultado = await solicitar('sair', {});
    if (resultado.etapa !== 'saiu') throw new Error('Não foi possível preparar o login. Tente novamente.');
    if (vigente()) location.assign(destino);
  });
});
