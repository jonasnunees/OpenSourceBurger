/**
 * Fornece descrições e orientações de indexação para cada página.
 * Essas informações ficam no cabeçalho do documento, fora do conteúdo principal da tela.
 */
const PUBLIC_DESCRIPTIONS: Record<string, string> = {
  '/': 'Conheça o cardápio e as promoções do Open Source Burger. Personalize seu pedido e escolha entrega, retirada ou consumo no local.',
  '/cardapio': 'Consulte o cardápio do Open Source Burger e personalize seu pedido.',
  '/promocoes':
    'Confira as promoções do Open Source Burger e as modalidades disponíveis para cada oferta.',
  '/localizacao': 'Consulte a localização e as informações de contato do Open Source Burger.',
  '/area-de-entrega': 'Confira os bairros atendidos e as taxas de entrega do Open Source Burger.',
  '/programa-fidelidade': 'Conheça o programa de fidelidade e os prêmios do Open Source Burger.',
  '/termos-de-uso': 'Leia os termos de uso do Open Source Burger.',
  '/politica-de-privacidade': 'Saiba como o Open Source Burger trata seus dados pessoais.',
};

export function getPageMetadata(path: string) {
  const description = PUBLIC_DESCRIPTIONS[path];
  return {
    description: description ?? 'Acesse sua conta e acompanhe seu pedido no Open Source Burger.',
    robots: description ? 'index, follow' : 'noindex, follow',
  };
}
