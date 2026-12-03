import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createBrevoEnquirySync } from '../src/server/brevo-enquiries';
import { createEnquiryHandler } from '../src/server/enquiries';
import { createRuntimeHandler } from '../src/server/runtime';
import { sendEnquiryNotification } from '../src/server/resend-service';

const env = { BREVO_API_KEY: 'test-only-credential', BREVO_ENQUIRY_SYNC_ENABLED: 'true', BREVO_ENQUIRY_LIST_ID: '20' };
const enquiry = { name: 'Test Buyer', email: 'Buyer@Example.test', company: 'Example', website: 'https://example.test', message: 'Please discuss a business research project.', source_page: '/contact' as const, consent: 'on' as const, website_confirm: '' };
const input = () => ({ kind: 'contact' as const, enquiry, idempotencyKey: randomUUID() });
const account = { email: 'islahwebservice@gmail.com', companyName: 'Islah Web Service' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
type Call = { url: string; method: string; body?: Record<string, unknown> };
function sync(responses: Response[]) {
  const calls: Call[] = [];
  const fetch: typeof globalThis.fetch = async (url, options) => {
    calls.push({ url: String(url), method: options?.method ?? 'GET', body: options?.body ? JSON.parse(String(options.body)) : undefined });
    assert.equal(options?.redirect, 'error');
    assert.equal(options?.cache, 'no-store');
    return responses.shift() ?? json({ error: 'unexpected_request' }, 500);
  };
  return { calls, run: createBrevoEnquirySync(env, { fetch, now: () => new Date('2026-12-02T00:00:00Z') })! };
}
const contact = (attributes: Record<string, unknown> = {}, rest: object = {}) => ({ id: 900, email: enquiry.email.toLowerCase(), emailBlacklisted: false, attributes, ...rest });

test('CRM configuration fails closed without explicit enablement, credential or exact inbound list', () => {
  for (const config of [{}, { ...env, BREVO_API_KEY: '' }, { ...env, BREVO_ENQUIRY_SYNC_ENABLED: 'false' }, { ...env, BREVO_ENQUIRY_LIST_ID: '21' }]) {
    assert.equal(createBrevoEnquirySync(config), undefined);
  }
});
test('new inbound contacts normalize email, record enquiry-only consent and remain suppressed from marketing', async () => {
  const { calls, run } = sync([json(account), json({}, 404), json({ id: 900 }, 201)]);
  assert.equal(await run(input()), 'created');
  assert.deepEqual(calls[2].body?.listIds, [20]);
  assert.equal(calls[2].body?.email, 'buyer@example.test');
  assert.equal(calls[2].body?.emailBlacklisted, true);
  assert.equal(calls[2].body?.updateEnabled, false);
  assert.equal(calls[2].body?.forceMerge, false);
  const attributes = calls[2].body?.attributes as Record<string, unknown>;
  assert.equal(attributes.IWS_MARKETING_CONSENT, false);
  assert.equal(attributes.OPT_IN, false);
  assert.equal(attributes.IWS_CONSENT_SOURCE, 'WEBSITE_ENQUIRY_RESPONSE_ONLY');
  assert.equal(attributes.IWS_CONSENT_AT, '2026-12-02T00:00:00.000Z');
  assert.ok(!JSON.stringify(calls).includes(enquiry.message));
  assert.ok(calls.every(call => !/smtp|campaign|automation|deals/.test(call.url)));
});
test('wrong account, lookup errors, malformed contacts and missing provenance fail closed', async () => {
  for (const response of [json({ ...account, email: 'automotcentre1@gmail.com' }), json({}, 401)]) {
    const { run, calls } = sync([response]);
    assert.equal(await run(input()), 'unavailable'); assert.equal(calls.length, 1);
  }
  for (const lookup of [json({}, 429), json({})]) {
    const { run, calls } = sync([json(account), lookup]);
    assert.equal(await run(input()), 'unavailable'); assert.equal(calls.length, 2);
  }
  const { run, calls } = sync([]);
  assert.equal(await run({ ...input(), enquiry: { ...enquiry, source_page: undefined } }), 'unavailable');
  assert.equal(calls.length, 0);
});
test('suppressed, unsubscribed and personal or unclassified contacts receive no writes', async () => {
  for (const [attributes, rest, outcome] of [
    [{ IWS_CONTACT_TYPE: 'BUSINESS_PROSPECT' }, { emailBlacklisted: true }, 'suppressed'],
    [{ IWS_CONTACT_TYPE: 'CLIENT' }, { listUnsubscribed: [21] }, 'suppressed'],
    [{ IWS_CONTACT_TYPE: 'CLIENT', IWS_SUPPRESSION_REASON: 'COMPLAINT' }, {}, 'suppressed'],
    [{ IWS_CONTACT_TYPE: 'PERSONAL' }, {}, 'review_required'],
    [{}, {}, 'review_required'],
  ] as const) {
    const { run, calls } = sync([json(account), json(contact(attributes, rest))]);
    assert.equal(await run(input()), outcome); assert.equal(calls.length, 2);
  }
});
test('existing clients preserve identity, consent, list membership and lifecycle', async () => {
  const attributes = { IWS_CONTACT_TYPE: 'CLIENT', IWS_LIFECYCLE_STAGE: 'CUSTOMER', IWS_MARKETING_CONSENT: true };
  const { run, calls } = sync([json(account), json(contact(attributes)), new Response(null, { status: 204 })]);
  assert.equal(await run(input()), 'updated');
  const body = calls[2].body!;
  assert.deepEqual(Object.keys(body), ['attributes']);
  assert.deepEqual(Object.keys(body.attributes as object).sort(), ['IWS_LAST_ENQUIRY_KEY','IWS_LEAD_SOURCE','IWS_SERVICE_INTEREST','IWS_SOURCE_PAGE']);
  assert.equal(calls[2].url, 'https://api.brevo.com/v3/contacts/900');
});
test('duplicate email races reconcile without merging or resubscribing and identical keys do not write again', async () => {
  const data = input();
  const existing = contact({ IWS_CONTACT_TYPE: 'BUSINESS_ENQUIRY', IWS_SUPPRESSION_REASON: 'ENQUIRY_ONLY', IWS_LAST_ENQUIRY_KEY: data.idempotencyKey }, { emailBlacklisted: true });
  const { run, calls } = sync([json(account), json({}, 404), json({ code: 'duplicate_parameter' }, 400), json(existing)]);
  assert.equal(await run(data), 'duplicate'); assert.equal(calls.length, 4);
  const direct = sync([json(account), json(existing)]);
  assert.equal(await direct.run(data), 'duplicate'); assert.equal(direct.calls.length, 2);
});
test('provider failures do not expose errors or initiate extra writes', async () => {
  const run = createBrevoEnquirySync(env, { fetch: async () => { throw new Error('private-provider-detail'); } })!;
  assert.equal(await run(input()), 'unavailable');
});
function request(key: string, patch: object = {}) {
  return new Request('https://www.islahwebservice.com/api/contact', { method: 'POST', headers: {
    origin: 'https://www.islahwebservice.com', 'content-type': 'application/json', 'idempotency-key': key,
  }, body: JSON.stringify({ ...enquiry, ...patch }) });
}
test('concurrent retries send one notification and one CRM handoff; pending conflicts reject', async () => {
  let emailCalls = 0, crmCalls = 0;
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const handler = createEnquiryHandler({ environment: 'production', emailSender: async () => { emailCalls++; await gate; return { ok: true }; }, crmSync: async () => { crmCalls++; return 'created'; } });
  const key = randomUUID();
  const first = handler(request(key), 'contact');
  // Wait until the first delivery actually begins, without relying on elapsed time.
  while (!emailCalls) await new Promise(resolve => setImmediate(resolve));
  const second = handler(request(key), 'contact');
  assert.equal((await handler(request(key, { name: 'Different buyer' }), 'contact')).status, 409);
  release();
  assert.deepEqual((await Promise.all([first, second])).map(res => res.status), [200, 200]);
  assert.equal(emailCalls, 1); assert.equal(crmCalls, 1);
  assert.equal((await handler(request(key), 'contact')).status, 200);
  assert.equal(emailCalls, 1); assert.equal(crmCalls, 1);
});
test('CRM failure cannot turn a delivered enquiry into a failed or duplicate notification', async () => {
  let count = 0;
  const handler = createEnquiryHandler({ environment: 'production', emailSender: async () => { count++; return { ok: true }; }, crmSync: async () => { throw new Error('CRM down'); } });
  const key = randomUUID();
  assert.equal((await handler(request(key), 'contact')).status, 200);
  assert.equal((await handler(request(key), 'contact')).status, 200);
  assert.equal(count, 1);
});
test('preview deployments never sync Brevo even when flags and credential are present', async () => {
  const urls: string[] = [];
  const handler = createRuntimeHandler({ ...env, NODE_ENV: 'production', VERCEL_ENV: 'preview', RESEND_API_KEY: 're_test', TURNSTILE_SECRET_KEY: 'test-secret' }, undefined, { fetch: async url => {
    urls.push(String(url));
    if (String(url) === 'https://challenges.cloudflare.com/turnstile/v0/siteverify') return json({ success: true, hostname: 'www.islahwebservice.com', action: 'enquiry' });
    assert.equal(String(url), 'https://api.resend.com/emails');
    return json({ id: 'test-message' });
  } });
  assert.equal((await handler(request(randomUUID(), { turnstile_token: 'test-token' }), 'contact')).status, 200);
  assert.deepEqual(urls, ['https://challenges.cloudflare.com/turnstile/v0/siteverify', 'https://api.resend.com/emails']);
});
test('Resend notification keeps identical body and provider idempotency key across retries', async () => {
  const requests: RequestInit[] = [];
  const options = { apiKey: 're_test', fetch: (async (_url, init) => { requests.push(init!); return json({ id: 'message' }); }) as typeof fetch };
  const data = input();
  await sendEnquiryNotification(data, options); await sendEnquiryNotification({ ...data, idempotencyKey: data.idempotencyKey.toUpperCase() }, options);
  assert.equal(requests[0].body, requests[1].body);
  assert.equal(new Headers(requests[0].headers).get('Idempotency-Key'), `iws-enquiry/${data.idempotencyKey}`);
});
