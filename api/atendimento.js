import { consultarAtendimento } from '../server/atendimento.js';
export function criarRotaAtendimento(consultar=consultarAtendimento) { return async function atendimento(req,res) {
  res.setHeader('Cache-Control','no-store'); res.setHeader('Content-Type','application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(req.method!=='GET') { res.statusCode=405; res.setHeader('Allow','GET'); res.end('{}'); return; }
  try { res.end(JSON.stringify(await consultar())); }
  catch { res.statusCode=503; res.end(JSON.stringify({erro:'Não foi possível consultar o atendimento. Tente novamente.'})); }
}; }
export default criarRotaAtendimento();
