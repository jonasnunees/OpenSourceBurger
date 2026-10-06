import { createServer } from 'node:http';
import products from '../api/products.ts';
import account from '../api/account.ts';
import addresses from '../api/addresses.ts';
import orders from '../api/orders.ts';

const routes = new Map([
  ['/api/products', products],
  ['/api/account', account],
  ['/api/addresses', addresses],
  ['/api/orders', orders],
]);

createServer(async (incoming, outgoing) => {
  try {
    const url = new URL(incoming.url ?? '/', 'http://localhost:3000');
    const route = routes.get(url.pathname);
    const headers = new Headers();
    for (const [key, value] of Object.entries(incoming.headers)) {
      if (value !== undefined) headers.set(key, Array.isArray(value) ? value.join(', ') : value);
    }
    const response = route
      ? await route.fetch(new Request(url, { method: incoming.method, headers }))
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
}).listen(3000, '127.0.0.1', () => console.log('API local em http://localhost:3000'));
