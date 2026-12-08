import type { CalendarEvent, Child } from '../data/types';

// Minimal RFC 5545 calendar file. Times are written in UTC so any calendar app places them right.
const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

const escape = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

// Lines longer than 75 octets must be folded; folding by characters keeps it simple and valid enough for calendar apps.
const fold = (line: string) => line.match(/.{1,70}/g)?.join('\r\n ') ?? line;

export function buildIcs(events: (CalendarEvent & { displayTitle: string; displayNotes?: string })[], kids: Child[]): string {
  const name = (id: string) => kids.find((k) => k.id === id)?.name ?? '';
  const now = stamp(new Date().toISOString());
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Bro//School schedule//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:School (Bro)'];
  for (const e of events) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.id}@bro.local`,
      `DTSTAMP:${now}`,
      `DTSTART:${stamp(e.start)}`,
      `DTEND:${stamp(e.end)}`,
      fold(`SUMMARY:${escape(`${name(e.childId)}: ${e.displayTitle}`)}`),
    );
    if (e.location) lines.push(fold(`LOCATION:${escape(e.location)}`));
    const desc = [e.displayNotes, e.displayTitle !== e.title ? `Dansk: ${e.title}` : ''].filter(Boolean).join('\n');
    if (desc) lines.push(fold(`DESCRIPTION:${escape(desc)}`));
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
