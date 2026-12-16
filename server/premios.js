import { obterBanco } from './banco.js';
export async function consultarPremios(){const sql=await obterBanco();const [r]=await sql.transaction([sql`SELECT osb.rewards_web() AS dados`],{readOnly:true,fetchOptions:{signal:AbortSignal.timeout(10000)}});if(!Array.isArray(r[0]?.dados))throw new Error('Prêmios indisponíveis');return r[0].dados;}
