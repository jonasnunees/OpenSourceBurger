/** @file Preenche endereço, rota e mapa a partir da configuração compartilhada. */
import { storeLocation, storeDirectionsUrl, storeMapUrl } from "../config/estabelecimento.js";
import { mountNavigation } from "../components/navegacao.js";

const endereco = document.querySelector(".location-address");
const routeContainer = document.querySelector("[data-location-route]");
const mapa = document.querySelector("[data-location-map]");
if (!endereco || !routeContainer || !mapa) {
  throw new Error("A página de localização exige endereço, rota e mapa.");
}

mountNavigation(document.querySelector("[data-navigation]"));
endereco.textContent = storeLocation.address;

// Preserva o texto da rota e o aviso acessível de abertura em nova aba.
const routeLink = document.createElement("a");
routeLink.className = "location-route";
routeLink.href = storeDirectionsUrl;
routeLink.target = "_blank";
// Evita que a página externa controle a aba de origem e que receba seu endereço como referência.
routeLink.rel = "noopener noreferrer";
routeLink.append(...routeContainer.childNodes);
routeContainer.replaceWith(routeLink);

// O iframe incorpora o mapa; loading lazy adia seu carregamento até ele se aproximar da área visível.
const map = document.createElement("iframe");
map.title = `Mapa da região: ${storeLocation.address}`;
map.src = storeMapUrl;
map.loading = "lazy";
map.referrerPolicy = "strict-origin-when-cross-origin";
map.allowFullscreen = true;
mapa.replaceChildren(map);
