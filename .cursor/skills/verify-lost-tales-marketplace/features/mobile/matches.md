# Mobile Matches

Matches tab (`mobile/app/(tabs)/matches.tsx`) lists reciprocal trade matches with search, location chips, lane chips, pull-to-refresh, and expandable rows. Native share uses `Share.share` (device-only).

## Sub-features

- `mobile-matches-gate` requires sign-in.
- `mobile-matches-search` filters collectors or SKUs in the explorer.
- `mobile-matches-location` applies location filter chips (`LOCATION_FILTER_OPTIONS`).
- `mobile-matches-lanes` filters dun/foil/pins lanes.
- `mobile-matches-pagination` loads additional pages when the hook returns more than one page (seed-dependent).
- `mobile-matches-share` exposes share affordance (native sheet — verified-unreachable on Linux Expo Web).
- `mobile-matches-empty` shows `No matches yet` and `Go to stash` when the explorer has no rows.

## How to get to it (user POV)

- Tap **Matches** in the tab bar after sign-in with matching enabled in Account.

## Driving it with verify-lost-tales

Preconditions:

- Signed in as `collector.one@example.com`; Account matching opt-out is off (seed default).

- **Open.** Run `$VERIFY drive goto --path /` then `$VERIFY drive click --role tab --name Matches --scope tab`. Search placeholder `Search collectors or SKUs` is visible; location chips are `Any location`, `Same country`, and `Same state/region`; lane chips are `All lanes`, `Dun`, `Foil`, and `Pins`.
- **Loaded list.** Wait until the skeleton clears. Collector One vs seed Collector Two shows heading text `Collector Two` and a Dun cards lane.
- **Search.** Run `$VERIFY drive fill --placeholder "Search collectors or SKUs" --value Collector`. Visible rows or empty copy react to the term without crashing. A search with no hits shows `No matches yet`.
- **Location chip.** Run `$VERIFY drive click --role button --name "Any location" --exact`. There is no `Off` chip.
- **Proof.** `$VERIFY drive screenshot --path /tmp/lost-tales-verify/artifacts/mobile/matches-toolbar.png --full-page`.

## Gotchas

- `getTradeMatches` needs Functions emulator; launch already starts Functions on 5001.
- Refresh respects cooldown from `refreshCooldown.ts`; do not spam refresh in one proof.
- **verified-unreachable:** `Share.share` trade list sheet — prove on iOS Simulator or device with `npx expo run:ios`; on Linux Expo Web, record skip with reason `native-share-sheet`.
