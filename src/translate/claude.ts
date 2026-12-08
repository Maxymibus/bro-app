import Anthropic from '@anthropic-ai/sdk';

import { getApiKey } from '../settings/store';

const MODEL = 'claude-opus-5-5';

const SYSTEM = `You translate messages between a Danish school or daycare and a parent.
Translate faithfully and naturally. Keep names, dates, times, places and class names as they are.
Keep the tone: friendly and polite. Do not add, explain or summarise anything.
Reply with the translation only, no quotes and no notes.`;

const cache = new Map<string, string>();

async function client(): Promise<Anthropic> {
  const apiKey = await getApiKey();
  if (!apiKey) throw new Error('NO_API_KEY');
  // Personal app: the key lives in the phone's keychain and is sent only to Anthropic.
  return new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
}

async function translate(text: string, from: string, to: string): Promise<string> {
  const key = `${from}>${to}:${text}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const api = await client();
  const response = await api.beta.messages.create({
    model: MODEL,
    max_tokens: 4000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low' },
    system: SYSTEM,
    messages: [{ role: 'user', content: `Translate from ${from} to ${to}:\n\n${text}` }],
  });

  if (response.stop_reason === 'refusal') throw new Error('REFUSED');
  const out = response.content
    .flatMap((b) => (b.type === 'text' ? [b.text] : []))
    .join('')
    .trim();
  cache.set(key, out);
  return out;
}

export function toParent(textDanish: string, language: string) {
  return translate(textDanish, 'Danish', language);
}

export function toDanish(text: string, language: string) {
  return translate(text, language, 'Danish');
}
