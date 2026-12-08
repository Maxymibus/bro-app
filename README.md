# Bro

A personal iPhone app that shows your children's Aula messages and school schedule in your own language, and sends your replies to the teacher in Danish.

Status: the screens, translation and calendar export work with example data for two children. Signing in to Aula with MitID is the next step (see below).

## Run it on your iPhone (no Mac needed)

1. Install **Expo Go** from the App Store.
2. On this PC, in this folder:

   ```powershell
   npm install
   npx expo start --tunnel
   ```

3. Scan the QR code with the iPhone camera. Bro opens inside Expo Go.
4. In the app, go to **Settings** and paste a Claude API key from https://platform.claude.com/settings/keys. Without a key the app shows the Danish originals.

The PC must stay on while you use the app this way. To install Bro as a normal app that runs on its own, you need an Apple Developer account ($99/year) and an EAS build (`npx eas-cli@latest build -p ios`).

## How it's built

- Expo SDK 57, Expo Router, TypeScript. Screens are in `src/app/`.
- `src/data/types.ts`: the `AulaSource` interface. `src/data/demo.ts` is the example data; a real Aula source will implement the same interface.
- `src/translate/claude.ts`: translation with Claude (`claude-opus-5-5`, low effort, server-side refusal fallback on). Translations are cached in memory.
- `src/calendar/ics.ts`: builds an `.ics` file that the iPhone share sheet can add to Calendar, Google or Outlook.
- Secrets (the Claude key, later the Aula tokens) are kept in the iPhone keychain through `expo-secure-store`.

## Next: real Aula data

Port the MitID login and Aula client from [aula-mcp](https://github.com/JLervad/aula-mcp) (MIT licence, cloned at `C:\dev\aula-mcp`) into `src/data/aula/`, so the login runs on the phone itself. The phone's Danish connection avoids STIL's block on cloud servers. Replies may only be possible as "copy in Danish and paste into Aula" until sending is confirmed to work.
