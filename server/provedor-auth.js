/** @module server/provedor-auth
 * Mantém a sequência de cookies do Neon isolada por requisição.
 */
import { falhar, ErroCadastro } from "./http-auth.js";
/** Cria o cliente para uma única sequência de autenticação.
 * @param {object} contexto Configuração, provedor e cookies da requisição e da resposta.
 * @returns {Function}
 */
export function criarExecutor({ config, provedor, cookies, cookiesResposta }) {
  // O cookie recebido em uma chamada ao Neon precisa participar da chamada
  // seguinte, mesmo antes de a resposta chegar ao navegador.
  /** Traduz recusas sem expor o corpo bruto do provedor.
   * @param {string} caminho Operação do SDK.
   * @param {object} [dados] Corpo da operação.
   * @returns {Promise<object|null>}
   * @throws {ErroCadastro}
   */
  return async function executar(caminho, dados) {
    const resultado = await provedor(config, cookies, caminho, dados);
    // Uma saída rejeitada não deve apagar a credencial que permite repetir
    // a revogação. Só encaminhar cookies de logout com sucesso confirmado.
    const cookiesAceitos =
      caminho === "sign-out" && (!resultado.ok || resultado.corpo?.success !== true)
        ? []
        : resultado.cookies;
    for (const linha of cookiesAceitos) {
      cookiesResposta.push(linha);
      const par = linha.split(";")[0];
      const nome = par.split("=")[0];
      cookies = cookies
        .split(";")
        .map((v) => v.trim())
        .filter((v) => v && !v.startsWith(nome + "="))
        .concat(par)
        .join("; ");
    }
    if (!resultado.ok) {
      if (caminho === "get-session" && resultado.status === 401) return null;
      if (
        caminho === "sign-in/email" &&
        resultado.status === 403 &&
        resultado.corpo?.code === "EMAIL_NOT_VERIFIED"
      ) {
        throw Object.assign(
          new ErroCadastro(
            403,
            "Confirme seu e-mail para entrar. Na confirmação, solicite um novo código se precisar.",
          ),
          { confirmacaoPendente: true },
        );
      }
      if (caminho === "sign-in/email" && [400, 401, 403, 422].includes(resultado.status))
        falhar(401, "E-mail ou senha incorretos. Confira os dados e tente novamente.");
      if (resultado.status === 429)
        falhar(429, "O serviço limitou as tentativas. Aguarde e tente novamente.");
      if (resultado.status >= 500)
        falhar(503, "O serviço de autenticação está indisponível. Tente novamente mais tarde.");
      if (caminho === "email-otp/verify-email")
        falhar(
          400,
          "Código inválido, expirado ou já utilizado. Confira o código ou solicite outro.",
        );
      if (caminho === "sign-up/email")
        falhar(
          409,
          "Não foi possível criar a conta. Se você já iniciou o cadastro, confirme o e-mail; se já possui conta, use o login.",
        );
      falhar(
        resultado.status === 401 ? 401 : 400,
        "Não foi possível concluir a solicitação no serviço de autenticação.",
      );
    }
    return resultado.corpo;
  };
}
