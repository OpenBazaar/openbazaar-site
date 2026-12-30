import assert from 'node:assert/strict';
import { createHandler, RATE_LIMIT, RATE_WINDOW_SECONDS } from '../lib/sell-interest.js';

const store = new Map();
let version = 0;
const blob = {
  async put(path, body, options) {
    assert.equal(options.access, 'private');
    const current = store.get(path);
    if (options.ifMatch) {
      if (!current || current.etag !== options.ifMatch) throw new Error('conflict');
    } else if (current && options.allowOverwrite !== true) {
      throw new Error('exists');
    }
    await Promise.resolve();
    // Recheck after yielding to simulate atomic conditional writes.
    const latest = store.get(path);
    if ((current && (!latest || latest.etag !== current.etag)) || (!current && latest)) throw new Error('conflict');
    store.set(path, { body, etag: String(++version) });
  },
  async get(path, options) {
    assert.equal(options.access, 'private');
    const item = store.get(path);
    if (!item) return null;
    return { stream: new Response(item.body).body, blob: { etag: item.etag } };
  },
  async list({ prefix }) {
    return { blobs: [...store.keys()].filter(k => k.startsWith(prefix)).sort().map(pathname => ({ pathname })), hasMore: false };
  },
  async del(path) { store.delete(path); },
};

const adminToken = 'a'.repeat(64);
const env = { VERCEL: '1', VERCEL_ENV: 'preview', SELL_INTEREST_ADMIN_TOKEN: adminToken, SELL_INTEREST_IP_SALT: 'b'.repeat(64) };
let time = Date.parse('2026-12-30T15:00:00Z');
const handle = createHandler({ blob, env, now: () => time });
const origin = 'https://example.test';
const ip = '192.0.2.10';

const valid = {
  contactMethod: 'x',
  contact: '@test_seller',
  categories: ['trading-cards', 'handmade'],
  sells: 'TEST submission',
  listingCount: '11-50',
  link: 'https://example.com/shop',
  coins: ['btc', 'xmr'],
  hosting: 'umbrel',
  notes: '',
  website: '',
};

function post(data, address = ip) {
  return handle(new Request(origin + '/api/sell-interest', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin, 'x-vercel-forwarded-for': address },
    body: typeof data === 'string' ? data : JSON.stringify(data),
  }));
}
function admin(method = 'GET', query = '', token = adminToken) {
  return handle(new Request(origin + '/api/sell-interest' + query, {
    method,
    headers: token ? { authorization: 'Bearer ' + token } : {},
  }));
}

assert.equal((await admin('GET', '', null)).status, 401);
assert.equal((await admin('GET', '', 'wrong')).status, 401);
assert.equal((await admin('DELETE', '', null)).status, 401);

assert.equal((await post({ ...valid, website: 'spam' })).status, 400);
for (const change of [
  { contact: '' },
  { contactMethod: 'fax' },
  { contactMethod: 'email', contact: 'not-an-email' },
  { categories: [] },
  { categories: ['unknown'] },
  { categories: ['other'], sells: '' },
  { listingCount: '1000' },
  { link: 'javascript:alert(1)' },
  { coins: [] },
  { hosting: 'server' },
  { contact: 'x'.repeat(201) },
  { sells: 'x'.repeat(1001) },
  { notes: 'x'.repeat(2001) },
  { link: 'https://example.com/' + 'x'.repeat(500) },
  { name: 'unknown field' },
]) {
  const response = await post({ ...valid, ...change });
  assert.ok([400, 422].includes(response.status), JSON.stringify(change));
}
assert.equal((await post('{bad')).status, 400);
assert.equal((await post('x'.repeat(17000))).status, 413);
assert.equal(store.size, 0);

const cross = await handle(new Request(origin + '/api/sell-interest', {
  method: 'POST',
  headers: { 'content-type': 'application/json', origin: 'https://other.test' },
  body: JSON.stringify(valid),
}));
assert.equal(cross.status, 403);

assert.equal((await post(valid)).status, 201);
const listed = await (await admin()).json();
assert.equal(listed.count, 1);
const entry = listed.submissions[0];
for (const key of Object.keys(valid).filter(k => k !== 'website')) assert.deepEqual(entry[key], valid[key]);
for (const [path, item] of store) {
  assert.ok(!path.includes(ip) && !item.body.includes(ip));
}

const form = new URLSearchParams();
for (const [key, value] of Object.entries({ ...valid, categories: ['sneakers'], listingCount: '', link: '' })) {
  for (const v of Array.isArray(value) ? value : [value]) form.append(key, v);
}
const native = await handle(new Request(origin + '/api/sell-interest', {
  method: 'POST',
  headers: { 'content-type': 'application/x-www-form-urlencoded', origin, 'x-vercel-forwarded-for': '192.0.2.20' },
  body: form.toString(),
}));
assert.equal(native.status, 201);
assert.match(native.headers.get('content-type'), /text\/html/);

const concurrent = await Promise.all(Array.from({ length: RATE_LIMIT + 3 }, () => post(valid)));
const statuses = concurrent.map(r => r.status);
assert.ok(statuses.filter(s => s === 201).length <= RATE_LIMIT - 1, JSON.stringify(statuses));
const before = (await (await admin()).json()).count;
assert.equal((await post(valid)).status, 429);
assert.equal((await (await admin()).json()).count, before);

production: {
  const production = createHandler({ blob, env: { ...env, VERCEL_ENV: 'production' }, now: () => time });
  const result = await production(new Request(origin + '/api/sell-interest', { headers: { authorization: 'Bearer ' + adminToken } }));
  assert.equal((await result.json()).count, 0);
}

time += RATE_WINDOW_SECONDS * 1000;
assert.equal((await post(valid)).status, 201);
assert.equal((await admin('DELETE', '?id=' + entry.id)).status, 200);
assert.equal((await admin('DELETE', '?id=' + entry.id)).status, 404);

const unconfigured = createHandler({ blob, env: {} });
assert.equal((await unconfigured(new Request(origin + '/api/sell-interest'))).status, 401);

console.log('seller interest tests passed');
