import type { AulaSource, CalendarEvent } from '../data/types';
import { toParent } from '../translate';

export type PreparedEvent = CalendarEvent & { displayTitle: string; displayNotes?: string };

// Events for the chosen children, with titles and notes in the parent's language when asked.
// A translation that fails keeps the Danish text, so the calendar is never left out.
export async function prepareEvents(
  source: AulaSource,
  childIds: string[],
  from: Date,
  to: Date,
  translateTo?: string,
): Promise<PreparedEvent[]> {
  const events = (await source.events(from, to)).filter((e) => childIds.includes(e.childId));
  const tr = async (s?: string) => (s && translateTo ? toParent(s, translateTo).catch(() => s) : s);
  return Promise.all(events.map(async (e) => ({ ...e, displayTitle: (await tr(e.title)) ?? e.title, displayNotes: await tr(e.notes) })));
}
