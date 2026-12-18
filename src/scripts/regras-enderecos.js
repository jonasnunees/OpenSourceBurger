// A mesma validação é usada no navegador e no servidor.
export const camposEndereco = { destinatario: ['recipient',150], cep: ['postalCode',8], rua: ['street',200], numero: ['number',20], complemento: ['complement',200], bairro: ['neighborhood',150], cidade: ['city',150], uf: ['state',2], referencia: ['reference',200] };
export const idEnderecoValido = id => typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
export const mesmoEndereco = (a,b) => Object.values(camposEndereco).every(([chave])=>(a?.[chave] ?? '')===(b?.[chave] ?? ''));
export function validarEndereco(entrada) {
  const dados = {}, erros = {};
  for (const [campo,[chave,max]] of Object.entries(camposEndereco)) {
    const valor = typeof entrada[campo] === 'string' ? entrada[campo].trim() : '';
    dados[chave] = campo === 'uf' ? valor.toUpperCase() : valor;
    if ((!valor && !['complemento','referencia'].includes(campo)) || valor.length > max) erros[campo] = 'Confira este campo.';
  }
  if (!/^\d{8}$/.test(dados.postalCode)) erros.cep = 'Informe os 8 números do CEP.';
  if (!'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ').includes(dados.state)) erros.uf = 'Informe uma UF válida.';
  if (typeof entrada.padrao !== 'boolean' || Object.keys(entrada).some(k => ![...Object.keys(camposEndereco),'id','padrao'].includes(k))) erros.formulario = 'Dados inválidos.';
  if (entrada.id !== undefined && !idEnderecoValido(entrada.id)) erros.formulario = 'Endereço inválido.';
  return { dados, erros };
}
