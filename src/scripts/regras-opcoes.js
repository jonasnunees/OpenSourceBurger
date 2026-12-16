// Preserva os identificadores: desativar não apaga escolhas históricas.
export function validarGrupoOpcoes(g) {
  const texto=(v,max)=>typeof v==='string' && v.trim().length>0 && v.length<=max;
  if(!g || Object.keys(g).some(k=>!['id','name','minSelections','maxSelections','replacesBasePrice','options'].includes(k)) ||
    !texto(g.id,80) || !texto(g.name,100) || !Number.isSafeInteger(g.minSelections) || !Number.isSafeInteger(g.maxSelections) ||
    g.minSelections<0 || g.maxSelections<g.minSelections || g.maxSelections>30 ||
    (g.replacesBasePrice!==undefined && typeof g.replacesBasePrice!=='boolean') ||
    !Array.isArray(g.options) || !g.options.length || g.options.length>30) throw new Error('Confira o grupo e os limites de escolha (0 a 30).');
  if(g.replacesBasePrice && (g.minSelections!==1 || g.maxSelections!==1)) throw new Error('Tamanho ou variante deve exigir exatamente uma escolha.');
  const ids=new Set();
  for(const o of g.options) {
    if(!o || Object.keys(o).some(k=>!['id','name','price','available','exclusive'].includes(k)) || !texto(o.id,80) || ids.has(o.id) || !texto(o.name,100) ||
      !Number.isSafeInteger(o.price) || o.price<(g.replacesBasePrice?1:0) || o.price>2147483647 || typeof o.available!=='boolean' || typeof o.exclusive!=='boolean') throw new Error('Confira nomes, preços e disponibilidade das opções.');
    ids.add(o.id);
  }
  const disponiveis=g.options.filter(o=>o.available);
  const capacidade=Math.max(disponiveis.filter(o=>!o.exclusive).length,disponiveis.some(o=>o.exclusive)?1:0);
  if(g.minSelections>capacidade) throw new Error('As opções disponíveis não atendem ao mínimo exigido. Reduza o mínimo ou reative opções.');
  return g;
}
