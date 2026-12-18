import { operarCupons } from './cupons.js';
import { prepararResgate } from '../src/scripts/regras-resgate.js';
import { consultarPontos } from './fidelidade.js';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { obterBanco, listarProdutos } from './banco.js';
import { calcularRevisao } from '../src/scripts/regras-finalizacao.js';
import { consultarAtendimento } from './atendimento.js';
import { consultarAreasEntrega } from './entrega.js';
import { consultarPremios } from './premios.js';
import { operarEnderecos } from './enderecos.js';
import { idEnderecoValido, mesmoEndereco, validarEndereco } from '../src/scripts/regras-enderecos.js';

export const hash = valor => createHash('sha256').update(JSON.stringify(valor)).digest('hex');
// A imagem é apresentação, fora da comparação comercial feita pelo banco.
export const catalogoComercial = produtos => produtos.map(({imageUrl,modalidades,...produto})=>produto);
// Uma revisão assinada vincula a concordância aos valores atuais, por dez minutos.
export function assinarRevisao(dados, dono, config, agora = Date.now()) {
  const expira = agora + 600000;
  const assinatura = createHmac('sha256',config.segredo).update(JSON.stringify([dados,dono,expira])).digest('hex');
  return { expira, assinatura };
}
function conferirRevisao(token, dados, dono, config) {
  if (!token || !Number.isSafeInteger(token.expira) || token.expira < Date.now() || token.expira > Date.now()+600000 || !/^[a-f0-9]{64}$/.test(token.assinatura)) return false;
  const esperado=createHmac('sha256',config.segredo).update(JSON.stringify([dados,dono,token.expira])).digest('hex');
  return timingSafeEqual(Buffer.from(esperado),Buffer.from(token.assinatura));
}
export async function operarPedidoBanco(acao, usuario, chave=null, segredo=null, entrada=null, dados=null, catalogo=null) {
  const sql=await obterBanco();
  const [,linhas]=await sql.transaction([
    sql`SELECT set_config('osb.user_id', ${usuario?.id ?? ''}, true)`,
    sql`SELECT osb.web_order(${acao},${chave}::uuid,${segredo ? hash(segredo) : null},${entrada ? hash(entrada) : null},${dados ? JSON.stringify(dados) : null}::jsonb,${catalogo ? JSON.stringify(catalogoComercial(catalogo).sort((a,b)=>a.id.localeCompare(b.id,'en'))) : null}::jsonb) AS resultado`,
  ],{fetchOptions:{signal:AbortSignal.timeout(15000)}});
  return linhas[0].resultado;
}
// Dependências injetáveis permitem verificar reenvio e falhas sem criar pedidos comerciais.
export async function processarPedido(corpo, usuario, config, deps={}) {
  const banco=deps.banco ?? operarPedidoBanco;
  const falhar=(status,mensagem)=>{throw Object.assign(new Error(mensagem),{status});};
  if (!['revisar','registrar','consultar'].includes(corpo.acao)) falhar(400,'Ação inválida.');
  if (corpo.acao !== 'revisar') {
    if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(corpo.chave ?? '') || !/^[a-f0-9]{64}$/.test(corpo.segredo ?? '')) falhar(400,'Tentativa inválida.');
    const salvo=await banco('consultar',usuario,corpo.chave,corpo.segredo);
    if (salvo) {
      // A função de registro compara também o conteúdo original da tentativa.
      if (corpo.acao==='registrar') return {pedido:await banco('registrar',usuario,corpo.chave,corpo.segredo,corpo.entrada)};
      return {pedido:salvo};
    }
    if (corpo.acao==='consultar') return {pedido:null};
  }
  const aberta = deps.aberta ? await deps.aberta() : (await (deps.atendimento ?? consultarAtendimento)()).aberta;
  if (!aberta) falhar(409,'A loja está fechada ou com novos pedidos pausados. Você pode consultar o catálogo e voltar depois.');
  if ((corpo.entrada?.identificacao==='conta') !== Boolean(usuario)) falhar(401,'Entre novamente ou escolha continuar como visitante.');
  if (usuario && corpo.entrada.modalidade==='entrega') {
    if (!idEnderecoValido(corpo.entrada.enderecoId)) falhar(400,'Confirme um endereço cadastrado para a entrega.');
    const lista=await (deps.enderecos ?? operarEnderecos)(usuario,'enderecos');
    const salvo=lista.find(e=>e.id===corpo.entrada.enderecoId);
    const {dados,erros}=validarEndereco({...corpo.entrada.endereco,padrao:false});
    if (!salvo || Object.keys(erros).length || !mesmoEndereco(salvo.data,dados)) {
      falhar(409,'O endereço cadastrado mudou ou foi removido. Recarregue a finalização e confirme o endereço novamente.');
    }
  }
  const produtos=await (deps.produtos ?? listarProdutos)();
  let resgate;
  if (corpo.entrada?.resgate) {
    if (!usuario?.confirmado) falhar(401,'Entre com uma conta confirmada para resgatar.');
    if (corpo.entrada.cupom) falhar(400,'Cupom não pode ser combinado com resgate.');
    resgate=prepararResgate(corpo.entrada.resgate,produtos,await (deps.premios ?? consultarPremios)());
    const saldo=await (deps.pontos ?? consultarPontos)(usuario);
    if (BigInt(saldo.saldo)<BigInt(resgate.pontos)) falhar(409,'Saldo insuficiente para este prêmio.');
  }
  // O troco é comparado ao total após o desconto real, nunca ao valor do navegador.
  const areas=corpo.entrada?.modalidade==='entrega' ? await (deps.areas ?? consultarAreasEntrega)() : [];
  const dados=calcularRevisao(corpo.entrada,produtos,{adiarTroco:Boolean(corpo.entrada?.cupom),areas});
  if (resgate) dados.resgate=resgate;
  if (corpo.entrada.cupom) {
    if (corpo.entrada.resgate) falhar(400,'Cupom não pode ser combinado com resgate.');
    dados.cupom=await (deps.cupons ?? operarCupons)(usuario,{acao:'validar',codigo:corpo.entrada.cupom,subtotal:dados.subtotal});
    dados.total-=dados.cupom.desconto;
  }
  if(dados.pagamento.precisaTroco && dados.pagamento.trocoPara<dados.total) falhar(400,'O valor para troco deve ser suficiente para o total.');
  if (corpo.acao==='revisar') return {dados,revisao:assinarRevisao(dados,usuario?.id ?? null,config)};
  if (!conferirRevisao(corpo.revisao,dados,usuario?.id ?? null,config)) falhar(409,'Os valores ou dados mudaram, ou a revisão expirou. Revise novamente antes de registrar.');
  return {pedido:await banco('registrar',usuario,corpo.chave,corpo.segredo,corpo.entrada,dados,produtos)};
}
