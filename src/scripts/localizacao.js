// Preenche endereço, rota e mapa a partir da configuração compartilhada.
import { storeLocation, storeDirectionsUrl, storeMapUrl } from "../config/estabelecimento.js";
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

// textContent insere o endereço como texto, sem interpretá-lo como código HTML.
document.querySelector(".location-address").textContent = storeLocation.address;

// Substitui o espaço reservado por um link de rota, preservando o texto e o aviso de nova aba.
const routeContainer = document.querySelector("[data-location-route]");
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
map.referrerPolicy = "no-referrer-when-downgrade";
map.allowFullscreen = true;
document.querySelector("[data-location-map]").replaceChildren(map);
