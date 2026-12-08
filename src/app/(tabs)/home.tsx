import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Icon, IconName } from '../../components/Icon';
import { ThreadRow } from '../../components/ThreadRow';
import { ChildChips, Header, T } from '../../components/ui';
import type { Thread } from '../../data/types';
import { useApp } from '../../state/AppContext';
import { colors, tilePalette } from '../../theme';

function Tile({ label, icon, tint, badge, onPress }: { label: string; icon: IconName; tint: number; badge?: number; onPress: () => void }) {
  const c = tilePalette[tint];
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ width: '48%', height: 104, borderRadius: 22, backgroundColor: c.bg, padding: 16, justifyContent: 'space-between' }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Icon name={icon} color={c.fg} size={26} />
        {badge ? (
          <View style={{ minWidth: 24, height: 24, borderRadius: 12, backgroundColor: c.fg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }}>
            <T weight="extrabold" style={{ color: '#FFFFFF', fontSize: 12 }}>
              {badge}
            </T>
          </View>
        ) : null}
      </View>
      <T weight="bold" style={{ fontSize: 15 }}>
        {label}
      </T>
    </Pressable>
  );
}

export default function Home() {
  const { source, children, childFilter, refreshKey } = useApp();
  const [threads, setThreads] = useState<Thread[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    source
      .threads()
      .then((t) => {
        setThreads(t);
        setError('');
      })
      .catch((e: Error) => setError(e.message === 'SIGNED_OUT' ? 'Your Aula sign-in ran out. Sign in again in Settings.' : `Could not load messages: ${e.message}`));
  }, [source, refreshKey]);

  const shown = threads.filter((t) => childFilter === 'all' || t.childIds.includes(childFilter));
  const unread = shown.filter((t) => t.unread).length;
  const subtitle = children.map((c) => `${c.name} · ${c.group}`).join('   ');

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.ground }} contentContainerStyle={{ paddingBottom: 24 }}>
      <Header title="Hello" subtitle={subtitle}>
        <ChildChips />
      </Header>

      <View style={{ padding: 20, flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between' }}>
        <Tile label="Messages" icon="chat" tint={0} badge={unread} onPress={() => router.push('/messages')} />
        <Tile label="Schedule" icon="calendar" tint={1} onPress={() => router.push('/schedule')} />
        <Tile label="Use schedule elsewhere" icon="download" tint={2} onPress={() => router.push('/export')} />
        <Tile label="Language" icon="globe" tint={3} onPress={() => router.push('/settings')} />
      </View>

      <View style={{ paddingHorizontal: 20, gap: 10 }}>
        {error ? <T style={{ fontSize: 13, color: colors.muted }}>{error}</T> : null}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <T weight="extrabold" style={{ fontSize: 17 }}>
            New for you
          </T>
          <T style={{ fontSize: 12, color: colors.muted }}>Translated from Danish</T>
        </View>
        {shown.filter((t) => t.unread).map((t) => (
          <ThreadRow key={t.id} thread={t} />
        ))}
        {unread === 0 && <T style={{ color: colors.muted, fontSize: 14 }}>Nothing new.</T>}
      </View>
    </ScrollView>
  );
}
