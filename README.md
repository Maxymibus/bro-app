# Bro

A personal iPhone app that shows your children's Aula messages and school schedule in your own language, and sends your replies to the teacher in Danish.

Status: sign in to Aula with MitID (Settings → Sign in with MitID) to see your real messages and schedule; without signing in the app shows example data for two children. Replies are copied in Danish and Aula opens for you to paste them, because sending through Aula is not built yet.

## Run it on your iPhone (no Mac needed)

1. Install **Expo Go** from the App Store.
2. On this PC, in this folder:

   ```powershell
   npm install
   npx expo start --tunnel
   ```

3. Scan the QR code with the iPhone camera. Bro opens inside Expo Go.
4. Translation works with nothing to set up: the build carries the relay address (see below). Without it the app shows the Danish originals.

The PC must stay on while you use the app this way.

## Install it as a real app (TestFlight)

Same as weself: `.github/workflows/ios-testflight.yml` builds Bro on a GitHub Mac and uploads it to TestFlight when you start it: Actions → *iOS → TestFlight* → Run workflow, on the branch you want. It does not start by itself, because each Mac build costs money. It needs the secrets `APPSTORE_P8`, `APPSTORE_KEY_ID`, `APPSTORE_ISSUER_ID` (the same key as weself) and an app record in App Store Connect with bundle ID `com.maxymibus.bro`.

## How it's built

- Expo SDK 57, Expo Router, TypeScript. Screens are in `src/app/`.
- `src/data/types.ts`: the `AulaSource` interface. `src/data/demo.ts` is the example data; a real Aula source will implement the same interface.
- `src/translate/index.ts`: translation through Bro's relay (`relay/`), an Azure App Service that calls Azure OpenAI (`gpt-5.4-mini`, EU data zone) with its managed identity. No API keys: the app proves itself with a relay secret that GitHub Actions puts into the build. Translations are cached in memory.
- `src/calendar/ics.ts`: builds an `.ics` file that the iPhone share sheet can add to Calendar, Google or Outlook.
- Secrets (the Aula tokens) are kept in the iPhone keychain through `expo-secure-store`.

## How the Aula sign-in works

- `src/app/aula-login.tsx` opens Aula's own login page in a web view (OAuth with PKCE, the same client the Aula web app uses). You pick MitID and approve in the MitID app as usual; Bro never sees your MitID details.
- When Aula redirects to `https://app-private.aula.dk?code=…`, the app stops there and exchanges the code for tokens (`src/data/aula/auth.ts`). Tokens live in the iPhone keychain and refresh themselves.
- `src/data/aula/client.ts` calls `https://www.aula.dk/api/v{N}/`, probing for the API version when Aula moves it (it changes 1–2 times a year). `src/data/aula/source.ts` maps children, threads and calendar onto the app's own types. It only reads; it never changes anything in Aula.
- Logic and constants are adapted from [aula-mcp](https://github.com/JLervad/aula-mcp) (MIT).
- This is unofficial and uses your own login on your own phone. If Aula changes its login or API, this part may stop working until it is updated.

## Live Google calendars

Export screen → **Live in Google Calendar** makes one calendar per child ("Ada – School"). The relay keeps each as an `.ics` file at a secret link (`/feed/<256-bit id>.ics`, stored under `/home/data/feeds` on the App Service); Google Calendar subscribes to it. Bro uploads a fresh copy (2 weeks back, 10 weeks ahead) each time it opens or comes to the front; Google re-reads subscribed calendars every few hours. **Stop live calendars** deletes the files, so the links stop working.

