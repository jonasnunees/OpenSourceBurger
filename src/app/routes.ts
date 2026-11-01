/**
 * Catálogo dos caminhos de navegação e dos endereços antigos aceitos.
 * Normalizar um caminho significa convertê-lo para o formato usado pela aplicação.
 */
export const ROUTES = [
  { path: '/administracao', label: 'Administração' },
  { path: '/personalizar', label: 'Personalizar produto' },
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

// A tabela de compatibilidade inclui apenas destinos que o componente App consegue exibir.
export const LEGACY_ROUTES: Record<string, string> = Object.fromEntries([
  ['index', '/'],
  ['meu-carrinho', '/carrinho'],
  ['escolher-modalidade', '/modalidade'],
  ...ROUTES.filter((route) => route.path !== '/' && route.path !== '/componentes').map((route) => [
    route.path.slice(1),
    route.path,
  ]),
]);

export function normalizeRoute(value: string): string {
  const [rawPath, ...query] = value.replace(/^#/, '').split('?');
  const path = getRoutePath(rawPath);
  const legacyName = path.replace(/^\/?(?:src\/pages\/)?/, '').replace(/\.html$/, '');
  const destination = Object.hasOwn(LEGACY_ROUTES, legacyName) ? LEGACY_ROUTES[legacyName] : path;
  const params = new URLSearchParams(query.join('?'));
  const redirect = params.get('redirect');
  // Padroniza o destino de retorno uma vez e descarta cadeias de retornos dentro de outros retornos.
  if (redirect) {
    if (/^(?:https?:|\/\/|.*[\\\r\n])/.test(redirect)) params.delete('redirect');
    else {
      const target = normalizeRoute(redirect.split('?')[0]);
      const targetParams = new URLSearchParams(redirect.split('?').slice(1).join('?'));
      targetParams.delete('redirect');
      if (
        ['/login', '/cadastro', '/recuperar-senha', '/redefinir-senha', destination].includes(
          target,
        )
      )
        params.delete('redirect');
      else if (ROUTES.some((route) => route.path === target))
        params.set('redirect', target + (targetParams.size ? '?' + targetParams.toString() : ''));
      else params.delete('redirect');
    }
  }
  return destination + (params.size ? '?' + params.toString() : '');
}
