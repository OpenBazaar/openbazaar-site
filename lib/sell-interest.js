import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

export const OPTIONS = {
  contactMethod: ['email', 'x', 'nostr', 'signal', 'session'],
  categories: ['trading-cards', 'toys-collectibles', 'sneakers', 'clothing', 'privacy-security', 'crypto-merch', 'handmade', 'other'],
  listingCount: ['1-10', '11-50', '51-200', '200+'],
  coins: ['btc', 'lightning', 'xmr', 'zec'],
  hosting: ['desktop', 'umbrel', 'start9', 'unsure'],
};

export const LIMITS = {
  contact: 200,
  sells: 1000,
  link: 500,
  notes: 2000,
};

export const RATE_LIMIT = 10;
export const RATE_WINDOW_SECONDS = 3600;
const MAX_BODY = 16 * 1024;
const FIELDS = ['contactMethod', 'contact', 'categories', 'sells', 'listingCount', 'link', 'coins', 'hosting', 'notes', 'website'];

class HttpError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

function baseHeaders(extra = {}) {
  return {
    'Cache-Control': 'private, no-store, max-age=0',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'X-Robots-Tag': 'noindex',
    ...extra,
  };
}

function json(status, body, extra) {
  return Response.json(body, { status, headers: baseHeaders(extra) });
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function html(status, message, errors = {}, extra) {
  const items = Object.values(errors).map(e => '<li>' + escapeHtml(e) + '</li>').join('');
  const body = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="dark"><title>Sell on OpenBazaar</title><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/sell/sell.css"></head><body><main class="wrap section"><h1>Sell on OpenBazaar</h1><p class="section-intro">' + escapeHtml(message) + '</p>' + (items ? '<ul class="seller-errors">' + items + '</ul>' : '') + '<p class="section-intro"><a href="/sell/">Back to the seller page</a></p></main></body></html>';
  return new Response(body, {
    status,
    headers: baseHeaders({
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': "default-src 'none'; style-src 'self'; font-src 'self'; img-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
      ...extra,
    }),
  });
}

const digest = value => createHash('sha256').update(String(value)).digest();

function authorized(request, env) {
  const expected = env.SELL_INTEREST_ADMIN_TOKEN;
  if (!expected || expected.length < 32) return false;
  const header = request.headers.get('authorization') || '';
  const match = /^Bearer (\S+)$/i.exec(header);
  if (!match) return false;
  return timingSafeEqual(digest(match[1]), digest(expected));
}

export function validate(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'Send the form as a JSON object.');
  }
  const unknown = Object.keys(input).filter(k => !FIELDS.includes(k));
  if (unknown.length) throw new HttpError(400, 'The form contains unknown fields.');

  const errors = {};
  const value = {};

  function text(name, label, required, multiline = false) {
    const raw = input[name] ?? '';
    if (typeof raw !== 'string') {
      errors[name] = label + ' must be text.';
      value[name] = '';
      return;
    }
    const s = raw.trim();
    value[name] = s;
    if (required && !s) errors[name] = label + ' is required.';
    else if (s.length > LIMITS[name]) errors[name] = label + ' must be ' + LIMITS[name] + ' characters or fewer.';
    else if ((multiline ? /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/ : /[\u0000-\u001f\u007f]/).test(s)) {
      errors[name] = label + ' contains unsupported characters.';
    }
  }

  function single(name, label, required) {
    const raw = input[name] ?? '';
    value[name] = raw;
    if (typeof raw !== 'string' || (raw !== '' && !OPTIONS[name].includes(raw))) {
      errors[name] = 'Choose a valid option for ' + label + '.';
    } else if (required && raw === '') {
      errors[name] = 'Choose an option for ' + label + '.';
    }
  }

  function multi(name, label, required) {
    const raw = input[name] ?? [];
    if (!Array.isArray(raw) || raw.length > OPTIONS[name].length || raw.some(v => typeof v !== 'string' || !OPTIONS[name].includes(v))) {
      errors[name] = 'Choose valid options for ' + label + '.';
      value[name] = [];
      return;
    }
    value[name] = [...new Set(raw)];
    if (required && !value[name].length) errors[name] = 'Choose at least one option for ' + label + '.';
  }

  single('contactMethod', 'preferred contact method', true);
  text('contact', 'Your contact address or handle', true);
  multi('categories', 'what you sell', true);
  text('sells', 'Description of what you sell', false, true);
  single('listingCount', 'number of items or listings', false);
  text('link', 'Link', false);
  multi('coins', 'coins you accept', true);
  single('hosting', 'how you would run it', true);
  text('notes', 'Anything else', false, true);

  if (!errors.contactMethod && !errors.contact && value.contactMethod === 'email') {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.contact)) errors.contact = 'Enter a valid email address.';
  }
  if (!errors.sells && value.categories.includes('other') && !value.sells) {
    errors.sells = 'Tell us what else you sell.';
  }
  if (!errors.link && value.link) {
    try {
      const url = new URL(value.link);
      if (!['http:', 'https:'].includes(url.protocol) || !url.hostname || url.username || url.password) throw new Error('bad url');
    } catch {
      errors.link = 'Enter a full link starting with http:// or https://.';
    }
  }
  return { value, errors };
}

