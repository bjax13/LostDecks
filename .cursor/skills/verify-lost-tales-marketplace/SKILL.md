---

name: verify-lost-tales-marketplace
description: Verify ShardStash (Vite web SPA and Expo mobile web) through the real browser UI with the Playwright harness. Use when proving a user-facing change, before merging UI/auth/collection/matches/mobile work, or when asked to drive the running app the way a collector would.
---

# Verify ShardStash

ShardStash is a Vite + React 19 SPA in `frontend/` and an Expo/React Native app in `mobile/`, both backed by Firebase Auth, Firestore, and callable Cloud Functions in `functions/`. Verification drives either surface through Playwright:

| Surface           | Launch                            | URL                     | Viewport |
| ----------------- | --------------------------------- | ----------------------- | -------- |
| Web (default)     | `$VERIFY launch`                  | `http://127.0.0.1:5173` | 1280×720 |
| Mobile (Expo Web) | `$VERIFY launch --surface mobile` | `http://127.0.0.1:8081` | 390×844  |

Card catalog data is static JSON bundled with each client; collection, matches, and account state live in Firestore.

Drive the UI. Do not treat Vitest, Playwright specs under `frontend/e2e/`, Jest under `mobile/`, or Cloud Function unit tests as proof of a user-facing change.

Harness entry (from the repo root):

```bash
VERIFY="node .cursor/skills/verify-lost-tales-marketplace/scripts/verify-lost-tales.mjs"
```

## Launch

The stack is two long-lived processes plus a Playwright driver:

1. Firebase Emulator Suite — Auth `9099`, Firestore `8080`, Functions `5001`, Emulator UI `4000`
2. Vite dev server — `http://127.0.0.1:5173`
3. Headless Chromium driver — `http://127.0.0.1:17331` (verification only; not part of the product)

Start emulators, the UI dev server (Vite or Expo Web), wipe-and-seed emulator users, and wait until the UI answers:

```bash
$VERIFY launch                    # web SPA
$VERIFY launch --surface mobile   # Expo Web (mobile/); emulators use npx firebase-tools@15
```

Ready when stdout includes `ok=true` and the reported `url`. `launch` writes `/tmp/lost-tales-verify/run.json` with the PIDs it started.

Web launch injects emulator Firebase config through the Vite process environment (`VITE_USE_EMULATORS=true` plus placeholder `VITE_FIREBASE_*`). It does not create or overwrite `frontend/.env`.

Launch starts emulators with `npx --yes firebase-tools@15` so a global `firebase-tools@16+` install (Java 25+) does not block the stack. Mobile launch injects `EXPO_PUBLIC_*` emulator placeholders into the Expo process (no `mobile/.env` write), runs the skill helper `scripts/seed-emulator-share.mjs` after seed wipe for public-trade-list proofs (`shares/mobilescreens`), and sizes the Playwright driver to 390×844. The helper uses the modular Firebase Admin API; do not call the product `mobile/scripts/seed-emulator-share.mjs` from launch.

Seeded email/password (from `functions/seed.local.example.json`, unless a gitignored `functions/seed.local.json` exists):

- `collector.one@example.com` / `replace-me-local-only` (display name Collector One)
- `collector.two@example.com` / `replace-me-local-only` (display name Collector Two)

Teardown is `cleanup` (below). Leave the instance up while driving; do not start a second copy.

## Doctor

Run this before the first drive, after any failed drive, and whenever the UI looks off:

```bash
$VERIFY doctor
```

Require `ok=true`. Doctor checks, read-only:

- `/tmp/lost-tales-verify/run.json` exists and its emulator, Vite, and driver PIDs are alive
- `GET http://127.0.0.1:5173` is HTTP 200 and the HTML includes `ShardStash`
- Auth emulator answers on `127.0.0.1:9099`
- Playwright driver `GET http://127.0.0.1:17331/health` returns `ok`

If doctor fails, run `cleanup` then `launch`. Do not drive an instance you did not start.

## Drive

