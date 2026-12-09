import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

import type { AulaSource, Child } from '../data/types';
import { RELAY, RELAY_KEY, relayReady } from '../relay';
import { buildIcs } from './ics';
import { prepareEvents } from './prepare';

// Live calendars: one per child, kept on Bro's relay at a secret link that Google Calendar subscribes to.
// Bro uploads a fresh copy whenever it is opened; Google re-reads subscribed calendars every few hours.

export type FeedSettings = {
  translated: boolean;
  feeds: Record<string, string>; // child id → secret feed id
};

const KEY = 'bro.calendar_feeds';
const PAST_DAYS = 14;
const AHEAD_WEEKS = 10;
const MIN_GAP = 20 * 60_000;
let lastSync = 0;
let running: Promise<void> | undefined;

const newId = () =>
  btoa(String.fromCharCode(...Crypto.getRandomBytes(32)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

export async function getFeedSettings(): Promise<FeedSettings | undefined> {
  const raw = await SecureStore.getItemAsync(KEY);
  return raw ? (JSON.parse(raw) as FeedSettings) : undefined;
}

const save = (s: FeedSettings) => SecureStore.setItemAsync(KEY, JSON.stringify(s));

export const feedUrl = (id: string) => `${RELAY}/feed/${id}.ics`;

// Opens Google Calendar's "add calendar from URL" with this calendar filled in.
export const googleAddUrl = (id: string) =>
  `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(feedUrl(id).replace(/^https:/, 'webcal:'))}`;

async function upload(id: string, ics: string) {
  const r = await fetch(`${RELAY}/feed/${id}`, {
    method: 'PUT',
    headers: { 'content-type': 'text/calendar; charset=utf-8', 'x-bro-key': RELAY_KEY },
    body: ics,
  });
  if (!r.ok) throw new Error(`FEED_${r.status}`);
}

async function syncNow(source: AulaSource, kids: Child[], language: string, s: FeedSettings) {
  const from = new Date();
  from.setHours(0, 0, 0, 0);
  from.setDate(from.getDate() - PAST_DAYS);
  const to = new Date(from);
  to.setDate(to.getDate() + PAST_DAYS + AHEAD_WEEKS * 7);
  const ids = Object.keys(s.feeds).filter((id) => kids.some((k) => k.id === id));
  const events = await prepareEvents(source, ids, from, to, s.translated ? language : undefined);
  for (const childId of ids) {
    const kid = kids.find((k) => k.id === childId)!;
    const ics = buildIcs(
      events.filter((e) => e.childId === childId),
      kids,
      { name: `${kid.name} – School`, prefixChild: false, live: true },
    );
    await upload(s.feeds[childId], ics);
  }
  lastSync = Date.now();
}

// Called when Bro opens or comes back to the front. Quietly does nothing if live calendars are off,
// or if it synced in the last 20 minutes (unless forced).
export async function syncFeeds(source: AulaSource, kids: Child[], language: string, force = false) {
  if (!relayReady() || kids.length === 0) return;
  if (running) return running;
  if (!force && Date.now() - lastSync < MIN_GAP) return;
  const s = await getFeedSettings();
  if (!s || Object.keys(s.feeds).length === 0) return;
  running = syncNow(source, kids, language, s).finally(() => (running = undefined));
  return running;
}

// Turns live calendars on for these children (keeping existing links), off for the rest, and uploads now.
export async function setFeeds(source: AulaSource, kids: Child[], language: string, childIds: string[], translated: boolean) {
  if (!relayReady()) throw new Error('NOT_SET_UP');
  const old = (await getFeedSettings())?.feeds ?? {};
  const feeds: Record<string, string> = {};
  for (const id of childIds) feeds[id] = old[id] ?? newId();
  for (const [childId, feedId] of Object.entries(old)) if (!feeds[childId]) await removeFeed(feedId);
  const s = { translated, feeds };
  await save(s);
  if (running) await running.catch(() => undefined);
  await syncNow(source, kids, language, s);
  return s;
}

async function removeFeed(feedId: string) {
  await fetch(`${RELAY}/feed/${feedId}`, { method: 'DELETE', headers: { 'x-bro-key': RELAY_KEY } }).catch(() => undefined);
}

// Stops every live calendar: the links stop working and Google shows nothing more from them.
export async function stopFeeds() {
  const s = await getFeedSettings();
  for (const id of Object.values(s?.feeds ?? {})) await removeFeed(id);
  await SecureStore.deleteItemAsync(KEY);
}
