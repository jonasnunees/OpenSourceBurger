/** @module server/acoes-conta
 * Perfil, sessão, senha e endereços.
 */
import { falhar } from "./http-auth.js";
import { exigirSessao } from "./sessao.js";
import { excluirConta } from "./exclusao-conta.js";
import { operarEnderecos } from "./enderecos.js";
import { validarEndereco, idEnderecoValido } from "../src/scripts/regras-enderecos.js";
import { validarPerfil } from "../src/scripts/regras-perfil.js";
import { validarLogin, destinoSeguro } from "../src/scripts/regras-sessao.js";
import { limparRascunho } from "./cookies-cadastro.js";
import { sessaoVigente, limparCookieSessao } from "./neon-auth.js";
import { validarSenha, normalizarEmail, emailValido } from "../src/scripts/regras-cadastro.js";
/** Reautentica o titular sem propagar a sessão temporária.
 * @param {object} contexto Dados validados pelo transporte e serviços da requisição.
 * @returns {Promise<object>}
 * @throws {Error}
 */
export async function tratarExcluirConta({
  corpo,
  config,
  ip,
  executar,
  consumir,
  dependencias,
  provedor,
  cookiesResposta,
}) {
  const usuario = await exigirSessao(executar);
  await consumir("exclusao-ip", ip, { limite: 10, segundos: 900 });
  await consumir("exclusao-usuario", usuario.id, { limite: 5, segundos: 900 });
  if (
    Object.keys(corpo).some((chave) => !["senha", "confirmacao"].includes(chave)) ||
    corpo.confirmacao !== true ||
    typeof corpo.senha !== "string" ||
    !corpo.senha.length ||
    corpo.senha.length > 128
  ) {
    falhar(400, "Informe sua senha atual e confirme que deseja excluir a conta.");
  }
  // Login no provedor com o e-mail da sessão: não interpretamos hashes nem
  // criamos uma segunda fonte de senhas. O cookie novo fica só no servidor.
  const autenticacao = await provedor(config, "", "sign-in/email", {
    email: usuario.email,
    password: corpo.senha,
    rememberMe: false,
  });
  if (!autenticacao.ok) {
    if (autenticacao.status === 429)
      falhar(429, "Muitas tentativas. Aguarde antes de tentar novamente.");
    if (autenticacao.status >= 500)
      falhar(503, "Não foi possível conferir sua senha. Tente novamente mais tarde.");
    falhar(401, "Senha incorreta. Confira sua senha atual e tente novamente.");
  }
  const credencial = autenticacao.cookies.map((linha) => linha.split(";")[0]).join("; ");
  if (!credencial) falhar(503, "Não foi possível confirmar sua senha. Tente novamente.");
  try {
    const conferida = await provedor(config, credencial, "get-session");
    const identidade = conferida.ok ? sessaoVigente(conferida.corpo) : null;
    if (!identidade?.confirmado || identidade.id !== usuario.id)
      falhar(503, "Não foi possível confirmar a identidade da conta. Tente novamente.");
    // Apenas a resposta real do banco confirma a exclusão. Uma falha ou
    // timeout nunca é convertido em sucesso e não apaga cookies do cliente.
    await (dependencias.excluirConta ?? excluirConta)(usuario);
  } finally {
    // Se a exclusão foi recusada, não deixar a sessão temporária criada
    // pela conferência de senha aberta. Nunca encaminhar seu cookie.
    try {
      await provedor(config, credencial, "sign-out", {});
    } catch {
      /* Não altera o resultado confirmado do banco. */
    }
  }
  cookiesResposta.length = 0;
  cookiesResposta.push(limparCookieSessao(config), limparRascunho(config));
  return { etapa: "conta-excluida" };
}
/** Solicita a recuperação ou valida a redefinição no provedor.
 * @param {object} contexto Dados validados pelo transporte e serviços da requisição.
 * @returns {Promise<object>}
 * @throws {Error}
 */
export async function tratarRecuperarSenha({
  acao,
  corpo,
  config,
  ip,
  consumir,
  dependencias,
  provedor,
  limitar,
  cookiesResposta,
}) {
  if (process.env.AUTH_PASSWORD_RESET_ENABLED !== "true" && !dependencias.recuperacaoHabilitada)
    falhar(503, "A recuperação de senha ainda não está disponível neste ambiente.");
  await consumir("senha-ip", ip, { limite: 15, segundos: 900 });
  if (acao === "recuperar-senha") {
    const email = normalizarEmail(corpo.email);
    if (!emailValido(email))
      falhar(400, "Informe um e-mail válido.", { email: "Informe um e-mail válido." });
    // Limite por e-mail tem sempre resposta neutra, inclusive para contas inexistentes.
    if (await limitar(config, "recuperacao-email", email, 3, 3600)) {
      const resultado = await provedor(config, "", "request-password-reset", {
        email,
        redirectTo: new URL("/pages/redefinir-senha.html", config.origem).href,
      });
      if (!resultado.ok && (resultado.status >= 500 || resultado.status === 429))
        falhar(
          resultado.status === 429 ? 429 : 503,
          "Não foi possível solicitar a recuperação agora. Tente mais tarde.",
        );
      if (
        (!resultado.ok && !["USER_NOT_FOUND", "EMAIL_NOT_FOUND"].includes(resultado.corpo?.code)) ||
        (resultado.ok && resultado.corpo?.status !== true)
      )
        falhar(503, "Não foi possível solicitar a recuperação agora.");
    }
    return { etapa: "recuperacao-solicitada" };
  }
  const erro = validarSenha(corpo.senha, corpo.confirmacaoSenha);
  if (erro) falhar(400, erro, { senha: erro });
  if (typeof corpo.token !== "string" || !/^[A-Za-z0-9_-]{1,512}$/.test(corpo.token))
    falhar(400, "Link inválido, expirado ou já utilizado.", { token: "invalido" });
  const resultado = await provedor(config, "", "reset-password", {
    token: corpo.token,
    newPassword: corpo.senha,
  });
  if (!resultado.ok) {
    if (resultado.status === 429) falhar(429, "Muitas tentativas. Aguarde e tente novamente.");
    if (resultado.status >= 500)
      falhar(
        503,
        "Não foi possível confirmar a alteração. Tente novamente ou solicite outro link.",
      );
    falhar(400, "Link inválido, expirado ou já utilizado. Solicite outro link.", {
      token: "invalido",
    });
  }
  if (resultado.corpo?.status !== true)
    falhar(503, "Não foi possível confirmar a alteração. Solicite outro link se necessário.");
  cookiesResposta.push(limparCookieSessao(config), limparRascunho(config));
  return { etapa: "senha-alterada" };
}
/** Valida alterações e restringe a consulta ao titular.
 * @param {object} contexto Dados validados pelo transporte e serviços da requisição.
 * @returns {Promise<object>}
 * @throws {Error}
 */
