import { createServer } from 'node:http';
import { handleApiRequest } from '../server/local-api.ts';

createServer(handleApiRequest).listen(Number(process.env.PORT ?? 3000), '127.0.0.1', () =>
  console.log(`API local em http://localhost:${process.env.PORT ?? 3000}`),
);
