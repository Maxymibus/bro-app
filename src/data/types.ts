// The app's own view of Aula data. Both the demo source and the real Aula source produce these.

export type Child = {
  id: string;
  name: string;
  institution: string;
  group: string; // class, e.g. "3.B"
};

export type Message = {
  id: string;
  threadId: string;
  sender: string;
  senderRole: string;
  sentAt: string; // ISO date
  textDanish: string;
  fromMe: boolean;
};

export type Thread = {
  id: string;
  subject: string;
  childIds: string[];
  unread: boolean;
  messages: Message[];
};

export type CalendarEvent = {
  id: string;
  childId: string;
  title: string; // Danish, as Aula has it
  start: string; // ISO date-time
  end: string;
  location?: string;
  notes?: string;
  kind: 'lesson' | 'event' | 'meeting';
};

export interface AulaSource {
  children(): Promise<Child[]>;
  threads(): Promise<Thread[]>;
  thread(id: string): Promise<Thread | undefined>;
  events(from: Date, to: Date): Promise<CalendarEvent[]>;
  // Returns false when this source can't send; the app then offers copy + open Aula.
  reply(threadId: string, textDanish: string): Promise<boolean>;
}
