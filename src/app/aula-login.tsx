import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { Button, Header, T } from '../components/ui';
import { exchangeCode, matchCallback, PendingLogin, startLogin } from '../data/aula/auth';
import { useApp } from '../state/AppContext';
import { colors } from '../theme';

// Aula's real login page in a web view: you choose MitID and approve in the MitID app as usual.
// When Aula sends the browser back to app-private.aula.dk with a code, we stop there and swap the
// code for tokens. Bro never sees your MitID details.
export default function AulaLogin() {
  const { onSignedIn } = useApp();
  const [login, setLogin] = useState<PendingLogin>();
  const [status, setStatus] = useState<'web' | 'finishing' | 'error'>('web');
  const [error, setError] = useState('');
  const handled = useRef(false);

  useEffect(() => {
    startLogin().then(setLogin);
  }, []);

  const intercept = (url: string): boolean => {
    if (!login || handled.current) return false;
    const hit = matchCallback(url, login.state);
    if (!hit) return false;
    handled.current = true;
    if (hit.error || !hit.code) {
      setError(hit.error ?? 'Login failed');
      setStatus('error');
      return true;
    }
    setStatus('finishing');
    exchangeCode(hit.code, login.verifier)
      .then(() => {
        onSignedIn();
        router.replace('/home');
      })
      .catch((e: Error) => {
        setError(e.message);
        setStatus('error');
      });
    return true;
  };

  const retry = () => {
    handled.current = false;
    setError('');
    setStatus('web');
    setLogin(undefined);
    startLogin().then(setLogin);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.ground }}>
      <Header back title="Sign in to Aula" subtitle="With MitID, on Aula's own page" />
      {status === 'web' && login ? (
        <WebView
          source={{ uri: login.url }}
          style={{ flex: 1 }}
          sharedCookiesEnabled
          applicationNameForUserAgent="Version/18.0 Mobile/15E148 Safari/604.1"
          originWhitelist={['https://*', 'http://*']}
          onShouldStartLoadWithRequest={(req) => {
            if (intercept(req.url)) return false;
            if (!/^https?:/i.test(req.url)) {
              // e.g. the MitID app's own link
              Linking.openURL(req.url).catch(() => undefined);
              return false;
            }
            return true;
          }}
          onNavigationStateChange={(nav) => intercept(nav.url)}
          startInLoadingState
          renderLoading={() => (
            <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
              <ActivityIndicator color={colors.purple} />
            </View>
          )}
        />
      ) : status === 'error' ? (
        <View style={{ padding: 20, gap: 14 }}>
          <T weight="bold" style={{ fontSize: 16 }}>
            Sign-in did not finish
          </T>
          <T style={{ color: colors.inkSoft, lineHeight: 20 }}>{error}</T>
          <Button label="Try again" onPress={retry} />
        </View>
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <ActivityIndicator color={colors.purple} />
          <T style={{ color: colors.muted }}>{status === 'finishing' ? 'Getting your Aula…' : 'Opening Aula…'}</T>
        </View>
      )}
    </View>
  );
}
