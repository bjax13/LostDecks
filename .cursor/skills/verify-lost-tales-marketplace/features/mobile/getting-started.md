# Mobile Getting started

`/getting-started` (`mobile/app/getting-started.tsx`) lets new collectors pick ChasmFriends pin quantities, saves `pendingPinPicks` to device storage (`savePendingPicks`), and routes to sign-in or Stash when a session exists.

## Sub-features

- `mobile-gs-open` shows welcome copy and pin quantity steppers.
- `mobile-gs-save-local` persists picks locally for up to seven days.
- `mobile-gs-sign-in-cta` navigates to login when unsigned after save.
- `mobile-gs-merge` applies pending picks after sign-in (`PendingPicksApplier` in root layout).

## How to get to it (user POV)

- Signed-out Account → **Getting started (pin picks)**.
- Open `/getting-started` directly.

## Driving it with verify-lost-tales

Preconditions:

- Signed out; mobile stack healthy.

- **Open.** Run `$VERIFY drive goto --path /getting-started`. Heading includes `Welcome to ShardStash` and at least one pin row with steppers.
- **Increment a pin.** Run `$VERIFY drive click --role button --name "Increase quantity" --nth 0`. Quantity increases on the first pin row.
- **Save.** Run `$VERIFY drive click --role button --name "Save my picks"`. Status `Saved on this device.` appears; unsigned flow may route toward `/auth/login`.
- **Proof.** `$VERIFY drive screenshot --path /tmp/lost-tales-verify/artifacts/mobile/getting-started.png --full-page`.

## Gotchas

- Full merge proof needs sign-in after save and then Stash inspection — pair with stash feature; run `$VERIFY seed` if pending picks pollute later tests.
- Pin catalog is static JSON (`mobile/src/storyData/pins-catalog.json`).
