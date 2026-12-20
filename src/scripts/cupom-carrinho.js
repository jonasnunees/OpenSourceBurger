/** @file Controla a aplicação e a revalidação do cupom conforme a seleção e a sessão. */
import {
  guardarCupomPedido,
  lerCupomPedido,
  removerCupomDaUrl,
} from "./cupom-pedido.js";
import { normalizarCodigo } from "./regras-cupons.js";
import { observarSessao, solicitarAuth, urlLogin } from "./sessao.js";

/** Localiza um controle obrigatório antes de instalar os eventos do cupom.
 * @param {Document|Element} raiz Onde procurar.
 * @param {string} seletor Seletor do controle.
 * @returns {Element} Controle encontrado.
 * @throws {Error} Se faltar um elemento obrigatório do carrinho.
 */
function obrigatorio(raiz, seletor) {
  const elemento = raiz.querySelector(seletor);
  if (!elemento)
    throw new Error(`Elemento obrigatório do carrinho ausente: ${seletor}`);
  return elemento;
}

/**
 * Vincula o formulário ao resumo do carrinho.
 * @param {Function} money Formatador de centavos.
 * @returns {Function} Atualizador chamado quando a seleção muda.
 * @throws {Error} Se faltar um controle obrigatório ou o destino da finalização.
 */
