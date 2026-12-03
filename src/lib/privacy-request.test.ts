import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ackText, handlePrivacyRequest, makeReference, parseRequest } from './privacy-request.ts';

const env = { TURNSTILE_SECRET_KEY: 'ts-secret', RESEND_API_KEY: 're-key' };
const now = new Date('2026-12-03T17:00:00Z');

function validForm(extra: Record<string, string> = {}): FormData {
  const f = new FormData();
  const base: Record<string, string> = {
    name: 'Pat Example',
    email: 'pat@example.com',
    type: 'delete',
    state: 'Virginia',
    declaration: 'yes',
    'cf-turnstile-response': 'tok',
    ...extra,
  };
  for (const [k, v] of Object.entries(base)) f.set(k, v);
  return f;
}

// Fake fetch: records calls; Turnstile and Resend answers are configurable.
function fakeFetch(opts: { turnstile?: boolean; inboxOk?: boolean } = {}) {
  const calls: { url: string; body: any }[] = [];
  const fn = (async (url: string, init: RequestInit) => {
    if (url.includes('siteverify')) {
      calls.push({ url, body: init.body });
      return Response.json({ success: opts.turnstile ?? true });
    }
    const body = JSON.parse(String(init.body));
    calls.push({ url, body });
    const isInbox = body.to === 'privacy@concordvoice.com';
    return new Response('{}', { status: isInbox && opts.inboxOk === false ? 500 : 200 });
  }) as unknown as typeof fetch;
  return { fn, calls };
}

const post = (form: FormData) => new Request('https://concordvoice.com/api/privacy-request', { method: 'POST', body: form });

test('parseRequest accepts a valid form and strips control characters', () => {
  const r = parseRequest(validForm({ name: 'Pat\u0007 Example' }));
  assert.ok(r.ok);
  assert.equal(r.value.name, 'Pat Example');
  assert.equal(r.value.agentFor, '');
});

test('parseRequest rejects bad fields', () => {
  const cases: [Record<string, string>, string][] = [
    [{ name: '' }, 'name'],
    [{ name: 'x'.repeat(101) }, 'name'],
    [{ email: 'not an email' }, 'email'],
    [{ email: 'a@b.com\nBcc: c@d.com' }, 'email'],
    [{ type: 'hack' }, 'type'],
    [{ type: 'constructor' }, 'type'],
    [{ state: 'Ontario' }, 'state'],
    [{ agent: 'yes' }, 'agent_for'],
    [{ type: 'other' }, 'details'],
    [{ details: 'x'.repeat(4001) }, 'details'],
    [{ declaration: 'no' }, 'declaration'],
  ];
  for (const [extra, field] of cases) {
    const r = parseRequest(validForm(extra));
    assert.deepEqual(r, { ok: false, field }, JSON.stringify(extra));
  }
});

test('makeReference is dated and uses the safe alphabet', () => {
  assert.equal(makeReference(now, new Uint8Array([0, 1, 31, 32, 255, 8])), 'PR-20261203-AB9A9J');
  assert.match(makeReference(now), /^PR-20261203-[A-HJ-NP-Z2-9]{6}$/);
});

test('ack email carries no requester-supplied text', () => {
  const text = ackText('delete', 'PR-20261203-ABCDEF');
  assert.ok(text.includes('PR-20261203-ABCDEF'));
  assert.ok(!text.includes('Pat'));
});

test('valid submission emails the inbox, then acknowledges the requester', async () => {
  const { fn, calls } = fakeFetch();
  const res = await handlePrivacyRequest(post(validForm({ details: 'please delete' })), env, fn, now);
  assert.equal(res.status, 200);
  const out = await res.json();
  assert.match(out.ref, /^PR-20261203-/);
  const [inbox, ack] = calls.filter((c) => c.url.includes('resend'));
  assert.equal(inbox.body.to, 'privacy@concordvoice.com');
  assert.equal(inbox.body.reply_to, 'pat@example.com');
  assert.ok(inbox.body.text.includes('please delete'));
  assert.equal(ack.body.to, 'pat@example.com');
  assert.ok(!ack.body.text.includes('please delete'));
});

test('failed Turnstile check sends nothing', async () => {
  const { fn, calls } = fakeFetch({ turnstile: false });
  const res = await handlePrivacyRequest(post(validForm()), env, fn, now);
  assert.equal(res.status, 403);
  assert.equal(calls.filter((c) => c.url.includes('resend')).length, 0);
});

test('honeypot pretends success and sends nothing', async () => {
  const { fn, calls } = fakeFetch();
  const res = await handlePrivacyRequest(post(validForm({ website: 'spam' })), env, fn, now);
  assert.equal(res.status, 200);
  assert.equal(calls.length, 0);
});

test('inbox delivery failure is reported and no ack is sent', async () => {
  const { fn, calls } = fakeFetch({ inboxOk: false });
  const res = await handlePrivacyRequest(post(validForm()), env, fn, now);
  assert.equal(res.status, 502);
  assert.equal(calls.filter((c) => c.url.includes('resend')).length, 1);
});

test('invalid field returns 400 after the challenge', async () => {
  const { fn } = fakeFetch();
  const res = await handlePrivacyRequest(post(validForm({ email: 'bad' })), env, fn, now);
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { error: 'invalid', field: 'email' });
});

test('oversized body and missing config are refused', async () => {
  const { fn, calls } = fakeFetch();
  const big = await handlePrivacyRequest(post(validForm({ details: 'x'.repeat(20000) })), env, fn, now);
  assert.equal(big.status, 413);
  const unconfigured = await handlePrivacyRequest(post(validForm()), {}, fn, now);
  assert.equal(unconfigured.status, 503);
  assert.equal(calls.length, 0);
});

test('streamed body without Content-Length stops at the cap', async () => {
  const { fn, calls } = fakeFetch();
  let pulled = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(c) {
      pulled++;
      c.enqueue(new Uint8Array(8192));
      if (pulled > 200) c.close();
    },
  });
  const req = new Request('https://concordvoice.com/api/privacy-request', { method: 'POST', body, duplex: 'half' } as RequestInit);
  const res = await handlePrivacyRequest(req, env, fn, now);
  assert.equal(res.status, 413);
  assert.ok(pulled < 10, `read ${pulled} chunks`);
  assert.equal(calls.length, 0);
});
