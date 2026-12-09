import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Icon } from '../components/Icon';
import { Button, Card, Header, SectionLabel, T } from '../components/ui';
import { buildIcs } from '../calendar/ics';
import { useApp } from '../state/AppContext';
import { colors } from '../theme';
import { toParent } from '../translate';

function Check({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 36 }}>
      <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: colors.purple, backgroundColor: on ? colors.purple : '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
        {on && <Icon name="check" color="#FFFFFF" size={14} width={3} />}
      </View>
      <T weight="semibold" style={{ fontSize: 14.5 }}>
        {label}
      </T>
    </Pressable>
  );
}

export default function Export() {
  const { source, children, language } = useApp();
  const [picked, setPicked] = useState<string[]>(children.map((c) => c.id));
  const [translated, setTranslated] = useState(true);
  const [weeks, setWeeks] = useState(1);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const share = async () => {
    setBusy(true);
    setStatus('');
    try {
      const from = new Date();
      from.setHours(0, 0, 0, 0);
      from.setDate(from.getDate() - ((from.getDay() + 6) % 7));
      const to = new Date(from);
      to.setDate(from.getDate() + 7 * weeks);
      const events = (await source.events(from, to)).filter((e) => picked.includes(e.childId));

      const tr = async (s?: string) => (s && translated ? toParent(s, language.name).catch(() => s) : s);
      const withText = await Promise.all(events.map(async (e) => ({ ...e, displayTitle: (await tr(e.title)) ?? e.title, displayNotes: await tr(e.notes) })));

      const file = new File(Paths.cache, 'School (Bro).ics');
      file.create({ overwrite: true });
      file.write(buildIcs(withText, children));

      await Sharing.shareAsync(file.uri, { mimeType: 'text/calendar', UTI: 'public.calendar-event', dialogTitle: 'School schedule' });
      setStatus(`${withText.length} events ready.`);
    } catch (e) {
      setStatus(`Could not export: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.ground }} contentContainerStyle={{ paddingBottom: 32 }}>
      <Header back title="Use the schedule elsewhere" subtitle="Calendar file for iPhone, Google or Outlook" />
      <View style={{ padding: 20, gap: 14 }}>
        <Card style={{ gap: 6 }}>
          <SectionLabel>Children</SectionLabel>
          {children.map((c) => (
            <Check key={c.id} on={picked.includes(c.id)} label={`${c.name} · ${c.group}`} onPress={() => toggle(c.id)} />
          ))}
        </Card>

        <Card style={{ gap: 10 }}>
          <SectionLabel>Language</SectionLabel>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[true, false].map((v) => (
              <Pressable
                key={String(v)}
                accessibilityRole="button"
                accessibilityState={{ selected: translated === v }}
                onPress={() => setTranslated(v)}
                style={{ flex: 1, height: 42, borderRadius: 14, borderWidth: translated === v ? 2 : 1, borderColor: translated === v ? colors.purple : colors.lineStrong, backgroundColor: translated === v ? colors.purpleSoft : '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}
              >
                <T weight="bold" style={{ fontSize: 13.5, color: translated === v ? colors.purpleDark : colors.ink }}>
                  {v ? language.native : 'Dansk'}
                </T>
              </Pressable>
            ))}
          </View>
          <SectionLabel>How far ahead</SectionLabel>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[1, 2, 4].map((w) => (
              <Pressable
                key={w}
                accessibilityRole="button"
                accessibilityState={{ selected: weeks === w }}
                onPress={() => setWeeks(w)}
                style={{ flex: 1, height: 42, borderRadius: 14, borderWidth: weeks === w ? 2 : 1, borderColor: weeks === w ? colors.purple : colors.lineStrong, backgroundColor: weeks === w ? colors.purpleSoft : '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}
              >
                <T weight="bold" style={{ fontSize: 13.5, color: weeks === w ? colors.purpleDark : colors.ink }}>
                  {w === 1 ? 'This week' : `${w} weeks`}
                </T>
              </Pressable>
            ))}
          </View>
        </Card>

        <Button label={busy ? 'Preparing…' : 'Add to calendar'} onPress={share} disabled={busy || picked.length === 0} icon={<Icon name="download" color="#FFFFFF" size={18} width={2.2} />} />
        {status ? <T style={{ fontSize: 13, color: colors.muted }}>{status}</T> : null}
        <Card style={{ gap: 8 }}>
          <SectionLabel>Into Google Calendar</SectionLabel>
          <T style={{ fontSize: 13, color: colors.inkSoft, lineHeight: 19 }}>
            Easiest: if your Google account is on this iPhone (Settings › Calendar › Accounts), choose Calendar in the share sheet, tap Add All and pick your Google calendar. The events then show up in Google Calendar everywhere.
          </T>
          <T style={{ fontSize: 13, color: colors.inkSoft, lineHeight: 19 }}>
            Or mail the file to yourself and on a computer open calendar.google.com › Settings › Import & export › Import.
          </T>
        </Card>
      </View>
    </ScrollView>
  );
}
