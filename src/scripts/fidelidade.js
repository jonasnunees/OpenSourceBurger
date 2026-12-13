import { setupBackToTop } from "./voltar-ao-topo.js";
import { mountNavigation } from "../components/navegacao.js";
import { loyaltyRewards, rewardsPageSize } from "../config/fidelidade.js";
import { filterRewards } from "./regras-de-fidelidade.js";

mountNavigation(document.querySelector("[data-navigation]"), {
  destinations: {
    "Programa de Fidelidade": "programa-fidelidade.html",
    "Localização": "localizacao.html",
    "Área de Entrega": "area-de-entrega.html",
    "Termos de Uso": "termos-de-uso.html",
    "Política de Privacidade": "politica-de-privacidade.html",
  },
});

const tabsContainer = document.querySelector(".loyalty-tabs");
const panels = [...document.querySelectorAll(".loyalty-panel")];
const tabs = [...tabsContainer.querySelectorAll("a")].map((link, index) => {
  const button = document.createElement("button");
  button.type = "button";
  button.id = link.id;
  button.textContent = link.textContent;
  button.setAttribute("role", "tab");
  button.setAttribute("aria-controls", panels[index].id);
  link.replaceWith(button);
  return button;
});
tabsContainer.setAttribute("role", "tablist");
panels.forEach((panel, index) => {
  panel.setAttribute("role", "tabpanel");
  panel.setAttribute("aria-labelledby", tabs[index].id);
  panel.tabIndex = 0;
});

const search = document.querySelector("#buscar-premio");
const list = document.querySelector("#lista-premios");
const template = document.querySelector("#modelo-premio");
const results = document.querySelector("#resultado-premios");
const moreButton = document.querySelector("[data-load-more]");
const pointsState = document.querySelector("#estado-pontos");
const number = new Intl.NumberFormat("pt-BR");
let filtered = [];
let visibleCount = 0;
let activePanel;
function appendRewards({ animate = false } = {}) {
  if (activePanel !== "premios") return;
  const fragment = document.createDocumentFragment();
  const next = filtered.slice(visibleCount, visibleCount + rewardsPageSize);
  let firstNewRow;
  for (const reward of next) {
    const row = template.content.cloneNode(true);
    row.querySelector("[data-reward-name]").textContent = reward.name;
    row.querySelector(".loyalty-reward-points").textContent = reward.available
      ? `${number.format(reward.requiredPoints)} pontos`
      : "Temporariamente indisponível — valor pendente";
    const image = row.querySelector("[data-reward-image]");
    image.src = reward.imageUrl;
    const item = row.querySelector("li");
    if (animate) item.classList.add("loyalty-reward-entering");
    firstNewRow ??= item;
    fragment.append(row);
  }
  list.append(fragment);
  visibleCount += next.length;
  const finished = visibleCount >= filtered.length;
  if (finished && document.activeElement === moreButton && firstNewRow) {
    firstNewRow.tabIndex = -1;
    firstNewRow.focus({ preventScroll: true });
    firstNewRow.addEventListener("blur", () => firstNewRow.removeAttribute("tabindex"), { once: true });
  }
  moreButton.hidden = finished;
  results.textContent = filtered.length === 0
    ? "Nenhum prêmio encontrado."
    : `${visibleCount} de ${filtered.length} prêmios exibidos.`;
}

function resetSearch() {
  filtered = filterRewards(loyaltyRewards, search.value);
  visibleCount = 0;
  list.replaceChildren();
  appendRewards();
}

function selectTab(id) {
  activePanel = panels.some((panel) => panel.id === id) ? id : "premios";
  panels.forEach((panel, index) => {
    const selected = panel.id === activePanel;
    panel.hidden = !selected;
    tabs[index].setAttribute("aria-selected", String(selected));
    tabs[index].tabIndex = selected ? 0 : -1;
  });
  if (activePanel === "meus-pontos") {
    // No login route or authenticated balance service exists in this branch yet.
    pointsState.textContent = "A consulta dos seus pontos ainda não está disponível.";
  }
}

function readHash() {
  selectTab(location.hash.slice(1));
}

function activateTab(index) {
  const id = panels[index].id;
  if (location.hash !== `#${id}`) history.pushState(null, "", `#${id}`);
  selectTab(id);
}

tabs.forEach((tab, index) => {
  tab.addEventListener("click", () => activateTab(index));
  tab.addEventListener("keydown", (event) => {
    const next = event.key === "ArrowRight" ? (index + 1) % tabs.length
      : event.key === "ArrowLeft" ? (index + tabs.length - 1) % tabs.length
        : event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : null;
    if (next === null) return;
    event.preventDefault();
    activateTab(next);
    tabs[next].focus();
  });
});

search.disabled = false;
search.addEventListener("input", resetSearch);
moreButton.setAttribute("aria-controls", list.id);
moreButton.addEventListener("click", () => appendRewards({ animate: true }));
window.addEventListener("hashchange", readHash);
window.addEventListener("popstate", readHash);
document.querySelector("[data-rewards-unavailable]").hidden = true;
document.querySelector("[data-account-unavailable]").hidden = true;
// Fill the initial batch even when a different tab is opened by a direct link.
selectTab("premios");
resetSearch();
readHash();

setupBackToTop({ targetSelector: "#loyalty-title" });
