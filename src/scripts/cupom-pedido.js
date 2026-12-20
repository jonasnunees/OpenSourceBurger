/** @file Transporta somente o código do cupom. O servidor decide se há desconto. */
import { normalizarCodigo } from './regras-cupons.js';

const chave = 'osb:cupom-pedido:v1';

/** @returns {string} Código normalizado ou vazio quando indisponível. */
export function lerCupomPedido() {
  try {
    const salvo = sessionStorage.getItem(chave);
    const codigo = normalizarCodigo(salvo);
    if (salvo !== null && !codigo) sessionStorage.removeItem(chave);
    return codigo;
  }
  catch { return ''; }
}

/**
 * @param {string} codigo Código aplicado ou vazio para remover.
 * @returns {boolean} Se a aba conseguiu persistir a alteração.
 */
export function guardarCupomPedido(codigo) {
  const valido = normalizarCodigo(codigo);
  try {
    if (valido) sessionStorage.setItem(chave, valido);
    else sessionStorage.removeItem(chave);
    return !codigo || !!valido;
  } catch { return false; }
}

/**
 * Remove apenas o parâmetro consumido, sem recarregar nem perder o estado da página.
 * @returns {void}
 */
export function removerCupomDaUrl() {
  const url = new URL(location.href);
  if (!url.searchParams.has('cupom')) return;
  url.searchParams.delete('cupom');
  try { history.replaceState(history.state, '', url); }
  catch { /* O histórico pode estar bloqueado. A compra continua na mesma página. */ }
}
