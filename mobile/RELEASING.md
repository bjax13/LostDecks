# Releasing ShardStash Mobile (EAS Build & Submit)

This guide covers shipping the Expo app in `mobile/` to **TestFlight**, the **App Store**, and **Google Play** using [EAS Build](https://docs.expo.dev/build/introduction/) and [EAS Submit](https://docs.expo.dev/submit/introduction/). Native signing runs on Expo’s servers; you do not need Xcode or Android Studio for release builds.

## One-time accounts and fees

| Requirement | Notes |
|-------------|--------|
| **Expo account** | Free tier works for internal builds; paid plans add concurrent builds. Install CLI: `npx eas-cli@latest login`. |
| **Apple Developer Program** | **$99/year** — required for TestFlight and App Store distribution. |
| **Google Play Console** | **$25 one-time** — required for Play Store uploads. |
| **New personal Play accounts** | Google requires a **closed testing** track with at least **12 testers** for **14 continuous days** before you can promote to production. Plan store launch accordingly. |

## One-time project setup

### 1. Link the Expo project

From `mobile/`:

```bash
npm install
npx eas-cli@latest init
```

`eas init` creates or links an EAS project and writes the real UUID into `app.config.ts` → `extra.eas.projectId` (replacing the placeholder). Commit that change.

### 2. Firebase environment on EAS

Production builds read Firebase from **`EXPO_PUBLIC_*`** variables (never commit API keys). Set them on EAS for each environment you use:

```bash
cd mobile
npx eas-cli@latest env:create --environment production --name EXPO_PUBLIC_FIREBASE_API_KEY --value "…"
# Repeat for EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN, PROJECT_ID, STORAGE_BUCKET,
# MESSAGING_SENDER_ID, APP_ID, MEASUREMENT_ID (see mobile/.env.example).
```

Use the same values as the web app’s `VITE_FIREBASE_*`. Omit `EXPO_PUBLIC_USE_EMULATORS` on store builds (or set it to `false`).

### 3. First interactive build (credentials)

Run once per platform so EAS can create or store signing credentials:

```bash
npx eas-cli@latest build --platform ios --profile preview
npx eas-cli@latest build --platform android --profile preview
```

Answer the credential prompts (Apple distribution cert, provisioning, Android keystore). Later CI builds reuse **remote** credentials.

For **development** dev-client builds (internal QA with native modules):

```bash
npx eas-cli@latest build --profile development --platform ios
```

Requires `expo-dev-client` (already in `package.json`).

### 4. Store submit metadata (first time)

`eas.json` includes a `submit.production` profile with valid structure and **no** personal Apple IDs or API keys in git. On first submit, EAS will prompt for App Store Connect and Play Console details, or you can add optional fields (for example `ascAppId`) after creating the app records.

Interactive first submit:

```bash
npx eas-cli@latest submit --platform ios --profile production --latest
npx eas-cli@latest submit --platform android --profile production --latest
```

Link a **Google Play service account** JSON in the Expo dashboard (or pass `serviceAccountKeyPath` locally) for Android automation.

## Build profiles (`eas.json`)

| Profile | Purpose |
|---------|---------|
| `development` | Dev client, internal distribution |
| `preview` | Internal / TestFlight-style builds, `channel: preview` |
| `production` | Store builds, `autoIncrement: true`, `channel: production` |

`cli.appVersionSource` is **`remote`** so iOS `buildNumber` and Android `versionCode` bump on Expo’s servers when `autoIncrement` is enabled.

## GitHub Actions (manual release workflow)

Workflow: [`.github/workflows/mobile-release.yml`](../.github/workflows/mobile-release.yml) — **workflow_dispatch only** (not on PRs).

1. Create an [Expo access token](https://expo.dev/accounts/[account]/settings/access-tokens).
2. Add repository secret **`EXPO_TOKEN`** (Settings → Secrets and variables → Actions).
3. In GitHub Actions, run **Mobile EAS release** with:
   - **platform**: `all`, `ios`, or `android`
   - **profile**: `preview` or `production`
   - **submit**: `true` only with **production** to pass `--auto-submit` after the build

The job runs `npm run typecheck` and `npm test` in `mobile/` before starting a non-interactive `eas build --no-wait`.

## Local verification before a release

```bash
cd mobile
npm run typecheck
npm test
npx expo-doctor
```

From the repo root: `npm run ci` (Biome) so PR checks stay green.

## JS-only fixes (EAS Update)

For changes that do not touch native code, you can ship an over-the-air update to a build **channel**:

```bash
npx eas-cli@latest update --channel production --message "Fix matches refresh copy"
```

Users on production-channel binaries pick up the update on next launch. Native or permission changes still need a new `eas build`.

## Encryption export compliance

`ITSAppUsesNonExemptEncryption: false` is set in the iOS config (HTTPS only). Confirm this still matches your compliance story before each App Store submission.