export const ROUTES = [
  { path: '/termos-de-uso', label: 'Termos de Uso' },
  { path: '/politica-de-privacidade', label: 'Política de Privacidade' },
  { path: '/meus-cupons', label: 'Meus Cupons' },
  { path: '/pedido-confirmado', label: 'Pedido confirmado' },
  { path: '/', label: 'Início' },
  { path: '/promocoes', label: 'Promoções' },
  { path: '/cardapio', label: 'Cardápio' },
  { path: '/localizacao', label: 'Localização' },
  { path: '/area-de-entrega', label: 'Área de Entrega' },
  { path: '/carrinho', label: 'Meu carrinho' },
  { path: '/pedido-visitante', label: 'Pedido como visitante' },
  { path: '/endereco-de-entrega', label: 'Endereço de entrega' },
  { path: '/modalidade', label: 'Modalidade' },
  { path: '/finalizar-pedido', label: 'Finalizar pedido' },
  { path: '/finalizar-pedido-entrega', label: 'Finalizar pedido com entrega' },
  { path: '/login', label: 'Entrar' },
  { path: '/cadastro', label: 'Cadastrar' },
  { path: '/recuperar-senha', label: 'Recuperar senha' },
  { path: '/redefinir-senha', label: 'Redefinir senha' },
  { path: '/meus-dados', label: 'Meus dados' },
  { path: '/programa-fidelidade', label: 'Programa de Fidelidade' },
  { path: '/minha-conta', label: 'Minha conta' },
  { path: '/enderecos', label: 'Meus endereços' },
  { path: '/meus-pedidos', label: 'Meus pedidos' },
  { path: '/editar-endereco', label: 'Novo ou editar endereço' },
  { path: '/componentes', label: 'Componentes' },
] as const;

export function getRoutePath(hash: string): string {
  const path = hash.replace(/^#/, '').split(/[?#]/, 1)[0] || '/';
  return path.length > 1 ? path.replace(/\/+$/, '') : path;
}
