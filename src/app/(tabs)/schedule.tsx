import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Icon } from '../../components/Icon';
import { ChildChips, ChildTag, Header, SectionLabel, T } from '../../components/ui';
import type { CalendarEvent } from '../../data/types';
import { useApp, useTranslated } from '../../state/AppContext';
import { colors } from '../../theme';

function mondayOf(d: Date) {
  const m = new Date(d);
  m.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  m.setHours(0, 0, 0, 0);
  return m;
}

const hhmm = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

function EventRow({ ev }: { ev: CalendarEvent }) {
  const { colorFor } = useApp();
  const title = useTranslated(ev.title);
  const notes = useTranslated(ev.notes);
  const c = colorFor(ev.childId);
  const special = ev.kind !== 'lesson';
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <T weight="bold" style={{ width: 46, fontSize: 12.5, color: colors.muted, paddingTop: 14 }}>
        {hhmm(ev.start)}
      </T>
      <View style={{ flex: 1, borderRadius: 18, backgroundColor: special ? c.bg : '#FFFFFF', borderWidth: special ? 0 : 1, borderColor: colors.line, padding: 12, gap: 4 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
          <T weight="bold" style={{ fontSize: 14.5, flexShrink: 1 }}>
            {title.text ?? ev.title}
          </T>
          <ChildTag childId={ev.childId} />
        </View>
        <T style={{ fontSize: 12.5, color: colors.inkSoft }}>
          {ev.title} · {hhmm(ev.start)}–{hhmm(ev.end)}
          {ev.location ? ` · ${ev.location}` : ''}
        </T>
        {ev.notes ? <T style={{ fontSize: 13, color: colors.ink, lineHeight: 19 }}>{notes.text ?? ev.notes}</T> : null}
      </View>
    </View>
  );
}

export default function Schedule() {
  const { source, childFilter, refreshKey } = useApp();
  const monday = useMemo(() => mondayOf(new Date()), []);
  const todayIndex = Math.min(4, (new Date().getDay() + 6) % 7);
  const [day, setDay] = useState(todayIndex);
  const [events, setEvents] = useState<CalendarEvent[]>([]);

  useEffect(() => {
    const end = new Date(monday);
    end.setDate(monday.getDate() + 7);
    source
      .events(monday, end)
      .then(setEvents)
      .catch(() => setEvents([]));
  }, [source, monday, refreshKey]);

  const days = [0, 1, 2, 3, 4].map((i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });
  const selected = days[day];
  const shown = events
    .filter((e) => new Date(e.start).toDateString() === selected.toDateString())
    .filter((e) => childFilter === 'all' || e.childId === childFilter)
    .sort((a, b) => a.start.localeCompare(b.start));

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.ground }} contentContainerStyle={{ paddingBottom: 24 }}>
      <Header
        title="Schedule"
        subtitle={`Week of ${monday.toLocaleDateString([], { day: 'numeric', month: 'long' })}`}
        right={
          <Pressable accessibilityRole="button" onPress={() => router.push('/export')} style={{ height: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon name="download" color={colors.purpleDark} size={16} width={2.2} />
            <T weight="bold" style={{ color: colors.purpleDark, fontSize: 13 }}>
              Export
            </T>
          </Pressable>
        }
      >
        <ChildChips />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {days.map((d, i) => {
            const on = i === day;
            return (
              <Pressable
                key={i}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => setDay(i)}
                style={{ flex: 1, height: 58, borderRadius: 16, borderWidth: on ? 0 : 1, borderColor: colors.purpleLine, backgroundColor: on ? '#FFFFFF' : 'transparent', alignItems: 'center', justifyContent: 'center' }}
              >
                <T weight="semibold" style={{ fontSize: 12, color: on ? colors.purpleDark : '#FFFFFF' }}>
                  {d.toLocaleDateString([], { weekday: 'short' })}
                </T>
                <T weight="extrabold" style={{ fontSize: 17, color: on ? colors.purpleDark : '#FFFFFF' }}>
                  {d.getDate()}
                </T>
              </Pressable>
            );
          })}
        </View>
      </Header>

      <View style={{ padding: 20, gap: 10 }}>
        <SectionLabel>{selected.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}</SectionLabel>
        {shown.map((e) => (
          <EventRow key={e.id} ev={e} />
        ))}
        {shown.length === 0 && <T style={{ color: colors.muted }}>Nothing on this day.</T>}
      </View>
    </ScrollView>
  );
}
