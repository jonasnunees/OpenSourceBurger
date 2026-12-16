import { lojaAberta } from '../src/scripts/regras-finalizacao.js';
export default function atendimento(req,res) {
  res.setHeader('Cache-Control','no-store'); res.setHeader('Content-Type','application/json; charset=utf-8');
  if(req.method!=='GET') { res.statusCode=405; res.setHeader('Allow','GET'); res.end('{}'); return; }
  res.end(JSON.stringify({aberta:lojaAberta(),agora:new Date().toISOString()}));
}
