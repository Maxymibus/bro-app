import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';

import { Icon } from '../../components/Icon';
import { Button, Card, Header, SectionLabel, T } from '../../components/ui';
import { LANGUAGES, setOnboarded } from '../../settings/store';
import { useApp } from '../../state/AppContext';
import { colors } from '../../theme';

export default function Settings() {
  const { language, setLanguage, children, signedIn, signOut } = useApp();

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.ground }} contentContainerStyle={{ paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
      <Header title="Settings" />
      <View style={{ padding: 20, gap: 14 }}>
        <SectionLabel>Your language</SectionLabel>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {LANGUAGES.map((l) => {
            const on = l.code === language.code;
            return (
              <Pressable
                key={l.code}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => setLanguage(l.code)}
                style={{ height: 40, paddingHorizontal: 14, borderRadius: 20, borderWidth: on ? 2 : 1, borderColor: on ? colors.purple : colors.lineStrong, backgroundColor: on ? colors.purpleSoft : '#FFFFFF', justifyContent: 'center' }}
              >
                <T weight="semibold" style={{ fontSize: 14, color: on ? colors.purpleDark : colors.ink }}>
                  {l.native}
                </T>
              </Pressable>
            );
          })}
        </View>

        <SectionLabel>Children</SectionLabel>
        <Card style={{ gap: 8 }}>
          {children.map((c) => (
            <View key={c.id} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T weight="bold">{c.name}</T>
              <T style={{ color: colors.muted, fontSize: 13 }}>
                {c.group === c.institution ? c.institution : `${c.group} · ${c.institution}`}
              </T>
            </View>
          ))}
        </Card>

        <SectionLabel>Translation</SectionLabel>
        <Card>
          <T style={{ fontSize: 13, color: colors.inkSoft, lineHeight: 19 }}>
            Messages and replies are translated by Azure OpenAI through Bro&apos;s own relay. Nothing to set up.
          </T>
        </Card>

        <SectionLabel>Aula</SectionLabel>
        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Icon name="lock" color={colors.purple} />
            <T style={{ flex: 1, fontSize: 13, color: colors.inkSoft, lineHeight: 19 }}>
              {signedIn
                ? "Signed in with MitID. Your Aula sign-in is kept in this iPhone's keychain and renews itself."
                : "Showing example data. Sign in with MitID on Aula's own page to see your children's real messages and schedule."}
            </T>
          </View>
          {signedIn ? (
            <Button kind="ghost" label="Sign out of Aula" onPress={signOut} />
          ) : (
            <Button label="Sign in with MitID" onPress={() => router.push('/aula-login')} />
          )}
        </Card>

        <Button
          kind="ghost"
          label="Show the welcome screen again"
          onPress={async () => {
            await setOnboarded(false);
            router.replace('/onboarding');
          }}
        />
      </View>
    </ScrollView>
  );
}
