# Mobile Collectible detail

Detail screen (`mobile/app/collectible/[id].tsx`) shows hero art, per-finish quantity steppers, and ISO/UFT toggles with optimistic updates and an error rollback banner (`ErrorBanner`, `useCollectionActions`).

## Sub-features

- `mobile-detail-open` loads a collectible by id from Browse or deep link.
- `mobile-detail-qty` increments and decrements owned quantity when signed in.
- `mobile-detail-iso-uft` toggles ISO and UFT flags per SKU.
- `mobile-detail-rollback` surfaces a dismissible error banner when a mutation fails.

## How to get to it (user POV)

- From Browse, tap any collectible row.
- Open `/collectible/<id>` while the app is running (Expo Web).

## Driving it with verify-lost-tales

Preconditions:

- Mobile stack healthy; signed in as `collector.one@example.com`.

- **Open.** From Browse, run `$VERIFY drive click --role button --name "Open Elsecaller #01"`. The stack heading is `Collectible`, body text includes `Elsecaller #01`, and a finish row shows `DUN` or `FOIL` labels.
- **Increment qty.** Run `$VERIFY drive click --role button --name "Increase quantity" --nth 0`. Owned count in the first finish stepper increases; returning to Browse shows a higher `Owned ×N` on that row.
- **ISO toggle.** Run `$VERIFY drive click --role button --name ISO --nth 0`. ISO button uses primary styling when active; Stash trade filter `ISO` can list the sku after navigation.
- **Proof.** Run `$VERIFY drive screenshot --path /tmp/lost-tales-verify/artifacts/mobile/detail-qty.png --full-page` and `$VERIFY drive snapshot --path /tmp/lost-tales-verify/artifacts/mobile/detail-qty.aria.txt`.

## Gotchas

- Stepper buttons use accessibility labels `Increase quantity` / `Decrease quantity`, not `+` / `−` glyphs alone.
- Signed-out steppers are disabled; sign in before qty/flag proofs.
- Simulating rollback needs a failing network or rejected write; optional on emulators — document skip if no failure can be triggered without breaking seed data.