async function readBody(request) {
  const length = Number(request.headers.get('content-length') || 0);
  if (length > MAX_BODY) throw new HttpError(413, 'The submission is too large.');
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY) {
      await reader.cancel();
      throw new HttpError(413, 'The submission is too large.');
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks).toString('utf8');
}

function parseForm(body) {
  const params = new URLSearchParams(body);
  const data = {};
  for (const [key, val] of params) {
    if (!FIELDS.includes(key)) throw new HttpError(400, 'The form contains unknown fields.');
    if (key === 'categories' || key === 'coins') {
      if (!data[key]) data[key] = [];
      data[key].push(val);
    } else {
      if (Object.hasOwn(data, key)) throw new HttpError(400, 'The form contains duplicate fields.');
      data[key] = val;
    }
  }
  return data;
}

export function environmentPrefix(env) {
  const mode = env.VERCEL_ENV === 'production' ? 'production' : env.VERCEL_ENV === 'preview' ? 'preview' : 'development';
  return 'sell-interest/' + mode;
}

async function readJson(blob, pathname) {
  const result = await blob.get(pathname, { access: 'private', useCache: false });
  if (!result) return null;
  return { data: await new Response(result.stream).json(), etag: result.blob.etag };
}

async function listAll(blob, prefix) {
  const all = [];
  let cursor;
  do {
    const page = await blob.list({ prefix, limit: 1000, ...(cursor ? { cursor } : {}) });
    all.push(...page.blobs);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return all;
}

export function hashIp(ip, salt, prefix, window) {
  return createHmac('sha256', salt).update(prefix + ':' + window + ':' + ip).digest('hex');
}

function clientIp(request, env) {
  const forwarded = request.headers.get('x-vercel-forwarded-for')
    || request.headers.get('x-real-ip')
    || request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  if (!env.VERCEL) return 'local';
  throw new HttpError(503, 'The form is temporarily unavailable. Please try again later.');
}

async function enforceRateLimit(blob, request, env, prefix, now) {
  const seconds = Math.floor(now / 1000);
  const window = Math.floor(seconds / RATE_WINDOW_SECONDS);
  const hash = hashIp(clientIp(request, env), env.SELL_INTEREST_IP_SALT, prefix, window);
  const pathname = prefix + '/rate-limits/' + window + '/' + hash + '.json';

  for (let attempt = 0; attempt < 8; attempt++) {
    const current = await readJson(blob, pathname);
    const count = current ? current.data.count : 0;
    if (count >= RATE_LIMIT) {
      return Math.max(1, (window + 1) * RATE_WINDOW_SECONDS - seconds);
    }
    try {
      await blob.put(pathname, JSON.stringify({ count: count + 1, expiresAt: new Date((window + 1) * RATE_WINDOW_SECONDS * 1000).toISOString() }), {
        access: 'private',
        addRandomSuffix: false,
        contentType: 'application/json',
        ttlDays: 1,
        ...(current ? { allowOverwrite: true, ifMatch: current.etag } : { allowOverwrite: false }),
      });
      return 0;
    } catch (error) {
      // A concurrent request may have created or changed the counter. Retry only
      // if the stored value actually changed; otherwise surface the storage error.
      const after = await readJson(blob, pathname);
      if (!after || (current && after.etag === current.etag)) throw error;
      await new Promise(resolve => setTimeout(resolve, 20 * (attempt + 1)));
    }
  }
  throw new HttpError(503, 'Too many requests at once. Please try again shortly.');
}

const SUCCESS = 'Thanks. We received your details and will contact you about setting up your shop.';

export function createHandler({ blob, env = process.env, now = () => Date.now() }) {
  async function submit(request) {
    const type = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    const isForm = type === 'application/x-www-form-urlencoded';
    const reply = (status, message, errors, extra) => isForm
      ? html(status, message, errors, extra)
      : json(status, status < 300 ? { ok: true, message } : { ok: false, error: message, ...(errors ? { errors } : {}) }, extra);

    try {
      if (type !== 'application/json' && !isForm) throw new HttpError(415, 'Unsupported form format.');
      const origin = request.headers.get('origin');
      if (origin && origin !== new URL(request.url).origin) throw new HttpError(403, 'Submit the form from this website.');
      if (request.headers.get('sec-fetch-site') === 'cross-site') throw new HttpError(403, 'Submit the form from this website.');

      const body = await readBody(request);
      let input;
      if (isForm) input = parseForm(body);
      else {
        try { input = JSON.parse(body); }
        catch { throw new HttpError(400, 'The submission is not valid JSON.'); }
      }

      if (input && typeof input === 'object' && !Array.isArray(input)) {
        if (input.website !== undefined && input.website !== '') {
          throw new HttpError(400, 'The submission could not be accepted.');
        }
      }

      const { value, errors } = validate(input);
      if (Object.keys(errors).length) throw new HttpError(422, 'Check the highlighted fields and try again.', errors);

      if (!env.SELL_INTEREST_IP_SALT || !env.SELL_INTEREST_ADMIN_TOKEN) {
        throw new HttpError(503, 'The form is temporarily unavailable. Please try again later.');
      }
      const prefix = environmentPrefix(env);
      const timestamp = now();
      const retry = await enforceRateLimit(blob, request, env, prefix, timestamp);
      if (retry) {
        return reply(429, 'You have sent several submissions recently. Please try again later.', undefined, { 'Retry-After': String(retry) });
      }

      const id = randomUUID();
      const submittedAt = new Date(timestamp).toISOString();
      const record = { id, submittedAt, ...value };
      await blob.put(prefix + '/submissions/' + submittedAt.replace(/[:.]/g, '-') + '_' + id + '.json', JSON.stringify(record), {
        access: 'private',
        addRandomSuffix: false,
        allowOverwrite: false,
        contentType: 'application/json',
      });
      return reply(201, SUCCESS);
    } catch (error) {
      if (error instanceof HttpError) return reply(error.status, error.message, error.errors);
      console.error('Seller interest submission failed:', error?.name || 'Error');
      return reply(503, 'We could not save your submission. Please try again later.');
    }
  }

  async function admin(request) {
    if (!authorized(request, env)) {
      return json(401, { ok: false, error: 'Unauthorized.' }, { 'WWW-Authenticate': 'Bearer' });
    }
    const prefix = environmentPrefix(env);
    try {
      const url = new URL(request.url);
      const blobs = await listAll(blob, prefix + '/submissions/');
      blobs.sort((a, b) => b.pathname.localeCompare(a.pathname));

      if (request.method === 'DELETE') {
        const id = url.searchParams.get('id') || '';
        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)) {
          return json(400, { ok: false, error: 'A valid submission id is required.' });
        }
        const found = blobs.find(b => b.pathname.endsWith('_' + id + '.json'));
        if (!found) return json(404, { ok: false, error: 'Submission not found.' });
        await blob.del(found.pathname);
        return json(200, { ok: true, deleted: id });
      }

      const offsetText = url.searchParams.get('offset') ?? '0';
      const limitText = url.searchParams.get('limit') ?? '100';
      if (!/^\d{1,9}$/.test(offsetText) || !/^\d{1,3}$/.test(limitText) || Number(limitText) < 1 || Number(limitText) > 100) {
        return json(400, { ok: false, error: 'Use a nonnegative offset and a limit from 1 to 100.' });
      }
      const offset = Number(offsetText);
      const limit = Number(limitText);
      const page = blobs.slice(offset, offset + limit);
      const submissions = [];
      for (let i = 0; i < page.length; i += 10) {
        const batch = await Promise.all(page.slice(i, i + 10).map(b => readJson(blob, b.pathname)));
        for (const item of batch) if (item) submissions.push(item.data);
      }
      const next = offset + page.length;
      return json(200, {
        ok: true,
        environment: prefix.split('/')[1],
        count: blobs.length,
        submissions,
        nextOffset: next < blobs.length ? next : null,
      });
    } catch (error) {
      console.error('Seller interest admin request failed:', error?.name || 'Error');
      return json(503, { ok: false, error: 'Storage is temporarily unavailable.' });
    }
  }

  return async function handle(request) {
    if (request.method === 'POST') return submit(request);
    if (request.method === 'GET' || request.method === 'DELETE') return admin(request);
    return json(405, { ok: false, error: 'Method not allowed.' }, { Allow: 'GET, POST, DELETE' });
  };
}
