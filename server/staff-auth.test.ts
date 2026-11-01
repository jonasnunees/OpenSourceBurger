import assert from 'node:assert/strict';
import { scryptSync } from 'node:crypto';
import { test } from 'node:test';
import type { AddressInfo } from 'node:net';
import {
  checkStaffOrigin,
  createStaffSession,
  requireStaffIdentity,
  staffCookie,
  verifyStaffPassword,
} from './staff-auth.ts';

test('staff login: password, signed session, cookie and origin', async () => {
  const previous = process.env.STAFF_SESSION_SECRET;
  process.env.STAFF_SESSION_SECRET = 'synthetic-secret-at-least-32-characters';
  try {
    const encoded = 'salt:' + scryptSync('a-test-password', 'salt', 64).toString('hex');
    assert.equal(await verifyStaffPassword('a-test-password', encoded), true);
    assert.equal(await verifyStaffPassword('wrong-password', encoded), false);
    assert.equal(await verifyStaffPassword('anything', 'broken'), false);
    const token = await createStaffSession('portfolio-admin');
    const request = new Request('https://example.com/api/admin', {
      headers: { cookie: 'osb_staff=' + token },
    });
    assert.equal(await requireStaffIdentity(request), 'portfolio-admin');
    await assert.rejects(
      requireStaffIdentity(
        new Request(request.url, { headers: { cookie: 'osb_staff=' + token + 'x' } }),
      ),
      /expirou/,
    );
    assert.match(
      staffCookie(request, token),
      /HttpOnly; SameSite=Strict; Path=\/api; Max-Age=3600; Secure/,
    );
    assert.match(staffCookie(request, ''), /Max-Age=0/);
    assert.throws(
      () =>
        checkStaffOrigin(new Request(request.url, { headers: { origin: 'https://attacker.com' } })),
      /Origem/,
    );
    checkStaffOrigin(new Request(request.url, { headers: { origin: 'https://example.com' } }));
  } finally {
    if (previous === undefined) delete process.env.STAFF_SESSION_SECRET;
    else process.env.STAFF_SESSION_SECRET = previous;
  }
});

test('local API preserves the request host when checking staff origin', async () => {
  const { createServer } = await import('node:http');
  const { handleApiRequest } = await import('./local-api.ts');
  const server = createServer(handleApiRequest);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const address = server.address() as AddressInfo;
    const origin = `http://127.0.0.1:${address.port}`;
    const request = (source: string) =>
      fetch(origin + '/api/staff-login', {
        method: 'POST',
        headers: { origin: source, 'content-type': 'application/json' },
        body: JSON.stringify({ username: 'unknown', password: 'invalid' }),
      });
    assert.equal((await request(origin)).status, 401);
    assert.equal((await request('https://attacker.com')).status, 403);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
});
