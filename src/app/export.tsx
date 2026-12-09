import * as Clipboard from 'expo-clipboard';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';

import { Icon } from '../components/Icon';
import { Button, Card, Header, SectionLabel, T } from '../components/ui';
import { FeedSettings, feedUrl, getFeedSettings, googleAddUrl, setFeeds, stopFeeds } from '../calendar/feed';
import { buildIcs } from '../calendar/ics';
import { prepareEvents } from '../calendar/prepare';
import { useApp } from '../state/AppContext';
import { colors } from '../theme';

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
  const { source, children, language, signedIn } = useApp();
  const [picked, setPicked] = useState<string[]>(children.map((c) => c.id));
  const [translated, setTranslated] = useState(true);
  const [weeks, setWeeks] = useState(1);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');

  const [live, setLive] = useState<FeedSettings>();
  const [liveBusy, setLiveBusy] = useState(false);
  const [liveNote, setLiveNote] = useState('');
  const [copied, setCopied] = useState('');

  useEffect(() => {
    getFeedSettings().then(setLive);
  }, []);

  const liveIds = Object.keys(live?.feeds ?? {});

  // Turn live calendars on (or update which children and which language), uploading a fresh copy now.
  const makeLive = async () => {
    setLiveBusy(true);
    setLiveNote('');
    try {
      setLive(await setFeeds(source, children, language.name, picked, translated));
      setLiveNote('Live calendars are up to date.');
    } catch (e) {
      setLiveNote(`Could not update: ${(e as Error).message}`);
    } finally {
      setLiveBusy(false);
    }
  };

  const stopLive = async () => {
    setLiveBusy(true);
    await stopFeeds();
    setLive(undefined);
    setLiveBusy(false);
    setLiveNote('Stopped. The links no longer work; remove the calendars in Google if they still show.');
  };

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
      const withText = await prepareEvents(source, picked, from, to, translated ? language.name : undefined);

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
        <Card style={{ gap: 10 }}>
          <SectionLabel>Live in Google Calendar</SectionLabel>
          <T style={{ fontSize: 13, color: colors.inkSoft, lineHeight: 19 }}>
            One calendar per child that stays up to date: Bro refreshes it each time you open the app, and Google picks up changes within a few hours. The schedule is kept on Bro&apos;s relay behind a secret link.
          </T>
          {!signedIn ? (
            <T style={{ fontSize: 13, color: colors.muted }}>Sign in to Aula first (Settings) to make live calendars.</T>
          ) : (
            <>
              {liveIds.map((id) => {
                const kid = children.find((c) => c.id === id);
                if (!kid || !live) return null;
                const feedId = live.feeds[id];
                return (
                  <View key={id} style={{ gap: 8, paddingVertical: 6, borderTopWidth: 1, borderColor: colors.line }}>
                    <T weight="bold">{kid.name} – School</T>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <View style={{ flex: 1 }}>
                        <Button label="Add to Google" onPress={() => Linking.openURL(googleAddUrl(feedId))} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Button
                          kind="ghost"
                          label={copied === id ? 'Copied' : 'Copy link'}
                          onPress={async () => {
                            await Clipboard.setStringAsync(feedUrl(feedId));
                            setCopied(id);
                          }}
                        />
                      </View>
                    </View>
                  </View>
                );
              })}
              <Button
                kind={liveIds.length ? 'ghost' : 'dark'}
                label={liveBusy ? 'Working…' : liveIds.length ? 'Update with the choices above' : 'Make live calendars'}
                onPress={makeLive}
                disabled={liveBusy || picked.length === 0}
              />
              {liveIds.length > 0 && <Button kind="ghost" label="Stop live calendars" onPress={stopLive} disabled={liveBusy} />}
              {liveNote ? <T style={{ fontSize: 13, color: colors.muted }}>{liveNote}</T> : null}
              <T style={{ fontSize: 12.5, color: colors.muted, lineHeight: 19 }}>
                If “Add to Google” doesn&apos;t finish on the iPhone, tap Copy link, then on a computer open calendar.google.com › Other calendars › + › From URL and paste it.
              </T>
            </>
          )}
        </Card>

        <Card style={{ gap: 8 }}>
          <SectionLabel>One-time file</SectionLabel>
          <T style={{ fontSize: 13, color: colors.inkSoft, lineHeight: 19 }}>
            “Add to calendar” above makes a copy that doesn&apos;t update. With your Google account on this iPhone (Settings › Calendar › Accounts), choose Calendar in the share sheet, tap Add All and pick a Google calendar.
          </T>
        </Card>
      </View>
    </ScrollView>
  );
}
