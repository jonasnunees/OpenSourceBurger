// Liga os dados de entrega aos campos da página e atualiza os resultados da pesquisa.
import { validarArea, normalizarEntrega } from './regras-entrega.js';
let deliveryCities=[];
import { filterNeighborhoods } from "./filtro-de-entrega.js";
import { mountNavigation } from "../components/navegacao.js";

// Insere o menu no contêiner marcado no HTML. Os destinos comuns são resolvidos pelo componente.
mountNavigation(document.querySelector("[data-navigation]"));

// Guarda referências aos campos e à lista para atualizar a tela sem recarregá-la.
const citySelect = document.querySelector("#cidade");
const searchInput = document.querySelector("#buscar-bairro");
const list = document.querySelector("#lista-bairros");
const results = document.querySelector("#resultado-bairros");
const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

// Cria as opções do seletor a partir da configuração, sem repetir cidades no HTML.
function preencherCidades() {
citySelect.replaceChildren();
for (const city of deliveryCities) {
  const option = document.createElement("option");
  option.value = city.id;
  option.textContent = city.name;
  citySelect.append(option);
}
}

// Busca a cidade selecionada, filtra seus bairros e recria a lista com as taxas formatadas.
function renderNeighborhoods() {
  const city = deliveryCities.find(({ id }) => id === citySelect.value);
  const neighborhoods = filterNeighborhoods(city?.neighborhoods ?? [], searchInput.value);
  const rows = neighborhoods.map(({ name, fee }) => {
    const row = document.createElement("div");
    const neighborhood = document.createElement("dt");
    const price = document.createElement("dd");
    neighborhood.textContent = name;
    price.textContent = currency.format(fee);
    row.append(neighborhood, price);
    return row;
  });
// Substitui os resultados anteriores para não acumular linhas a cada pesquisa.
  list.replaceChildren(...rows);
  const count = neighborhoods.length;
  results.textContent = count === 0
    ? "Nenhum bairro encontrado."
    : count === 1 ? "1 bairro encontrado." : `${count} bairros encontrados.`;
}

// Mudanças na cidade ou no texto refazem a consulta; a chamada final mostra a lista inicial.
citySelect.addEventListener("change", renderNeighborhoods);
searchInput.addEventListener("input", renderNeighborhoods);
let consulta=0;
async function carregar() {
  const numero=++consulta;
  citySelect.disabled=true;searchInput.disabled=true;list.replaceChildren();
  results.textContent='Consultando bairros e taxas.';
  const tentar=document.querySelector('[data-entrega-tentar]');tentar.hidden=true;
  try {
    const resposta=await fetch('/api/entrega',{cache:'no-store',signal:AbortSignal.timeout(10000)});
    if(!resposta.ok) throw new Error('consulta');
    const {dados}=await resposta.json();
    if(!Array.isArray(dados)) throw new Error('dados');
    dados.forEach(validarArea);
    if(numero!==consulta) return;
    const cidades=new Map();
    for(const area of dados.filter(a=>a.disponivel)) {
      const id=JSON.stringify([normalizarEntrega(area.cidade),area.uf]);
      if(!cidades.has(id)) cidades.set(id,{id,name:`${area.cidade}/${area.uf}`,neighborhoods:[]});
      cidades.get(id).neighborhoods.push({name:area.bairro,fee:area.taxa/100});
    }
    deliveryCities=[...cidades.values()];preencherCidades();
    citySelect.disabled=false;searchInput.disabled=false;renderNeighborhoods();
    if(!deliveryCities.length) results.textContent='Nenhuma área de entrega disponível no momento. Você pode escolher retirada.';
  } catch {
    if(numero!==consulta) return;
    deliveryCities=[];citySelect.replaceChildren();results.textContent='Não foi possível consultar os bairros e taxas.';tentar.hidden=false;
  }
}
document.querySelector('[data-entrega-tentar]').addEventListener('click',()=>void carregar());
window.addEventListener('pageshow',()=>void carregar());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void carregar();else consulta++;});
void carregar();
