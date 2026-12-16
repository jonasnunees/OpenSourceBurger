// O servidor consulta somente o CEP: não encaminha nome, conta ou endereço do cliente.
export default async function cep(req,res) {
  res.setHeader('Cache-Control','no-store'); res.setHeader('Content-Type','application/json; charset=utf-8');
  const parametros=new URL(req.url,'http://localhost').searchParams;
  if(req.method!=='GET' || parametros.getAll('cep').length!==1 || [...parametros.keys()].some(k=>k!=='cep') || !/^\d{8}$/.test(parametros.get('cep'))) {
    res.statusCode=400; res.end('{}'); return;
  }
  try {
    const r=await fetch(`https://viacep.com.br/ws/${parametros.get('cep')}/json/`,{signal:AbortSignal.timeout(8000),redirect:'error'});
    if(!r.ok) throw new Error();
    const d=await r.json();
    res.end(JSON.stringify(d.erro?{erro:true}:Object.fromEntries(['logradouro','bairro','localidade','uf'].map(k=>[k,typeof d[k]==='string'?d[k].slice(0,200):'']))));
  } catch {res.statusCode=503; res.end('{}');}
}
