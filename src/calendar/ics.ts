import type { CalendarEvent, Child } from '../data/types';

// Minimal RFC 5545 calendar file. Times are written in UTC so any calendar app places them right.
const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

const escape = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

// Lines longer than 75 bytes must be folded (RFC 5545). Google Calendar's importer is strict about this, and
// translated text (Ukrainian, Arabic…) uses 2–3 bytes per letter, so count UTF-8 bytes, never split a letter.
const utf8 = (ch: string) => {
  const c = ch.codePointAt(0) ?? 0;
  return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
};
const fold = (line: string) => {
  const out: string[] = [];
  let cur = '';
  let bytes = 0;
  for (const ch of line) {
    const n = utf8(ch);
    // The first line may hold 75 bytes; continuation lines start with a space, so 74.
    if (bytes + n > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = '';
      bytes = 0;
    }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join('\r\n ');
};

type IcsOptions = {
  name?: string; // calendar name shown in Google or iPhone Calendar
  prefixChild?: boolean; // "Ada: Swimming": useful when several children share one calendar
  live?: boolean; // a subscribed calendar: ask apps to re-read it every hour
};

export function buildIcs(
  events: (CalendarEvent & { displayTitle: string; displayNotes?: string })[],
  kids: Child[],
  { name: calName = 'School (Bro)', prefixChild = true, live = false }: IcsOptions = {},
): string {
  const name = (id: string) => kids.find((k) => k.id === id)?.name ?? '';
  const now = stamp(new Date().toISOString());
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Bro//School schedule//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', fold(`X-WR-CALNAME:${escape(calName)}`)];
  if (live) lines.push('REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H');
  for (const e of events) {
    const title = prefixChild ? `${name(e.childId)}: ${e.displayTitle}` : e.displayTitle;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.id}@bro.local`,
      `DTSTAMP:${now}`,
      `DTSTART:${stamp(e.start)}`,
      `DTEND:${stamp(e.end)}`,
      fold(`SUMMARY:${escape(title)}`),
    );
    if (e.location) lines.push(fold(`LOCATION:${escape(e.location)}`));
    const desc = [e.displayNotes, e.displayTitle !== e.title ? `Dansk: ${e.title}` : ''].filter(Boolean).join('\n');
    if (desc) lines.push(fold(`DESCRIPTION:${escape(desc)}`));
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