The driver keeps one browser context for the life of the run. Each command is one user action (or the documented `login` / `logout` sequences, which fill the real `/auth/login` form and press the real Sign out control).

```bash
$VERIFY drive goto --path /collectibles
$VERIFY drive click --role link --name Collectibles --scope nav
$VERIFY drive fill --label Search --value Elsecaller
$VERIFY drive select --label Category --value "Story cards" --exact
$VERIFY drive expect --role heading --name Collectibles
$VERIFY drive expect-url --path /collectibles
$VERIFY drive screenshot --path /tmp/lost-tales-verify/artifacts/collectibles/grid.png --full-page
$VERIFY drive snapshot --path /tmp/lost-tales-verify/artifacts/collectibles/grid.aria.txt
$VERIFY drive login --email collector.one@example.com --password replace-me-local-only
$VERIFY drive logout
```

Locator flags (Playwright accessible names, not CSS or coordinates):

| Flag                | Meaning                                                                                                                        |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `--role` + `--name` | `getByRole` (heading, link, button, navigation, searchbox, textbox, status)                                                    |
| `--label`           | `getByLabel` (Search, Email, Password, Category, Sub Category, Rarity)                                                         |
| `--placeholder`     | `getByPlaceholder`                                                                                                             |
| `--text`            | `getByText`                                                                                                                    |
| `--scope nav`       | Restrict to `navigation` named `Primary`                                                                                       |
| `--nth N`           | 0-based match when several elements share a name                                                                               |
| `--exact`           | Exact accessible name. Required for Category: the visible label `Sub Category` also matches a substring search for `Category`. |

Stable handles from this repo:

**Web** primary nav (`aria-label="Primary"`): brand link `ShardStash`; links `Home`, `Collectibles`, `Collection`, `Matches`, `Account`; signed-out `Sign in` and `Preview as guest`; guest preview `Hi, Guest`, `Sign in`, and `End preview`; signed-in `Sign out` and `Hi, <name>`.

**Mobile** tab bar (`--scope tab`, role `tab`): accessible names include icon glyphs plus `Browse`, `Stash`, `Matches`, `Account` (`--name Browse` still matches). Login screen heading `Sign in`; fields `Email` / `Password` placeholders; button `Sign in`. Account → `Sign out`. Collectible rows are buttons named `Open <displayName>`. Stack screens hide the tab bar; `goto --path /` before tab clicks.

- Home h1: `Find trades for your Brandon Sanderson cards and pins.` Hero link `Find my trades` opens Getting Started. Signed out, `Already have a list? Sign in` opens `/auth/login`. Footer `Getting Started` and `Browse Items` remain on the home page.
- Collectibles h1: `Collectibles`; search label `Search`; filters `Category`, `Sub Category`, `Rarity` (`Rarity` is absent when Category is `Pins`); buttons `Grid view`, `Table view`, `Reset filters`. Pin detail Category reads `Pin`; the catalog filter option is `Pins`.
- Public trade list (`/t/<shareId>`): heading `<name>'s trade list`, or `This list isn't shared anymore` when the id is unknown. Publish from Collection → `Copy ISO/UFT post` → checkbox `Share a public trade list link`. The preview host is `shardstash.web.app`; open the `/t/<shareId>` path on the local app.
- A catalog tile heading expands the tile. Inside the expanded body, the id link's accessible name is the collectible id (`LT24-ELS-01`). A separate always-visible `details ›` link is named `View details for <title>` (`View details for Elsecaller #01`). Pass `--exact` when one title is a prefix of another (`M-Bot` also matches `M-Bot Drone`). Table view is a region named `Collectibles table`.
- Getting Started profile choices and Account match toggles are radios or checkboxes inside a label. `click` activates that label.
- Login h1: `Sign in to ShardStash`; Register h1: `Create your ShardStash account`
- Collection h1: `Your Collection` (auth-gated; unauthenticated visitors land on `/auth/login` unless guest preview is active)
- Matches h1: `Matches`; checkboxes `Only my state` and `Only my country` above the list (hidden when matching is disabled). Empty signed-in Matches shows `No reciprocal matches yet` plus ISO/UFT suggestion rows and `Share your list`. Account h1: `Account Settings`; field group `Location for match filters` with Country combobox; region `Discord app`.
- Discord link (`/discord/link`): without a token the heading is `Discord link` and the page asks the collector to run `/stash link`. A token opens `Link Discord to ShardStash`. Completing a real Discord `/stash link` token is out of emulator scope.

