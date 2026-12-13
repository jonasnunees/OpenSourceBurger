import { mountNavigation } from "../components/navigation.js";

mountNavigation(document.querySelector("[data-navigation]"), {
  destinations: { "Termos de Uso": "termos-de-uso.html" },
});
