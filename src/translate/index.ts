// Translation through Bro's relay on Azure, which asks Azure OpenAI with its managed identity.
// The relay address and its secret are put into the build by GitHub Actions (EXPO_PUBLIC_ variables);
// nothing to type on the phone. Message text goes only to the relay and Azure OpenAI.

const RELAY = (process.env.EXPO_PUBLIC_BRO_RELAY_URL ?? '').replace(/\/+$/, '');
const RELAY_KEY = process.env.EXPO_PUBLIC_BRO_RELAY_KEY ?? '';

const cache = new Map<string, string>();

async function translate(text: string, from: string, to: string): Promise<string> {
  const cacheKey = `${from}>${to}:${text}`;
  const hit = cache.get(cacheKey);
  if (hit) return hit;
  if (!RELAY || !RELAY_KEY) throw new Error('NOT_SET_UP');

  const r = await fetch(`${RELAY}/translate`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-bro-key': RELAY_KEY },
    body: JSON.stringify({ text, from, to }),
  });
  const j = (await r.json().catch(() => ({}))) as { text?: string; error?: string };
  if (!r.ok || !j.text) throw new Error(j.error ?? `HTTP_${r.status}`);
  cache.set(cacheKey, j.text);
  return j.text;
}

export function toParent(textDanish: string, language: string) {
  return translate(textDanish, 'Danish', language);
}

export function toDanish(text: string, language: string) {
  return translate(text, language, 'Danish');
}
