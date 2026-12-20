/** @module server/acoes-cadastro
 * Cadastro, confirmação de e-mail e conclusão de perfil.
 */
import { falhar } from "./http-auth.js";
import { exigirSessao } from "./sessao.js";
import { randomUUID } from "node:crypto";
import { gravarRascunho, limparRascunho } from "./cookies-cadastro.js";
import { emailCadastrado } from "./cadastro-banco.js";
import {
  validarCadastro,
  validarSenha,
  normalizarEmail,
  emailValido,
  destinoAposCadastro,
} from "../src/scripts/regras-cadastro.js";

/** Exige o aceite temporário antes de criar ou concluir a conta.
 * @param {?object} rascunho Dados temporários.
 * @returns {void}
 * @throws {ErroCadastro}
 */
const exigirRascunho = (rascunho) => {
  if (!rascunho)
    falhar(
      401,
      "Seu cadastro temporário expirou. Preencha os dados novamente para registrar seu aceite.",
    );
};
/** Identifica a etapa pelo perfil, pela sessão e pelo rascunho.
 * @param {object} contexto Dados validados pelo transporte e serviços da requisição.
 * @returns {Promise<object>}
 * @throws {Error}
 */
export async function tratarEstado({ consultarPerfil, rascunho, sessao }) {
  const usuario = await sessao();
  if (usuario?.confirmado && rascunho) return { etapa: "concluir", email: rascunho.email };
  if (usuario?.confirmado) {
    const perfil = await consultarPerfil(usuario);
    return {
      etapa: perfil?.id === usuario.id ? "email-confirmado" : "perfil-pendente",
      email: usuario.email,
    };
  }
  return {
    etapa: rascunho ? "confirmar" : "cadastro",
    email: rascunho?.email ?? "",
    sessaoPendente: Boolean(usuario && !usuario.confirmado),
  };
}
/** Conclui o perfil da sessão confirmada, mesmo sem rascunho.
 * @param {object} contexto Dados validados pelo transporte e serviços da requisição.
 * @returns {Promise<object>}
 * @throws {Error}
 */
export async function tratarCompletarPerfil({
  corpo,
  config,
  executar,
  consumir,
  salvarPerfil,
  cookiesResposta,
}) {
  const usuario = await exigirSessao(executar);
  // O e-mail exibido serve para detectar uma troca de sessão entre abas.
  // A identidade para gravar continua vindo exclusivamente da sessão.
  if (normalizarEmail(corpo.email) !== normalizarEmail(usuario.email))
    falhar(409, "A conta conectada mudou. Atualize a página antes de concluir.");
  const { dados, erros } = validarCadastro({ ...corpo, email: usuario.email });
  if (Object.keys(erros).length) falhar(400, "Confira os campos indicados.", erros);
  await consumir("completar-perfil-usuario", usuario.id, { limite: 10, segundos: 900 });
  await salvarPerfil(usuario, { ...dados, aceitoEm: new Date().toISOString() });
  cookiesResposta.push(limparRascunho(config));
  return { etapa: "concluido", destino: destinoAposCadastro(corpo.destino) };
}
/** Verifica disponibilidade após aplicar limites por origem e e-mail.
 * @param {object} contexto Dados validados pelo transporte e serviços da requisição.
 * @returns {Promise<object>}
 * @throws {Error}
 */
export async function tratarVerificarEmail({ corpo, ip, consumir, dependencias }) {
  const email = normalizarEmail(corpo.email);
  if (Object.keys(corpo).some((chave) => chave !== "email") || !emailValido(email))
    falhar(400, "Informe um e-mail válido.", { email: "Informe um e-mail válido." });
  await consumir("verificar-email-ip", ip, { limite: 30, segundos: 900 });
  await consumir("verificar-email-endereco", email, { limite: 10, segundos: 900 });
  if (await (dependencias.emailCadastrado ?? emailCadastrado)(email)) {
    const mensagem = "Este e-mail já possui uma conta. Entre ou recupere sua senha.";
    falhar(409, mensagem, { email: mensagem });
  }
  return { etapa: "email-disponivel" };
}
/** Registra o aceite temporário e gera a chave da tentativa.
 * @param {object} contexto Dados validados pelo transporte e serviços da requisição.
 * @returns {Promise<object>}
 * @throws {Error}
 */
export async function tratarPreparar({ corpo, config, ip, consumir, cookiesResposta }) {
  const { dados, erros } = validarCadastro(corpo);
  if (Object.keys(erros).length) falhar(400, "Confira os campos indicados.", erros);
  await consumir("preparar-ip", ip, { limite: 10, segundos: 900 });
  // A data do aceite e a chave contra envios duplicados são geradas pelo
  // servidor. O navegador não escolhe identidade, data ou identificador.
  const rascunho = {
    ...dados,
    nonce: randomUUID(),
    aceitoEm: new Date().toISOString(),
    destino: destinoAposCadastro(corpo.destino),
  };
  cookiesResposta.push(gravarRascunho(config, rascunho));
  return { etapa: "preparado" };
}
/** Vincula o rascunho à identidade criada pelo provedor.
 * @param {object} contexto Dados validados pelo transporte e serviços da requisição.
 * @returns {Promise<object>}
 * @throws {Error}
 */
