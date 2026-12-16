// Valores monetários em centavos; percentual em pontos-base (100 = 1%).
export function normalizarCodigo(valor) {
  if (typeof valor !== 'string') return '';
  const codigo = valor.trim().toUpperCase();
  return /^[A-Z0-9_-]{3,40}$/.test(codigo) ? codigo : '';
}
export function validarCampanha(c) {
  const erro = () => { throw Object.assign(new Error('Confira código, valores, datas e público da campanha.'), { status: 400 }); };
  if (!c || !normalizarCodigo(c.codigo) || !['fixo','percentual'].includes(c.tipo)) erro();
  for (const nome of ['valor','minimo','teto']) if (!Number.isSafeInteger(c[nome]) || c[nome] < (nome === 'minimo' ? 0 : 1) || c[nome] > 10000000) erro();
  if (c.tipo === 'percentual' && c.valor > 10000) erro();
  if (c.limite !== null && (!Number.isSafeInteger(c.limite) || c.limite < 1 || c.limite > 10000000)) erro();
  if (![c.inicio,c.distribuicaoFim,c.usoFim].every(d => typeof d === 'string' && Number.isFinite(Date.parse(d))) || Date.parse(c.inicio) >= Date.parse(c.distribuicaoFim) || Date.parse(c.distribuicaoFim) > Date.parse(c.usoFim)) erro();
  if (!Array.isArray(c.publico) || c.publico.length > 100 || c.publico.some(e => typeof e !== 'string' || e.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))) erro();
  return c;
}
