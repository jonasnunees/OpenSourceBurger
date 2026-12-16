// A mesma normalização é aplicada no banco para comparar cidade, UF e bairro.
export const normalizarEntrega = valor => valor.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ');
export const ufsEntrega = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
export function validarArea(dados) {
  if (!dados || !['bairro','cidade'].every(k=>typeof dados[k]==='string' && dados[k].trim().length>=1 && dados[k].length<=150) ||
      !ufsEntrega.includes(dados.uf) || typeof dados.disponivel!=='boolean' || !Number.isSafeInteger(dados.taxa) || dados.taxa<0 || dados.taxa>2147483647) throw new Error('Confira bairro, cidade, UF e taxa de entrega.');
  return dados;
}
export function taxaEmCentavos(valor) {
  if(typeof valor!=='string' || !/^\d{1,8}([,.]\d{1,2})?$/.test(valor.trim())) throw new Error('Informe a taxa em reais com até duas casas decimais.');
  const [reais,centavos='']=valor.trim().replace(',','.').split('.');
  const taxa=Number(reais)*100+Number(centavos.padEnd(2,'0'));
  if(taxa>2147483647) throw new Error('A taxa excede o limite permitido.');
  return taxa;
}
export function encontrarArea(areas,endereco) {
  return areas.find(a=>a.disponivel && normalizarEntrega(a.bairro)===normalizarEntrega(endereco.neighborhood) &&
    normalizarEntrega(a.cidade)===normalizarEntrega(endereco.city) && a.uf===endereco.state);
}
