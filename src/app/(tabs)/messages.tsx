import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { ThreadRow } from '../../components/ThreadRow';
import { ChildChips, Header, T } from '../../components/ui';
import type { Thread } from '../../data/types';
import { useApp } from '../../state/AppContext';
import { colors } from '../../theme';

export default function Messages() {
  const { source, childFilter, refreshKey, language } = useApp();
  const [threads, setThreads] = useState<Thread[]>([]);

  useEffect(() => {
    source.threads().then(setThreads);
  }, [source, refreshKey]);

  const shown = threads.filter((t) => childFilter === 'all' || t.childIds.includes(childFilter));

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.ground }} contentContainerStyle={{ paddingBottom: 24 }}>
      <Header title="Messages" subtitle={`Shown in ${language.native}`}>
        <ChildChips />
      </Header>
      <View style={{ padding: 16, gap: 10 }}>
        {shown.map((t) => (
          <ThreadRow key={t.id} thread={t} />
        ))}
        {shown.length === 0 && <T style={{ color: colors.muted }}>No messages.</T>}
      </View>
    </ScrollView>
  );
}
