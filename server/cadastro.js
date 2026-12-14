import { randomUUID } from "node:crypto";
import { obterConfiguracaoAuth } from "./configuracao-auth.js";
import { gravarRascunho, lerRascunho, limparRascunho } from "./cookies-cadastro.js";
import { chamarNeon, sessaoVigente } from "./neon-auth.js";
import { conferirMigracao, concluirPerfil, limitarTentativa } from "./cadastro-banco.js";
import { validarCadastro, validarSenha, normalizarEmail, emailValido, destinoAposCadastro } from "../src/scripts/regras-cadastro.js";

class ErroCadastro extends Error {
  constructor(status, mensagem, campos) {
    super(mensagem);
    this.status = status;
    this.campos = campos;
  }
}

const falhar = (status, mensagem, campos) => { throw new ErroCadastro(status, mensagem, campos); };

// Lê tanto o corpo já interpretado pela Vercel como o fluxo do servidor local,
// limitando tamanho e aceitando apenas objetos JSON, sem dados na URL.
async function lerCorpo(req) {
  if (!/^application\/json(?:;|$)/i.test(req.headers["content-type"] || "")) falhar(415, "Envie os dados do formulário em JSON.");
  let texto;
  if (req.body !== undefined) texto = typeof req.body === "string" ? req.body : JSON.stringify(req.body);
  else {
    const partes = [];
    let tamanho = 0;
    for await (const parte of req) {
      tamanho += Buffer.byteLength(parte);
      if (tamanho > 12000) falhar(413, "O formulário excedeu o tamanho permitido.");
      partes.push(Buffer.from(parte));
    }
    texto = Buffer.concat(partes).toString();
  }
  if (Buffer.byteLength(texto) > 12000) falhar(413, "O formulário excedeu o tamanho permitido.");
  try {
    const corpo = JSON.parse(texto);
    if (!corpo || typeof corpo !== "object" || Array.isArray(corpo)) throw new Error();
    return corpo;
  } catch {
    falhar(400, "Não foi possível ler o formulário. Confira os dados e tente novamente.");
  }
}

