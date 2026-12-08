import * as SecureStore from 'expo-secure-store';

import { validTokens } from './auth';

// Minimal Aula API client, after aula-mcp's AulaClient (MIT).
// - The access token goes in the query string; Aula does not take Bearer headers.
// - The API version (v24 in late 2026) moves 1–2 times a year: 410 means "gone, try the next".
// - profiles.getProfileContext must run once per session before messaging/posts calls and any POST.
// - POSTs need the Csrfp-Token cookie echoed as a csrfp-token header. iOS keeps the cookie itself;
//   we read it from Set-Cookie when the platform shows it.

const HOST = 'https://www.aula.dk';
const VERSION_KEY = 'bro.aula_api_version';

let version: number | undefined;
let versionOk = false;
let contextPromise: Promise<void> | undefined;
let csrf: string | undefined;

export class AulaError extends Error {
  constructor(message: string, readonly status?: number, readonly code?: number) {
    super(message);
  }
}

function rememberCsrf(res: Response) {
  const sc = res.headers.get('set-cookie');
  const m = sc?.match(/Csrfp-Token=([^;,\s]+)/i);
  if (m) csrf = m[1];
}

async function send(v: number, params: URLSearchParams, body?: string): Promise<Response> {
  const t = await validTokens();
  params.set('access_token', t.access_token);
  const headers: Record<string, string> = { accept: 'application/json' };
  if (body !== undefined) {
    headers['content-type'] = 'application/json';
    if (csrf) headers['csrfp-token'] = csrf;
  }
  const res = await fetch(`${HOST}/api/v${v}/?${params.toString()}`, { method: body === undefined ? 'GET' : 'POST', headers, body, credentials: 'include' });
  rememberCsrf(res);
  return res;
}

async function ensureVersion(): Promise<number> {
  if (versionOk && version) return version;
  if (!version) version = Number(await SecureStore.getItemAsync(VERSION_KEY)) || 24;
  for (let v = version; v <= version + 20; v++) {
    const res = await send(v, new URLSearchParams({ method: 'profiles.getProfilesByLogin' }));
    if (res.status === 410) continue;
    if (res.status === 401 || res.status === 403) throw new AulaError('Aula refused the sign-in. Sign in again.', res.status);
    if (res.status !== 200) throw new AulaError(`Aula answered ${res.status}`, res.status);
    version = v;
    versionOk = true;
    await SecureStore.setItemAsync(VERSION_KEY, String(v));
    return v;
  }
  throw new AulaError('Could not find a working Aula API version');
}

async function call<T>(method: string, query: Record<string, string | string[]> = {}, body?: unknown): Promise<T | undefined> {
  if (body !== undefined || /^(messaging|posts|notifications)\./.test(method)) await ensureContext();
  const params = () => {
    const p = new URLSearchParams({ method });
    for (const [k, val] of Object.entries(query)) for (const x of Array.isArray(val) ? val : [val]) p.append(k, x);
    return p;
  };
  const json = body === undefined ? undefined : JSON.stringify(body);
  let res = await send(await ensureVersion(), params(), json);
  if (res.status === 410) {
    versionOk = false;
    version = (version ?? 24) + 1;
    res = await send(await ensureVersion(), params(), json);
  }
  const text = await res.text();
  if (res.status !== 200) throw new AulaError(`${method}: Aula answered ${res.status}`, res.status);
  const env = JSON.parse(text) as { status?: { code: number; message?: string }; data?: T };
  if (env.status?.code) throw new AulaError(`${method}: ${env.status.message ?? `code ${env.status.code}`}`, res.status, env.status.code);
  return env.data;
}

function ensureContext(): Promise<void> {
  contextPromise ??= call('profiles.getProfileContext', { portalrole: 'guardian' }).then(
    () => undefined,
    () => {
      contextPromise = undefined;
    },
  );
  return contextPromise;
}

/** Forget session state (after sign-out or a new sign-in). */
export function resetClient() {
  versionOk = false;
  contextPromise = undefined;
  csrf = undefined;
}

// --- Raw Aula shapes (only the fields we use) ---

export interface RawChild {
  id: number; // institution-profile id: what calendar and messages refer to
  name: string;
  institutionProfile?: { id: number; institutionName?: string; name?: string };
}
export interface RawProfile {
  profileId: number;
  displayName: string;
  children?: RawChild[];
  institutionProfiles?: { id: number; institutionName?: string }[];
}
export interface RawThread {
  id: number;
  read: boolean;
  subject?: string;
  latestMessage?: { id?: string; sendDateTime?: string };
  lastMessage?: { sendDateTime?: string; sender?: { fullName?: string } };
  regardingChildren?: { profileId?: number; displayName?: string }[];
}
export interface RawMessage {
  id?: string;
  messageType?: string;
  text?: { html?: string; plain?: string } | string;
  sender?: { fullName?: string; profileId?: number; role?: string; mailBoxOwner?: { profileType?: string } };
  sendDateTime?: string;
}
export interface RawEvent {
  id?: number;
  type?: string;
  title?: string;
  startDateTime: string;
  endDateTime: string;
  belongsToProfiles?: number[];
  primaryResource?: { name?: string };
  description?: { html?: string } | string;
}

export const aula = {
  profiles: async () => (await call<{ profiles: RawProfile[] }>('profiles.getProfilesByLogin'))?.profiles ?? [],
  threads: async (page = 0) =>
    (await call<{ threads: RawThread[] }>('messaging.getThreads', { sortOn: 'date', orderDirection: 'desc', page: String(page) }))?.threads ?? [],
  messages: async (threadId: number) =>
    (await call<{ messages: RawMessage[]; subject?: string }>('messaging.getMessagesForThread', { threadId: String(threadId), page: '0' })) ?? { messages: [] },
  markRead: (threadId: number, messageId: string) =>
    call('messaging.setLastReadMessage', {}, { threadId, messageId, commonInboxId: null, otpInboxId: null }),
  events: async (profileIds: number[], start: string, end: string) =>
    (await call<RawEvent[]>('calendar.getEventsByProfileIdsAndResourceIds', {}, { instProfileIds: profileIds, resourceIds: [], start, end })) ?? [],
};

/** Aula's calendar time format: "YYYY-MM-DD HH:MM:SS.0000+ZZZZ" in the phone's local zone. */
export function aulaTime(d: Date): string {
  const pad = (n: number, w = 2) => String(Math.abs(n)).padStart(w, '0');
  const off = -d.getTimezoneOffset();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.0000${off >= 0 ? '+' : '-'}${pad(Math.floor(Math.abs(off) / 60))}${pad(Math.abs(off) % 60)}`;
}
