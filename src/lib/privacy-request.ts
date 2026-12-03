// Privacy request form backend. functions/api/privacy-request.ts re-exports
// handlePrivacyRequest so this code stays under src/ for tests and Sonar.
//
// Flow: validate the form, check the Turnstile token, email the request to
// the privacy inbox through Resend (reply-to = requester), then send the
// requester a fixed acknowledgement with a reference number. Nothing is
// stored here; the two emails are the only record.

export const REQUEST_TYPES = {
  access: 'Access or get a copy of my data',
  correct: 'Correct my data',
  delete: 'Delete my account and data',
  export: 'Export my data',
  'opt-out': 'Opt out of optional communications',
  appeal: 'Appeal a decision on an earlier request',
  other: 'Something else',
} as const;
export type RequestType = keyof typeof REQUEST_TYPES;

export const US_STATES = [
  'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado', 'Connecticut',
  'Delaware', 'District of Columbia', 'Florida', 'Georgia', 'Hawaii', 'Idaho', 'Illinois',
  'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana', 'Maine', 'Maryland', 'Massachusetts',
  'Michigan', 'Minnesota', 'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada',
  'New Hampshire', 'New Jersey', 'New Mexico', 'New York', 'North Carolina', 'North Dakota',
  'Ohio', 'Oklahoma', 'Oregon', 'Pennsylvania', 'Rhode Island', 'South Carolina',
  'South Dakota', 'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia', 'Washington',
  'West Virginia', 'Wisconsin', 'Wyoming', 'American Samoa', 'Guam',
  'Northern Mariana Islands', 'Puerto Rico', 'U.S. Virgin Islands',
] as const;

export interface PrivacyRequest {
  name: string;
  email: string;
  username: string;
  type: RequestType;
  state: string;
  agentFor: string; // empty unless the submitter is an authorized agent
  details: string;
}

export interface Env {
  TURNSTILE_SECRET_KEY?: string;
  RESEND_API_KEY?: string;
  PRIVACY_INBOX?: string; // default privacy@concordvoice.com
  PRIVACY_FROM?: string; // a sender on a domain verified in Resend
}

const MAX_BODY_BYTES = 16 * 1024;
// ponytail: deliberately loose; the inbox reply is the real verification.
const EMAIL_RE = /^[^\s@<>()",;:]{1,64}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

function field(form: FormData, key: string, max: number): string | null {
  const raw = form.get(key);
  if (raw === null) return '';
  if (typeof raw !== 'string') return null; // file uploads are never accepted
  const v = raw.replace(CONTROL_CHARS, '').trim();
  return v.length > max ? null : v;
}

/** Returns the parsed request, or the name of the first invalid field. */
export function parseRequest(form: FormData): { ok: true; value: PrivacyRequest } | { ok: false; field: string } {
  const name = field(form, 'name', 100);
  if (!name) return { ok: false, field: 'name' };

  const email = field(form, 'email', 254);
  if (!email || !EMAIL_RE.test(email)) return { ok: false, field: 'email' };

  const username = field(form, 'username', 64);
  if (username === null) return { ok: false, field: 'username' };

  const type = field(form, 'type', 20);
  if (!type || !Object.hasOwn(REQUEST_TYPES, type)) return { ok: false, field: 'type' };

  const state = field(form, 'state', 40);
  if (state === null || (state !== '' && !(US_STATES as readonly string[]).includes(state))) {
    return { ok: false, field: 'state' };
  }

  const isAgent = form.get('agent') === 'yes';
  const agentFor = isAgent ? field(form, 'agent_for', 100) : '';
  if (agentFor === null || (isAgent && !agentFor)) return { ok: false, field: 'agent_for' };

  const details = field(form, 'details', 4000);
  if (details === null || (type === 'other' && !details)) return { ok: false, field: 'details' };

  if (form.get('declaration') !== 'yes') return { ok: false, field: 'declaration' };

  return { ok: true, value: { name, email, username, type: type as RequestType, state, agentFor, details } };
}

/** PR-YYYYMMDD-XXXXXX, with 6 random characters from an unambiguous alphabet. */
export function makeReference(now: Date, bytes: Uint8Array = crypto.getRandomValues(new Uint8Array(6))): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 chars, so b % 32 is unbiased
  const day = now.toISOString().slice(0, 10).replaceAll('-', '');
  return `PR-${day}-${Array.from(bytes, (b) => alphabet[b % 32]).join('')}`;
}

