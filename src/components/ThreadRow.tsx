import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import type { Thread } from '../data/types';
import { useApp, useTranslated } from '../state/AppContext';
import { colors } from '../theme';
import { ChildTag, T } from './ui';

function when(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  return d.toDateString() === today.toDateString()
    ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
}

// One conversation in a list: sender, child tag, and the latest message translated.
export function ThreadRow({ thread }: { thread: Thread }) {
  const { colorFor } = useApp();
  const last = thread.messages[thread.messages.length - 1];
  const preview = useTranslated(last?.textDanish);
  const c = colorFor(thread.childIds[0]);
  const sender = last?.sender || 'Aula';
  const initials = sender
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(`/thread/${thread.id}`)}
      style={({ pressed }) => ({ backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: colors.line, padding: 14, flexDirection: 'row', gap: 12, opacity: pressed ? 0.85 : 1 })}
    >
      <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
        <T weight="extrabold" style={{ color: c.fg, fontSize: 15 }}>
          {initials}
        </T>
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
          <T weight="bold" style={{ fontSize: 14, flexShrink: 1 }} numberOfLines={1}>
            {sender}
          </T>
          <T style={{ fontSize: 12, color: colors.muted }}>{last ? when(last.sentAt) : ''}</T>
        </View>
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
          {thread.childIds.map((id) => (
            <ChildTag key={id} childId={id} />
          ))}
          {thread.unread && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.purple }} />}
        </View>
        <T style={{ fontSize: 13.5, lineHeight: 19, color: colors.inkSoft }} numberOfLines={2}>
          {!last ? thread.subject : preview.text ?? (preview.error ? (last?.textDanish ?? '') : 'Translating…')}
        </T>
      </View>
    </Pressable>
  );
}
