# Mobile Matches

Matches tab (`mobile/app/(tabs)/matches.tsx`) lists reciprocal trade matches with search, location chips, lane chips, sort controls, pull-to-refresh, and expandable rows. Native share uses `Share.share` (device-only).

## Sub-features

- `mobile-matches-gate` requires sign-in.
- `mobile-matches-search` filters collectors or SKUs in the explorer.
- `mobile-matches-location` applies location filter chips (`LOCATION_FILTER_OPTIONS`).
- `mobile-matches-lanes` filters dun/foil/pins lanes.
- `mobile-matches-pagination` loads additional pages when the hook returns more than one page (seed-dependent).
- `mobile-matches-share` exposes share affordance (native sheet — verified-unreachable on Linux Expo Web).

## How to get to it (user POV)

- Tap **Matches** in the tab bar after sign-in with matching enabled in Account.

## Driving it with verify-lost-tales

Preconditions:

- Signed in as `collector.one@example.com`; Account matching opt-out is off (seed default).

- **Open.** Run `$VERIFY drive click --role tab --name Matches`. Search placeholder `Search collectors or SKUs` is visible; location and lane chip rows render.
- **Search.** Run `$VERIFY drive fill --placeholder "Search collectors or SKUs" --value Collector`. Visible rows or empty copy react to the term without crashing.
- **Location chip.** Run `$VERIFY drive click --text Off` or the first location label from seed (`Off` disables location filter). Chip selection toggles highlighted state.
- **Proof.** `$VERIFY drive screenshot --path /tmp/lost-tales-verify/artifacts/mobile/matches-toolbar.png --full-page`.

## Gotchas

- `getTradeMatches` needs Functions emulator; launch already starts Functions on 5001.
- Refresh respects cooldown from `refreshCooldown.ts`; do not spam refresh in one proof.
- **verified-unreachable:** `Share.share` trade list sheet — prove on iOS Simulator or device with `npx expo run:ios`; on Linux Expo Web, record skip with reason `native-share-sheet`.
