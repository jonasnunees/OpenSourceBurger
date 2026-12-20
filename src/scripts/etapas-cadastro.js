/** @file Navegação local do cadastro e edição do código de confirmação. */
import { MIN_SENHA } from "../config/limites-comerciais.js";
import { validarSenha } from "./regras-cadastro.js";

/**
 * @param {HTMLFormElement} formulario Formulário de confirmação.
 * @param {Function} limparErros Remove o aviso após correções pelo teclado.
 * @returns {void}
 */
export function configurarCodigo(formulario, limparErros) {
  // Os seis campos formam um único código para a API. Colar e autofill
  // distribuem os números; setas e Backspace permitem corrigir pelo teclado.
  const digitosCodigo = [...formulario.querySelectorAll("[data-digito-codigo]")];
  /**
   * Reúne os dígitos da confirmação.
   * @returns {void} Atualiza a interface.
   */
  function sincronizarCodigo() {
    formulario.elements.codigo.value = digitosCodigo.map((campo) => campo.value).join("");
  }
  /**
   * Distribui os dígitos a partir da posição selecionada.
   * @param {string} texto Código informado.
   * @param {number} inicio Posição inicial.
   * @returns {void} Atualiza a interface.
   */
  function preencherCodigo(texto, inicio) {
    const numeros = texto.replace(/\D/g, "").slice(0, 6);
    if (!numeros) return;
    if (numeros.length === 6) inicio = 0;
    [...numeros].slice(0, 6 - inicio).forEach((numero, i) => {
      digitosCodigo[inicio + i].value = numero;
    });
    sincronizarCodigo();
    digitosCodigo[Math.min(inicio + numeros.length, 5)].focus();
  }
  digitosCodigo.forEach((campo, indice) => {
    campo.addEventListener("focus", () => campo.select());
    campo.addEventListener("input", () => {
      const valor = campo.value;
      campo.value = "";
      preencherCodigo(valor, indice);
      sincronizarCodigo();
    });
    campo.addEventListener("paste", (evento) => {
      evento.preventDefault();
      limparErros();
      preencherCodigo(evento.clipboardData.getData("text"), indice);
    });
    campo.addEventListener("keydown", (evento) => {
      if (evento.key === "ArrowLeft" || evento.key === "ArrowRight") {
        evento.preventDefault();
        digitosCodigo[
          Math.max(0, Math.min(5, indice + (evento.key === "ArrowLeft" ? -1 : 1)))
        ].focus();
      } else if (evento.key === "Backspace" && !campo.value && indice > 0) {
        evento.preventDefault();
        digitosCodigo[indice - 1].value = "";
        digitosCodigo[indice - 1].focus();
        sincronizarCodigo();
        limparErros();
      }
    });
  });
}

/**
 * Dados → senha → consentimento. O controlador autoriza a passagem
 * após a consulta do e-mail e decide quando enviar o cadastro.
 * @param {HTMLFormElement} formulario Formulário de cadastro.
 * @param {Function} limparErros Limpa validações da etapa anterior.
 * @returns {Object} Operações locais e índice da etapa visível.
 */
