import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { Icon } from '../../components/Icon';
import { Button, Card, Header, SectionLabel, T } from '../../components/ui';
import { getApiKey, LANGUAGES, setApiKey, setOnboarded } from '../../settings/store';
import { useApp } from '../../state/AppContext';
import { colors, font } from '../../theme';

export default function Settings() {
  const { language, setLanguage, children, signedIn, signOut } = useApp();
  const [key, setKey] = useState('');
  const [hasKey, setHasKey] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    getApiKey().then((k) => setHasKey(!!k));
  }, []);

  const saveKey = async () => {
    await setApiKey(key);
    setHasKey(!!key.trim());
    setKey('');
    setSaved(true);
  };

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

        <SectionLabel>Translation (Claude)</SectionLabel>
        <Card style={{ gap: 10 }}>
          <T style={{ fontSize: 13, color: colors.inkSoft, lineHeight: 19 }}>
            {hasKey ? 'A Claude API key is saved in this iPhone\'s keychain.' : 'Paste a Claude API key from platform.claude.com/settings/keys. It is stored only in this iPhone\'s keychain.'}
          </T>
          <TextInput
            value={key}
            onChangeText={(t) => {
              setKey(t);
              setSaved(false);
            }}
            placeholder={hasKey ? 'Paste a new key to replace it' : 'sk-ant-…'}
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
            accessibilityLabel="Claude API key"
            style={{ height: 48, borderRadius: 14, borderWidth: 1, borderColor: colors.lineStrong, paddingHorizontal: 12, fontFamily: font.regular, fontSize: 15, color: colors.ink, backgroundColor: '#F9F8FD' }}
          />
          <Button label={saved ? 'Saved' : 'Save key'} onPress={saveKey} disabled={!key.trim()} />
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
