import test from 'node:test';
import assert from 'node:assert/strict';
import { verificarCodificacao } from '../scripts/verificar-codificacao.js';

test('arquivos das telas, servidor e migrações usam UTF-8 sem texto corrompido', async () => {
  assert.ok(await verificarCodificacao() > 0);
});
