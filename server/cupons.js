import { listarProdutos, obterBanco } from './banco.js';
import { ErroSessao } from './sessao.js';
import { validarCampanha, normalizarCodigo } from '../src/scripts/regras-cupons.js';
import { calcularProdutos } from '../src/scripts/regras-finalizacao.js';

export async function cotarCupomCarrinho(usuario, corpo, { produtos = listarProdutos, cupons = operarCupons } = {}) {
  if (!usuario?.confirmado) throw new ErroSessao(401, 'Entre com uma conta confirmada para usar cupons.');
  const codigo = normalizarCodigo(corpo.codigo);
  if (!codigo) throw new ErroSessao(400, 'Informe um código válido.');
  const { subtotal } = calcularProdutos(corpo.itens, await produtos());
  const validar = () => cupons(usuario, { acao: 'validar', codigo, subtotal });
  let cupom;
  try {
    cupom = await validar();
  } catch (erro) {
    // Só o clique em Aplicar pode adicionar um cupom novo à conta.
    if (erro.codigo !== 'COUPON_MISSING' || corpo.acao !== 'aplicar-carrinho') throw erro;
    await cupons(usuario, { acao: 'receber', codigo });
    cupom = await validar();
  }
  return { subtotal, cupom };
}

// As funções SQL filtram pelo usuário do provedor, nunca por um ID do formulário.
export async function operarCupons(usuario, corpo) {
  if (!usuario?.confirmado) throw new ErroSessao(401, 'Entre com uma conta confirmada para usar cupons.');
  if (!['listar','receber','validar','campanhas','criar'].includes(corpo?.acao)) throw new ErroSessao(400, 'Operação de cupom inválida.');
  if (corpo.acao === 'criar') {
    try { validarCampanha(corpo); } catch(e) { throw new ErroSessao(400,e.message); }
  }
  if (['receber','validar'].includes(corpo.acao) && !normalizarCodigo(corpo.codigo)) throw new ErroSessao(400, 'Informe um código válido.');
  try {
    const sql = await obterBanco();
    const [, linhas] = await sql.transaction([
      sql`SELECT set_config('osb.user_id', ${usuario.id}, true)`,
      sql`SELECT osb.web_coupon(${corpo.acao}, ${JSON.stringify(corpo)}::jsonb) AS resultado`,
    ], { fetchOptions: { signal: AbortSignal.timeout(15000) } });
    return linhas[0].resultado;
  } catch (e) {
    const mensagens = {
      COUPON_SUSPENDED: 'Esta campanha está suspensa. Remova o cupom para continuar sem o desconto.',
      COUPON_INVALID: 'Código inválido ou indisponível para sua conta.',
      COUPON_EXPIRED: 'Este cupom expirou ou ainda não está no período de uso.',
      COUPON_USED: 'Este cupom já foi utilizado.',
      COUPON_LIMIT: 'O limite de usos desta campanha foi atingido.',
      COUPON_MINIMUM: 'O pedido deixou de atender ao valor mínimo do cupom.',
      COUPON_MISSING: 'Adicione este código em Meus cupons antes de usar.',
      COUPON_CHANGED: 'O cupom ou os valores mudaram. Revise o pedido novamente.',
      CAMPAIGN_EXISTS: 'Já existe uma campanha com este código e outra configuração.',
      FORBIDDEN: 'Sua conta não tem permissão para gerenciar campanhas.',
    };
    const codigo = Object.keys(mensagens).find(c => e.message?.includes(c));
    if (codigo) throw Object.assign(new ErroSessao(codigo === 'FORBIDDEN' ? 403 : 409, mensagens[codigo]), { codigo });
    throw e;
  }
}
