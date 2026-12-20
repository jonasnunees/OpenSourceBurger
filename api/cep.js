/** @module api/cep
 * Consulta o ViaCEP com projeção limitada aos campos do endereço.
 */
const prazoViaCepMs = 8000;
const campos = ["logradouro", "bairro", "localidade", "uf"];
/** Envia apenas o CEP. Método ou consulta inválidos mantêm a resposta 400.
 * @param {object} req Requisição recebida.
 * @param {object} res Resposta HTTP.
 * @returns {Promise<void>}
 */

export default async function cep(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  const parametros = new URL(req.url, "http://localhost").searchParams;
  const codigo = parametros.get("cep");
  if (req.method !== "GET" || parametros.size !== 1 || !/^\d{8}$/.test(codigo)) {
    res.statusCode = 400;
    res.end("{}");
    return;
  }
  try {
    const resposta = await fetch("https://viacep.com.br/ws/" + codigo + "/json/", {
      signal: AbortSignal.timeout(prazoViaCepMs),
      redirect: "error",
    });
    if (!resposta.ok) throw new Error();
    const dados = await resposta.json();
    const endereco = dados.erro
      ? { erro: true }
      : Object.fromEntries(
          campos.map((campo) => [
            campo,
            typeof dados[campo] === "string" ? dados[campo].slice(0, 200) : "",
          ]),
        );
    res.end(JSON.stringify(endereco));
  } catch {
    // A indisponibilidade é distinta de um CEP inexistente.
    res.statusCode = 503;
    res.end("{}");
  }
}
