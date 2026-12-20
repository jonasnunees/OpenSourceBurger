/** @module server/cadastro
 * Coordena as rotas de autenticação e a resposta HTTP sem compartilhar estado entre requisições.
 */
import {
  tratarPontos,
  tratarCupons,
  tratarAdministracao,
  tratarPedidos,
  tratarFinalizar,
} from "./acoes-comerciais.js";
import {
  tratarExcluirConta,
  tratarRecuperarSenha,
  tratarEnderecos,
  tratarAtualizarConta,
  tratarSessao,
  tratarEntrar,
  tratarSair,
} from "./acoes-conta.js";
import {
  tratarEstado,
  tratarCompletarPerfil,
  tratarVerificarEmail,
  tratarPreparar,
  tratarCadastro,
  tratarConcluir,
} from "./acoes-cadastro.js";
import { criarExecutor } from "./provedor-auth.js";
import { lerCorpo, falhar, ErroCadastro } from "./http-auth.js";
import { lerRascunho } from "./cookies-cadastro.js";
import { lerPerfil, atualizarPerfil, ErroSessao } from "./sessao.js";
import { obterConfiguracaoAuth } from "./configuracao-auth.js";
import { chamarNeon, sessaoVigente } from "./neon-auth.js";
import { conferirMigracao, concluirPerfil, limitarTentativa } from "./cadastro-banco.js";
const rotas = new Map([
  ["pontos", { metodo: "GET", executarAcao: tratarPontos }],
  ["cupons", { metodo: "POST", executarAcao: tratarCupons }],
  ["administracao", { metodo: "POST", executarAcao: tratarAdministracao }],
  ["pedidos", { metodo: "GET", executarAcao: tratarPedidos }],
  ["finalizar", { metodo: "POST", executarAcao: tratarFinalizar }],
  ["excluir-conta", { metodo: "POST", executarAcao: tratarExcluirConta }],
  ["recuperar-senha", { metodo: "POST", executarAcao: tratarRecuperarSenha }],
  ["redefinir-senha", { metodo: "POST", executarAcao: tratarRecuperarSenha }],
  ["enderecos", { metodo: "GET", executarAcao: tratarEnderecos }],
  ["salvar-endereco", { metodo: "POST", executarAcao: tratarEnderecos }],
  ["excluir-endereco", { metodo: "POST", executarAcao: tratarEnderecos }],
  ["atualizar-conta", { metodo: "POST", executarAcao: tratarAtualizarConta }],
  ["sessao", { metodo: "GET", executarAcao: tratarSessao }],
  ["conta", { metodo: "GET", executarAcao: tratarSessao }],
  ["entrar", { metodo: "POST", executarAcao: tratarEntrar }],
  ["sair", { metodo: "POST", executarAcao: tratarSair }],
  ["estado", { metodo: "GET", executarAcao: tratarEstado }],
  ["completar-perfil", { metodo: "POST", executarAcao: tratarCompletarPerfil }],
  ["verificar-email", { metodo: "POST", executarAcao: tratarVerificarEmail }],
  ["preparar", { metodo: "POST", executarAcao: tratarPreparar }],
  ["cadastro", { metodo: "POST", executarAcao: tratarCadastro }],
  ["concluir", { metodo: "POST", executarAcao: tratarConcluir }],
  ["reenviar", { metodo: "POST", executarAcao: tratarConcluir }],
  ["confirmar", { metodo: "POST", executarAcao: tratarConcluir }],
]);
/** Aceita somente caminhos e métodos registrados.
 * @param {object} req Requisição recebida.
 * @param {object} res Resposta HTTP.
 * @returns {object}
 * @throws {ErroCadastro}
 */
function resolverRota(req, res) {
  const url = new URL(req.url, "http://localhost");
  const acao = url.pathname.slice("/api/auth/".length);
  // A Vercel pode acrescentar o parâmetro da rota dinâmica à URL interna.
  // Aceitar apenas esse parâmetro quando ele repete exatamente o caminho;
  // dados e credenciais continuam restritos ao corpo JSON.
  const parametrosRota = [...url.searchParams.entries()];
  const consultaPermitida =
    parametrosRota.length === 0 ||
    (parametrosRota.length === 1 &&
      parametrosRota[0][0] === "acao" &&
      parametrosRota[0][1] === acao);
  const rota = rotas.get(acao);
  if (!url.pathname.startsWith("/api/auth/") || !rota || !consultaPermitida)
    falhar(404, "Recurso indisponível.");
  const { metodo } = rota;
  if (req.method !== metodo) {
    res.setHeader("Allow", metodo);
    falhar(405, "Método não permitido.");
  }
  return { acao, ...rota };
}
// Injeta dependências somente nos testes; a aplicação usa o SDK e o banco reais.
/** Monta o ponto de entrada compartilhado com o servidor local.
 * @param {object} [dependencias] Adaptadores opcionais.
 * @returns {Function}
 */
