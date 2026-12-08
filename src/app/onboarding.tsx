import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '../components/Icon';
import { Button, Card, SectionLabel, T } from '../components/ui';
import { LANGUAGES, setOnboarded } from '../settings/store';
import { useApp } from '../state/AppContext';
import { colors } from '../theme';

export default function Onboarding() {
  const insets = useSafeAreaInsets();
  const { language, setLanguage } = useApp();

  const start = async () => {
    await setOnboarded(true);
    router.replace('/home');
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.ground }} contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
      <View style={{ backgroundColor: colors.purple, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, paddingTop: insets.top + 24, paddingHorizontal: 28, paddingBottom: 32, gap: 14 }}>
        <T weight="extrabold" style={{ color: '#FFFFFF', fontSize: 22 }}>
          Bro
        </T>
        <T weight="extrabold" style={{ color: '#FFFFFF', fontSize: 28, lineHeight: 34 }}>
          Your child's school, in your language
        </T>
        <T style={{ color: colors.purpleOnDark, fontSize: 15, lineHeight: 22 }}>
          Read every message from Aula in your language. Reply in your language. The teacher gets it in Danish.
        </T>
      </View>

      <View style={{ padding: 24, gap: 12 }}>
        <SectionLabel>Choose your language</SectionLabel>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {LANGUAGES.map((l) => {
            const on = l.code === language.code;
            return (
              <Pressable
                key={l.code}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => setLanguage(l.code)}
                style={{
                  width: '48%',
                  height: 52,
                  borderRadius: 16,
                  borderWidth: on ? 2 : 1,
                  borderColor: on ? colors.purple : colors.lineStrong,
                  backgroundColor: on ? colors.purpleSoft : '#FFFFFF',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingHorizontal: 14,
                }}
              >
                <T weight="semibold" style={{ fontSize: 15, color: on ? colors.purpleDark : colors.ink }}>
                  {l.native}
                </T>
                {on && <Icon name="check" color={colors.purple} width={3} size={18} />}
              </Pressable>
            );
          })}
        </View>

        <View style={{ marginTop: 10, gap: 10 }}>
          <Button kind="dark" label="Try it with example data" onPress={start} />
          <T style={{ fontSize: 12.5, color: colors.muted, textAlign: 'center', lineHeight: 19 }}>
            Signing in to Aula with your MitID comes next. Until then the app shows made-up messages for two children.
          </T>
        </View>

        <Card style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}>
          <Icon name="shield" color={colors.purple} />
          <T style={{ flex: 1, fontSize: 12.5, lineHeight: 19, color: colors.inkSoft }}>
            Translations are made by machine. Tap <T weight="bold" style={{ fontSize: 12.5 }}>Show Danish</T> on any message to see what the teacher wrote.
          </T>
        </Card>
      </View>
    </ScrollView>
  );
}
