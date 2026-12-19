# ShardStash Mobile (Expo)

iOS-first React Native companion for [ShardStash](https://shardstash.web.app/), sharing the same Firebase project, Firestore `collections` schema, and `getTradeMatches` Cloud Function as the Vite web app in `frontend/`.

## Stack

- Expo SDK 58 + Expo Router (file-based tabs + stack)
- TypeScript
- Firebase JS SDK with **AsyncStorage** auth persistence (no `GoogleService-Info.plist` required for email/password)
- `@shopify/flash-list` for catalog and stash lists
- Pin photos loaded from production Hosting (`/pin-images/…` on `shardstash.web.app`)

## Setup

```bash
cd mobile
npm install
cp .env.example .env
# Fill EXPO_PUBLIC_FIREBASE_* from Firebase console (Web app config) or copy from frontend/.env with EXPO_PUBLIC_ prefix
```

For the **Firebase Emulator Suite** (optional), set `EXPO_PUBLIC_USE_EMULATORS=true` and the host/port variables in `.env` to match `frontend/.env.emulator.example`.

## Run (macOS / iOS Simulator)

```bash
cd mobile
npx expo start
# Press `i` for iOS Simulator, or scan QR with Expo Go
```

Development build (closer to production, native modules):

```bash
npx expo run:ios
```

Android (cross-platform):

```bash
npx expo run:android
```

## Verify (CI / Linux)

```bash
cd mobile
npm run typecheck
npm run lint          # alias of typecheck
npm test
npm run export:ios    # Metro iOS bundle — must complete without resolution errors
```

## Features in this port

| Area | Status |
|------|--------|
| Browse / search / category filters | Catalog index + filters |
| Item detail | Quantities, ISO / UFT flags |
| Stash (collection) | Live Firestore `collections` listener |
| Matches | `getTradeMatches` callable + 30s AsyncStorage cache |
| Auth | Email/password; guest browse |
| Account | Session + Firebase config status |

Not yet in the native app (use web or a follow-up): admin, AI photo import, bulk tools, PostHog, App Check, full match location filters, public trade list URLs, Google/Apple native sign-in.

## Native sign-in (later)

Email/password works out of the box. For **Google** or **Apple** on device:

1. Add iOS bundle id `app.shardstash.mobile` in Firebase + Apple Developer.
2. Download `GoogleService-Info.plist` and configure URL schemes / `expo-auth-session` (or `@react-native-google-signin/google-signin`).
3. Enable Apple Sign In capability and Firebase Apple provider.

## TestFlight / App Store checklist (macOS follow-up)

- [ ] `npx expo run:ios` on Apple Silicon Mac
- [ ] Sign in against production Firebase with a test account
- [ ] Add/remove stash items; confirm web app sees the same Firestore rows
- [ ] Open Matches when opted in on web Account settings
- [ ] EAS Build: `eas build --platform ios` with production env secrets
- [ ] App Store privacy nutrition labels (Firebase Auth / Firestore)

## Repo layout

```
mobile/
  app/                 Expo Router screens
  src/
    data/              Catalog (bundled JSON from web `storyData`)
    hooks/             Firestore + explorer hooks
    services/          Collection mutations (same shapes as web)
    lib/               Firebase, trade flags, SKU helpers
```

Web app in `frontend/` is unchanged by this package; run web CI from the repo root as before.