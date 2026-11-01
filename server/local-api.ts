/**
 * Adapta as solicitações do servidor local ao formato usado pelos manipuladores da API.
 * Permite que o desenvolvimento local use as rotas da aplicação.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import products from '../api/products.ts';
import admin from '../api/admin.ts';
import staffLogin from '../api/staff-login.ts';
import account from '../api/account.ts';
import addresses from '../api/addresses.ts';
import orders from '../api/orders.ts';
import checkout from '../api/checkout.ts';
import confirmation from '../api/order-confirmation.ts';
import store from '../api/store.ts';
import loyalty from '../api/loyalty.ts';
import coupons from '../api/coupons.ts';
import reviews from '../api/reviews.ts';

const routes = new Map([
  ['/api/admin', admin],
  ['/api/staff-login', staffLogin],
  ['/api/products', products],
  ['/api/account', account],
  ['/api/addresses', addresses],
  ['/api/orders', orders],
  ['/api/checkout', checkout],
  ['/api/order-confirmation', confirmation],
  ['/api/store', store],
  ['/api/loyalty', loyalty],
  ['/api/coupons', coupons],
  ['/api/reviews', reviews],
]);

export async function handleApiRequest(incoming: IncomingMessage, outgoing: ServerResponse) {
  try {
    const url = new URL(incoming.url ?? '/', `http://${incoming.headers.host ?? 'localhost:3000'}`);
    const route = routes.get(url.pathname);
    const headers = new Headers();
    for (const [key, value] of Object.entries(incoming.headers)) {
      if (value !== undefined) headers.set(key, Array.isArray(value) ? value.join(', ') : value);
    }
    let body: string | undefined;
    if (incoming.method !== 'GET' && incoming.method !== 'HEAD') {
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const part of incoming) {
        const chunk = Buffer.from(part);
        size += chunk.length;
        if (size > 65536) {
          outgoing.writeHead(413, { 'Content-Type': 'application/json' });
          outgoing.end(
            JSON.stringify({ error: { code: 'INVALID_INPUT', message: 'Dados muito grandes.' } }),
          );
          return;
        }
        chunks.push(chunk);
      }
      body = Buffer.concat(chunks).toString('utf8');
    }
    const response = route
      ? await route.fetch(new Request(url, { method: incoming.method, headers, body }))
      : Response.json(
          { error: { code: 'NOT_FOUND', message: 'Recurso não encontrado.' } },
          { status: 404 },
        );
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    outgoing.end(await response.text());
  } catch {
    outgoing.writeHead(500, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    outgoing.end(
      JSON.stringify({ error: { code: 'UNAVAILABLE', message: 'Serviço indisponível.' } }),
    );
  }
}
