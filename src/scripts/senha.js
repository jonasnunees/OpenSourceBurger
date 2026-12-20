/** @file Recuperação por e-mail e redefinição com token de uso único. */
import { solicitarAuth } from "./sessao.js";
import { atualizarFormulario, anunciar } from "./formulario-autenticacao.js";
import "../components/campo-senha.js";
// Retira o segredo da URL antes de montar componentes ou iniciar consultas.
import { mountNavigation } from "../components/navegacao.js";
import { validarSenha, normalizarEmail, emailValido } from "./regras-cadastro.js";
/**
 * Aceita apenas um candidato. A validade real depende do servidor.
 * @returns {string} Token em memória ou vazio.
 */
function lerToken() {
  const parametros = new URLSearchParams(location.search);
  const tokens = parametros.getAll("token");
  return !parametros.has("error") && tokens.length === 1 && /^[A-Za-z0-9_-]{1,512}$/.test(tokens[0])
    ? tokens[0]
    : "";
}
let token = lerToken();
if (location.search || location.hash) history.replaceState(null, "", location.pathname);
mountNavigation(document.querySelector("[data-navigation]"));
const recuperar = document.querySelector("#aviso-recuperacao")?.closest("form");
const secao = document.querySelector("[data-link-valido]");
const invalido = document.querySelector("[data-link-invalido]");
const formulario = recuperar || secao?.querySelector("form");
let ocupado = false;
let geracao = 0;
const falha = formulario.querySelector("[data-senha-erro]");
const espera = formulario.querySelector("[data-senha-processando]");
const sucesso = formulario.querySelector("[data-recuperacao-concluida]");
const final = document.querySelector("[data-senha-concluida]");

/**
 * Impede a reutilização após expiração, uso ou navegação.
 * @param {boolean} [focar] Anuncia a recusa recebida durante o envio.
 * @returns {void}
 */
function mostrarInvalido(focar = false) {
  token = "";
  formulario.reset();
  final.hidden = true;
  secao.hidden = true;
  invalido.hidden = false;
  atualizarFormulario(formulario, false, false);
  if (focar) invalido.querySelector("h2").focus();
}

formulario.addEventListener("input", () => {
  falha.hidden = true;
});
if (recuperar) {
  document.querySelector("#aviso-recuperacao").textContent =
    "Informe seu e-mail. A resposta preserva a privacidade das contas.";
  // Ao corrigir o endereço, retirar o resultado anterior para não associá-lo
  // ao novo texto. O próximo envio terá sua própria confirmação.
  recuperar.elements.email.addEventListener("input", () => {
    sucesso.hidden = true;
    sucesso.textContent = "";
  });
  atualizarFormulario(formulario, false);
} else if (secao) {
  // A presença do token permite preencher o formulário, mas não prova validade.
  // A operação oficial de redefinição confere validade, expiração e uso único.
  const candidato = Boolean(token);
  secao.hidden = !candidato;
  invalido.hidden = candidato;
  atualizarFormulario(formulario, false, candidato);
  document.querySelector("#aviso-redefinicao").textContent =
    "O serviço verificará o link ao salvar a nova senha.";
}

/**
 * @returns {Object|undefined} Dados da operação quando válidos.
 */
function validarEntrada() {
  if (recuperar) {
    const email = normalizarEmail(formulario.elements.email.value);
    if (!emailValido(email)) {
      anunciar(falha, "Informe um e-mail válido.");
      return;
    }
    return { email };
  } else {
    const senha = document.querySelector("#nova-senha").value;
    const confirmacaoSenha = document.querySelector("#confirmar-senha").value;
    const erro = validarSenha(senha, confirmacaoSenha);
    if (erro) {
      anunciar(falha, erro);
      return;
    }
    return { senha, confirmacaoSenha, token };
  }
}

formulario.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  if (ocupado || (!recuperar && !token)) return;
  falha.hidden = true;
  if (sucesso) sucesso.hidden = true;
  const dados = validarEntrada();
  if (!dados) return;
  ocupado = true;
  const atual = geracao;
  atualizarFormulario(formulario, true);
  espera.hidden = false;
  try {
    const resultado = await solicitarAuth(recuperar ? "recuperar-senha" : "redefinir-senha", dados);
    if (geracao !== atual) return;
    const esperado = recuperar ? "recuperacao-solicitada" : "senha-alterada";
    if (resultado.etapa !== esperado) throw new Error("O serviço não confirmou a solicitação.");
    if (recuperar) {
      // Mostrar exatamente o endereço normalizado enviado, como texto simples.
      // Manter o campo preenchido facilita perceber e corrigir uma letra errada.
      formulario.elements.email.value = dados.email;
      anunciar(
        sucesso,
        `Solicitação recebida para ${dados.email}. Confira se digitou corretamente. Se houver uma conta com esse endereço, você receberá o link para redefinir a senha. Confira também o spam.`,
      );
    } else {
      formulario.reset();
      token = "";
      secao.hidden = true;
      final.hidden = false;
      final.querySelector("h2").focus();
      // Somente um aviso sem dados pessoais; outras abas consultam a sessão real.
      try {
        const canal =
          typeof BroadcastChannel === "function" ? new BroadcastChannel("osb-sessao") : null;
        canal?.postMessage("revalidar");
        canal?.close();
      } catch {
        /* As outras abas também revalidam por foco e prazo. */
      }
    }
  } catch (erro) {
    if (geracao !== atual) return;
    if (!recuperar && erro.campos?.token) {
      mostrarInvalido(true);
      return;
    }
    anunciar(
      falha,
      erro.status && erro.status < 500
        ? erro.message
        : "Não foi possível confirmar a solicitação. Confira seu e-mail ou tente novamente. Para redefinição, solicite outro link se necessário.",
    );
  } finally {
    if (geracao === atual) {
      ocupado = false;
      espera.hidden = true;
      atualizarFormulario(formulario, false, Boolean(recuperar || token));
    }
  }
});

// O token fica apenas na memória desta página e é descartado ao navegar.
window.addEventListener("pagehide", () => {
  geracao++;
  token = "";
  ocupado = false;
  espera.hidden = true;
  falha.hidden = true;
  if (recuperar) {
    recuperar.reset();
    sucesso.hidden = true;
    sucesso.textContent = "";
    atualizarFormulario(recuperar, false);
  } else {
    mostrarInvalido();
  }
});
