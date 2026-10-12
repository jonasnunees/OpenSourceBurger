import { readFile, writeFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

interface LegacyOption {
  id: string;
  nome: string;
  preco?: number;
  exclusivo?: boolean;
}
interface LegacyProduct {
  id: string;
  nome: string;
  preco: string;
  desc?: string;
  img?: string;
  tipoPersonalizacao?: string;
  personalizavel?: boolean;
  tamanhos?: LegacyOption[];
  opcionais?: LegacyOption[];
  coberturas?: LegacyOption[];
  sorvetes?: LegacyOption[];
  limSorvete?: number;
  adicionais?: LegacyOption[];
}
interface LegacyCategory {
  id: string;
  nome: string;
  produtos?: LegacyProduct[];
  subcategorias?: { id: string; nome: string; produtos: LegacyProduct[] }[];
}

const source = await readFile('src/scripts/cardapio.js', 'utf8');
const end = source.indexOf('function inferirEmojiProduto');
if (end < 0) throw new Error('Limite dos dados legados não encontrado.');
// Somente as declarações de dados versionadas; não executa UI, rede ou configuração com credenciais.
const categories = runInNewContext(`${source.slice(0, end)}; CARDAPIO`, Object.create(null), {
  timeout: 1000,
}) as LegacyCategory[];
const cents = (value: string | number) => {
  const numeric =
    typeof value === 'number'
      ? value
      : Number(
          value
            .match(/R\$\s*([\d.]+,\d{2})/)?.[1]
            .replaceAll('.', '')
            .replace(',', '.'),
        );
  if (!Number.isFinite(numeric)) throw new Error('Preço inválido no catálogo.');
  return Math.round(numeric * 100);
};
const option = (value: LegacyOption) => ({
  id: value.id,
  name: value.nome,
  price: cents(value.preco ?? 0),
  exclusive: value.exclusivo === true || value.id === 'cob-sem',
  available: true,
});
const productRows = categories.flatMap((category, position) =>
  (category.produtos ?? category.subcategorias?.flatMap((sub) => sub.produtos) ?? []).map(
    (product, index) => ({
      id: product.id,
      categoryId: category.id,
      subcategoryId:
        category.subcategorias?.find((sub) => sub.produtos.includes(product))?.id ?? null,
      subcategoryName:
        category.subcategorias?.find((sub) => sub.produtos.includes(product))?.nome ?? null,
      customizable: product.personalizavel === true,
      startingPrice: product.preco.startsWith('a partir'),
      name: product.nome,
      description: product.desc ?? '',
      imageUrl: product.img ?? null,
      price: cents(product.preco),
      position: index,
      addOns: (product.adicionais ?? []).map(option),
      optionGroups: [
        ...(product.tamanhos
          ? [
              {
                id: 'size',
                name: 'Tamanho',
                minSelections: 1,
                maxSelections: 1,
                replacesBasePrice: true,
                options: product.tamanhos.map(option),
              },
            ]
          : []),
        ...(product.opcionais
          ? [
              {
                id: 'extras',
                name: 'Opcionais',
                minSelections: 0,
                maxSelections: 3,
                options: product.opcionais.map(option),
              },
            ]
          : []),
        ...(product.coberturas
          ? [
              {
                id: 'toppings',
                name: 'Coberturas',
                minSelections: 0,
                maxSelections: 2,
                options: product.coberturas.map(option),
              },
            ]
          : []),
        ...(product.sorvetes
          ? [
              {
                id: 'ice-cream',
                name: 'Sorvete',
                minSelections: 0,
                maxSelections: product.limSorvete ?? 1,
                options: product.sorvetes.map(option),
              },
            ]
          : []),
      ],
      categoryPosition: position,
    }),
  ),
);
const categoryRows = categories.map((category, position) => ({
  id: category.id,
  name: category.nome,
  position,
  pointsPerReal: (
    category.produtos ??
    category.subcategorias?.flatMap((sub) => sub.produtos) ??
    []
  ).some((p) => p.tipoPersonalizacao === 'sanduiche')
    ? 2
    : /doce|brinde/i.test(category.nome)
      ? 0
      : 1,
}));
const promotions = await readFile('src/pages/promocoes.html', 'utf8');
for (const match of promotions.matchAll(
  /data-promo-id="([^"]+)"\s+data-promo-name="([^"]+)"\s+data-promo-preco="([^"]+)"/g,
)) {
  productRows.push({
    id: `promo_${match[1]}`,
    categoryId: 'promotions',
    subcategoryId: null,
    subcategoryName: null,
    customizable: false,
    startingPrice: false,
    name: match[2],
    description: '',
    imageUrl: null,
    price: cents(match[3]),
    position: productRows.length,
    addOns: [],
    optionGroups: [],
    categoryPosition: categories.length,
  });
}
categoryRows.push({
  id: 'promotions',
  name: 'Promoções',
  position: categories.length,
  pointsPerReal: 1,
});
const loyalty = await readFile('src/scripts/programa-fidelidade.js', 'utf8');
const rewardsSource = loyalty.match(/const PREMIOS = (\[[\s\S]*?\n\]);/)?.[1];
if (!rewardsSource) throw new Error('Prêmios não encontrados.');
const rewards = runInNewContext(`(${rewardsSource})`, Object.create(null), { timeout: 1000 }) as {
  nome: string;
  pontos: number;
}[];
const areas = [
  ['baleia', 'Baleia', 300],
  ['base-aero-naval', 'Base Aero Naval', 1000],
  ['boqueirao', 'Boqueirão', 300],
  ['camerum', 'Camerum', 400],
  ['centro', 'Centro', 500],
  ['estacao', 'Estação', 1000],
  ['fluminense', 'Fluminense', 1000],
  ['mossoro', 'Mossoró', 400],
  ['nova-sao-pedro', 'Nova São Pedro', 500],
  ['poco-fundo', 'Poço Fundo', 300],
  ['ponta-da-areia', 'Ponta da Areia', 300],
  ['porto-da-aldeia', 'Porto da Aldeia', 400],
  ['praia-do-sudoeste', 'Praia do Sudoeste', 300],
  ['sao-jose', 'São José', 1000],
];
const seed = {
  categories: categoryRows,
  products: productRows,
  rewards: rewards.map((r, index) => ({
    id: `reward-${index + 1}`,
    name: r.nome,
    requiredPoints: r.pontos,
  })),
  deliveryAreas: areas.map(([id, neighborhood, fee]) => ({
    id,
    neighborhood,
    fee,
    city: 'São Pedro da Aldeia',
    state: 'RJ',
  })),
  openingHours: Array.from({ length: 7 }, (_, weekday) => ({
    weekday,
    opensAt: '00:01',
    closesAt: '23:59',
  })),
};
await writeFile('database/seed.json', `${JSON.stringify(seed, null, 2)}\n`, 'utf8');
console.log(
  `Catálogo extraído: ${productRows.length} produtos, ${categoryRows.length} categorias e ${rewards.length} prêmios.`,
);
