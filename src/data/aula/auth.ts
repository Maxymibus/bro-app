import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

// Aula's own app login (OAuth 2 + PKCE). Same client the Aula web app uses; values from aula-mcp (MIT).
export const AULA_OAUTH = {
  clientId: '_99949a54b8b65423862aac1bf629599ed64231607a',
  scope: 'aula-sensitive',
  redirectUri: 'https://app-private.aula.dk',
  authorize: 'https://login.aula.dk/simplesaml/module.php/oidc/authorize.php',
  token: 'https://login.aula.dk/simplesaml/module.php/oidc/token.php',
};

export interface AulaTokens {
  access_token: string;
  refresh_token: string;
  expires_at: number; // unix seconds
}

const KEY = 'bro.aula_tokens';

const base64url = (b64: string) => b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const bytesToB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

export interface PendingLogin {
  url: string;
  state: string;
  verifier: string;
}

export async function startLogin(): Promise<PendingLogin> {
  const verifier = base64url(bytesToB64(Crypto.getRandomBytes(32)));
  const state = base64url(bytesToB64(Crypto.getRandomBytes(16)));
  const challenge = base64url(await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, { encoding: Crypto.CryptoEncoding.BASE64 }));
  const qs = new URLSearchParams({
    response_type: 'code',
    client_id: AULA_OAUTH.clientId,
    scope: AULA_OAUTH.scope,
    redirect_uri: AULA_OAUTH.redirectUri,
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  });
  return { url: `${AULA_OAUTH.authorize}?${qs.toString()}`, state, verifier };
}

/** Returns the code if `url` is Aula's redirect back to the app, else undefined. */
export function matchCallback(url: string, state: string): { code?: string; error?: string } | undefined {
  if (!url.startsWith(AULA_OAUTH.redirectUri)) return undefined;
  const q = url.includes('?') ? url.slice(url.indexOf('?') + 1).split('#')[0] : '';
  const p = new URLSearchParams(q);
  if (p.get('error')) return { error: p.get('error_description') ?? p.get('error') ?? 'Login failed' };
  const code = p.get('code');
  if (!code) return undefined; // the redirect host itself, without a code: not ours
  if (p.get('state') !== state) return { error: 'Login answer did not match (state). Try again.' };
  return { code };
}

async function tokenRequest(body: Record<string, string>, fallbackRefresh?: string): Promise<AulaTokens> {
  const res = await fetch(AULA_OAUTH.token, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
    body: new URLSearchParams(body).toString(),
  });
  const text = await res.text();
  if (res.status !== 200) throw new Error(`Aula token request failed (${res.status}): ${text.slice(0, 200)}`);
  const j = JSON.parse(text) as { access_token?: string; refresh_token?: string; expires_in?: number };
  const refresh = j.refresh_token ?? fallbackRefresh;
  if (!j.access_token || !refresh || typeof j.expires_in !== 'number') throw new Error('Aula token answer was incomplete');
  const tokens = { access_token: j.access_token, refresh_token: refresh, expires_at: Math.floor(Date.now() / 1000) + j.expires_in };
  await saveTokens(tokens);
  return tokens;
}

export const exchangeCode = (code: string, verifier: string) =>
  tokenRequest({ grant_type: 'authorization_code', code, client_id: AULA_OAUTH.clientId, redirect_uri: AULA_OAUTH.redirectUri, code_verifier: verifier });

export const refreshTokens = (t: AulaTokens) =>
  tokenRequest({ grant_type: 'refresh_token', refresh_token: t.refresh_token, client_id: AULA_OAUTH.clientId }, t.refresh_token);

export async function loadTokens(): Promise<AulaTokens | undefined> {
  const raw = await SecureStore.getItemAsync(KEY);
  return raw ? (JSON.parse(raw) as AulaTokens) : undefined;
}

export const saveTokens = (t: AulaTokens) => SecureStore.setItemAsync(KEY, JSON.stringify(t));
export const clearTokens = () => SecureStore.deleteItemAsync(KEY);

/** A valid access token, refreshed when it is about to expire. Throws 'SIGNED_OUT' when there is none. */
export async function validTokens(): Promise<AulaTokens> {
  const t = await loadTokens();
  if (!t) throw new Error('SIGNED_OUT');
  if (Math.floor(Date.now() / 1000) + 60 < t.expires_at) return t;
  try {
    return await refreshTokens(t);
  } catch {
    await clearTokens();
    throw new Error('SIGNED_OUT');
  }
}
