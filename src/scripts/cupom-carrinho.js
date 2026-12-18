import { guardarCupomPedido, lerCupomPedido } from './cupom-pedido.js';
import { normalizarCodigo } from './regras-cupons.js';
import { observarSessao, solicitarAuth, urlLogin } from './sessao.js';

export function montarCupomCarrinho(money) {
  const resumo = document.querySelector('.cart-summary');
  const painel = resumo.querySelector('[data-cart-coupon]');
  const form = painel.querySelector('form');
  const campo = form.elements.cupom;
  const aplicar = form.querySelector('[type="submit"]');
  const remover = form.querySelector('[data-cart-coupon-remove]');
  const aviso = form.querySelector('[role="status"]');
  const login = form.querySelector('[data-cart-coupon-login]');
  const linha = resumo.querySelector('[data-cart-discount-row]');
  const finalizar = resumo.querySelector('.cart-action');
  const destino = finalizar.getAttribute('href');
  const url = new URL(location.href);
  let codigoSugerido = normalizarCodigo(url.searchParams.get('cupom'));
  let itens = [], subtotal = 0, codigo = '', versao = 0, acaoPendente;
  let semConta = false;

  function mostrarDesconto(desconto = 0) {
    linha.hidden = desconto === 0;
    linha.querySelector('dd').textContent = desconto ? `− ${money(desconto)}` : '';
    resumo.querySelector('[data-cart-subtotal]').textContent = money(subtotal);
    resumo.querySelector('[data-cart-total]').textContent = money(subtotal - desconto);
  }

  function limparAplicacao() {
    versao++;
    acaoPendente = undefined;
    codigo = '';
    guardarCupomPedido('');
    finalizar.href = destino;
    campo.readOnly = false;
    aplicar.disabled = false;
    remover.hidden = true;
    mostrarDesconto();
  }

  async function conferir(candidato, acao) {
    limparAplicacao();
    const atual = versao;
    acaoPendente = acao;
    campo.value = candidato;
    campo.readOnly = true;
    aplicar.disabled = true;
    login.hidden = true;
    aviso.textContent = 'Conferindo cupom…';
    try {
      const { resultado } = await solicitarAuth('cupons', { acao, codigo: candidato, itens });
      if (atual !== versao) return;
      subtotal = resultado.subtotal;
      codigo = resultado.cupom.codigo;
      if (!guardarCupomPedido(codigo)) finalizar.href = `${destino}?cupom=${encodeURIComponent(codigo)}`;
      mostrarDesconto(resultado.cupom.desconto);
      campo.readOnly = true;
      remover.hidden = false;
      aviso.textContent = 'Cupom aplicado.';
    } catch (erro) {
      if (atual !== versao) return;
      campo.readOnly = false;
      aplicar.disabled = false;
      login.hidden = erro.status !== 401;
      aviso.textContent = erro.message;
    } finally {
      if (atual === versao) acaoPendente = undefined;
    }
  }

  login.href = urlLogin();
  finalizar.addEventListener('click', event => {
    if (!acaoPendente) return;
    event.preventDefault();
    painel.open = true;
    campo.focus();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (aplicar.disabled) return;
    if (semConta) {
      login.hidden = false;
      aviso.textContent = 'Entre com uma conta confirmada para usar cupons.';
      return;
    }
    const candidato = normalizarCodigo(campo.value);
    if (!candidato) {
      aviso.textContent = 'Informe um código válido.';
      return;
    }
    void conferir(candidato, 'aplicar-carrinho');
  });
  remover.addEventListener('click', () => {
    limparAplicacao();
    campo.value = '';
    aviso.textContent = 'Cupom removido.';
    campo.focus();
  });
  observarSessao(({ tipo }) => {
    if (['verificando', 'erro'].includes(tipo)) return;
    semConta = ['visitante', 'pendente'].includes(tipo);
    login.hidden = !semConta;
    if (!semConta) return;
    limparAplicacao();
    aviso.textContent = '';
  });

  return (selecao, restaurar) => {
    const candidato = restaurar ? lerCupomPedido() : codigo || (campo.readOnly ? campo.value : '');
    const acao = acaoPendente ?? 'validar-carrinho';
    itens = selecao.map(({ productId, quantity, selections, notes }) => ({
      productId, quantity, selections, notes: notes ?? '',
    }));
    subtotal = selecao.reduce((soma, item) => soma + item.price * item.quantity, 0);
    painel.hidden = !itens.length;
    campo.disabled = !itens.length;
    limparAplicacao();
    if (itens.length && candidato && !semConta) {
      painel.open = true;
      void conferir(candidato, acao);
    } else if (candidato) {
      campo.value = '';
      aviso.textContent = '';
    }
    if (itens.length && codigoSugerido) {
      if (!candidato) campo.value = codigoSugerido;
      painel.open = true;
      codigoSugerido = '';
      url.searchParams.delete('cupom');
      history.replaceState(null, '', url);
    }
  };
}