export function criarHandlerCadastro(dependencias = {}) {
  const configAuth = dependencias.configuracao ?? obterConfiguracaoAuth;
  const provedor = dependencias.provedor ?? chamarNeon;
  const limitar = dependencias.limitar ?? limitarTentativa;
  const migracao = dependencias.migracao ?? conferirMigracao;
  const editarPerfil = dependencias.atualizarPerfil ?? atualizarPerfil;
  const consultarPerfil = dependencias.lerPerfil ?? lerPerfil;
  const salvarPerfil = dependencias.salvarPerfil ?? concluirPerfil;

  /** Aplica origem e limites antes de despachar a ação.
   * @param {object} req Requisição recebida.
   * @param {object} res Resposta HTTP.
   * @returns {Promise<void>}
   */
  return async function cadastro(req, res) {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    const cookiesResposta = [];
    /** Inclui também os cookies acumulados antes de uma falha.
     * @param {number} status Código HTTP.
     * @param {object} dados Corpo público.
     * @returns {void}
     */
    const responder = (status, dados) => {
      if (cookiesResposta.length) res.setHeader("Set-Cookie", cookiesResposta);
      res.statusCode = status;
      res.end(JSON.stringify(dados));
    };
    try {
      const { acao, metodo, executarAcao } = resolverRota(req, res);
      const config = configAuth();
      // Origem fixa do ambiente, e não Host/X-Forwarded-Host fornecido pelo cliente.
      if (
        req.headers["sec-fetch-site"] === "cross-site" ||
        (req.headers.origin && req.headers.origin !== config.origem) ||
        (metodo === "POST" &&
          (req.headers.origin !== config.origem || req.headers["x-osb-request"] !== "1"))
      ) {
        falhar(403, "Abra o formulário pelo próprio site e tente novamente.");
      }
      await migracao();
      const corpo =
        metodo === "POST" ? await lerCorpo(req, acao === "finalizar" ? 256000 : 12000) : {};
      const cookies = typeof req.headers.cookie === "string" ? req.headers.cookie : "";
      const rascunho = lerRascunho(config, cookies);
      // Na Vercel este cabeçalho é preenchido pela plataforma; localmente usamos
      // o endereço do socket. Nunca confiar em X-Forwarded-For livre do cliente.
      const ip = process.env.VERCEL
        ? req.headers["x-vercel-forwarded-for"] || "indisponivel"
        : req.socket?.remoteAddress || "local";
      /** Aplica a janela de tentativas da operação.
       * @param {string} categoria Escopo.
       * @param {string} chave Identificador.
       * @param {object} politica Limite, segundos e status de recusa.
       * @returns {Promise<void>}
       * @throws {ErroCadastro}
       */
      const consumir = async (categoria, chave, { limite, segundos, status = 429 }) => {
        if (!(await limitar(config, categoria, chave, limite, segundos))) {
          res.setHeader("Retry-After", String(segundos));
          falhar(
            status,
            status === 409
              ? "O cadastro já foi solicitado. Confira seu e-mail ou solicite outro código na confirmação; não crie a conta novamente."
              : "Muitas tentativas. Aguarde antes de tentar novamente.",
          );
        }
      };
      const executar = criarExecutor({
        config,
        provedor,
        cookies,
        cookiesResposta,
      });
      /** Consulta a identidade atual sem cache.
       * @returns {Promise<object|null>}
       * @throws {Error}
       */
      const sessao = async () => sessaoVigente(await executar("get-session"));
      const dados = await executarAcao({
        acao,
        corpo,
        config,
        ip,
        executar,
        consumir,
        dependencias,
        consultarPerfil,
        editarPerfil,
        salvarPerfil,
        provedor,
        limitar,
        cookiesResposta,
        rascunho,
        sessao,
      });
      responder(acao === "cadastro" ? 201 : 200, dados);
    } catch (erro) {
      // Não registrar a exceção: bibliotecas podem incluir senha, cookie ou código.
      const conhecido = erro instanceof ErroCadastro || erro instanceof ErroSessao;
      responder(conhecido ? erro.status : 503, {
        mensagem: conhecido
          ? erro.message
          : "Não foi possível concluir a solicitação. Tente novamente mais tarde.",
        ...(conhecido && erro.confirmacaoPendente ? { confirmacaoPendente: true } : {}),
        ...(erro instanceof ErroCadastro && erro.campos ? { campos: erro.campos } : {}),
      });
    }
  };
}

export default criarHandlerCadastro();
