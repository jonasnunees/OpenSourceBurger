import { normalizarCodigo } from './regras-cupons.js';

const chave = 'osb:cupom-pedido:v1';

export function lerCupomPedido() {
  try { return normalizarCodigo(sessionStorage.getItem(chave)); }
  catch { return ''; }
}

export function guardarCupomPedido(codigo) {
  try {
    if (codigo) sessionStorage.setItem(chave, codigo);
    else sessionStorage.removeItem(chave);
    return true;
  } catch { return false; }
}