export function inboxText(r: PrivacyRequest, ref: string, receivedAt: Date): string {
  return [
    `Reference: ${ref}`,
    `Received: ${receivedAt.toISOString()}`,
    `Request type: ${REQUEST_TYPES[r.type]}`,
    '',
    `Name: ${r.name}`,
    `Account email: ${r.email}`,
    `Username: ${r.username || '(not given)'}`,
    `US state or territory: ${r.state || '(not given)'}`,
    'Authorized agent: ' + (r.agentFor ? `yes, acting for ${r.agentFor}` : 'no'),
    '',
    'Details:',
    r.details || '(none)',
    '',
    'The requester declared the information is true and that they are the account holder or their authorized agent.',
    'Verify the request through the account email before acting on it. Reply to this email to reach the requester.',
  ].join('\n');
}

// Fixed text with no requester-supplied content, so the form cannot be used
// to send arbitrary text to arbitrary addresses.
export function ackText(type: RequestType, ref: string): string {
  return [
    'We received a privacy request that gave this email address.',
    '',
    `Reference: ${ref}`,
    `Request type: ${REQUEST_TYPES[type]}`,
    '',
    'Before we act on it, we will contact you at this address to confirm the request comes from the account holder or their authorized agent.',
    'We aim to respond within 30 days, and always within the time applicable state law requires.',
    '',
    'If you did not make this request, you can ignore this email, or tell us at privacy@concordvoice.com.',
    '',
    'Concord Voice LLC',
  ].join('\n');
}

type Fetch = typeof fetch;

async function verifyTurnstile(secret: string, token: string, ip: string | null, doFetch: Fetch): Promise<boolean> {
  if (!token || token.length > 2048) return false;
  const body = new FormData();
  body.append('secret', secret);
  body.append('response', token);
  if (ip) body.append('remoteip', ip);
  try {
    const res = await doFetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
    const out = (await res.json()) as { success?: boolean };
    return out.success === true;
  } catch {
    return false;
  }
}

async function sendEmail(env: Env, doFetch: Fetch, msg: { to: string; subject: string; text: string; reply_to?: string }): Promise<boolean> {
  try {
    const res = await doFetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.PRIVACY_FROM ?? 'Concord Voice Privacy <privacy@concordvoice.com>', ...msg }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Reads the body, stopping as soon as it passes `max` bytes (null = too large). */
async function readCapped(request: Request, max: number): Promise<Uint8Array | null> {
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.byteLength;
  }
  return out;
}

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

export async function handlePrivacyRequest(request: Request, env: Env, doFetch: Fetch = fetch, now = new Date()): Promise<Response> {
  if (!env.TURNSTILE_SECRET_KEY || !env.RESEND_API_KEY) {
    console.error('privacy-request: missing TURNSTILE_SECRET_KEY or RESEND_API_KEY');
    return json(503, { error: 'unavailable' });
  }
  const declared = Number(request.headers.get('Content-Length') ?? '0');
  if (declared > MAX_BODY_BYTES) return json(413, { error: 'too_large' });

  let form: FormData;
  try {
    const raw = await readCapped(request, MAX_BODY_BYTES);
    if (!raw) return json(413, { error: 'too_large' });
    form = await new Response(raw, { headers: { 'Content-Type': request.headers.get('Content-Type') ?? '' } }).formData();
  } catch {
    return json(400, { error: 'invalid', field: 'form' });
  }

  // Honeypot: real visitors never see or fill this field. Pretend success.
  if (form.get('website')) return json(200, { ok: true, ref: makeReference(now) });

  const token = form.get('cf-turnstile-response');
  if (!(await verifyTurnstile(env.TURNSTILE_SECRET_KEY, typeof token === 'string' ? token : '', request.headers.get('CF-Connecting-IP'), doFetch))) {
    return json(403, { error: 'challenge' });
  }

  const parsed = parseRequest(form);
  if (!parsed.ok) return json(400, { error: 'invalid', field: parsed.field });
  const r = parsed.value;
  const ref = makeReference(now);

  const delivered = await sendEmail(env, doFetch, {
    to: env.PRIVACY_INBOX ?? 'privacy@concordvoice.com',
    subject: `Privacy request ${ref}: ${REQUEST_TYPES[r.type]}`,
    text: inboxText(r, ref, now),
    reply_to: r.email,
  });
  if (!delivered) {
    console.error('privacy-request: inbox delivery failed', ref);
    return json(502, { error: 'delivery' });
  }

  // Best effort: the request is already in the inbox.
  await sendEmail(env, doFetch, { to: r.email, subject: `We received your privacy request (${ref})`, text: ackText(r.type, ref) });
  return json(200, { ok: true, ref });
}
