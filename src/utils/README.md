# Utilitários

Funções puras compartilhadas, sem rede, DOM, React ou armazenamento:

- `money.ts`: valida centavos e converte números em reais na fronteira de dados.
- `format-currency.ts`: apresenta Money como BRL.
- `format-date.ts`: apresenta datas em pt-BR; timestamps usam America/Sao_Paulo
  por padrão (ou o fuso da loja); datas YYYY-MM-DD preservam o dia.
- `format-phone.ts`: apresenta telefones brasileiros fixos e celulares, com ou
  sem DDI 55; valores não reconhecidos permanecem como recebidos.
- `cart-calculations.ts`: preço personalizado, total por item e resumo do pedido.

Carrinho e checkout devem chamar `calculateOrderTotals`; catálogo e
personalização podem usar `calculateUnitPrice`. Quantidades são inteiros
positivos; remova o item quando chegar a zero. Desconto incide no subtotal dos
produtos, é limitado a esse subtotal e arredondado uma única vez para centavos.
A taxa de entrega é somada depois; retirada deve passar taxa zero.
Entradas inválidas e estouros lançam RangeError, nunca viram preços gratuitos.

```ts
import { money } from '../../utils/money.ts';
import { calculateOrderTotals } from '../../utils/cart-calculations';
import { formatCurrency } from '../../utils/format-currency';

const totals = calculateOrderTotals(cart.items, money(500), discount);
const label = formatCurrency(totals.total);
```

## Migração do legado

Os scripts clássicos continuam ativos até a migração das telas. Não importe
esses scripts no React. No serviço de adaptação, converta preços numéricos em
reais com `moneyFromReais`; textos como “A partir de R$ 19,90” precisam ser
normalizados na origem, nunca usados diretamente em cálculos. Converta qty
para quantity, nomes e opções para os contratos e mantenha Leve Também separado.
Converta valores da API para centavos ao ler, e para reais ao gravar somente
se o contrato externo exigir reais. Não salve a moeda formatada como preço.
Cupons percentuais usam percent; cupons fixos e seus limites usam Money.
A elegibilidade de cupons continua sendo responsabilidade do serviço.

Execute `npm test` para verificar regras e formatadores, e `npm run check`
para lint, formatação e tipos. Veja [as convenções](../../docs/organizacao-react.md).
