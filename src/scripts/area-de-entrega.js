// Liga os dados de entrega aos campos da página e atualiza os resultados da pesquisa.
import { deliveryCities } from "../config/entrega.js";
import { filterNeighborhoods } from "./filtro-de-entrega.js";
import { mountNavigation } from "../components/navegacao.js";

// Insere o menu no contêiner marcado no HTML. Os caminhos abaixo partem desta página.
mountNavigation(document.querySelector("[data-navigation]"), {
  destinations: {
    "Programa de Fidelidade": "programa-fidelidade.html",
    "Localização": "localizacao.html",
    "Área de Entrega": "area-de-entrega.html",
    "Termos de Uso": "termos-de-uso.html",
    "Política de Privacidade": "politica-de-privacidade.html",
  },
});

// Guarda referências aos campos e à lista para atualizar a tela sem recarregá-la.
const citySelect = document.querySelector("#cidade");
const searchInput = document.querySelector("#buscar-bairro");
const list = document.querySelector("#lista-bairros");
const results = document.querySelector("#resultado-bairros");
const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

// Cria as opções do seletor a partir da configuração, sem repetir cidades no HTML.
for (const city of deliveryCities) {
  const option = document.createElement("option");
  option.value = city.id;
  option.textContent = city.name;
  citySelect.append(option);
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
renderNeighborhoods();
