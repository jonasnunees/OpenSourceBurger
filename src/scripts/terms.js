import { setupBackToTop } from "./back-to-top.js";
import { mountNavigation } from "../components/navigation.js";

mountNavigation(document.querySelector("[data-navigation]"), {
  destinations: {
    "Programa de Fidelidade": "programa-fidelidade.html",
    "Localização": "localizacao.html",
    "Área de Entrega": "area-de-entrega.html",
    "Termos de Uso": "termos-de-uso.html",
    "Política de Privacidade": "politica-de-privacidade.html",
  },
});

setupBackToTop();
