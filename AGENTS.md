# AGENTS.md

## Cursor Cloud specific instructions

### Project overview

ShardStash is a single-product Vite + React 19 SPA (`frontend/`) backed by Firebase (Auth, Firestore, Cloud Functions in `functions/`). There is no custom backend server; all server-side logic runs as Firebase callable Cloud Functions.

### Repository layout

| Path                                        | Role                                                                                                                                                 |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `frontend/`                                 | Vite + React app; run dev server and frontend tests here                                                                                             |
| `frontend/public/pin-images/README.md`      | How to add pin photos (WebP sizes, `scripts/data/pin-images.json`, `npm run generate:pins-catalog`)                                                  |
| `functions/`                                | Cloud Functions (`firebase-functions` + `firebase-admin`); emulator loads this code                                                                  |
| `firebase.json`, `.firebaserc`              | Hosting target `shardstash` (`frontend/dist` → https://shardstash.web.app), emulators, Firestore, Functions; default Firebase project `storydeck-16` |
| `firestore.rules`, `firestore.indexes.json` | Firestore security rules and composite indexes                                                                                                       |

### Setup

Work from the **repo / worktree root** (directory with root `package.json` / `README.md`). Cursor worktrees are often `~/.cursor/worktrees/LostDecks/<name>` — `npm run dev:local` prints the absolute path at startup.

**Node:** root `package.json` requires **Node.js ≥20.9.0** (`sharp`). CI and deploy workflows use Node **22**; `functions/` declares Node **24** for production Functions.

1. **Repo root** (Biome + Husky): `npm install` — installs Biome, Husky, and lint-staged; enables the pre-commit hook that runs Biome on staged files. Skipping root install means hooks and `npm run ci` are unavailable.
2. **Frontend**: `cd frontend && npm install` (or `npm install --prefix frontend`)
3. **Functions** (emulator / seed / callable work): `cd functions && npm install` (or `npm install --prefix functions`)

Fresh worktrees need all three installs. `npm run dev:local` installs any missing `node_modules` automatically.

Before `git commit`, run `npm run check` from the repo root (same as `biome check --write .`). That mirrors the local pre-commit hook intent without relying on Husky in the VM.

Default Firebase project id matches `.firebaserc`: `storydeck-16`.

### Running locally

**Preferred:** one command from the repo root — starts emulators, waits for `All emulators ready`, then Vite:

```bash
npm run dev:local
```

That helper also creates or repairs `frontend/.env` from `frontend/.env.emulator.example`. Split processes: `npm run dev:local:emulators` and `npm run dev:local:frontend`.

Manual equivalent (two processes):

1. **Firebase Emulators** (Auth on 9099, Firestore on 8080, Functions on 5001, UI on 4000):

   ```bash
   npx --yes firebase-tools@15 emulators:start --project storydeck-16
   ```

   Requires Java 11+ (pre-installed in the VM). Wait for the **All emulators ready** banner (~10–15 s) before seeding or opening the app.

2. **Vite Dev Server** (port 5173):

   ```bash
   cd frontend && npm run dev -- --host 0.0.0.0
   ```

#### Emulator `frontend/.env` (Auth pitfall)

Copy the **full** `frontend/.env.emulator.example` (it includes SDK placeholders **and** emulator host flags — host flags alone are not enough):

```bash
cp frontend/.env.emulator.example frontend/.env
```

`frontend/src/lib/firebase.js` initializes Auth only when **every** `VITE_FIREBASE_*` SDK value is a non-empty trimmed string, including `VITE_FIREBASE_MEASUREMENT_ID`. An empty `MEASUREMENT_ID=` produces the same UI error as a missing `.env`: `Authentication is not configured. Set VITE_FIREBASE_*…`. You also need `VITE_USE_EMULATORS=true`. Any non-empty placeholder works with emulators. **Restart Vite** after editing `.env` (Vite reads env only at process start). For production-shaped config, start from `frontend/.env.example` instead.

#### Seed users + Matches cooldown smoke

With emulators up:

```bash
npm run seed:local:wipe
```

Credentials: `functions/seed.local.json` (gitignored) or fallback `functions/seed.local.example.json` (e.g. `collector.one@example.com` / `replace-me-local-only`). Cooldown smoke requires a **signed-in** session on `/matches` (refresh Matches, not the login page).

### Lint / Test / Build

- **Frontend typecheck** (`checkJs` via `frontend/jsconfig.json`; `*.test.*` excluded for now): `cd frontend && npm run typecheck` (or `npm run typecheck --prefix frontend` from the repo root). CI runs the same `tsc --noEmit` job as the other frontend checks.
- **Biome** (format, lint, import organization) runs from the repo root after `npm install`:
  - `npm run format` — write formatting
  - `npm run lint` — lint only (no write)
  - `npm run check` — format, lint, and organize imports (writes fixes)
  - `npm run ci` — read-only check for CI (`biome ci .`)
- **Unit & integration tests**: Vitest + Testing Library (`cd frontend && npm run test`, or `npm run test` from the repo root). Tests live next to source as `*.test.{js,jsx}`; setup is `frontend/src/test/setup.js`. Prefer queries from [Testing Library priority](https://testing-library.com/docs/queries/about#priority) (role, label, placeholder, text) and `userEvent` over `fireEvent` where it reflects real interaction.
- **Coverage**: `cd frontend && npm run test:coverage` enforces global thresholds defined in `frontend/vite.config.js` (`test.coverage`). GitHub Actions runs this after `npm run build`.
- **Cloud Functions tests**: `cd functions && npm test` — Node’s built-in test runner (`*.test.js` next to source).
- **Deploy helper tests**: `npm run test:scripts` from the repo root (`scripts/*.test.js`).
- **End-to-end tests**: Playwright (`cd frontend && npm run test:e2e`). Locally the config builds then previews the production bundle on port 4173. In CI, the workflow builds once and sets `PLAYWRIGHT_SKIP_BUILD=1` so Playwright only runs preview. Specs live under `frontend/e2e/`.
- **Build**: `cd frontend && npm run build` — runs `vite build`.
- **Production deploy (local CLI)**: `npm run deploy:firebase` (or `deploy:hosting`) from the repo root. These commands run `scripts/deploy-production.js`, which fetches live Firebase Web SDK config (`apps:sdkconfig`) from project `storydeck-16`, injects `VITE_FIREBASE_*` at build time, creates Hosting site `shardstash` if it is missing, adds Auth authorized domains for that site, and deploys Hosting to target `shardstash` (https://shardstash.web.app). Production builds set `VITE_FIREBASE_AUTH_DOMAIN` to the public Hosting host (`shardstash.web.app`), not the sdkconfig default `storydeck-16.firebaseapp.com`, so Google's account chooser shows the public host. Override with `FIREBASE_AUTH_DOMAIN` if you need a different host. Emulator runs (`VITE_USE_EMULATORS=true`) are unchanged. Requires `firebase login` or `GOOGLE_APPLICATION_CREDENTIALS`. The GCP/Firebase project id stays `storydeck-16`. Hosting deploys refuse to start unless `VITE_POSTHOG_KEY` (a `phc_` key) and `VITE_POSTHOG_SURVEY_ID` are set in the shell or `frontend/.env*` (Vite precedence: an empty shell variable overrides a file). After the Vite build, the raw deploy scripts also refuse to upload `frontend/dist` unless both values are in the bundle.
- **Raw deploy scripts** (only for controlled CI/debug): `npm run deploy:firebase:raw` and `npm run deploy:hosting:raw` use whatever `VITE_FIREBASE_*` values are already present in the environment and deploy Hosting to `hosting:shardstash`. They do not create the site or update Auth authorized domains; prefer the safe commands above for normal use. They still run the PostHog preflight and bundle check, so a missing key or survey id exits before `firebase deploy`.

### Production deployment

1. **Firebase console (one-time per project)**
   - Enable **Authentication** providers you ship (see `frontend/README.md`).
   - Production Hosting is the named site `shardstash` at https://shardstash.web.app. Deploy scripts try to add Auth authorized domains `shardstash.web.app` and `shardstash.firebaseapp.com` via the Identity Toolkit API using `GOOGLE_APPLICATION_CREDENTIALS`.
   - If that step fails (missing token or 403), add the domains by hand: Firebase console → project `storydeck-16` → Authentication → Settings → Authorized domains → Add domain. Google sign-in on the new host will fail until those domains are listed. Grant the GitHub Actions service account **Identity Toolkit Admin** (`roles/identitytoolkit.admin`) or **Editor** if you want CI to update them.
   - Google's account chooser "continue to" host comes from `authDomain`. Production injects `shardstash.web.app`. If Google sign-in then fails with `redirect_uri_mismatch`, add these on the Firebase-created OAuth 2.0 **Web client** (Google Cloud Console → project `storydeck-16` → APIs & Services → Credentials): Authorized JavaScript origins `https://shardstash.web.app`; Authorized redirect URIs `https://shardstash.web.app/__/auth/handler`. Do not rename the GCP/Firebase project id.
   - Open **Hosting** in the console if you have not used Hosting before. The default site `storydeck-16` (`https://storydeck-16.web.app`) is left in place and may go stale; new releases go only to `shardstash`.

2. **GitHub Actions (optional automation)**  
   Workflows (manual **Run workflow** only). Pick the branch in the GitHub Actions UI (use the PR branch to poke a pre-merge deploy):
   - `Front end only deploy` (`.github/workflows/deploy-frontend.yml`) → `npm run deploy:hosting` (creates site `shardstash` if missing, then deploys Hosting)
   - `Full project deploy` (`.github/workflows/deploy-firebase.yml`) → `npm run deploy:firebase` (same Hosting target, plus Firestore and Functions)

   Configure these **repository secrets**:

   | Secret                                        | Purpose                                                                                                                                                                                                                                                                                                                         |
   | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | `FIREBASE_SERVICE_ACCOUNT_JSON`               | Full JSON for a service account that can deploy Hosting, Firestore rules/indexes, and Cloud Functions (Firebase recommends a dedicated CI account with the right IAM roles). Site create needs `firebasehosting.sites.create`. Authorized-domain updates need `firebaseauth.configs.update` (Identity Toolkit Admin or Editor). |
   | `VITE_POSTHOG_KEY`                            | PostHog project API key (`phc_…`). Required for Hosting deploys. The deploy exits before upload when it is missing.                                                                                                                                                                                                             |
   | `VITE_POSTHOG_HOST`                           | PostHog ingest host (optional; default `https://us.i.posthog.com` when the key is set).                                                                                                                                                                                                                                         |
   | `VITE_POSTHOG_SURVEY_ID`                      | PostHog survey id for the in-app **Submit feedback** FAB (`posthog.displaySurvey`). Required for Hosting deploys. Set after creating the survey in PostHog (see below).                                                                                                                                                         |
   | `VITE_APPCHECK_RECAPTCHA_ENTERPRISE_SITE_KEY` | reCAPTCHA Enterprise website site key (`6L…`). Optional for deploys today. Without it the Hosting bundle cannot attach App Check tokens. Leave `ENFORCE_APP_CHECK` unset until a deploy bakes this key.                                                                                                                         |

   Both workflows use the safe repo scripts (`npm run deploy:firebase` / `npm run deploy:hosting`), which fetch Firebase Web SDK config (`apps:sdkconfig`) from project `storydeck-16` at deploy time. `VITE_FIREBASE_*` repo secrets are no longer required.

   **PostHog:** Adding `VITE_POSTHOG_KEY` and `VITE_POSTHOG_SURVEY_ID` as repository secrets alone does not enable production analytics. The deploy workflows must export those secrets into the job environment on the deploy step so `scripts/deploy-production.js` can pass them into the Vite build. Local CLI deploys need the same variables in your shell or `frontend/.env*`. `scripts/deploy-production.js` exits before contacting Firebase when either value is missing or the key is not a `phc_` key, and the raw deploy scripts scan `frontend/dist` and exit before `firebase deploy` if the built files omit them. The frontend CI workflow (`.github/workflows/frontend-tests.yml`) forwards the same secrets for production-shaped test builds; that test build is not a Hosting publish.

   **PostHog feedback survey (one-time in PostHog, then secret):** In PostHog → **Surveys** → **New survey** → template **Open feedback**. Suggested questions: optional single choice **Bug / Idea / Praise**, then open text **What's on your mind?** Set presentation to **API** or **Feedback button** (the app uses a custom FAB and calls `displaySurvey` on click; do not rely on PostHog's automatic tab). Leave display conditions loose or off—the FAB passes `ignoreConditions` / `ignoreDelay` so every click opens the survey. Copy the survey **ID** into the `VITE_POSTHOG_SURVEY_ID` repository secret (and `frontend/.env` for local testing). Optional: Surveys → your survey → **Notifications** to add a Slack or Teams webhook for new responses (configured in PostHog, not in this repo). The footer **Feedback** mailto/Discord modal remains as a secondary path.

   **Free-tier survey cap (optional):** PostHog includes 1,500 survey responses/month. To hide the in-app FAB when the survey is no longer accepting responses, set the survey completion condition **Stop accepting responses after** ~1500 (or stop the survey manually). The FAB only renders when `getSurveys` still returns that survey as active (no past `end_date`). That limit is per survey lifetime, not per billing month—relaunch or clear the end date if you want the FAB back next period. Separately, set a Surveys **billing limit** of $0 in Organization → Billing so you never pay for overage even if a few responses slip through while PostHog processes the stop.

3. **What gets deployed**  
   `firebase deploy --only hosting:shardstash,firestore,functions` publishes the Vite build from `frontend/dist` to https://shardstash.web.app, plus Firestore rules/indexes and Cloud Functions. It does not deploy other Google Cloud resources, and it does not overwrite the default `storydeck-16` Hosting site. If site id `shardstash` is taken globally, the deploy helper tries `shard-stash` then `shardstash-app`.

4. **After deploy**  
   Consider **App Check**, error/monitoring dashboards, and Firestore **backup** policy for your risk tolerance (Firestore backup policy → see `docs/ops/backups.md`).

### Gotchas

- The `functions/` `package.json` declares `"node": "24"` in engines, but Node 22 works fine for local emulation; the Firebase CLI logs a warning and uses the host Node version.
- Card metadata is a static JSON file bundled with the frontend (`frontend/src/storyData/storydeck-lt24-with-skus.json`), not stored in Firestore.
- Firestore emulator data is ephemeral — it resets on every emulator restart. Registered users and listings disappear.
- Emulator/deploy scripts pin `firebase-tools@15` (Java 21–compatible). Unpinned `firebase-tools@16+` requires Java 22+.
- The `firebase emulators:start` command prints an "Unable to look up project number" warning when not authenticated; this is harmless for local development.
