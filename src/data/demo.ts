import type { AulaSource, CalendarEvent, Child, Thread } from './types';

// Made-up data so the app can be tried before signing in to Aula.
const kids: Child[] = [
  { id: 'c1', name: 'Olena', institution: 'Søndervang Skole', group: '3.B' },
  { id: 'c2', name: 'Maksym', institution: 'Børnehuset Solsikken', group: 'Bjørnegruppen' },
];

const now = new Date();
const daysAgo = (d: number, h = 9) => {
  const t = new Date(now);
  t.setDate(t.getDate() - d);
  t.setHours(h, 12, 0, 0);
  return t.toISOString();
};

let demoThreads: Thread[] = [
  {
    id: 't1',
    subject: 'Tur i Zoologisk Have på fredag',
    childIds: ['c1'],
    unread: true,
    messages: [
      {
        id: 'm1',
        threadId: 't1',
        sender: 'Mette Holm',
        senderRole: 'Lærer',
        sentAt: daysAgo(0),
        fromMe: false,
        textDanish:
          'Hej alle forældre i 3.B. På fredag tager vi på tur til Zoologisk Have. Husk madpakke, drikkedunk og tøj efter vejret. Vi er tilbage på skolen kl. 14.00. Venlig hilsen Mette',
      },
    ],
  },
  {
    id: 't2',
    subject: 'Forældremøde i 3.B',
    childIds: ['c1'],
    unread: true,
    messages: [
      {
        id: 'm2',
        threadId: 't2',
        sender: 'Skolens kontor',
        senderRole: 'Administration',
        sentAt: daysAgo(1, 14),
        fromMe: false,
        textDanish:
          'Kære forældre. Der er forældremøde for 3.B tirsdag den 12. januar kl. 17.00 i klasselokalet. Vi skal tale om trivsel og årets lejrskole. Tilmelding senest fredag.',
      },
    ],
  },
  {
    id: 't3',
    subject: 'Skiftetøj',
    childIds: ['c2'],
    unread: false,
    messages: [
      {
        id: 'm3',
        threadId: 't3',
        sender: 'Anne Kjær',
        senderRole: 'Pædagog',
        sentAt: daysAgo(2, 11),
        fromMe: false,
        textDanish:
          'Hej. Maksym mangler skiftetøj i sin kurv – især strømper og bukser. Vil I tage noget med i morgen? Tak!',
      },
    ],
  },
];

function weekEvents(): CalendarEvent[] {
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  monday.setHours(0, 0, 0, 0);
  const at = (day: number, h: number, m: number) => {
    const t = new Date(monday);
    t.setDate(monday.getDate() + day);
    t.setHours(h, m, 0, 0);
    return t.toISOString();
  };
  const lessons = [
    ['Dansk', 8, 15, 9, 45, 'Lokale 12'],
    ['Matematik', 10, 0, 11, 15, 'Lokale 12'],
    ['Idræt', 11, 30, 12, 45, 'Hallen'],
    ['SFO', 13, 15, 16, 30, 'SFO-huset'],
  ] as const;
  const events: CalendarEvent[] = [];
  for (let d = 0; d < 5; d++) {
    if (d === 4) continue; // Friday is the zoo trip
    lessons.forEach(([title, h1, m1, h2, m2, loc], i) =>
      events.push({ id: `l${d}${i}`, childId: 'c1', title, start: at(d, h1, m1), end: at(d, h2, m2), location: loc, kind: 'lesson' }),
    );
    events.push({ id: `b${d}`, childId: 'c2', title: 'Børnehave', start: at(d, 7, 30), end: at(d, 15, 30), location: 'Børnehuset Solsikken', kind: 'event' });
  }
  events.push({
    id: 'zoo',
    childId: 'c1',
    title: 'Tur i Zoologisk Have',
    start: at(4, 8, 15),
    end: at(4, 14, 0),
    location: 'Zoologisk Have',
    notes: 'Husk madpakke, drikkedunk og tøj efter vejret.',
    kind: 'event',
  });
  events.push({ id: 'b4', childId: 'c2', title: 'Børnehave – udedag', start: at(4, 7, 30), end: at(4, 15, 30), notes: 'Husk regntøj.', kind: 'event' });
  return events;
}

export const demoSource: AulaSource = {
  async children() {
    return kids;
  },
  async threads() {
    return demoThreads;
  },
  async thread(id) {
    return demoThreads.find((t) => t.id === id);
  },
  async events(from, to) {
    return weekEvents().filter((e) => new Date(e.end) >= from && new Date(e.start) <= to);
  },
  async reply(threadId, textDanish) {
    demoThreads = demoThreads.map((t) =>
      t.id !== threadId
        ? t
        : {
            ...t,
            messages: [
              ...t.messages,
              { id: `r${Date.now()}`, threadId, sender: 'Mig', senderRole: '', sentAt: new Date().toISOString(), fromMe: true, textDanish },
            ],
          },
    );
    return true;
  },
};
