import { consultarPremios } from '../server/premios.js';
export function criarRotaPremios(consultar=consultarPremios){return async(req,res)=>{res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');if(req.method!=='GET'){res.statusCode=405;res.setHeader('Allow','GET');res.end('{}');return;}try{res.end(JSON.stringify({dados:await consultar()}));}catch{res.statusCode=503;res.end(JSON.stringify({erro:'Não foi possível consultar os prêmios.'}));}};}
export default criarRotaPremios();
