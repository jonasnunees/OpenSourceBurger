import { excluirConta } from './exclusao-conta.js';
import { consultarPontos } from './fidelidade.js';
import { cotarCupomCarrinho, operarCupons } from './cupons.js';
import { operarEnderecos } from "./enderecos.js";
import { processarAdministracao } from './administracao.js';
import { processarPedido, operarPedidoBanco } from './pedidos.js';
import { validarEndereco, idEnderecoValido } from "../src/scripts/regras-enderecos.js";
import { validarPerfil } from "../src/scripts/regras-perfil.js";
import { exigirSessao, lerPerfil, atualizarPerfil, ErroSessao } from "./sessao.js";
import { validarLogin, destinoSeguro } from "../src/scripts/regras-sessao.js";
import { randomUUID } from "node:crypto";
import { obterConfiguracaoAuth } from "./configuracao-auth.js";
import { gravarRascunho, lerRascunho, limparRascunho } from "./cookies-cadastro.js";
import { chamarNeon, sessaoVigente, limparCookieSessao } from "./neon-auth.js";
import { conferirMigracao, concluirPerfil, limitarTentativa, emailCadastrado } from "./cadastro-banco.js";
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
async function lerCorpo(req, limite = 12000) {
  if (!/^application\/json(?:;|$)/i.test(req.headers["content-type"] || "")) falhar(415, "Envie os dados do formulário em JSON.");
  let texto;
  if (req.body !== undefined) texto = typeof req.body === "string" ? req.body : JSON.stringify(req.body);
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

// Injeta dependências somente nos testes; a aplicação usa o SDK e o banco reais.
export function criarHandlerCadastro(dependencias = {}) {
  const configAuth = dependencias.configuracao ?? obterConfiguracaoAuth;
  const provedor = dependencias.provedor ?? chamarNeon;
  const limitar = dependencias.limitar ?? limitarTentativa;
  const migracao = dependencias.migracao ?? conferirMigracao;
  const editarPerfil = dependencias.atualizarPerfil ?? atualizarPerfil;
  const consultarPerfil = dependencias.lerPerfil ?? lerPerfil;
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
      const completarPerfil = acao === 'completar-perfil';
      const acoes = ["verificar-email", "excluir-conta", "pontos", "cupons", "administracao", "estado", "preparar", "cadastro", "confirmar", "reenviar", "concluir", "sair", "entrar", "sessao", "conta", "recuperar-senha", "redefinir-senha", "atualizar-conta", "enderecos", "salvar-endereco", "excluir-endereco", "finalizar", "pedidos"];
      // A Vercel pode acrescentar o parâmetro da rota dinâmica à URL interna.
      // Aceitar apenas esse parâmetro quando ele repete exatamente o caminho;
      // dados e credenciais continuam restritos ao corpo JSON.
      const parametrosRota = [...url.searchParams.entries()];
      const consultaPermitida = parametrosRota.length === 0 ||
        (parametrosRota.length === 1 && parametrosRota[0][0] === "acao" && parametrosRota[0][1] === acao);
      if (!url.pathname.startsWith("/api/auth/") || (!acoes.includes(acao) && !completarPerfil) || !consultaPermitida) falhar(404, "Recurso indisponível.");
      const metodo = ["pontos", "estado", "sessao", "conta", "enderecos", "pedidos"].includes(acao) ? "GET" : "POST";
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
      const corpo = metodo === "POST" ? await lerCorpo(req, acao === 'finalizar' ? 256000 : 12000) : {};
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
        // Uma saída rejeitada não deve apagar a credencial que permite repetir
        // a revogação. Só encaminhar cookies de logout com sucesso confirmado.
        const cookiesAceitos = caminho === "sign-out" && (!resultado.ok || resultado.corpo?.success !== true) ? [] : resultado.cookies;
        for (const linha of cookiesAceitos) {
          cookiesResposta.push(linha);
          const par = linha.split(";")[0];
          const nome = par.split("=")[0];
          cookies = cookies.split(";").map((v) => v.trim()).filter((v) => v && !v.startsWith(nome + "=")).concat(par).join("; ");
        }
        if (!resultado.ok) {
          if (caminho === "get-session" && resultado.status === 401) return null;
          if (caminho === "sign-in/email" && resultado.status === 403 && resultado.corpo?.code === "EMAIL_NOT_VERIFIED") {
            throw Object.assign(new ErroCadastro(403, "Confirme seu e-mail para entrar. Na confirmação, solicite um novo código se precisar."), { confirmacaoPendente: true });
          }
          if (caminho === "sign-in/email" && [400, 401, 403, 422].includes(resultado.status)) falhar(401, "E-mail ou senha incorretos. Confira os dados e tente novamente.");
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

      // O Neon emite e consome o token; nenhum token próprio é criado pela aplicação.
      if (acao === 'excluir-conta') {
        const usuario = await exigirSessao(executar);
        await consumir('exclusao-ip', ip, 10, 900);
        await consumir('exclusao-usuario', usuario.id, 5, 900);
        if (Object.keys(corpo).some(chave => !['senha', 'confirmacao'].includes(chave)) ||
            corpo.confirmacao !== true || typeof corpo.senha !== 'string' || !corpo.senha.length || corpo.senha.length > 128) {
          falhar(400, 'Informe sua senha atual e confirme que deseja excluir a conta.');
        }
        // Login no provedor com o e-mail da sessão: não interpretamos hashes nem
        // criamos uma segunda fonte de senhas. O cookie novo fica só no servidor.
        const autenticacao = await provedor(config, '', 'sign-in/email', { email: usuario.email, password: corpo.senha, rememberMe: false });
        if (!autenticacao.ok) {
          if (autenticacao.status === 429) falhar(429, 'Muitas tentativas. Aguarde antes de tentar novamente.');
          if (autenticacao.status >= 500) falhar(503, 'Não foi possível conferir sua senha. Tente novamente mais tarde.');
          falhar(401, 'Senha incorreta. Confira sua senha atual e tente novamente.');
        }
        const credencial = autenticacao.cookies.map(linha => linha.split(';')[0]).join('; ');
        if (!credencial) falhar(503, 'Não foi possível confirmar sua senha. Tente novamente.');
        try {
          const conferida = await provedor(config, credencial, 'get-session');
          const identidade = conferida.ok ? sessaoVigente(conferida.corpo) : null;
          if (!identidade?.confirmado || identidade.id !== usuario.id) falhar(503, 'Não foi possível confirmar a identidade da conta. Tente novamente.');
          // Apenas a resposta real do banco confirma a exclusão. Uma falha ou
          // timeout nunca é convertido em sucesso e não apaga cookies do cliente.
          await (dependencias.excluirConta ?? excluirConta)(usuario);
        } finally {
          // Se a exclusão foi recusada, não deixar a sessão temporária criada
          // pela conferência de senha aberta. Nunca encaminhar seu cookie.
          try { await provedor(config, credencial, 'sign-out', {}); } catch { /* Não altera o resultado confirmado do banco. */ }
        }
        cookiesResposta.length = 0;
        cookiesResposta.push(limparCookieSessao(config), limparRascunho(config));
        return responder(200, { etapa: 'conta-excluida' });
      }
      if (acao === 'pontos') {
        const usuario = await exigirSessao(executar);
        await consumir('pontos-usuario', usuario.id, 120, 900);
        return responder(200, { resultado: await (dependencias.pontos ?? consultarPontos)(usuario) });
      }
      if (acao === 'cupons') {
        const usuario = await exigirSessao(executar);
        await consumir('cupons-ip', ip, 120, 900);
        await consumir('cupons-usuario', usuario.id, 120, 900);
        if (['aplicar-carrinho', 'validar-carrinho'].includes(corpo?.acao)) {
          return responder(200, { resultado: await cotarCupomCarrinho(usuario, corpo, dependencias) });
        }
        return responder(200, { resultado: await (dependencias.cupons ?? operarCupons)(usuario, corpo) });
      }
      if (acao === 'administracao') {
        const usuario = await exigirSessao(executar);
        await consumir('administracao-ip', ip, 300, 900);
        await consumir('administracao-usuario', usuario.id, 300, 900);
        return responder(200, { resultado: await processarAdministracao(usuario, corpo, dependencias.administracaoBanco), expiraEm: usuario.expiraEm });
      }
      if (acao === 'pedidos') {
        const usuario = await exigirSessao(executar);
        await consumir('pedidos-usuario',usuario.id,120,900);
        return responder(200,{pedidos:await (dependencias.pedidoBanco ?? operarPedidoBanco)('historico',usuario)});
      }
      if (acao === 'finalizar') {
        await consumir('pedido-ip',ip,120,900);
        // A opção visitante é explícita. Uma sessão vencida nunca é convertida silenciosamente.
        const usuario = corpo.identificacao === 'conta' ? await exigirSessao(executar) : null;
        if (!['conta','visitante'].includes(corpo.identificacao)) falhar(400,'Escolha como se identificar.');
        if (usuario && corpo.acao!=='consultar') {
          const perfil=await consultarPerfil(usuario);
          if(!perfil || !/^\d{10,11}$/.test(perfil.telefone ?? '')) falhar(400,'Complete seu WhatsApp em Meus dados antes de finalizar o pedido pela conta.');
        }
        try {
          return responder(200,await (dependencias.processarPedido ?? processarPedido)(corpo,usuario,config));
        } catch (erro) {
          const mensagens = { REWARD_INVALID:'Prêmio inválido ou incompatível com cupom.', REWARD_UNAVAILABLE:'Prêmio indisponível. Revise novamente.', REWARD_CHANGED:'O custo do prêmio mudou. Revise e confirme novamente.', REWARD_BALANCE:'Saldo insuficiente para resgatar este prêmio.', COUPON_USED:'Este cupom já foi utilizado.', COUPON_EXPIRED:'Este cupom expirou.', COUPON_LIMIT:'O limite da campanha foi atingido.', COUPON_MINIMUM:'O pedido não atende ao mínimo do cupom.', COUPON_CHANGED:'O cupom mudou. Revise novamente.', STORE_CLOSED:'A loja está fechada. Consulte o catálogo e volte no horário de atendimento.', CATALOG_CHANGED:'O catálogo mudou. Revise novamente.', REQUEST_CHANGED:'Esta tentativa já representa outro conteúdo. Consulte o pedido registrado.', ORDER_NOT_FOUND:'Pedido indisponível para este acesso.' };
            mensagens.DELIVERY_CHANGED='A área de entrega ou a taxa mudou. Revise e confirme novamente.';
            mensagens.PROMOTION_CHANGED='As condições da promoção mudaram. Revise a modalidade e confirme novamente.';
            mensagens.COUPON_SUSPENDED='Esta campanha está suspensa. Remova o cupom e revise o pedido.';
            const codigo = Object.keys(mensagens).find(c => erro.message?.includes(c));
          if(codigo) falhar(codigo==='ORDER_NOT_FOUND'?404:409,mensagens[codigo]);
          if(erro.status) falhar(erro.status,erro.message);
          throw erro;
        }
      }
      if (acao === "recuperar-senha" || acao === "redefinir-senha") {
        if (process.env.AUTH_PASSWORD_RESET_ENABLED !== "true" && !dependencias.recuperacaoHabilitada) falhar(503, "A recuperação de senha ainda não está disponível neste ambiente.");
        await consumir("senha-ip", ip, 15, 900);
        if (acao === "recuperar-senha") {
          const email = normalizarEmail(corpo.email);
          if (!emailValido(email)) falhar(400, "Informe um e-mail válido.", { email: "Informe um e-mail válido." });
          // Limite por e-mail tem sempre resposta neutra, inclusive para contas inexistentes.
          if (await limitar(config, "recuperacao-email", email, 3, 3600)) {
            const resultado = await provedor(config, "", "request-password-reset", {
              email, redirectTo: new URL("/pages/redefinir-senha.html", config.origem).href,
            });
            if (!resultado.ok && (resultado.status >= 500 || resultado.status === 429)) falhar(resultado.status === 429 ? 429 : 503, "Não foi possível solicitar a recuperação agora. Tente mais tarde.");
            if ((!resultado.ok && !["USER_NOT_FOUND", "EMAIL_NOT_FOUND"].includes(resultado.corpo?.code)) || (resultado.ok && resultado.corpo?.status !== true)) falhar(503, "Não foi possível solicitar a recuperação agora.");
          }
          return responder(200, { etapa: "recuperacao-solicitada" });
        }
        const erro = validarSenha(corpo.senha, corpo.confirmacaoSenha);
        if (erro) falhar(400, erro, { senha: erro });
        if (typeof corpo.token !== "string" || !/^[A-Za-z0-9_-]{1,512}$/.test(corpo.token)) falhar(400, "Link inválido, expirado ou já utilizado.", { token: "invalido" });
        const resultado = await provedor(config, "", "reset-password", { token: corpo.token, newPassword: corpo.senha });
        if (!resultado.ok) {
          if (resultado.status === 429) falhar(429, "Muitas tentativas. Aguarde e tente novamente.");
          if (resultado.status >= 500) falhar(503, "Não foi possível confirmar a alteração. Tente novamente ou solicite outro link.");
          falhar(400, "Link inválido, expirado ou já utilizado. Solicite outro link.", { token: "invalido" });
        }
        if (resultado.corpo?.status !== true) falhar(503, "Não foi possível confirmar a alteração. Solicite outro link se necessário.");
        cookiesResposta.push(limparCookieSessao(config), limparRascunho(config));
        return responder(200, { etapa: "senha-alterada" });
      }

      if (["enderecos", "salvar-endereco", "excluir-endereco"].includes(acao)) {
        const usuario = await exigirSessao(executar);
        await consumir("enderecos-usuario", usuario.id, 120, 900);
        let entrada = corpo;
        if (acao === "excluir-endereco" && (!idEnderecoValido(corpo.id) || Object.keys(corpo).some(k => k !== 'id'))) falhar(400, "Endereço inválido.");
        if (acao === "salvar-endereco") {
          const {dados, erros} = validarEndereco(corpo);
          if (Object.keys(erros).length) falhar(400, "Confira os campos do endereço.", erros);
          entrada = {id:corpo.id, dados, padrao:corpo.padrao};
        }
        const resultado = await (dependencias.operarEnderecos ?? operarEnderecos)(usuario, acao, entrada);
        return responder(200, acao === 'enderecos' ? {enderecos:resultado} : {etapa:'endereco-atualizado'});
      }
      if (acao === "atualizar-conta") {
        const usuario = await exigirSessao(executar);
        const { dados, erros } = validarPerfil(corpo);
        if (Object.keys(erros).length) falhar(400, "Confira os campos indicados.", erros);
        await consumir("perfil-usuario", usuario.id, 30, 900);
        const perfil = await editarPerfil(usuario, dados);
        if (!perfil || perfil.id !== usuario.id) falhar(404, "Perfil indisponível.");
        return responder(200, { etapa: "perfil-salvo" });
      }

      if (acao === "sessao" || acao === "conta") {
        const usuario = await exigirSessao(executar);
        if (acao === "sessao") return responder(200, { autenticado: true, expiraEm: usuario.expiraEm });
        const perfil = await consultarPerfil(usuario);
        if (!perfil || perfil.id !== usuario.id) falhar(404, "Perfil indisponível. Se o cadastro não foi concluído, retome a confirmação de e-mail.");
        return responder(200, { nome: perfil.nome, telefone: perfil.telefone, ofertas: perfil.ofertas === true, email: usuario.email });
      }
      if (acao === "entrar") {
        const { email, erros } = validarLogin(corpo);
        if (Object.keys(erros).length) falhar(400, "Confira os campos indicados.", erros);
        await consumir("login-ip", ip, 30, 900);
        await consumir("login-email", email, 10, 900);
        // Não aceitar callbackURL, identidade ou rememberMe fornecidos pelo cliente.
        await executar("sign-in/email", { email, password: corpo.senha, rememberMe: false });
        const usuario = await exigirSessao(executar);
        if (normalizarEmail(usuario.email) !== email) falhar(503, "Não foi possível confirmar a entrada. Tente novamente.");
        return responder(200, { autenticado: true, destino: destinoSeguro(corpo.destino), expiraEm: usuario.expiraEm });
      }

      if (acao === "estado") {
        const usuario = await sessao();
        if (usuario?.confirmado && rascunho) return responder(200, { etapa: "concluir", email: rascunho.email });
        if (usuario?.confirmado) {
          const perfil = await consultarPerfil(usuario);
          return responder(200, { etapa: perfil?.id === usuario.id ? 'email-confirmado' : 'perfil-pendente', email: usuario.email });
        }
        return responder(200, { etapa: rascunho ? "confirmar" : "cadastro", email: rascunho?.email ?? "", sessaoPendente: Boolean(usuario && !usuario.confirmado) });
      }
      if (completarPerfil) {
        const usuario = await exigirSessao(executar);
        // O e-mail exibido serve para detectar uma troca de sessão entre abas.
        // A identidade para gravar continua vindo exclusivamente da sessão.
        if (normalizarEmail(corpo.email) !== normalizarEmail(usuario.email)) falhar(409, 'A conta conectada mudou. Atualize a página antes de concluir.');
        const { dados, erros } = validarCadastro({ ...corpo, email: usuario.email });
        if (Object.keys(erros).length) falhar(400, 'Confira os campos indicados.', erros);
        await consumir('completar-perfil-usuario', usuario.id, 10, 900);
        await salvarPerfil(usuario, { ...dados, aceitoEm: new Date().toISOString() });
        cookiesResposta.push(limparRascunho(config));
        return responder(200, { etapa: 'concluido', destino: destinoAposCadastro(corpo.destino) });
      }
      if (acao === "verificar-email") {
        const email = normalizarEmail(corpo.email);
        if (Object.keys(corpo).some(chave => chave !== "email") || !emailValido(email)) falhar(400, "Informe um e-mail válido.", { email: "Informe um e-mail válido." });
        await consumir("verificar-email-ip", ip, 30, 900);
        await consumir("verificar-email-endereco", email, 10, 900);
        if (await (dependencias.emailCadastrado ?? emailCadastrado)(email)) {
          const mensagem = "Este e-mail já possui uma conta. Entre ou recupere sua senha.";
          falhar(409, mensagem, { email: mensagem });
        }
        return responder(200, { etapa: "email-disponivel" });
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
        cookiesResposta.push(limparRascunho(config), limparCookieSessao(config));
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
      const perfil = await consultarPerfil(usuario);
      return responder(200, { etapa: perfil?.id === usuario.id ? 'email-confirmado' : 'perfil-pendente', email: usuario.email });
    } catch (erro) {
      // Não registrar a exceção: bibliotecas podem incluir senha, cookie ou código.
      const conhecido = erro instanceof ErroCadastro || erro instanceof ErroSessao;
      responder(conhecido ? erro.status : 503, {
        mensagem: conhecido ? erro.message : "Não foi possível concluir a solicitação. Tente novamente mais tarde.",
        ...(conhecido && erro.confirmacaoPendente ? { confirmacaoPendente: true } : {}),
        ...(erro instanceof ErroCadastro && erro.campos ? { campos: erro.campos } : {}),
      });
    }
  };
}

export default criarHandlerCadastro();
