# Mobile Public trade list

Read-only share view at `/t/[shareId]` (`mobile/app/t/[shareId].tsx`) loads Firestore `shares/{id}` and formats ISO/UFT lists (`formatPublicShareLists`).

## Sub-features

- `mobile-share-open` loads an existing share id.
- `mobile-share-iso-uft` renders ISO and UFT sections from encoded strings.
- `mobile-share-missing` shows missing/error states for unknown ids.
- `mobile-share-stale` shows stale timestamp copy when `isShareStale` triggers.

## How to get to it (user POV)

- Account → **Open in app** on an enabled public trade list.
- Open `/t/mobilescreens` directly on Expo Web (seeded by harness).

## Driving it with verify-lost-tales

Preconditions:

- Mobile launch completed the skill helper `scripts/seed-emulator-share.mjs`; share id `mobilescreens` exists. Do not use the product `mobile/scripts/seed-emulator-share.mjs` from this harness.

- **Deep link.** Run `$VERIFY drive goto --path /t/mobilescreens`. Body includes `Collector One's trade list`, headings `ISO (looking for)` and `UFT (up for trade)`, and collectible names from seed (`Elsecaller #02`, `Elsecaller #01 (×2)`, `Elsecaller #03`). `Last updated` is a formatted local timestamp on mobile.
- **Proof.** `$VERIFY drive screenshot --path /tmp/lost-tales-verify/artifacts/mobile/public-trade-list.png --full-page` and `$VERIFY drive snapshot --path /tmp/lost-tales-verify/artifacts/mobile/public-trade-list.aria.txt`.
- **Missing id.** Run `$VERIFY drive goto --path /t/does-not-exist-xyz`. Heading or body text `This list isn't shared anymore` is visible, with `Start on ShardStash`.

## Gotchas

- Share URLs in copy buttons use production host `shardstash.web.app` in text even on localhost — expected (`SITE_URL`).
- Revoking a share in Account then reloading `/t/{id}` should show missing; restore with re-enable or re-seed before other proofs.