Read `features/README.md` and the matching feature file before driving. A proof that uses one convenient entry point is incomplete when the map lists others.

## Evidence

Write proof under `/tmp/lost-tales-verify/artifacts/<feature-id>/`. Cleanup must not delete that directory.

Every proof:

1. Exercises a real user path from the feature map (click, type, submit, navigate). Do not call Firestore, callable functions, or Auth REST as a stand-in for the UI.
2. Captures the action and the resulting state: screenshot plus ARIA snapshot, and `drive text` / `drive expect` output in the same directory (`doctor.txt`, `commands.log` as needed).
3. For mutations (sign-in, add-to-collection, save getting-started, match opt-out), confirm a second user-facing view (nav session text, Collection table, Matches empty/opt-out copy).
4. Names the feature ID and entry point in the artifact filenames or a sibling `proof.txt`.

Mocks: none on the UI path. Emulators are the production boundary for Auth/Firestore/Functions. Google sign-in is not verifiable against emulators without a real OAuth popup; use email/password.

## Cleanup

```bash
$VERIFY cleanup
```

Sends SIGTERM (then SIGKILL) to the emulator, Vite, and driver process groups recorded in `run.json`. It never kills by process name. It deletes `run.json` and leaves `/tmp/lost-tales-verify/artifacts/` in place.

After cleanup, confirm evidence still exists:

```bash
ls /tmp/lost-tales-verify/artifacts
```

## Isolate

Auth/Firestore/Functions/UI/Vite ports are the repo defaults and cannot host two stacks at once. If doctor or launch reports a port owned by a PID this run did not start, stop. Do not attach the driver to a developer's already-running `npm run dev` or `firebase emulators:start` — seeding wipes seed-user collection docs.

## Helpers

| Command                                                                             | What it does                                                                                                                                       |
| ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `$VERIFY launch [--surface web\|mobile]`                                            | Install deps, Chromium, emulators (`firebase-tools@15`) + UI + driver, seed (mobile also seeds public share via `scripts/seed-emulator-share.mjs`) |
| `node .cursor/skills/verify-lost-tales-marketplace/scripts/seed-emulator-share.mjs` | Write `shares/mobilescreens` after emulators and seed users exist                                                                                  |
| `$VERIFY doctor`                                                                    | Read-only health check; exit 1 when the instance is not worth driving                                                                              |
| `$VERIFY seed`                                                                      | Re-run `functions/seed-local.js --wipe`                                                                                                            |
| `$VERIFY drive …`                                                                   | One Playwright action against the live UI                                                                                                          |
| `$VERIFY cleanup`                                                                   | Stop PIDs from `run.json`; keep artifacts                                                                                                          |

Scripts live in `.cursor/skills/verify-lost-tales-marketplace/scripts/` and are executable. `driver-server.mjs` is started by `launch`; do not run it directly. `seed-emulator-share.mjs` is invoked by mobile `launch`; run it directly only to restore `shares/mobilescreens` on an already-seeded emulator.

## Feature map

[features/README.md](features/README.md) — web features at the top level; [mobile map](features/mobile/README.md) for Expo.

Native iOS Simulator / device checks (`npx expo run:ios`, camera, `Share.share`) are **verified-unreachable** on Linux cloud VMs; document them in mobile feature Gotchas without claiming pass on Expo Web alone.

## Maintenance

Use `/maintain-verification-skill` to keep this map honest. The committed weekly prompt is `.cursor/automations/maintain-verification-skill/PROMPT.md` (Friday 8:00 AM America/Denver once the Cursor Automation is enabled).
