import { encontrarArea, validarArea } from './regras-entrega.js';
import { prepareItem } from './regras-cardapio.js';
import { validarEndereco } from './regras-enderecos.js';

export const bandeiras = ['Visa', 'Mastercard', 'Elo', 'American Express', 'Hipercard'];
export const situacaoRegistrado = 'Registrado — confirme o atendimento pelo WhatsApp';

export function calcularRevisao(entrada, produtos, { adiarTroco = false, areas = [] } = {}) {
  const erro = mensagem => { throw Object.assign(new Error(mensagem), { status: 400 }); };
  if (!entrada || !['conta', 'visitante'].includes(entrada.identificacao)) erro('Escolha como deseja se identificar.');
  const nome = typeof entrada.nome === 'string' ? entrada.nome.trim() : '';
  const telefone = typeof entrada.telefone === 'string' ? entrada.telefone.replace(/\D/g, '') : '';
  if (nome.length < 3 || nome.length > 150 || !/^\d{10,11}$/.test(telefone)) erro('Informe nome e WhatsApp com DDD.');
  if (!['entrega', 'retirada'].includes(entrada.modalidade)) erro('Escolha entrega ou retirada.');
  let endereco = null, taxa = 0;
  if (entrada.modalidade === 'entrega') {
    const validacao = validarEndereco({ ...entrada.endereco, padrao: false });
    if (Object.keys(validacao.erros).length) erro('Confira os campos obrigatórios do endereço.');
    endereco = validacao.dados;
    const bairro = encontrarArea(areas,endereco);
    if (!bairro) erro('Endereço fora da área atendida. Confira cidade e bairro ou escolha retirada.');
    validarArea(bairro);
    taxa = bairro.taxa;
  }
  const { itens, subtotal } = calcularProdutos(entrada.itens, produtos, entrada);
  const total = subtotal + taxa;
  const pagamento = entrada.pagamento;
  if (!pagamento || !['dinheiro', 'pix', 'credito', 'debito'].includes(pagamento.forma)) erro('Escolha a forma de pagamento.');
  const pagamentoValidado = { forma: pagamento.forma };
  if (['credito', 'debito'].includes(pagamento.forma)) {
    if (!bandeiras.includes(pagamento.bandeira)) erro('Escolha a bandeira do cartão.');
    pagamentoValidado.bandeira = pagamento.bandeira;
  }
  if (pagamento.forma === 'dinheiro') {
    if (typeof pagamento.precisaTroco !== 'boolean') erro('Informe se precisa de troco.');
    pagamentoValidado.precisaTroco = pagamento.precisaTroco;
    if (pagamento.precisaTroco) {
      if (!Number.isSafeInteger(pagamento.trocoPara) || pagamento.trocoPara < (adiarTroco ? 0 : total) || pagamento.trocoPara > 10000000) erro('O valor para troco deve ser suficiente para o total.');
      pagamentoValidado.trocoPara = pagamento.trocoPara;
    }
  }
  if (typeof entrada.observacoes !== 'string' || entrada.observacoes.length > 300) erro('Observações do pedido devem ter até 300 caracteres.');
  return { nome, telefone, modalidade: entrada.modalidade, endereco, itens, pagamento: pagamentoValidado, observacoes: entrada.observacoes.trim(), subtotal, taxa, total };
}

// No carrinho, a modalidade ainda não foi escolhida.
export function calcularProdutos(selecao, produtos, { modalidade, resgate } = {}) {
  const erro = mensagem => { throw Object.assign(new Error(mensagem), { status: 400 }); };
  if (!Array.isArray(selecao) || (!selecao.length && !resgate) || selecao.length > 200) erro('Revise os produtos do carrinho.');
  const quantidades = new Map();
  const itens = selecao.map(item => {
    if (!item || !Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) erro('Quantidade inválida.');
    const produto = produtos.find(p => p.id === item.productId);
    if(modalidade && produto?.categoryId==='promotions' && !produto.modalidades?.includes(modalidade)) erro('Esta promoção não está disponível para a modalidade escolhida. Escolha outra modalidade ou revise o carrinho.');
    let preparado;
    try { preparado = prepareItem(produto, item.selections); } catch (e) { erro(`${produto?.name ?? 'Produto'}: ${e.message} Revise o carrinho.`); }
    const quantidade = (quantidades.get(item.productId) ?? 0) + item.quantity;
    if (quantidade > 99) erro('O limite é de 99 unidades por produto, somando variantes.');
    quantidades.set(item.productId, quantidade);
    if (typeof item.notes !== 'string' || item.notes.length > 500) erro('Observações do item devem ter até 500 caracteres.');
    return { ...preparado, nome: produto.name, quantity: item.quantity, notes: item.notes.trim(),
      ...(produto.categoryId==='promotions'?{promocao:{descricao:produto.description,modalidades:produto.modalidades}}:{}) };
  });
  const subtotal = itens.reduce((s, i) => s + i.price * i.quantity, 0);
  return { itens, subtotal };
}
