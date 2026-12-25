# ShardStash mobile verification map

Expo/React Native app in `mobile/` verified on **Expo Web** at **390×844** (phone-sized Playwright viewport). Source routes live under `mobile/app/`; shared logic under `mobile/src/`.

## Baseline preconditions

- Launch with `node .cursor/skills/verify-lost-tales-marketplace/scripts/verify-lost-tales.mjs launch --surface mobile`.
- App URL is `http://127.0.0.1:8081` against Firebase emulators (Auth 9099, Firestore 8080, Functions 5001). Launch uses `npx --yes firebase-tools@15`.
- Harness injects `EXPO_PUBLIC_FIREBASE_*` and `EXPO_PUBLIC_USE_EMULATORS=true` into the Expo process (it does not write `mobile/.env`).
- After `seed-local.js --wipe`, mobile launch also runs the skill helper `scripts/seed-emulator-share.mjs` (`shares/mobilescreens` for public-trade-list proof).
- Seed users: `collector.one@example.com` / `collector.two@example.com` with password `replace-me-local-only`.
- Browser session starts signed out. `login` / `logout` drive the real `/auth/login` screen and Account → Sign out.
- Run `doctor` and require `ok=true` before the first `drive` command.
- Expo Web keeps inactive tab screens mounted. Accessible names such as `All` and `ISO` can match Browse and Stash at once; use `--exact` and `--nth`.
- Stack routes hide the tab bar. `goto --path /` before `--scope tab` clicks.
- A PostHog `useFeatureFlagEnabled` toast can intercept tab clicks on Expo Web. Prefer `goto` to the destination path when that overlay is visible.

## Native-only (verified-unreachable on Linux CI / cloud VMs)

- **iOS Simulator / physical device:** `npx expo run:ios`, Expo Go, push notifications, haptics — require macOS with Xcode or a paired device. Document checks; do not mark them passed on Linux Expo Web alone.
- **Android emulator / device:** `npx expo run:android` — requires Android SDK or hardware.
- **Real camera / photo library:** AI Photo Import `Take photo` and OS permission prompts need `expo-image-picker` on a device or simulator; on Expo Web use `Choose from library` only when the harness supplies files, or prove the signed-in shell without completing vision.
- **Native share sheet:** `Share.share` on Matches is a no-op or stub on web; prove copy/link UI on Account and public trade list instead on Linux.

## Mobile features

- [Browse](./browse.md) — catalog search, filters, sort, signed-in Owned badges.
- [Collectible detail](./collectible-detail.md) — qty stepper, ISO/UFT toggles, optimistic rollback banner.
- [Stash](./stash.md) — collection progress, trade filters, owned list, link to photo import.
- [Matches](./matches.md) — pagination, location/lane/search/sort explorer (signed-in).
- [Account](./account.md) — display name, match preferences, public trade list, feedback modal.
- [Public trade list](./public-trade-list.md) — `/t/:shareId` read-only ISO/UFT.
- [Getting started](./getting-started.md) — `/getting-started` pending pin picks.
- [AI photo import](./photo-import.md) — `/photo-import` screen and stash entry (vision callable optional).

Web SPA features remain in the sibling files (`home.md`, `collectibles.md`, etc.).
