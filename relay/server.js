// Bro's translation relay. The iPhone app sends text here; this server asks Azure OpenAI with the
// App Service managed identity (no API keys: the Azure OpenAI resource has key login turned off).
// The app proves it is Bro with the shared secret in the x-bro-key header (app setting BRO_RELAY_KEY).
// It also keeps one calendar file per child (a "feed") at a secret link that Google Calendar subscribes to:
// the app uploads it with the shared secret; anyone with the link can read it, so the id is 256 random bits.
// No dependencies, no message text logged; translations are not stored.
const http = require('node:http');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');

// /home survives restarts and redeploys on App Service; locally use ./data.
const FEEDS = path.join(process.env.HOME && process.env.WEBSITE_SITE_NAME ? '/home' : __dirname, 'data', 'feeds');
const FEED_ID = /^[A-Za-z0-9_-]{40,64}$/;

const PORT = process.env.PORT || 8080;
const KEY = process.env.BRO_RELAY_KEY || '';
const ENDPOINT = (process.env.AZURE_OPENAI_ENDPOINT || '').replace(/\/+$/, '');
const DEPLOYMENT = process.env.AZURE_OPENAI_DEPLOYMENT || 'gpt-5.4-mini';
// Translation needs no reasoning; 'none' keeps answers fast and uses fewer tokens of the per-minute limit.
const EFFORT = process.env.AZURE_OPENAI_REASONING_EFFORT || 'none';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const SYSTEM = `You translate messages between a Danish school or daycare and a parent.
Translate faithfully and naturally. Keep names, dates, times, places and class names as they are.
Keep the tone: friendly and polite. Do not add, explain or summarise anything.
Reply with the translation only, no quotes and no notes.`;

// Managed identity token, reused until five minutes before it expires.
let token;
async function accessToken() {
  if (token && token.expiresAt - Date.now() > 5 * 60_000) return token.value;
  const url = `${process.env.IDENTITY_ENDPOINT}?resource=https://cognitiveservices.azure.com&api-version=2019-08-01`;
  const r = await fetch(url, { headers: { 'X-IDENTITY-HEADER': process.env.IDENTITY_HEADER } });
  if (!r.ok) throw new Error(`identity ${r.status}`);
  const j = await r.json();
  token = { value: j.access_token, expiresAt: Number(j.expires_on) * 1000 };
  return token.value;
}

async function translate(text, from, to) {
  // Azure counts max_completion_tokens against the per-minute limit up front, so ask only for what the
  // translation can need (about one token per 2 characters, plus room).
  const maxTokens = Math.min(8000, 300 + Math.ceil(text.length / 2) * 2);
  const body = JSON.stringify({
    model: DEPLOYMENT,
    reasoning_effort: EFFORT,
    max_completion_tokens: maxTokens,
    messages: [
      { role: 'system', content: SYSTEM },
      { role: 'user', content: `Translate from ${from} to ${to}:

${text}` },
    ],
  });
  let r;
  // Busy (429) or briefly unavailable: wait as Azure asks, then try again, for up to about 40 seconds.
  for (let attempt = 0; ; attempt++) {
    r = await fetch(`${ENDPOINT}/openai/v1/chat/completions`, {
      method: 'POST',
      headers: { authorization: `Bearer ${await accessToken()}`, 'content-type': 'application/json' },
      body,
    });
    if (![429, 500, 503].includes(r.status) || attempt === 5) break;
    const wait = Number(r.headers.get('retry-after-ms')) || Number(r.headers.get('retry-after')) * 1000 || 2000 * (attempt + 1);
    await r.body?.cancel();
    await sleep(Math.min(wait, 15_000) + Math.random() * 500);
  }
  if (!r.ok) throw new Error(`openai ${r.status} ${(await r.text()).slice(0, 300)}`);
  const j = await r.json();
  const choice = j.choices?.[0];
  if (choice?.finish_reason === 'content_filter') return { error: 'REFUSED' };
  return { text: (choice?.message?.content ?? '').trim() };
}

const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const send = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
};

async function readBody(req, limit) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > limit) return undefined;
  }
  return raw;
}

const authorised = (req) => KEY && same(String(req.headers['x-bro-key'] ?? ''), KEY);

async function feed(req, res, id) {
  if (!FEED_ID.test(id)) return send(res, 404, { error: 'NOT_FOUND' });
  const file = path.join(FEEDS, `${id}.ics`);
  if (req.method === 'GET' || req.method === 'HEAD') {
    const ics = await fs.readFile(file, 'utf8').catch(() => undefined);
    if (ics === undefined) return send(res, 404, { error: 'NOT_FOUND' });
    res.writeHead(200, {
      'content-type': 'text/calendar; charset=utf-8',
      'cache-control': 'private, max-age=900',
      'x-robots-tag': 'noindex',
    });
    return res.end(req.method === 'HEAD' ? undefined : ics);
  }
  if (!authorised(req)) return send(res, 401, { error: 'UNAUTHORIZED' });
  if (req.method === 'PUT') {
    const ics = await readBody(req, 2_000_000);
    if (ics === undefined) return send(res, 413, { error: 'TOO_LONG' });
    if (!ics.startsWith('BEGIN:VCALENDAR')) return send(res, 400, { error: 'BAD_REQUEST' });
    await fs.mkdir(FEEDS, { recursive: true });
    await fs.writeFile(`${file}.tmp`, ics, 'utf8');
    await fs.rename(`${file}.tmp`, file);
    return send(res, 200, { ok: true });
  }
  if (req.method === 'DELETE') {
    await fs.rm(file, { force: true });
    return send(res, 200, { ok: true });
  }
  return send(res, 405, { error: 'METHOD' });
}

http
  .createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://relay');
      if (req.method === 'GET' && url.pathname === '/healthz') return send(res, 200, { ok: true });
      const f = url.pathname.match(/^\/feed\/([^/]+?)(\.ics)?$/);
      if (f) return await feed(req, res, f[1]);
      if (req.method !== 'POST' || url.pathname !== '/translate') return send(res, 404, { error: 'NOT_FOUND' });
      if (!authorised(req)) return send(res, 401, { error: 'UNAUTHORIZED' });
      const raw = await readBody(req, 100_000);
      if (raw === undefined) return send(res, 413, { error: 'TOO_LONG' });
      const { text, from, to } = JSON.parse(raw);
      if (typeof text !== 'string' || !text.trim() || typeof from !== 'string' || typeof to !== 'string')
        return send(res, 400, { error: 'BAD_REQUEST' });
      const out = await translate(text, from.slice(0, 40), to.slice(0, 40));
      send(res, out.error ? 422 : 200, out);
    } catch (e) {
      console.error('request failed:', req.method, req.url?.replace(/\/feed\/[^/]+/, '/feed/<id>'), e.message);
      if (!res.headersSent) send(res, 502, { error: 'UPSTREAM' });
    }
  })
  .listen(PORT, () => console.log(`bro relay on ${PORT}, deployment ${DEPLOYMENT}`));
