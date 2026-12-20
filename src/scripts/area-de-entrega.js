/** @file Cidades, bairros e taxas de entrega. */
import { dinheiro } from "./formatacao.js";
import { validarArea, normalizarEntrega } from './regras-entrega.js';
import { filterNeighborhoods } from "./filtro-de-entrega.js";
import { mountNavigation } from "../components/navegacao.js";

const tentar = document.querySelector("[data-entrega-tentar]");
const citySelect = document.querySelector("#cidade");
const searchInput = document.querySelector("#buscar-bairro");
const list = document.querySelector("#lista-bairros");
const results = document.querySelector("#resultado-bairros");

if (!citySelect || !searchInput || !list || !results || !tentar) {
  throw new Error("Controles da área de entrega incompletos.");
}

let deliveryCities = new Map();
let consulta = 0;

/**
 * Agrupa bairros por município e UF sem alterar a ordem ou as taxas em centavos.
 * @param {Object[]} areas Resposta da API pública.
 * @returns {Map<string, {name:string, neighborhoods:Array<{name:string, fee:number}>}>} Cidades disponíveis.
 * @throws {Error} Quando a resposta contém uma área inválida.
 */
function agruparCidades(areas) {
  if (!Array.isArray(areas)) throw new Error("Lista de áreas inválida.");
  const cidades = new Map();
  for (const area of areas) {
    validarArea(area);
    if (!area.disponivel) continue;
    const id = JSON.stringify([normalizarEntrega(area.cidade), area.uf]);
    if (!cidades.has(id)) {
      cidades.set(id, { name: `${area.cidade}/${area.uf}`, neighborhoods: [] });
    }
    cidades.get(id).neighborhoods.push({ name: area.bairro, fee: area.taxa });
  }
  return cidades;
}

/**
 * Preserva a cidade selecionada ao retornar à aba se ainda houver cobertura.
 * @returns {void}
 */
function preencherCidades() {
  const anterior = citySelect.value;
  citySelect.replaceChildren();
  for (const [id, city] of deliveryCities) {
    citySelect.append(new Option(city.name, id));
  }
  if (deliveryCities.has(anterior)) citySelect.value = anterior;
}

/**
 * Busca a cidade selecionada, filtra seus bairros e recria a lista com as taxas formatadas.
 * @returns {void}
 */
function renderNeighborhoods() {
  const city = deliveryCities.get(citySelect.value);
  const neighborhoods = filterNeighborhoods(city?.neighborhoods ?? [], searchInput.value);
  const rows = neighborhoods.map(({ name, fee }) => {
    const row = document.createElement("div");
    const neighborhood = document.createElement("dt");
    const price = document.createElement("dd");
    neighborhood.textContent = name;
    price.textContent = dinheiro(fee);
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

/**
 * Atualiza a cobertura. Apenas a consulta mais recente pode mudar a interface.
 * @returns {Promise<void>} Conclui com resultados, vazio confirmado ou opção de repetir.
 */
async function carregarAreas() {
  const numero = ++consulta;
  citySelect.disabled = true;
  searchInput.disabled = true;
  tentar.hidden = true;
  list.replaceChildren();
  results.textContent = "Consultando bairros e taxas.";

  try {
    const resposta = await fetch("/api/entrega", {
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!resposta.ok) throw new Error("Entrega indisponível.");
    const { dados } = await resposta.json();
    if (numero !== consulta) return;
    deliveryCities = agruparCidades(dados);
    preencherCidades();
    if (!deliveryCities.size) {
      results.textContent = "Nenhuma área de entrega disponível no momento. Você pode escolher retirada.";
      return;
    }
    citySelect.disabled = false;
    searchInput.disabled = false;
    renderNeighborhoods();
  } catch {
    if (numero !== consulta) return;
    deliveryCities.clear();
    citySelect.replaceChildren();
    results.textContent = "Não foi possível consultar os bairros e taxas.";
    tentar.hidden = false;
  }
}

mountNavigation(document.querySelector("[data-navigation]"));
// A pesquisa usa a lista já validada, sem consultar a API a cada tecla.
citySelect.addEventListener("change", renderNeighborhoods);
searchInput.addEventListener("input", renderNeighborhoods);
tentar.addEventListener("click", carregarAreas);
window.addEventListener("pageshow", (evento) => {
  if (evento.persisted) void carregarAreas();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) consulta++;
  else void carregarAreas();
});
void carregarAreas();