export function montarCupomCarrinho(money) {
  const resumo = obrigatorio(document, ".cart-summary");
  const painel = obrigatorio(resumo, "[data-cart-coupon]");
  const form = obrigatorio(painel, "form");
  const campo = obrigatorio(form, '[name="cupom"]');
  const aplicar = obrigatorio(form, '[type="submit"]');
  const remover = obrigatorio(form, "[data-cart-coupon-remove]");
  const aviso = obrigatorio(form, '[role="status"]');
  const login = obrigatorio(form, "[data-cart-coupon-login]");
  const linha = obrigatorio(resumo, "[data-cart-discount-row]");
  const finalizar = obrigatorio(resumo, ".cart-action");
  // Mesmo ocultos, desconto e login são necessários quando o estado mudar.
  const valorDesconto = obrigatorio(linha, "dd");
  const valorSubtotal = obrigatorio(resumo, "[data-cart-subtotal]");
  const valorTotal = obrigatorio(resumo, "[data-cart-total]");
  const destino = finalizar.getAttribute("href");
  if (!destino) throw new Error("Falta o destino da finalização no carrinho.");
  let codigoSugerido = normalizarCodigo(
    new URL(location.href).searchParams.get("cupom"),
  );
  if (!codigoSugerido) removerCupomDaUrl();
  let itens = [],
    subtotal = 0,
    codigo = "",
    versao = 0,
    pendente = false;
  let semConta = false;

  /**
   * Recalcula o total exibido a partir do subtotal.
   * @param {number} [desconto] Desconto em centavos.
   * @returns {void}
   */
  function mostrarDesconto(desconto = 0) {
    linha.hidden = desconto === 0;
    valorDesconto.textContent = desconto ? `− ${money(desconto)}` : "";
    valorSubtotal.textContent = money(subtotal);
    valorTotal.textContent = money(subtotal - desconto);
  }

  /** Cancela a validação anterior e restaura o destino sem cupom.
   * @returns {void}
   */
  function limparAplicacao() {
    // Uma conferência anterior não pode reaplicar um desconto removido.
    versao++;
    pendente = false;
    codigo = "";
    guardarCupomPedido("");
    finalizar.href = destino;
    campo.readOnly = false;
    aplicar.disabled = false;
    remover.hidden = true;
    mostrarDesconto();
  }

  /**
   * Aplica apenas o resultado da validação mais recente.
   * @param {string} candidato Código informado.
   * @param {string} acao Aplicação ou revalidação.
   * @returns {Promise<void>} Conclui a atualização.
   */
  async function conferir(candidato, acao) {
    limparAplicacao();
    const atual = versao;
    pendente = true;
    codigo = candidato;
    remover.hidden = acao === "aplicar-carrinho";
    const enviados = itens;
    campo.value = candidato;
    campo.readOnly = true;
    aplicar.disabled = true;
    login.hidden = true;
    aviso.textContent = "Conferindo cupom…";
    try {
      const { resultado } = await solicitarAuth("cupons", {
        acao,
        codigo: candidato,
        itens,
      });
      if (atual !== versao) return;
      if (enviados !== itens) return conferir(candidato, "validar-carrinho");
      const desconto = resultado?.cupom?.desconto;
      if (
        !Number.isSafeInteger(resultado?.subtotal) ||
        !Number.isSafeInteger(desconto) ||
        desconto < 0 ||
        desconto > resultado.subtotal ||
        resultado.cupom.codigo !== candidato
      ) {
        throw new Error("Não foi possível conferir o cupom. Tente novamente.");
      }
      subtotal = resultado.subtotal;
      if (!guardarCupomPedido(codigo))
        finalizar.href = `${destino}?cupom=${encodeURIComponent(codigo)}`;
      remover.hidden = false;
      mostrarDesconto(desconto);

      aviso.textContent = "Cupom aplicado.";
    } catch (erro) {
      if (atual !== versao) return;
      if (enviados !== itens) return conferir(candidato, "validar-carrinho");
      limparAplicacao();
      login.hidden = erro.status !== 401;
      aviso.textContent = erro.message;
    } finally {
      if (atual === versao) pendente = false;
    }
  }

  login.href = urlLogin();
  finalizar.addEventListener("click", (event) => {
    if (!pendente) return;
    event.preventDefault();
    painel.open = true;
    campo.focus();
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (aplicar.disabled) return;
    if (semConta) {
      login.hidden = false;
      aviso.textContent = "Entre com uma conta confirmada para usar cupons.";
      return;
    }
    const candidato = normalizarCodigo(campo.value);
    if (!candidato) {
      aviso.textContent = "Informe um código válido.";
      return;
    }
    void conferir(candidato, "aplicar-carrinho");
  });
  remover.addEventListener("click", () => {
    limparAplicacao();
    campo.value = "";
    aviso.textContent = "Cupom removido.";
    campo.focus();
  });
  observarSessao(({ tipo }) => {
    if (["verificando", "erro"].includes(tipo)) return;
    semConta = ["visitante", "pendente"].includes(tipo);
    login.hidden = !semConta;
    if (!semConta) return;
    limparAplicacao();
    aviso.textContent = "";
  });

  /**
   * Revalida o desconto quando o carrinho muda.
   * @param {Object[]} selecao Itens atuais.
   * @param {boolean} [restaurar] Indica a leitura do código salvo.
   * @returns {void}
   */
  return (selecao, restaurar) => {
    const candidato = restaurar ? lerCupomPedido() : codigo;
    itens = selecao.map(({ productId, quantity, selections, notes }) => ({
      productId,
      quantity,
      selections,
      notes: notes ?? "",
    }));
    subtotal = selecao.reduce(
      (soma, item) => soma + item.price * item.quantity,
      0,
    );
    painel.hidden = !itens.length;
    campo.disabled = !itens.length;
    if (itens.length && candidato && !semConta) {
      painel.open = true;
      // Mudanças durante a consulta ficam agrupadas. Só o envio explícito pode receber um cupom.
      if (pendente && candidato === codigo) mostrarDesconto();
      else void conferir(candidato, "validar-carrinho");
    } else {
      limparAplicacao();
    }
    if (candidato && (!itens.length || semConta)) {
      campo.value = "";
      aviso.textContent = "";
    }
    if (itens.length && codigoSugerido) {
      if (!candidato) campo.value = codigoSugerido;
      painel.open = true;
      codigoSugerido = "";
      removerCupomDaUrl();
    }
  };
}
