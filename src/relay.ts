// Bro's relay on Azure (relay/ in this repo): translation and the live calendar links.
// Address and secret are put into the build by GitHub Actions; nothing to type on the phone.
export const RELAY = (process.env.EXPO_PUBLIC_BRO_RELAY_URL ?? '').replace(/\/+$/, '');
export const RELAY_KEY = process.env.EXPO_PUBLIC_BRO_RELAY_KEY ?? '';
export const relayReady = () => !!RELAY && !!RELAY_KEY;
