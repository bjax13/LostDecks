# Releasing ShardStash Mobile (EAS Build + Submit)

This guide covers shipping the Expo app in `mobile/` to **TestFlight / internal testing** and the **App Store** / **Google Play** using [EAS](https://docs.expo.dev/eas/). Store signing and uploads are handled in the cloud; you do not need local Xcode or Android Studio for routine releases.

## One-time accounts

| Requirement                                                      | Cost                | Notes                                                                                                                                                                                 |
| ---------------------------------------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Apple Developer Program](https://developer.apple.com/programs/) | $99/year            | Needed for iOS App Store and TestFlight                                                                                                                                               |
| [Google Play Console](https://play.google.com/console/)          | $25 one-time        | New **personal** developer accounts must complete a **closed testing** track with at least **12 testers** for **14 days** before production release (Google policy; plan accordingly) |
| [Expo](https://expo.dev/signup)                                  | Free tier available | Org/team optional                                                                                                                                                                     |

## One-time project setup (per machine / repo clone)

From the repo root:

```bash
cd mobile
npm install
```

### 1. Link the Expo project (`eas init`)

Install EAS CLI if needed: `npx eas-cli@latest login`

```bash
cd mobile
npx eas-cli@latest init
```

This writes `extra.eas.projectId` into `app.json` (replacing the placeholder). Commit that change once; CI builds require a linked project.

### 2. Firebase config (EAS environment variables)

Do **not** commit Firebase keys. Set the same Web SDK values as the web app's `VITE_FIREBASE_*`, prefixed with `EXPO_PUBLIC_`:

```bash
cd mobile
npx eas-cli@latest env:create --environment production --name EXPO_PUBLIC_FIREBASE_API_KEY --value "<api-key>"
# Repeat for AUTH_DOMAIN, PROJECT_ID, STORAGE_BUCKET, MESSAGING_SENDER_ID, APP_ID, MEASUREMENT_ID
# Optional emulators: EXPO_PUBLIC_USE_EMULATORS=false for store builds
```

Use `preview` and `development` environments as needed for internal builds. See `mobile/.env.example` for the full variable list.

**PostHog (optional):** Use the same PostHog project as the web app. Set `EXPO_PUBLIC_POSTHOG_KEY` (`phc_…`) and, if needed, `EXPO_PUBLIC_POSTHOG_HOST` (default `https://us.i.posthog.com`) on EAS environments for builds that should send analytics. Omit the key for local dev and tests—the app no-ops quietly with no network calls.

### 3. First interactive build and credentials

Run once **interactively** on a trusted machine so EAS can create/store signing credentials:

```bash
cd mobile
npx eas-cli@latest build --platform ios --profile preview
npx eas-cli@latest build --platform android --profile preview
```

Follow prompts for Apple distribution certificate, provisioning profile, and Android keystore (EAS can generate and store them).

**Development client** (native modules, internal QA):

```bash
npx eas-cli@latest build --profile development --platform ios
```

Requires `expo-dev-client` in `package.json`.

### 4. First store submit (optional, interactive)

After a **production** build succeeds:

```bash
npx eas-cli@latest submit --platform ios --profile production --latest
npx eas-cli@latest submit --platform android --profile production --latest
```

`eas.json` defines `submit.production` with empty iOS defaults and Android `track: production`. EAS will prompt for App Store Connect app record, ASC API key (recommended), and Play Console service account JSON on first submit—then cache choices for `--non-interactive` / CI.

Tune `mobile/eas.json` `submit.production` after you have real ASC / Play metadata (app IDs, tracks). Never commit API keys or service account JSON into the repo.

### 5. GitHub Actions (`EXPO_TOKEN`)

The manual workflow [`.github/workflows/mobile-release.yml`](../.github/workflows/mobile-release.yml) runs EAS in CI.

1. Create an [Expo access token](https://expo.dev/accounts/[account]/settings/access-tokens) with EAS permissions.
2. Add repository secret **`EXPO_TOKEN`** (Settings → Secrets and variables → Actions).
3. In GitHub Actions, run **Mobile release (EAS)** → choose `platform`, `profile` (`preview` or `production`), and whether to **submit** (only valid with `production`).

The workflow runs `npm run typecheck` and `npm test` in `mobile/` before `eas build --non-interactive --no-wait`. With **submit** enabled and **production** profile, it passes `--auto-submit`.

## Profiles (`mobile/eas.json`)

| Profile       | Purpose                                                             |
| ------------- | ------------------------------------------------------------------- |
| `development` | Dev client, internal distribution                                   |
| `preview`     | Internal / TestFlight-style testing, update channel `preview`       |
| `production`  | Store releases, `autoIncrement` build numbers, channel `production` |

`cli.appVersionSource` is `remote` so EAS manages store version/build numbers consistently with `expo-doctor`.

## Local verification before a release

```bash
cd mobile
npm run typecheck
npm test
npm run doctor
```

From repo root: `npm run ci` (Biome).

## JS-only fixes (EAS Update, optional)

For changes that do not require new native code, you can ship over-the-air updates on the same channel as your build profile:

```bash
cd mobile
npx eas-cli@latest update --channel production --message "Fix trade list copy"
```

Configure [EAS Update](https://docs.expo.dev/eas-update/introduction/) and runtime version policy when you adopt OTA in production; until then, ship store builds for every release.

## Export compliance

`ITSAppUsesNonExemptEncryption: false` is set in `app.json` (HTTPS only). Confirm this still matches your compliance story before each App Store submission.

## Useful links

- [EAS Build](https://docs.expo.dev/build/introduction/)
- [EAS Submit](https://docs.expo.dev/submit/introduction/)
- [Expo GitHub Action](https://github.com/expo/expo-github-action)
