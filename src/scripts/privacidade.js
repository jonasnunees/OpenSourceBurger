// Inicializa os recursos compartilhados da página de privacidade: menu e retorno ao topo.
import { setupBackToTop } from "./voltar-ao-topo.js";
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

setupBackToTop();
