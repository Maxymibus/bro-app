import * as SecureStore from 'expo-secure-store';

const KEYS = {
  language: 'bro.language',
  apiKey: 'bro.anthropic_api_key',
  onboarded: 'bro.onboarded',
};

export type Language = { code: string; name: string; native: string };

// The language name in English is what the translator is told; native is what the parent sees.
export const LANGUAGES: Language[] = [
  { code: 'uk', name: 'Ukrainian', native: 'Українська' },
  { code: 'ar', name: 'Arabic', native: 'العربية' },
  { code: 'en', name: 'English', native: 'English' },
  { code: 'pl', name: 'Polish', native: 'Polski' },
  { code: 'tr', name: 'Turkish', native: 'Türkçe' },
  { code: 'so', name: 'Somali', native: 'Soomaali' },
  { code: 'ur', name: 'Urdu', native: 'اردو' },
  { code: 'ro', name: 'Romanian', native: 'Română' },
  { code: 'es', name: 'Spanish', native: 'Español' },
  { code: 'it', name: 'Italian', native: 'Italiano' },
  { code: 'de', name: 'German', native: 'Deutsch' },
  { code: 'fa', name: 'Persian', native: 'فارسی' },
];

export async function getLanguage(): Promise<Language> {
  const code = await SecureStore.getItemAsync(KEYS.language);
  return LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0];
}

export function setLanguage(code: string) {
  return SecureStore.setItemAsync(KEYS.language, code);
}

export function getApiKey() {
  return SecureStore.getItemAsync(KEYS.apiKey);
}

export function setApiKey(key: string) {
  return key ? SecureStore.setItemAsync(KEYS.apiKey, key.trim()) : SecureStore.deleteItemAsync(KEYS.apiKey);
}

export async function isOnboarded() {
  return (await SecureStore.getItemAsync(KEYS.onboarded)) === '1';
}

export function setOnboarded(done: boolean) {
  return done ? SecureStore.setItemAsync(KEYS.onboarded, '1') : SecureStore.deleteItemAsync(KEYS.onboarded);
}
