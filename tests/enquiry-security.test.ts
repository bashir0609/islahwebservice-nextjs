import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRuntimeHandler } from '../src/server/runtime';
import { kinds } from '../src/server/enquiries';

const input = { name: 'Synthetic Buyer', email: 'buyer@example.test', message: 'Please discuss this synthetic research project.', consent: 'on', source_page: '/contact', turnstile_token: 'test-token' };
function fixture(secret: string | undefined = 'test-secret', environment: Record<string, string | undefined> = {}) {
  const calls: string[] = [];
  const handler = createRuntimeHandler({ NODE_ENV: 'production', VERCEL_ENV: 'production', RESEND_API_KEY: 're_test', TURNSTILE_SECRET_KEY: secret, ...environment }, undefined, {
    fetch: async (url, init) => {
      calls.push(String(url));
      if (String(url) === 'https://challenges.cloudflare.com/turnstile/v0/siteverify') return Response.json({ success: new URLSearchParams(String(init?.body)).get('response') !== 'invalid-token', hostname: 'www.islahwebservice.com', action: 'enquiry' });
      assert.equal(String(url), 'https://api.resend.com/emails', 'Unexpected provider access');
      return Response.json({ id: 'synthetic-receipt' });
    },
  });
  return { calls, send: (patch: object, kind?: typeof kinds[number], key = randomUUID()) => handler(new Request('https://www.islahwebservice.com/api/' + (kind ?? 'enquiries'), {
    method: 'POST', headers: { origin: 'https://www.islahwebservice.com', 'content-type': 'application/json', 'idempotency-key': key },
    body: JSON.stringify({ ...input, ...(kind ? {} : { kind: 'contact' }), ...patch }),
  }), kind) };
}

for (const environment of [
  { NODE_ENV: 'production', VERCEL_ENV: 'production' },
  { NODE_ENV: 'production', VERCEL_ENV: 'preview' },
  { NODE_ENV: 'production', VERCEL_ENV: undefined },
  { NODE_ENV: 'development', VERCEL_ENV: undefined },
  { NODE_ENV: 'test', VERCEL_ENV: undefined },
  { NODE_ENV: undefined, VERCEL_ENV: undefined },
]) {
  test(`email capability requires CAPTCHA: ${JSON.stringify(environment)}`, async () => {
    for (const kind of [...kinds, undefined]) {
      const missingSecret = fixture('', environment);
      assert.equal((await missingSecret.send({}, kind)).status, 503);
      assert.deepEqual(missingSecret.calls, []);
      const f = fixture('test-secret', environment);
      assert.equal((await f.send({ turnstile_token: undefined }, kind)).status, 403);
      assert.deepEqual(f.calls, []);
      assert.equal((await f.send({ turnstile_token: 'invalid-token' }, kind)).status, 403);
      assert.deepEqual(f.calls, ['https://challenges.cloudflare.com/turnstile/v0/siteverify']);
      assert.equal((await f.send({}, kind)).status, 200);
      assert.deepEqual(f.calls, [
        'https://challenges.cloudflare.com/turnstile/v0/siteverify',
        'https://challenges.cloudflare.com/turnstile/v0/siteverify',
        'https://api.resend.com/emails',
      ]);
    }
  });
}

test('local development and test mocks need no CAPTCHA and perform no provider calls', async () => {
  for (const NODE_ENV of ['development', 'test']) {
    const f = fixture('', { NODE_ENV, VERCEL_ENV: undefined, RESEND_API_KEY: undefined });
    const response = await f.send({ turnstile_token: undefined });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.mode, 'mock');
    assert.equal(body.delivered, false);
    assert.equal(body.stored, false);
    assert.deepEqual(f.calls, []);
  }
});

test('honeypot and missing consent reject every alias and unified endpoint before provider access', async () => {
  for (const kind of [...kinds, undefined]) {
    for (const patch of [{ website_confirm: 'bot' }, { consent: undefined }, { consent: 'off' }]) {
      const f = fixture();
      assert.equal((await f.send(patch, kind)).status, 422);
      assert.deepEqual(f.calls, []);
    }
  }
});

test('production missing CAPTCHA configuration fails closed without email or verification traffic', async () => {
  const f = fixture('');
  assert.equal((await f.send({})).status, 503);
  assert.deepEqual(f.calls, []);
});

test('link-heavy spam is rejected after challenge verification without email delivery', async () => {
  const f = fixture();
  assert.equal((await f.send({ message: 'https://spam.example.test '.repeat(12) })).status, 422);
  assert.deepEqual(f.calls, ['https://challenges.cloudflare.com/turnstile/v0/siteverify']);
});

test('fresh challenge retry with identical idempotency key returns success without another email', async () => {
  const f = fixture();
  const key = randomUUID();
  assert.equal((await f.send({}, undefined, key)).status, 200);
  assert.equal((await f.send({ turnstile_token: 'fresh-token' }, undefined, key)).status, 200);
  assert.equal(f.calls.filter(url => url === 'https://api.resend.com/emails').length, 1);
});
