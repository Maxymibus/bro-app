// App entry. Catches JavaScript errors before Expo Router starts, and shows them in a popup instead of
// letting React Native close the app, so a problem on a phone can be read and reported.
const { Alert } = require('react-native');

const previous = global.ErrorUtils?.getGlobalHandler?.();
global.ErrorUtils?.setGlobalHandler?.((error, isFatal) => {
  try {
    const message = `${error?.message ?? String(error)}\n\n${String(error?.stack ?? '').slice(0, 800)}`;
    Alert.alert(isFatal ? 'Bro hit an error' : 'Bro warning', message);
  } catch {
    previous?.(error, isFatal);
  }
});

require('expo-router/entry');
