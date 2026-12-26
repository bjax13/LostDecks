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
- **Search.** Run `$VERIFY drive fill --placeholder "Search collectibles" --value Elsecaller`. Body text includes `Elsecaller` and the meta line still shows a non-zero item count.
- **Category chip.** Run `$VERIFY drive click --text "Story cards"`. Results skew to story cards; pin-only names drop out of the first screen.
- **Open detail.** Run `$VERIFY drive click --role button --name "Elsecaller #01"`. URL path includes `/collectible/` and the detail title repeats the name.
- **Owned badges (signed-in).** Run `$VERIFY drive login --email collector.one@example.com --password replace-me-local-only`, return to Browse, search Elsecaller. Run `$VERIFY drive expect --text "Owned"`. Capture `$VERIFY drive screenshot --path /tmp/lost-tales-verify/artifacts/mobile/browse-owned.png --full-page`.
- **Proof.** Signed-out search screenshot: `$VERIFY drive logout`, `$VERIFY drive fill --placeholder "Search collectibles" --value Elsecaller`, `$VERIFY drive screenshot --path /tmp/lost-tales-verify/artifacts/mobile/browse-search.png --full-page`.

## Gotchas

- Expo Web may flash a hydration spinner before tabs render; wait for Browse tab before filling search.
- Filter chips are plain text toggles, not `<select>` elements; use `click --text` with the visible chip label (`Story cards`, `ISO`, etc.).
- Collectible rows are `accessibilityRole="button"` named with `displayName`, not catalog id alone.
