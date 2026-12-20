# ShardStash Mobile (Expo)

iOS-first React Native companion for [ShardStash](https://shardstash.web.app/), sharing Firebase Auth, Firestore `collections`, `userPreferences`, and the `getTradeMatches` Cloud Function with the web app.

## Firebase configuration

Firebase is loaded **only** from `EXPO_PUBLIC_FIREBASE_*` environment variables (same values as the web app’s `VITE_FIREBASE_*`). Copy `mobile/.env.example` to `mobile/.env` and paste your Firebase Web SDK config from the Firebase console.

When those variables are unset, the app runs in **browse-only** mode: the catalog works offline, but sign-in, stash sync, and matches stay disabled (mirroring the web app when `VITE_FIREBASE_*` is missing).

Emulator mode: `EXPO_PUBLIC_USE_EMULATORS=true` (see `.env.example`).

## Catalog sync

Catalog JSON is copied from `frontend/src/storyData/`. After web catalog changes:

```bash
cd mobile && npm run sync-catalog
```

Commit updated files under `mobile/src/storyData/` when the script reports changes.

## Setup

```bash
cd mobile
npm install
cp .env.example .env   # optional — required for auth / stash / matches
```

## Run (macOS / iOS Simulator)

```bash
npx expo start        # press i for Simulator, or Expo Go
npx expo run:ios      # dev client build
npx expo start --web  # mobile-width web preview (390×844)
```

## Verify (CI / Linux)

```bash
cd mobile
npm run typecheck
npm test
npm run doctor
npm run export:ios
npm run sync-catalog
```

From repo root: `cd frontend && npm test -- --run` (web regression).

## Features

| Area              | Mobile                                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------------------------ |
| Browse            | Search, category/series/rarity/trade filters, sort + direction                                         |
| Stash             | Progress bars (stories/heralds/pins), ISO/UFT counts, trade filter                                     |
| Item detail       | Optimistic qty + ISO/UFT with haptics, rollback error banner                                           |
| Matches           | Pagination, location filter, lane/search/sort explorer, native share sheet                             |
| Account           | Full `userPreferences` editors (lanes, keep, contact, location), public trade list enable/copy/refresh |
| Getting started   | `/getting-started` — local `pendingPinPicks` via AsyncStorage; auto-apply on sign-in                   |
| Public trade list | `/t/:shareId` — read-only ISO/UFT from Firestore `shares` (same encoding as web)                       |
| Feedback          | Account modal — email + Discord contacts (same as web footer; no Firestore)                            |

**Still web-first:** admin, full Getting Started card wizard, CSV bulk import UI, PostHog surveys, App Check, native Google/Apple sign-in.

### AI photo import

Stash → **Import from photos** (or `/photo-import`) uses `expo-image-picker` plus `expo-image-manipulator` to send up to six JPEG images to the `analyzeCollectionPhotos` callable—the same `{ images: [{ mimeType, dataBase64 }] }` payload as the web stash AI importer. Review detected SKUs, adjust quantities, then apply via the shared `bulkImport` helper. Requires signed-in Firebase (production or emulators). Vision needs the Cloud Function/Gemini configuration; emulators return errors without `GEMINI_API_KEY`, but the screen is still testable offline.

**Emulator screenshots (maintainers):** use `firebase-tools@15` with Java 21 (`npx --yes firebase-tools@15 emulators:start --only auth,firestore,functions`), `npm run seed:local:wipe`, then `node mobile/scripts/seed-emulator-share.mjs`. Point `mobile/.env` at emulator hosts (see `.env.example`). Capture script: `/opt/cursor/artifacts/capture-mobile-signed-in.mjs`.

## Store releases (EAS Build + Submit)

Step-by-step setup for Apple App Store, Google Play, Expo credentials, `EXPO_TOKEN`, and the manual GitHub Actions workflow: **[RELEASING.md](./RELEASING.md)**.

## macOS / TestFlight checklist

- [ ] `npx expo run:ios` — sign in, stash qty, ISO/UFT sync with web
- [ ] Matches with Account “Include me in Matches” enabled
- [ ] Account → enable public trade list, copy `/t/{publicShareId}`, open in app
- [ ] Getting started pin picks → sign in → stash merge
- [ ] Follow [RELEASING.md](./RELEASING.md) for EAS Build + production Firebase env
- [ ] App Store privacy (Firebase Auth / Firestore)

## Layout

```
mobile/
  app/                 Expo Router screens
  scripts/sync-catalog.mjs
  src/collectibles/    filters, collection summary / progress
  src/collection/      optimistic overlay helpers
  src/hooks/           Firestore, matches, preferences, collection actions
```
