import { obterBanco } from './banco.js';
import { validarAtendimento } from '../src/scripts/regras-atendimento.js';
// A resposta contém apenas horários e situação pública, sem dados da equipe.
export async function consultarAtendimento() {
  const sql=await obterBanco();
  const [linhas]=await sql.transaction([sql`SELECT osb.service_state_web() AS dados`],{readOnly:true,fetchOptions:{signal:AbortSignal.timeout(10000)}});
  const dados=linhas[0]?.dados;
  validarAtendimento(dados);
  if(typeof dados.aberta!=='boolean') throw new Error('Atendimento indisponível');
  return dados;
}
