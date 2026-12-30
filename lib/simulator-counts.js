import { createHash, timingSafeEqual } from 'node:crypto';

export const EVENTS = ['started', 'finished', 'downloadClicked'];
export const RATE_LIMIT = 60;
const WINDOW_MS = 60_000;

function json(status, body, extra = {}) {
  return Response.json(body, {
    status,
    headers: {
      'Cache-Control': 'private, no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'X-Robots-Tag': 'noindex',
      ...extra,
    },
  });
}

const digest = s => createHash('sha256').update(String(s)).digest();

function authorized(request, env) {
  const expected = env.SELL_INTEREST_ADMIN_TOKEN;
  const match = /^Bearer (\S+)$/i.exec(request.headers.get('authorization') || '');
  if (!expected || expected.length < 32 || !match) return false;
  return timingSafeEqual(digest(match[1]), digest(expected));
}

function environment(env) {
  return env.VERCEL_ENV === 'production' ? 'production' : env.VERCEL_ENV === 'preview' ? 'preview' : 'development';
}

function countsOf(data) {
  return {
    started: data?.started || 0,
    finished: data?.finished || 0,
    downloadClicked: data?.downloadClicked || 0,
  };
}

async function readCounts(blob, path) {
  const result = await blob.get(path, { access: 'private', useCache: false });
  if (!result) return null;
  return { data: await new Response(result.stream).json(), etag: result.blob.etag };
}

async function update(blob, path, change) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const current = await readCounts(blob, path);
    const next = change(current?.data || { started: 0, finished: 0, downloadClicked: 0 });
    if (next.response) return next.response;
    try {
      await blob.put(path, JSON.stringify(next.data), {
        access: 'private',
        addRandomSuffix: false,
        contentType: 'application/json',
        ...(current ? { allowOverwrite: true, ifMatch: current.etag } : { allowOverwrite: false }),
      });
      return json(200, { ok: true });
    } catch (error) {
      const after = await readCounts(blob, path);
      if (!after || (current && after.etag === current.etag)) throw error;
      await new Promise(r => setTimeout(r, 30 * (attempt + 1) + Math.floor(Math.random() * 50)));
    }
  }
  return json(503, { ok: false, error: 'Too many requests at once.' });
}

export function createSimulatorHandler({ blob, env = process.env, now = () => Date.now() }) {
  return async function handle(request) {
    const mode = environment(env);
    const path = 'simulator/' + mode + '/counts.json';
    try {
      if (request.method === 'POST') {
        const origin = request.headers.get('origin');
        if ((origin && origin !== new URL(request.url).origin) || request.headers.get('sec-fetch-site') === 'cross-site') {
          return json(403, { ok: false, error: 'Send counts from this website.' });
        }
        const type = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
        if (type !== 'application/json') return json(415, { ok: false, error: 'Send JSON.' });

        let text = '';
        if (request.body) {
          const reader = request.body.getReader();
          const chunks = [];
          let size = 0;
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            size += value.byteLength;
            if (size > 256) {
              await reader.cancel();
              return json(413, { ok: false, error: 'Request is too large.' });
            }
            chunks.push(Buffer.from(value));
          }
          text = Buffer.concat(chunks).toString('utf8');
        }
        let body;
        try { body = JSON.parse(text); }
        catch { return json(400, { ok: false, error: 'Invalid JSON.' }); }
        if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length !== 1 || !EVENTS.includes(body.event)) {
          return json(400, { ok: false, error: 'Send only one supported event.' });
        }

        return await update(blob, path, data => {
          const time = now();
          const window = Math.floor(time / WINDOW_MS);
          const used = data.window === window ? data.windowCount || 0 : 0;
          if (used >= RATE_LIMIT) {
            return { response: json(429, { ok: false, error: 'Too many requests.' }, {
              'Retry-After': String(Math.max(1, Math.ceil(((window + 1) * WINDOW_MS - time) / 1000))),
            }) };
          }
          return { data: { ...countsOf(data), [body.event]: countsOf(data)[body.event] + 1, window, windowCount: used + 1 } };
        });
      }

      if (request.method === 'GET' || request.method === 'DELETE') {
        if (!authorized(request, env)) return json(401, { ok: false, error: 'Unauthorized.' }, { 'WWW-Authenticate': 'Bearer' });
        if (request.method === 'GET') {
          const current = await readCounts(blob, path);
          return json(200, { ok: true, environment: mode, counts: countsOf(current?.data) });
        }
        // Remove test counts. Production counters cannot be deleted through this endpoint.
        if (mode === 'production') return json(403, { ok: false, error: 'Only non-production test counts can be removed.' });
        const params = new URL(request.url).searchParams;
        const remove = {};
        for (const [key, val] of params) {
          if (!EVENTS.includes(key) || Object.hasOwn(remove, key) || !/^\d{1,6}$/.test(val)) {
            return json(400, { ok: false, error: 'Invalid counts to remove.' });
          }
          remove[key] = Number(val);
        }
        if (!Object.keys(remove).length) return json(400, { ok: false, error: 'Specify the test counts to remove.' });
        return await update(blob, path, data => {
          const counts = countsOf(data);
          for (const key of Object.keys(remove)) {
            if (remove[key] > counts[key]) return { response: json(409, { ok: false, error: 'Cannot remove more than the stored count.' }) };
            counts[key] -= remove[key];
          }
          return { data: { ...counts, ...(data.window !== undefined ? { window: data.window, windowCount: data.windowCount } : {}) } };
        });
      }

      return json(405, { ok: false, error: 'Method not allowed.' }, { Allow: 'GET, POST, DELETE' });
    } catch (error) {
      console.error('Simulator count request failed:', error?.name || 'Error');
      return json(503, { ok: false, error: 'Counts are temporarily unavailable.' });
    }
  };
}