// Injeta dependências somente nos testes; a aplicação usa o SDK e o banco reais.
export function criarHandlerCadastro(dependencias = {}) {
  const configAuth = dependencias.configuracao ?? obterConfiguracaoAuth;
  const provedor = dependencias.provedor ?? chamarNeon;
  const limitar = dependencias.limitar ?? limitarTentativa;
  const migracao = dependencias.migracao ?? conferirMigracao;
  const salvarPerfil = dependencias.salvarPerfil ?? concluirPerfil;

  return async function cadastro(req, res) {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    const cookiesResposta = [];
    const responder = (status, dados) => {
      if (cookiesResposta.length) res.setHeader("Set-Cookie", cookiesResposta);
      res.statusCode = status;
      res.end(JSON.stringify(dados));
    };
    try {
      const url = new URL(req.url, "http://localhost");
      const acao = url.pathname.slice("/api/auth/".length);
      const acoes = ["estado", "preparar", "cadastro", "confirmar", "reenviar", "concluir", "sair"];
      if (!url.pathname.startsWith("/api/auth/") || !acoes.includes(acao) || url.search) falhar(404, "Recurso indisponível.");
      const metodo = acao === "estado" ? "GET" : "POST";
      if (req.method !== metodo) {
        res.setHeader("Allow", metodo);
        falhar(405, "Método não permitido.");
      }
      const config = configAuth();
      // Origem fixa do ambiente, e não Host/X-Forwarded-Host fornecido pelo cliente.
      if (req.headers["sec-fetch-site"] === "cross-site" ||
          (req.headers.origin && req.headers.origin !== config.origem) ||
          (metodo === "POST" && (req.headers.origin !== config.origem || req.headers["x-osb-request"] !== "1"))) {
        falhar(403, "Abra o formulário pelo próprio site e tente novamente.");
      }
      await migracao();
      const corpo = metodo === "POST" ? await lerCorpo(req) : {};
      let cookies = typeof req.headers.cookie === "string" ? req.headers.cookie : "";
      let rascunho = lerRascunho(config, cookies);
      // Na Vercel este cabeçalho é preenchido pela plataforma; localmente usamos
      // o endereço do socket. Nunca confiar em X-Forwarded-For livre do cliente.
      const ip = process.env.VERCEL ? (req.headers["x-vercel-forwarded-for"] || "indisponivel") : (req.socket?.remoteAddress || "local");
      const consumir = async (categoria, chave, limite, segundos, status = 429) => {
        if (!await limitar(config, categoria, chave, limite, segundos)) {
          res.setHeader("Retry-After", String(segundos));
          falhar(status, status === 409 ? "O cadastro já foi solicitado. Confira seu e-mail ou solicite outro código na confirmação; não crie a conta novamente." : "Muitas tentativas. Aguarde antes de tentar novamente.");
        }
      };
      // O cookie recebido em uma chamada ao Neon precisa participar da chamada
      // seguinte, mesmo antes de a resposta chegar ao navegador.
      const executar = async (caminho, dados) => {
        const resultado = await provedor(config, cookies, caminho, dados);
        for (const linha of resultado.cookies) {
          cookiesResposta.push(linha);
          const par = linha.split(";")[0];
          const nome = par.split("=")[0];
          cookies = cookies.split(";").map((v) => v.trim()).filter((v) => v && !v.startsWith(nome + "=")).concat(par).join("; ");
        }
        if (!resultado.ok) {
          if (resultado.status === 429) falhar(429, "O serviço limitou as tentativas. Aguarde e tente novamente.");
          if (resultado.status >= 500) falhar(503, "O serviço de autenticação está indisponível. Tente novamente mais tarde.");
          if (caminho === "email-otp/verify-email") falhar(400, "Código inválido, expirado ou já utilizado. Confira o código ou solicite outro.");
          if (caminho === "sign-up/email") falhar(409, "Não foi possível criar a conta. Se você já iniciou o cadastro, confirme o e-mail; se já possui conta, use o login.");
          falhar(resultado.status === 401 ? 401 : 400, "Não foi possível concluir a solicitação no serviço de autenticação.");
        }
        return resultado.corpo;
      };
      const sessao = async () => sessaoVigente(await executar("get-session"));
      const exigirRascunho = () => {
        if (!rascunho) falhar(401, "Seu cadastro temporário expirou. Preencha os dados novamente para registrar seu aceite.");
      };
      const concluir = async (usuario) => {
        exigirRascunho();
        if (!usuario) falhar(401, "Entre novamente ou confirme seu e-mail para concluir o cadastro.");
        if (!usuario.confirmado) falhar(403, "Confirme seu e-mail antes de concluir o cadastro.");
        if ((rascunho.id && rascunho.id !== usuario.id) || rascunho.email !== normalizarEmail(usuario.email)) falhar(403, "A sessão pertence a outra conta. Saia antes de continuar.");
        await salvarPerfil(usuario, rascunho);
        cookiesResposta.push(limparRascunho(config));
        return { etapa: "concluido", destino: destinoAposCadastro(rascunho.destino) };
      };

      if (acao === "estado") {
        const usuario = await sessao();
        if (usuario?.confirmado && rascunho) return responder(200, { etapa: "concluir", email: rascunho.email });
        return responder(200, { etapa: rascunho ? "confirmar" : "cadastro", email: rascunho?.email ?? "", sessaoPendente: Boolean(usuario && !usuario.confirmado) });
      }
      if (acao === "preparar") {
        const { dados, erros } = validarCadastro(corpo);
        if (Object.keys(erros).length) falhar(400, "Confira os campos indicados.", erros);
        await consumir("preparar-ip", ip, 10, 900);
        // A data do aceite e a chave contra envios duplicados são geradas pelo
        // servidor. O navegador não escolhe identidade, data ou identificador.
        rascunho = { ...dados, nonce: randomUUID(), aceitoEm: new Date().toISOString(), destino: destinoAposCadastro(corpo.destino) };
        cookiesResposta.push(gravarRascunho(config, rascunho));
        return responder(200, { etapa: "preparado" });
      }
      if (acao === "cadastro") {
        exigirRascunho();
        const erroSenha = validarSenha(corpo.senha, corpo.confirmacaoSenha);
        if (erroSenha) falhar(400, erroSenha, { senha: erroSenha });
        await consumir("cadastro-ip", ip, 10, 3600);
        await consumir("cadastro-email", rascunho.email, 3, 3600);
        await consumir("cadastro-unico", rascunho.nonce, 1, 86400, 409);
        const resultado = await executar("sign-up/email", { name: rascunho.nome, email: rascunho.email, password: corpo.senha });
        if (!resultado?.user?.id || normalizarEmail(resultado.user.email) !== rascunho.email) falhar(503, "Não foi possível confirmar o resultado do cadastro. Confira seu e-mail antes de tentar novamente.");
        rascunho.id = resultado.user.id;
        cookiesResposta.push(gravarRascunho(config, rascunho));
        return responder(201, { etapa: "confirmar", contaCriada: true });
      }
      if (acao === "sair") {
        const resultado = await executar("sign-out", {});
        if (resultado?.success !== true) falhar(503, "Não foi possível confirmar a saída. Tente novamente.");
        cookiesResposta.push(limparRascunho(config));
        return responder(200, { etapa: "saiu" });
      }
      if (acao === "concluir") return responder(200, await concluir(await sessao()));

      const email = rascunho?.email ?? normalizarEmail(corpo.email);
      if (!emailValido(email)) falhar(400, "Informe o e-mail da conta.", { email: "Informe um e-mail válido." });
      if (acao === "reenviar") {
        await consumir("reenvio-ip", ip, 10, 3600);
        await consumir("reenvio-email-intervalo", email, 1, 60);
        await consumir("reenvio-email", email, 5, 3600);
        const resultado = await executar("email-otp/send-verification-otp", { email, type: "email-verification" });
        if (resultado?.success !== true) falhar(503, "O serviço não confirmou a solicitação do código. Tente novamente mais tarde.");
        return responder(200, { etapa: "codigo-solicitado", mensagem: "Solicitação aceita pelo serviço. Se houver uma conta pendente para esse e-mail, confira a caixa de entrada e o spam.", aguardar: 60 });
      }
      if (typeof corpo.codigo !== "string" || !/^\d{4,10}$/.test(corpo.codigo)) falhar(400, "Informe o código recebido por e-mail.", { codigo: "Informe o código numérico recebido." });
      await consumir("confirmacao-ip", ip, 30, 900);
      await consumir("confirmacao-email", email, 10, 900);
      const resultado = await executar("email-otp/verify-email", { email, otp: corpo.codigo });
      if (resultado?.status !== true) falhar(503, "O serviço não confirmou a verificação. Tente novamente.");
      const usuario = await sessao();
      if (!usuario?.confirmado || normalizarEmail(usuario.email) !== email) falhar(401, "Não foi possível validar a sessão após a confirmação. Entre novamente para continuar.");
      if (rascunho) return responder(200, await concluir(usuario));
      return responder(200, { etapa: "email-confirmado", destino: "/pages/login.html" });
    } catch (erro) {
      // Não registrar a exceção: bibliotecas podem incluir senha, cookie ou código.
      responder(erro instanceof ErroCadastro ? erro.status : 503, {
        mensagem: erro instanceof ErroCadastro ? erro.message : "Não foi possível concluir a solicitação. Tente novamente mais tarde. Se já enviou o cadastro, confira seu e-mail antes de repetir.",
        ...(erro instanceof ErroCadastro && erro.campos ? { campos: erro.campos } : {}),
      });
    }
  };
}

export default criarHandlerCadastro();
