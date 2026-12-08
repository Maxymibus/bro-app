import type { AulaSource, CalendarEvent, Child, Message, Thread } from '../types';
import { aula, aulaTime, RawChild, RawEvent, RawMessage, RawProfile, RawThread } from './client';

// Real Aula data mapped onto the app's own types. Read-only: nothing here changes anything in Aula.

const stripHtml = (s: string) =>
  s
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const textOf = (t: RawMessage['text']) => (typeof t === 'string' ? stripHtml(t) : t?.plain?.trim() || stripHtml(t?.html ?? ''));

function kindOf(type?: string): CalendarEvent['kind'] {
  if (type === 'lesson') return 'lesson';
  if (type && /meeting/i.test(type)) return 'meeting';
  return 'event';
}

export function createAulaSource(): AulaSource {
  let profiles: RawProfile[] | undefined;
  let kids: Child[] | undefined;
  const threadCache = new Map<string, Thread>();
  // Home and Messages both ask for the list; share one load for half a minute.
  let threadsLoad: { at: number; p: Promise<Thread[]> } | undefined;

  const loadProfiles = async () => (profiles ??= await aula.profiles());

  const loadChildren = async (): Promise<Child[]> => {
    if (kids) return kids;
    const seen = new Map<number, RawChild>();
    for (const p of await loadProfiles()) for (const c of p.children ?? []) seen.set(c.id, c);
    kids = [...seen.values()].map((c) => ({
      id: String(c.id),
      name: c.name.split(' ')[0] ?? c.name,
      institution: c.institutionProfile?.institutionName ?? '',
      group: c.institutionProfile?.institutionName ?? '',
    }));
    return kids;
  };

  const myNames = async () => new Set((await loadProfiles()).map((p) => p.displayName.trim().toLowerCase()));

  const childIdsFor = (t: RawThread, all: Child[]) => {
    const ids = new Set<string>();
    for (const r of t.regardingChildren ?? []) {
      const byId = all.find((c) => c.id === String(r.profileId));
      const byName = all.find((c) => r.displayName?.toLowerCase().startsWith(c.name.toLowerCase()));
      const hit = byId ?? byName;
      if (hit) ids.add(hit.id);
    }
    return [...ids];
  };

  const loadThread = async (raw: RawThread, all: Child[], mine: Set<string>): Promise<Thread> => {
    const id = String(raw.id);
    const data = await aula.messages(raw.id);
    const messages: Message[] = (data.messages ?? [])
      // Keep real messages; Aula also lists system entries (someone added, thread moved) that have no text.
      .filter((m) => m && (!m.messageType || /message/i.test(m.messageType) || textOf(m.text)))
      .map((m, i) => ({
        id: m.id ?? `${id}-${i}`,
        threadId: id,
        sender: m.sender?.fullName ?? 'Aula',
        senderRole: '',
        sentAt: m.sendDateTime ?? raw.latestMessage?.sendDateTime ?? new Date().toISOString(),
        textDanish: textOf(m.text),
        fromMe: mine.has((m.sender?.fullName ?? '').trim().toLowerCase()),
      }))
      .sort((a, b) => a.sentAt.localeCompare(b.sentAt));
    // Never leave a thread empty: the lists show its latest message.
    if (messages.length === 0) {
      const sender = raw.lastMessage?.sender?.fullName ?? 'Aula';
      messages.push({
        id: `${id}-latest`,
        threadId: id,
        sender,
        senderRole: '',
        sentAt: raw.lastMessage?.sendDateTime ?? raw.latestMessage?.sendDateTime ?? new Date().toISOString(),
        textDanish: data.subject ?? raw.subject ?? '',
        fromMe: mine.has(sender.trim().toLowerCase()),
      });
    }
    const thread: Thread = { id, subject: data.subject ?? raw.subject ?? '', childIds: childIdsFor(raw, all), unread: !raw.read, messages };
    threadCache.set(id, thread);
    return thread;
  };

  return {
    children: loadChildren,

    threads() {
      if (threadsLoad && Date.now() - threadsLoad.at < 30_000) return threadsLoad.p;
      const p = (async () => {
        const [raw, all, mine] = await Promise.all([aula.threads(0), loadChildren(), myNames()]);
        return Promise.all(raw.map((t) => loadThread(t, all, mine)));
      })();
      p.catch(() => (threadsLoad = undefined));
      threadsLoad = { at: Date.now(), p };
      return p;
    },

    async thread(id) {
      return threadCache.get(id);
    },

    async events(from, to) {
      const all = await loadChildren();
      if (all.length === 0) return [];
      const raw: RawEvent[] = await aula.events(all.map((c) => Number(c.id)), aulaTime(from), aulaTime(to));
      const out: CalendarEvent[] = [];
      raw.forEach((e, i) => {
        const owners = (e.belongsToProfiles ?? []).map(String).filter((id) => all.some((c) => c.id === id));
        for (const childId of owners.length ? owners : [all[0].id]) {
          const notes = typeof e.description === 'string' ? stripHtml(e.description) : stripHtml(e.description?.html ?? '');
          out.push({
            id: `${e.id ?? i}-${childId}`,
            childId,
            title: e.title ?? '',
            start: new Date(e.startDateTime).toISOString(),
            end: new Date(e.endDateTime).toISOString(),
            location: e.primaryResource?.name,
            notes: notes || undefined,
            kind: kindOf(e.type),
          });
        }
      });
      return out.sort((a, b) => a.start.localeCompare(b.start));
    },

    // Sending through Aula is not confirmed to work yet: the app copies the Danish text instead.
    async reply() {
      return false;
    },
  };
}
