import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '../../components/Icon';
import { Button, ChildTag, Header, T } from '../../components/ui';
import type { Message, Thread } from '../../data/types';
import { useApp, useTranslated } from '../../state/AppContext';
import { colors, font } from '../../theme';
import { toDanish } from '../../translate/claude';

function Bubble({ m }: { m: Message }) {
  const { language } = useApp();
  const t = useTranslated(m.fromMe ? undefined : m.textDanish);
  const [showDanish, setShowDanish] = useState(false);

  if (m.fromMe) {
    return (
      <View style={{ alignSelf: 'flex-end', maxWidth: '85%', backgroundColor: colors.purple, borderRadius: 22, borderTopRightRadius: 6, padding: 14, gap: 4 }}>
        <T weight="bold" style={{ fontSize: 11, color: colors.purpleOnDark, textTransform: 'uppercase', letterSpacing: 0.5 }}>
          Sent in Danish
        </T>
        <T style={{ color: '#FFFFFF', fontSize: 14.5, lineHeight: 21 }}>{m.textDanish}</T>
      </View>
    );
  }

  const body = showDanish || t.error ? m.textDanish : t.text;
  return (
    <View style={{ alignSelf: 'flex-start', maxWidth: '88%', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: colors.line, borderRadius: 22, borderTopLeftRadius: 6, padding: 14, gap: 10 }}>
      <T weight="bold" style={{ fontSize: 13 }}>
        {m.sender} {m.senderRole ? <T style={{ fontSize: 13, color: colors.muted }}>· {m.senderRole}</T> : null}
      </T>
      {body ? <T style={{ fontSize: 14.5, lineHeight: 22 }}>{body}</T> : <ActivityIndicator color={colors.purple} />}
      {t.error === 'NO_API_KEY' && !showDanish && (
        <T style={{ fontSize: 12, color: colors.muted }}>Add a Claude API key in Settings to translate.</T>
      )}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <T style={{ fontSize: 11.5, color: colors.muted }}>{showDanish ? 'Original · Danish' : 'Translated from Danish'}</T>
        <Pressable
          accessibilityRole="button"
          onPress={() => setShowDanish((v) => !v)}
          style={{ height: 32, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, borderColor: '#CFC5F5', backgroundColor: '#F3F0FF', justifyContent: 'center' }}
        >
          <T weight="bold" style={{ fontSize: 12, color: '#432C9C' }}>
            {showDanish ? `Show ${language.native}` : 'Show Danish'}
          </T>
        </Pressable>
      </View>
    </View>
  );
}

export default function ThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { source, language, refresh, signedIn } = useApp();
  const [thread, setThread] = useState<Thread>();
  const [draft, setDraft] = useState('');
  const [translation, setTranslation] = useState({ for: '', text: '' });
  const danish = translation.for === draft.trim() ? translation.text : '';
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  const load = useCallback(() => source.thread(id).then(setThread), [source, id]);
  useEffect(() => {
    load();
  }, [load]);

  // Translate the reply a moment after the parent stops typing.
  useEffect(() => {
    const text = draft.trim();
    if (!text) return;
    const timer = setTimeout(() => {
      toDanish(text, language.name)
        .then((t) => setTranslation({ for: text, text: t }))
        .catch((e: Error) => setNote(e.message === 'NO_API_KEY' ? 'Add a Claude API key in Settings to translate.' : 'Translation failed. Try again.'));
    }, 700);
    return () => clearTimeout(timer);
  }, [draft, language.name]);

  const send = async () => {
    if (!danish) return;
    setBusy(true);
    const sent = await source.reply(id, danish);
    if (!sent) {
      await Clipboard.setStringAsync(danish);
      setNote('Copied in Danish. Paste it into your reply in Aula.');
      Linking.openURL('https://www.aula.dk/portal/').catch(() => undefined);
    } else {
      setNote('');
    }
    setDraft('');
    setBusy(false);
    await load();
    refresh();
  };

  if (!thread) return null;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.ground }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header back title={thread.subject} subtitle={thread.messages[0]?.sender}>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {thread.childIds.map((c) => (
            <ChildTag key={c} childId={c} />
          ))}
        </View>
      </Header>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 12 }}>
        {thread.messages.map((m) => (
          <Bubble key={m.id} m={m} />
        ))}
      </ScrollView>

      <View style={{ backgroundColor: '#FFFFFF', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 16, paddingBottom: insets.bottom + 12, gap: 10 }}>
        <T weight="bold" style={{ fontSize: 12, color: colors.muted }}>
          Write in {language.native}
        </T>
        <TextInput
          value={draft}
          onChangeText={(t) => {
            setDraft(t);
            setNote('');
          }}
          multiline
          accessibilityLabel={`Reply in ${language.name}`}
          placeholder="…"
          placeholderTextColor={colors.muted}
          style={{ minHeight: 56, maxHeight: 120, borderRadius: 16, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: '#F9F8FD', padding: 12, fontFamily: font.semibold, fontSize: 15, color: colors.ink }}
        />
        {draft.trim() ? (
          <View style={{ borderRadius: 16, backgroundColor: colors.greenSoft, borderWidth: 1, borderColor: colors.greenLine, padding: 12, gap: 3 }}>
            <T weight="bold" style={{ fontSize: 11.5, color: colors.green }}>
              The teacher will receive (Danish)
            </T>
            <T style={{ fontSize: 14, lineHeight: 20 }}>{danish || 'Translating…'}</T>
          </View>
        ) : null}
        {note ? <T style={{ fontSize: 12.5, color: colors.muted }}>{note}</T> : null}
        <Button label={signedIn ? 'Copy in Danish & open Aula' : 'Send in Danish'} onPress={send} disabled={!danish || busy} icon={<Icon name="send" color="#FFFFFF" size={18} width={2.2} />} />
      </View>
    </KeyboardAvoidingView>
  );
}
