import { storeLocation, storeDirectionsUrl, storeMapUrl } from "../config/estabelecimento.js";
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

document.querySelector(".location-address").textContent = storeLocation.address;

const routeContainer = document.querySelector("[data-location-route]");
const routeLink = document.createElement("a");
routeLink.className = "location-route";
routeLink.href = storeDirectionsUrl;
routeLink.target = "_blank";
routeLink.rel = "noopener noreferrer";
routeLink.append(...routeContainer.childNodes);
routeContainer.replaceWith(routeLink);

const map = document.createElement("iframe");
map.title = `Mapa da região: ${storeLocation.address}`;
map.src = storeMapUrl;
map.loading = "lazy";
map.referrerPolicy = "no-referrer-when-downgrade";
map.allowFullscreen = true;
document.querySelector("[data-location-map]").replaceChildren(map);
