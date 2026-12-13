// Conecta a prévia da conta ao menu já utilizado nas outras páginas.
// O componente mantém Minha Conta, Meus Cupons e Meus Pedidos apontando para o login.
import { mountNavigation } from "../components/navegacao.js";

mountNavigation(document.querySelector("[data-navigation]"));

// Os links para login, carrinho e Meus pontos usam a navegação nativa do HTML.
// Não habilitamos Sair nem preenchemos o perfil: essas ações precisam de uma sessão real.
// A futura integração deve consultar a sessão no serviço de autenticação e autorizar
// a leitura dos dados no backend, sem confiar em indicadores do armazenamento local.
