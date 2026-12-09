// Bro's translation relay. The iPhone app sends text here; this server asks Azure OpenAI with the
// App Service managed identity (no API keys: the Azure OpenAI resource has key login turned off).
// The app proves it is Bro with the shared secret in the x-bro-key header (app setting BRO_RELAY_KEY).
// No dependencies, nothing stored, no message text logged.
const http = require('node:http');
const crypto = require('node:crypto');

const PORT = process.env.PORT || 8080;
const KEY = process.env.BRO_RELAY_KEY || '';
const ENDPOINT = (process.env.AZURE_OPENAI_ENDPOINT || '').replace(/\/+$/, '');
const DEPLOYMENT = process.env.AZURE_OPENAI_DEPLOYMENT || 'gpt-5.4-mini';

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
  const r = await fetch(`${ENDPOINT}/openai/v1/chat/completions`, {
    method: 'POST',
    headers: { authorization: `Bearer ${await accessToken()}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      model: DEPLOYMENT,
      reasoning_effort: 'low',
      max_completion_tokens: 4000,
      messages: [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: `Translate from ${from} to ${to}:\n\n${text}` },
      ],
    }),
  });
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

http
  .createServer(async (req, res) => {
    if (req.method === 'GET' && req.url === '/healthz') return send(res, 200, { ok: true });
    if (req.method !== 'POST' || req.url !== '/translate') return send(res, 404, { error: 'NOT_FOUND' });
    if (!KEY || !same(String(req.headers['x-bro-key'] ?? ''), KEY)) return send(res, 401, { error: 'UNAUTHORIZED' });
    let raw = '';
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 100_000) return send(res, 413, { error: 'TOO_LONG' });
    }
    try {
      const { text, from, to } = JSON.parse(raw);
      if (typeof text !== 'string' || !text.trim() || typeof from !== 'string' || typeof to !== 'string')
        return send(res, 400, { error: 'BAD_REQUEST' });
      const out = await translate(text, from.slice(0, 40), to.slice(0, 40));
      send(res, out.error ? 422 : 200, out);
    } catch (e) {
      console.error('translate failed:', e.message);
      send(res, 502, { error: 'UPSTREAM' });
    }
  })
  .listen(PORT, () => console.log(`bro relay on ${PORT}, deployment ${DEPLOYMENT}`));