export async function tratarCadastro({
  corpo,
  config,
  ip,
  executar,
  consumir,
  cookiesResposta,
  rascunho,
}) {
  exigirRascunho(rascunho);
  const erroSenha = validarSenha(corpo.senha, corpo.confirmacaoSenha);
  if (erroSenha) falhar(400, erroSenha, { senha: erroSenha });
  await consumir("cadastro-ip", ip, { limite: 10, segundos: 3600 });
  await consumir("cadastro-email", rascunho.email, { limite: 3, segundos: 3600 });
  await consumir("cadastro-unico", rascunho.nonce, { limite: 1, segundos: 86400, status: 409 });
  const resultado = await executar("sign-up/email", {
    name: rascunho.nome,
    email: rascunho.email,
    password: corpo.senha,
  });
  if (!resultado?.user?.id || normalizarEmail(resultado.user.email) !== rascunho.email)
    falhar(
      503,
      "Não foi possível confirmar o resultado do cadastro. Confira seu e-mail antes de tentar novamente.",
    );
  rascunho.id = resultado.user.id;
  cookiesResposta.push(gravarRascunho(config, rascunho));
  return { etapa: "confirmar", contaCriada: true };
}
/** Reenvia o código ou confirma a conta antes de concluir o perfil.
 * @param {object} contexto Dados validados pelo transporte e serviços da requisição.
 * @returns {Promise<object>}
 * @throws {Error}
 */
export async function tratarConcluir({
  acao,
  corpo,
  config,
  ip,
  executar,
  consumir,
  consultarPerfil,
  salvarPerfil,
  cookiesResposta,
  rascunho,
  sessao,
}) {
  /** Confere a identidade antes de persistir o aceite.
   * @param {?object} usuario Sessão verificada.
   * @returns {Promise<object>}
   * @throws {ErroCadastro}
   */
  const concluir = async (usuario) => {
    exigirRascunho(rascunho);
    if (!usuario) falhar(401, "Entre novamente ou confirme seu e-mail para concluir o cadastro.");
    if (!usuario.confirmado) falhar(403, "Confirme seu e-mail antes de concluir o cadastro.");
    if (
      (rascunho.id && rascunho.id !== usuario.id) ||
      rascunho.email !== normalizarEmail(usuario.email)
    )
      falhar(403, "A sessão pertence a outra conta. Saia antes de continuar.");
    await salvarPerfil(usuario, rascunho);
    cookiesResposta.push(limparRascunho(config));
    return { etapa: "concluido", destino: destinoAposCadastro(rascunho.destino) };
  };
  if (acao === "concluir") return await concluir(await sessao());

  const email = rascunho?.email ?? normalizarEmail(corpo.email);
  if (!emailValido(email))
    falhar(400, "Informe o e-mail da conta.", { email: "Informe um e-mail válido." });
  if (acao === "reenviar") {
    await consumir("reenvio-ip", ip, { limite: 10, segundos: 3600 });
    await consumir("reenvio-email-intervalo", email, { limite: 1, segundos: 60 });
    await consumir("reenvio-email", email, { limite: 5, segundos: 3600 });
    const resultado = await executar("email-otp/send-verification-otp", {
      email,
      type: "email-verification",
    });
    if (resultado?.success !== true)
      falhar(503, "O serviço não confirmou a solicitação do código. Tente novamente mais tarde.");
    return {
      etapa: "codigo-solicitado",
      mensagem:
        "Solicitação aceita pelo serviço. Se houver uma conta pendente para esse e-mail, confira a caixa de entrada e o spam.",
      aguardar: 60,
    };
  }
  if (typeof corpo.codigo !== "string" || !/^\d{4,10}$/.test(corpo.codigo))
    falhar(400, "Informe o código recebido por e-mail.", {
      codigo: "Informe o código numérico recebido.",
    });
  await consumir("confirmacao-ip", ip, { limite: 30, segundos: 900 });
  await consumir("confirmacao-email", email, { limite: 10, segundos: 900 });
  const resultado = await executar("email-otp/verify-email", { email, otp: corpo.codigo });
  if (resultado?.status !== true)
    falhar(503, "O serviço não confirmou a verificação. Tente novamente.");
  const usuario = await sessao();
  if (!usuario?.confirmado || normalizarEmail(usuario.email) !== email)
    falhar(
      401,
      "Não foi possível validar a sessão após a confirmação. Entre novamente para continuar.",
    );
  if (rascunho) return await concluir(usuario);
  const perfil = await consultarPerfil(usuario);
  return {
    etapa: perfil?.id === usuario.id ? "email-confirmado" : "perfil-pendente",
    email: usuario.email,
  };
}
