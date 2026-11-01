/**
 * Consulta o serviço ViaCEP para preencher informações de endereço a partir de um CEP.
 */
export async function lookupPostalCode(postalCode: string, signal?: AbortSignal) {
  const digits = postalCode.replace(/\D/g, '');
  if (!/^\d{8}$/.test(digits)) throw new Error('CEP inválido.');
  const timeout = AbortSignal.timeout(10000);
  const response = await fetch(`https://viacep.com.br/ws/${digits}/json/`, {
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  });
  if (!response.ok)
    throw new Error('Não foi possível consultar o CEP. Preencha o endereço manualmente.');
  const data: unknown = await response.json();
  if (!data || typeof data !== 'object') throw new Error('Resposta de CEP inválida.');
  const row = data as Record<string, unknown>;
  if (row.erro)
    throw new Error('CEP não encontrado. Confira o CEP ou preencha o endereço manualmente.');
  if (!['logradouro', 'bairro', 'localidade', 'uf'].every((key) => typeof row[key] === 'string'))
    throw new Error('Resposta de CEP inválida. Preencha o endereço manualmente.');
  return {
    street: row.logradouro as string,
    neighborhood: row.bairro as string,
    city: row.localidade as string,
    state: row.uf as string,
  };
}
