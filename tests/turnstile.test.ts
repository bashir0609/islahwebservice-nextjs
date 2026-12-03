import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTurnstileVerifier } from '../src/server/turnstile';
test('Turnstile rejects missing tokens and missing credentials', async () => {
  assert.equal(await createTurnstileVerifier('secret')(''), 'invalid');
  assert.equal(await createTurnstileVerifier(undefined)('token'), 'unavailable');
});
test('Turnstile verifies hostname and action', async () => {
  for (const [hostname, action, expected] of [
    ['www.islahwebservice.com', 'enquiry', 'valid'],
    ['other.example', 'enquiry', 'invalid'],
    ['www.islahwebservice.com', 'other', 'invalid'],
  ]) {
    const verifier = createTurnstileVerifier('secret', async () => Response.json({ success: true, hostname, action }));
    assert.equal(await verifier('token'), expected);
  }
});
test('Turnstile fails closed on network error', async () => {
  assert.equal(await createTurnstileVerifier('secret', async () => { throw Error('offline'); })('token'), 'unavailable');
});
