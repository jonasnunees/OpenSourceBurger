// A consulta do perfil só começa após validação da sessão no servidor.
import { mountNavigation } from "../components/navegacao.js";
import { protegerPaginaPessoal } from "./acesso-pessoal.js";
mountNavigation(document.querySelector("[data-navigation]"));
protegerPaginaPessoal({ perfil: true });
