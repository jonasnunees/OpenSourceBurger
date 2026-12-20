/** @file Inicializa os recursos compartilhados da página de privacidade: menu e retorno ao topo. */
import { setupBackToTop } from "./voltar-ao-topo.js";
import { mountNavigation } from "../components/navegacao.js";

mountNavigation(document.querySelector("[data-navigation]"));
setupBackToTop();
