# Mobile Browse

Browse tab is the catalog: search, category/series/rarity/trade filters, sort chips, and collectible rows. Signed-in collectors see Owned and ISO/UFT badges on rows (`mobile/app/(tabs)/index.tsx`, `CollectibleRow`).

## Sub-features

- `mobile-browse-open` shows the Browse tab, search field, and filter chips.
- `mobile-browse-search` narrows the FlashList by term without mutating stash data.
- `mobile-browse-filters` applies category, series, rarity, and trade-status chips; Reset filters clears them.
- `mobile-browse-owned` shows `Owned ×N` on rows after sign-in when seed data includes quantities.

## How to get to it (user POV)

- Open the app; Browse is the default tab.
- Tap the Browse tab after visiting another tab.

## Driving it with verify-lost-tales

Preconditions:

- `launch --surface mobile` is healthy at `http://127.0.0.1:8081`.
- Signed out unless proving Owned badges (then sign in first).

- **Tab home.** Run `$VERIFY drive expect --role tab --name Browse --scope tab`. Search field placeholder `Search collectibles` is visible (`accessibilityLabel` on `SearchField`).
- **Search.** Run `$VERIFY drive fill --placeholder "Search collectibles" --value Elsecaller`. Run `$VERIFY drive expect --role button --name "Open Elsecaller #01"`. The meta line still shows a non-zero item count. Do not `expect --text Elsecaller`; many rows share that substring.
- **Category chip.** Run `$VERIFY drive click --role button --name Story --exact --nth 0`. The chip label is `Story`, not `Story cards`. `--nth 0` is required because Sort also has a `Story` button. Results skew to story cards; pin-only names drop out of the first screen.
- **Open detail.** Run `$VERIFY drive click --role button --name "Open Elsecaller #01"`. URL path includes `/collectible/` and the detail title repeats the name.
- **Owned badges (signed-in).** Run `$VERIFY drive login --email collector.one@example.com --password replace-me-local-only`, return to Browse, search Elsecaller. The Elsecaller #01 row includes `Owned ×2` (or a higher count after a detail increment). Capture `$VERIFY drive screenshot --path /tmp/lost-tales-verify/artifacts/mobile/browse-owned.png --full-page`.
- **Proof.** Signed-out search screenshot: `$VERIFY drive logout`, `$VERIFY drive fill --placeholder "Search collectibles" --value Elsecaller`, `$VERIFY drive screenshot --path /tmp/lost-tales-verify/artifacts/mobile/browse-search.png --full-page`.

## Gotchas

- Expo Web may flash a hydration spinner before tabs render; wait for Browse tab before filling search.
- Filter chips are buttons, not `<select>` elements. Category chips are `All`, `Story`, `Herald`, `Nonsense`, and `Pin`.
- Collectible rows are buttons named `Open <displayName>` (for example `Open Elsecaller #01`).
- Expo Web keeps other tab screens mounted, so accessible names such as `All`, `ISO`, and `Story` can match more than one control. Prefer `--role button` plus `--exact` and `--nth` when a strict-mode error appears.
- After a stack screen (`/collectible/…`, `/photo-import`, `/getting-started`, `/t/…`), run `$VERIFY drive goto --path /` before a `--scope tab` click.
