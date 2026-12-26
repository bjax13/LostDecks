# Mobile Stash

Stash tab (`mobile/app/(tabs)/collection.tsx`) is the signed-in collection: progress bars (`CollectionProgress`), trade filter chips, owned rows, and **Import from photos** → `/photo-import`.

## Sub-features

- `mobile-stash-gate` asks visitors to sign in before showing stash data.
- `mobile-stash-progress` shows story/herald/pin completion summaries when entries exist.
- `mobile-stash-trade-filter` filters rows by All / ISO / UFT / Flagged.
- `mobile-stash-owned-list` lists owned cards with the same row component as Browse.
- `mobile-stash-photo-entry` links to AI photo import.

## How to get to it (user POV)

- Tap **Stash** in the tab bar.
- After sign-in from Getting started, navigation may land here automatically.

## Driving it with verify-lost-tales

Preconditions:

- Signed in as seed user one; mobile doctor `ok=true`.

- **Open stash.** Run `$VERIFY drive goto --path /` then `$VERIFY drive click --role tab --name Stash --scope tab`. Heading `Stash`, progress section, and trade chips (`All`, `ISO`, `UFT`, `Flagged`) are visible; seed data shows at least one owned row or an empty-state with Browse catalog.
- **Trade filter.** Run `$VERIFY drive click --role button --name ISO --exact --nth 1` so the Stash chip is used rather than the still-mounted Browse `ISO` chip. List narrows to ISO-flagged skus when seed includes them; otherwise `Your stash is empty` is acceptable if seed lacks ISO rows — note in proof.
- **Photo import entry.** Run `$VERIFY drive click --role button --name "Import from photos"`. URL includes `/photo-import`. Stack heading is `Photo import` and body text includes `AI photo import`. Return with `$VERIFY drive goto --path /` then the Stash tab.
- **Proof.** `$VERIFY drive screenshot --path /tmp/lost-tales-verify/artifacts/mobile/stash-progress.png --full-page`.

## Gotchas

- Unsigned stash shows `Sign in to manage your stash` and a Sign in button — not a bug.
- FlashList on web uses `FlatList`; scrolling may require `goto` to a deep-linked collectible instead of long scroll during automation.
- Mutating stash changes seed state; run `$VERIFY seed` before the next feature if quantities shifted materially.
