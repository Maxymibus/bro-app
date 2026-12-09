// Translation through Bro's relay on Azure, which asks Azure OpenAI with its managed identity.
// The relay address and its secret are put into the build by GitHub Actions (EXPO_PUBLIC_ variables);
// nothing to type on the phone. Message text goes only to the relay and Azure OpenAI.

const RELAY = (process.env.EXPO_PUBLIC_BRO_RELAY_URL ?? '').replace(/\/+$/, '');
const RELAY_KEY = process.env.EXPO_PUBLIC_BRO_RELAY_KEY ?? '';

const cache = new Map<string, string>();

// A chat opens with many messages at once: send at most three to the relay at a time.
const MAX_IN_FLIGHT = 3;
let inFlight = 0;
const waiting: (() => void)[] = [];
async function slot<T>(work: () => Promise<T>): Promise<T> {
  if (inFlight >= MAX_IN_FLIGHT) await new Promise<void>((go) => waiting.push(go));
  inFlight++;
  try {
    return await work();
  } finally {
    inFlight--;
    waiting.shift()?.();
  }
}

// The same text asked twice while the first is still running shares one request.
const pending = new Map<string, Promise<string>>();

async function ask(text: string, from: string, to: string): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(`${RELAY}/translate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-bro-key': RELAY_KEY },
      body: JSON.stringify({ text, from, to }),
    });
    const j = (await r.json().catch(() => ({}))) as { text?: string; error?: string };
    if (r.ok && j.text) return j.text;
    // Busy or a hiccup on the way: try twice more before showing the Danish original.
    if (attempt < 2 && (r.status >= 500 || r.status === 429)) {
      await new Promise((go) => setTimeout(go, 3000 * (attempt + 1)));
      continue;
    }
    throw new Error(j.error ?? `HTTP_${r.status}`);
  }
}

function translate(text: string, from: string, to: string): Promise<string> {
  const cacheKey = `${from}>${to}:${text}`;
  const hit = cache.get(cacheKey);
  if (hit) return Promise.resolve(hit);
  if (!RELAY || !RELAY_KEY) return Promise.reject(new Error('NOT_SET_UP'));
  const running = pending.get(cacheKey);
  if (running) return running;
  const p = slot(() => ask(text, from, to))
    .then((out) => {
      cache.set(cacheKey, out);
      return out;
    })
    .finally(() => pending.delete(cacheKey));
  pending.set(cacheKey, p);
  return p;
}

export function toParent(textDanish: string, language: string) {
  return translate(textDanish, 'Danish', language);
}

export function toDanish(text: string, language: string) {
  return translate(text, language, 'Danish');
}
