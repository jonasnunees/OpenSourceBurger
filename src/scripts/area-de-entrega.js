import { deliveryCities } from "../config/entrega.js";
import { filterNeighborhoods } from "./filtro-de-entrega.js";
import { mountNavigation } from "../components/navegacao.js";

mountNavigation(document.querySelector("[data-navigation]"), {
  destinations: {
    "Programa de Fidelidade": "programa-fidelidade.html",
    "Localização": "localizacao.html",
    "Área de Entrega": "area-de-entrega.html",
    "Termos de Uso": "termos-de-uso.html",
    "Política de Privacidade": "politica-de-privacidade.html",
  },
});

const citySelect = document.querySelector("#cidade");
const searchInput = document.querySelector("#buscar-bairro");
const list = document.querySelector("#lista-bairros");
const results = document.querySelector("#resultado-bairros");
const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

for (const city of deliveryCities) {
  const option = document.createElement("option");
  option.value = city.id;
  option.textContent = city.name;
  citySelect.append(option);
}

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
  list.replaceChildren(...rows);
  const count = neighborhoods.length;
  results.textContent = count === 0
    ? "Nenhum bairro encontrado."
    : count === 1 ? "1 bairro encontrado." : `${count} bairros encontrados.`;
}

citySelect.addEventListener("change", renderNeighborhoods);
searchInput.addEventListener("input", renderNeighborhoods);
renderNeighborhoods();
