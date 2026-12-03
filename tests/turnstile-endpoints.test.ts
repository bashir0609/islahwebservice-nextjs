import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRuntimeHandler } from '../src/server/runtime';
import { kinds } from '../src/server/enquiries';
function fixture() {
  const used = new Set<string>();
  let delivered = 0;
  const handler = createRuntimeHandler({ NODE_ENV: 'production', VERCEL_ENV: 'production', RESEND_API_KEY: 're_test', TURNSTILE_SECRET_KEY: 'test-secret' }, undefined, {
    fetch: async (url, init) => {
      if (String(url).includes('siteverify')) {
        const token = new URLSearchParams(String(init?.body)).get('response') ?? '';
        const success = token.startsWith('valid-') && !used.has(token);
        used.add(token);
        return Response.json({ success, hostname: 'www.islahwebservice.com', action: 'enquiry' });
      }
      delivered++;
      return Response.json({ id: 'test-message' });
    },
  });
  const send = (kind: typeof kinds[number], token?: string, message = 'Please provide a project quote.', key = randomUUID()) => handler(new Request('https://www.islahwebservice.com/api/' + kind, {
    method: 'POST', headers: { origin: 'https://www.islahwebservice.com', 'content-type': 'application/json', 'idempotency-key': key },
    body: JSON.stringify({ name: 'Example Client', email: 'client@example.com', message, consent: 'on', source_page: '/contact', turnstile_token: token }),
  }), kind);
  return { send, delivered: () => delivered };
}
test('all enquiry aliases reject absent and invalid tokens before delivery', async () => {
  const f = fixture();
  for (const kind of kinds) {
    assert.equal((await f.send(kind)).status, 403);
    assert.equal((await f.send(kind, 'invalid')).status, 403);
  }
  assert.equal(f.delivered(), 0);
});
test('valid challenge delivers once; replay and fresh-token duplicate are rejected', async () => {
  const f = fixture();
  assert.equal((await f.send('contact', 'valid-1')).status, 200);
  assert.equal((await f.send('contact', 'valid-1')).status, 403);
  assert.equal((await f.send('contact', 'valid-2')).status, 409);
  assert.equal(f.delivered(), 1);
});
test('verified sender budget blocks sixth request', async () => {
  const f = fixture();
  for (let i = 0; i < 5; i++) assert.equal((await f.send('contact', 'valid-' + i, 'Distinct project request ' + i)).status, 200);
  assert.equal((await f.send('contact', 'valid-6', 'Another distinct request')).status, 429);
  assert.equal(f.delivered(), 5);
});
