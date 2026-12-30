import assert from 'node:assert/strict';
import { createSimulatorHandler, RATE_LIMIT } from '../lib/simulator-counts.js';

const store = new Map();
let version = 0;
const blob = {
  async get(path, options) {
    assert.equal(options.access, 'private');
    const v = store.get(path);
    return v ? { stream: new Response(v.body).body, blob: { etag: v.etag } } : null;
  },
  async put(path, body, options) {
    assert.equal(options.access, 'private');
    const v = store.get(path);
    if (options.ifMatch) {
      if (!v || v.etag !== options.ifMatch) throw new Error('conflict');
    } else if (v) throw new Error('exists');
    store.set(path, { body, etag: String(++version) });
  },
};
const token = 't'.repeat(64);
let time = Date.parse('2026-12-30T15:00:00Z');
const env = { VERCEL_ENV: 'preview', SELL_INTEREST_ADMIN_TOKEN: token };
const handle = createSimulatorHandler({ blob, env, now: () => time });
const origin = 'https://example.test';

function post(body, headers = {}) {
  return handle(new Request(origin + '/api/simulator-counts', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin, 'x-forwarded-for': '192.0.2.10', ...headers },
    body: JSON.stringify(body),
  }));
}
function admin(method = 'GET', query = '', auth = token, h = handle) {
  return h(new Request(origin + '/api/simulator-counts' + query, {
    method, headers: auth ? { authorization: 'Bearer ' + auth } : {},
  }));
}

assert.equal((await admin('GET', '', null)).status, 401);
assert.equal((await admin('GET', '', 'wrong')).status, 401);
assert.equal((await admin('DELETE', '?started=1', null)).status, 401);
assert.deepEqual((await (await admin()).json()).counts, { started: 0, finished: 0, downloadClicked: 0 });

const responses = await Promise.all([
  post({ event: 'started' }), post({ event: 'started' }),
  post({ event: 'finished' }), post({ event: 'downloadClicked' }),
]);
assert.deepEqual(responses.map(r => r.status), [200, 200, 200, 200]);
assert.deepEqual((await (await admin()).json()).counts, { started: 2, finished: 1, downloadClicked: 1 });
assert.equal(store.size, 1);
for (const [path, v] of store) {
  assert.ok(!path.includes('192.0.2.10') && !v.body.includes('192.0.2.10'));
  assert.deepEqual(Object.keys(JSON.parse(v.body)).sort(), ['downloadClicked', 'finished', 'started', 'window', 'windowCount']);
}

assert.equal((await post({ event: 'other' })).status, 400);
assert.equal((await post({ event: 'started', store: 'private' })).status, 400);
assert.equal((await post({ event: 'started' }, { origin: 'https://other.test' })).status, 403);
assert.equal((await post({ event: 'x'.repeat(300) })).status, 413);

const production = createSimulatorHandler({ blob, env: { ...env, VERCEL_ENV: 'production' }, now: () => time });
assert.deepEqual((await (await admin('GET', '', token, production)).json()).counts, { started: 0, finished: 0, downloadClicked: 0 });
assert.equal((await admin('DELETE', '?started=1', token, production)).status, 403);

assert.equal((await admin('DELETE', '?started=3')).status, 409);
assert.equal((await admin('DELETE', '?started=2&finished=1&downloadClicked=1')).status, 200);
assert.deepEqual((await (await admin()).json()).counts, { started: 0, finished: 0, downloadClicked: 0 });

time += 60_000;
for (let i = 0; i < RATE_LIMIT; i++) assert.equal((await post({ event: 'started' })).status, 200);
const limited = await post({ event: 'started' });
assert.equal(limited.status, 429);
assert.ok(limited.headers.get('retry-after'));
time += 60_000;
assert.equal((await post({ event: 'started' })).status, 200);

console.log('simulator tests passed');
