/** @module server/http-auth
 * Valida formulários e representa falhas públicas da API de autenticação.
 */
export class ErroCadastro extends Error {
  /** Guarda apenas dados destinados à resposta.
   * @param {number} status Código HTTP.
   * @param {string} mensagem Texto público.
   * @param {object} [campos] Erros por campo.
   * @returns {void}
   */
  constructor(status, mensagem, campos) {
    super(mensagem);
    this.status = status;
    this.campos = campos;
  }
}

/** Interrompe a ação com erro controlado.
 * @param {number} status Código HTTP.
 * @param {string} mensagem Texto público.
 * @param {object} [campos] Erros por campo.
 * @returns {never}
 * @throws {ErroCadastro}
 */
export const falhar = (status, mensagem, campos) => {
  throw new ErroCadastro(status, mensagem, campos);
};

// Lê tanto o corpo já interpretado pela Vercel como o fluxo do servidor local,
// limitando tamanho e aceitando apenas objetos JSON, sem dados na URL.
/** Aceita JSON da Vercel ou do fluxo local.
 * @param {object} req Requisição.
 * @param {number} [limite] Máximo em bytes.
 * @returns {Promise<object>}
 * @throws {ErroCadastro}
 */
export async function lerCorpo(req, limite = 12000) {
  if (!/^application\/json(?:;|$)/i.test(req.headers["content-type"] || ""))
    falhar(415, "Envie os dados do formulário em JSON.");
  let texto;
  if (req.body !== undefined)
    texto = typeof req.body === "string" ? req.body : JSON.stringify(req.body);
  else {
    const partes = [];
    let tamanho = 0;
    for await (const parte of req) {
      tamanho += Buffer.byteLength(parte);
      if (tamanho > limite) falhar(413, "O formulário excedeu o tamanho permitido.");
      partes.push(Buffer.from(parte));
    }
    texto = Buffer.concat(partes).toString();
  }
  if (Buffer.byteLength(texto) > limite) falhar(413, "O formulário excedeu o tamanho permitido.");
  try {
    const corpo = JSON.parse(texto);
    if (!corpo || typeof corpo !== "object" || Array.isArray(corpo)) throw new Error();
    return corpo;
  } catch {
    falhar(400, "Não foi possível ler o formulário. Confira os dados e tente novamente.");
  }
}
