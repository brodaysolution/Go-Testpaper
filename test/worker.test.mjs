import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { readMessages } from '../worker/index.js';

const env = { ANTHROPIC_API_KEY: 'x', MODEL: 'm', ASK_LIMIT: { limit: async () => ({ success: true }) } };
const post = (body, origin = 'https://go.test') => new Request('https://go.test/api/ask', { method: 'POST', body, headers: { Origin: origin } });

test('mesej dibersihkan dan mesti berakhir dengan pengguna', () => {
  const u = { role: 'user', content: 'a'.repeat(900) }, a = { role: 'assistant', content: 'ok' };
  assert.equal(readMessages(JSON.stringify({ messages: [a, u] })).length, 1);
  assert.equal(readMessages(JSON.stringify({ messages: [u] }))[0].content.length, 500);
  assert.throws(() => readMessages(JSON.stringify({ messages: [u, a] })));
  assert.throws(() => readMessages(JSON.stringify({ messages: [{ role: 'system', content: 'x' }] })));
});
test('permintaan yang tak sah ditolak sebelum AI dipanggil', async () => {
  assert.equal((await worker.fetch(post('{}', 'https://lain.test'), env)).status, 403);
  assert.equal((await worker.fetch(post('{}'), env)).status, 400);
  assert.equal((await worker.fetch(post('{}'), { ...env, ANTHROPIC_API_KEY: '' })).status, 503);
  assert.equal((await worker.fetch(post('{}'), { ...env, ASK_LIMIT: { limit: async () => ({ success: false }) } })).status, 429);
});