export async function tratarEnderecos({ acao, corpo, executar, consumir, dependencias }) {
  const usuario = await exigirSessao(executar);
  await consumir("enderecos-usuario", usuario.id, { limite: 120, segundos: 900 });
  let entrada = corpo;
  if (
    acao === "excluir-endereco" &&
    (!idEnderecoValido(corpo.id) || Object.keys(corpo).some((k) => k !== "id"))
  )
    falhar(400, "Endereço inválido.");
  if (acao === "salvar-endereco") {
    const { dados, erros } = validarEndereco(corpo);
    if (Object.keys(erros).length) falhar(400, "Confira os campos do endereço.", erros);
    entrada = { id: corpo.id, dados, padrao: corpo.padrao };
  }
  const resultado = await (dependencias.operarEnderecos ?? operarEnderecos)(usuario, acao, entrada);
  return acao === "enderecos" ? { enderecos: resultado } : { etapa: "endereco-atualizado" };
}
/** Valida o perfil e confere a identidade devolvida pela gravação.
 * @param {object} contexto Dados validados pelo transporte e serviços da requisição.
 * @returns {Promise<object>}
 * @throws {Error}
 */
export async function tratarAtualizarConta({ corpo, executar, consumir, editarPerfil }) {
  const usuario = await exigirSessao(executar);
  const { dados, erros } = validarPerfil(corpo);
  if (Object.keys(erros).length) falhar(400, "Confira os campos indicados.", erros);
  await consumir("perfil-usuario", usuario.id, { limite: 30, segundos: 900 });
  const perfil = await editarPerfil(usuario, dados);
  if (!perfil || perfil.id !== usuario.id) falhar(404, "Perfil indisponível.");
  return { etapa: "perfil-salvo" };
}
/** Confere a sessão antes de expor dados do perfil.
 * @param {object} contexto Dados validados pelo transporte e serviços da requisição.
 * @returns {Promise<object>}
 * @throws {Error}
 */
export async function tratarSessao({ acao, executar, consultarPerfil }) {
  const usuario = await exigirSessao(executar);
  if (acao === "sessao") return { autenticado: true, expiraEm: usuario.expiraEm };
  const perfil = await consultarPerfil(usuario);
  if (!perfil || perfil.id !== usuario.id)
    falhar(
      404,
      "Perfil indisponível. Se o cadastro não foi concluído, retome a confirmação de e-mail.",
    );
  return {
    nome: perfil.nome,
    telefone: perfil.telefone,
    ofertas: perfil.ofertas === true,
    email: usuario.email,
  };
}
/** Confere a identidade retornada após o login.
 * @param {object} contexto Dados validados pelo transporte e serviços da requisição.
 * @returns {Promise<object>}
 * @throws {Error}
 */
export async function tratarEntrar({ corpo, ip, executar, consumir }) {
  const { email, erros } = validarLogin(corpo);
  if (Object.keys(erros).length) falhar(400, "Confira os campos indicados.", erros);
  await consumir("login-ip", ip, { limite: 30, segundos: 900 });
  await consumir("login-email", email, { limite: 10, segundos: 900 });
  // Não aceitar callbackURL, identidade ou rememberMe fornecidos pelo cliente.
  await executar("sign-in/email", { email, password: corpo.senha, rememberMe: false });
  const usuario = await exigirSessao(executar);
  if (normalizarEmail(usuario.email) !== email)
    falhar(503, "Não foi possível confirmar a entrada. Tente novamente.");
  return { autenticado: true, destino: destinoSeguro(corpo.destino), expiraEm: usuario.expiraEm };
}
/** Limpa o rascunho somente após a revogação confirmada.
 * @param {object} contexto Dados validados pelo transporte e serviços da requisição.
 * @returns {Promise<object>}
 * @throws {Error}
 */
export async function tratarSair({ config, executar, cookiesResposta }) {
  const resultado = await executar("sign-out", {});
  if (resultado?.success !== true)
    falhar(503, "Não foi possível confirmar a saída. Tente novamente.");
  cookiesResposta.push(limparRascunho(config), limparCookieSessao(config));
  return { etapa: "saiu" };
}