export function configurarEtapas(formulario, limparErros) {
  // Só o cadastro usa etapas; a confirmação de e-mail mantém seu fluxo próprio.
  const etapas = [...formulario.querySelectorAll("[data-etapa]")];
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
    etapas.forEach((etapa, i) => {
      etapa.hidden = i !== indice;
    });
    const progresso = document.querySelector("#progresso-cadastro");
    progresso.value = indice + 1;
    progresso.textContent = `${indice + 1} de ${etapas.length}`;
    document.querySelector("#passo-cadastro").textContent =
      `Passo ${indice + 1} de ${etapas.length} — ${["Seus dados", "Sua senha", "Para concluir"][indice]}`;
    document.querySelector("#voltar-etapa").hidden = indice === 0;
    document.querySelector("#avancar-etapa").hidden = indice === etapas.length - 1;
    formulario.querySelector('[type="submit"]').hidden = indice !== etapas.length - 1;
    if (focar) etapas[indice].querySelector("h2").focus();
  }
  /**
   * Confere os campos visíveis.
   * @returns {boolean} Validade da etapa.
   */
  function conferirEtapa() {
    limparErros();
    if (etapaAtual === 1) {
      formulario.elements.confirmacaoSenha.setCustomValidity(
        validarSenha(formulario.elements.senha.value, formulario.elements.confirmacaoSenha.value),
      );
    }
    return [...etapas[etapaAtual].querySelectorAll("input")].every((campo) =>
      campo.reportValidity(),
    );
  }
  /**
   * Apresenta os requisitos da nova senha.
   * @returns {void} Atualiza a interface.
   */
  function atualizarRequisitos() {
    if (!etapas.length) return;
    const senha = formulario.elements.senha.value;
    for (const [id, atendido, texto] of [
      ["requisito-tamanho", senha.length >= MIN_SENHA, `Pelo menos ${MIN_SENHA} caracteres`],
      ["requisito-maiuscula", /\p{Lu}/u.test(senha), "Uma letra maiúscula"],
      ["requisito-minuscula", /\p{Ll}/u.test(senha), "Uma letra minúscula"],
      ["requisito-numero", /[0-9]/.test(senha), "Um número"],
      [
        "requisito-confirmacao",
        senha.length > 0 && senha === formulario.elements.confirmacaoSenha.value,
        "As senhas devem coincidir",
      ],
    ]) {
      const item = document.getElementById(id);
      item.textContent = `${atendido ? "✓" : "○"} ${texto}`;
      item.classList.toggle("concluido", atendido);
    }
  }

  formulario.addEventListener("input", atualizarRequisitos);
  return {
    etapas,
    mostrarEtapa,
    conferirEtapa,
    atualizarRequisitos,
    /** @returns {number} Índice atual. */
    get indice() {
      return etapaAtual;
    },
  };
}

/**
 * Mantém a introdução original para a revalidação ao voltar pelo histórico.
 * @param {HTMLFormElement} formulario Confirmação por código.
 * @param {HTMLFormElement} perfil Dados complementares da conta confirmada.
 * @param {HTMLAnchorElement} continuar Acesso ao login após a conclusão.
 * @returns {Object} Transições da tela de confirmação.
 */
export function configurarConfirmacao(formulario, perfil, continuar) {
  const titulo = document.querySelector("#titulo-confirmacao");
  const rotulo = document.querySelector("#rotulo-confirmacao");
  const descricao = document.querySelector("#descricao-confirmacao");
  const icone = document.querySelector("#icone-confirmacao");
  const tituloPagina = document.title;
  const originais = [titulo, rotulo, descricao].map((elemento) => [elemento, elemento.textContent]);

  /**
   * @param {string} emailPerfil E-mail confirmado se ainda for preciso completar o perfil.
   * @param {string} destino Retorno interno já validado.
   * @returns {void}
   */
  function exibir(emailPerfil, destino) {
    const pendente = Boolean(emailPerfil);
    formulario.hidden = true;
    perfil.hidden = !pendente;
    continuar.hidden = pendente;
    icone.hidden = pendente;
    titulo.textContent = "E-mail confirmado!";
    if (pendente) {
      perfil.elements.email.value = emailPerfil;
      rotulo.textContent = "Concluir cadastro";
      descricao.textContent =
        "Seu e-mail já foi confirmado. Complete os dados abaixo para concluir sua conta.";
    } else {
      perfil.reset();
      rotulo.textContent = "Conta criada";
      descricao.textContent =
        "Sua conta foi criada com sucesso. Faça login para começar a aproveitar nossos benefícios.";
      document.title = "Open Source Burger | Conta criada";
      continuar.href = `login.html?destino=${encodeURIComponent(destino)}`;
    }
    titulo.focus();
  }

  /**
   * Descarta dados e consentimento antes de consultar uma nova sessão.
   * @returns {void}
   */
  function restaurar() {
    perfil.reset();
    perfil.hidden = true;
    document.title = tituloPagina;
    for (const [elemento, texto] of originais) elemento.textContent = texto;
    icone.hidden = true;
    continuar.hidden = true;
    continuar.href = "login.html";
  }
  return { exibir, restaurar };
}
