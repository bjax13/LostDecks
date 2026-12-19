# ShardStash Mobile (Expo)

iOS-first React Native companion for [ShardStash](https://shardstash.web.app/), sharing Firebase Auth, Firestore `collections`, `userPreferences`, and the `getTradeMatches` Cloud Function with the web app.

## Zero-config Firebase (development)

`mobile/src/config/firebase.public.json` ships the **public** Web SDK config for project `storydeck-16` (sourced from Hosting `__/firebase/init.json`, with `authDomain` set to `shardstash.web.app`). `npx expo start` works without a `.env` file.

Override any value with `EXPO_PUBLIC_FIREBASE_*` in `mobile/.env` (see `.env.example`). Emulator mode: `EXPO_PUBLIC_USE_EMULATORS=true`.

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
```

## Run (macOS / iOS Simulator)

```bash
npx expo start        # press i for Simulator, or Expo Go
npx expo run:ios      # dev client build
```

## Verify (CI / Linux)

```bash
cd mobile
npm run typecheck
npm test                 # 15 tests — unit + component (Jest + RNTL stack)
npm run doctor           # expo-doctor (20/20)
npm run export:ios       # Metro iOS bundle smoke test
npm run sync-catalog     # ensure storyData matches frontend
```

From repo root: `cd frontend && npm test -- --run` (web regression).

## Features

| Area | Mobile |
|------|--------|
| Browse | Search, category/series/rarity/trade filters, sort + direction |
| Stash | Progress bars (stories/heralds/pins), ISO/UFT counts, trade filter |
| Item detail | Optimistic qty + ISO/UFT with haptics, rollback error banner |
| Matches | Pagination, location filter, lane/search/sort explorer, native share sheet |
| Account | Display name, matching opt-in, password reset, web links |

**Still web-first:** match lanes/keep/contact/location editors, admin, AI import, bulk tools, PostHog, App Check, native Google/Apple sign-in.

## macOS / TestFlight checklist

- [ ] `npx expo run:ios` — sign in, stash qty, ISO/UFT sync with web
- [ ] Matches with Account “Include me in Matches” enabled
- [ ] Share trade list (`Share` uses `/t/{publicShareId}` when set on web)
- [ ] EAS Build + production env if overriding Firebase
- [ ] App Store privacy (Firebase Auth / Firestore)

## Layout

```
mobile/
  app/                 Expo Router screens
  scripts/sync-catalog.mjs
  src/config/          firebase.public.json
  src/collectibles/    filters, collection summary / progress
  src/collection/      optimistic overlay helpers
  src/hooks/           Firestore, matches, preferences, collection actions
```