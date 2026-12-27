# Public trade list

Public trade list is the signed-out read-only page at `/t/:shareId`. A signed-in collector enables the link from Collection `Copy ISO/UFT post` (`Share a public trade list link (/t/…)`). The page lists ISO and UFT by collectible name.

## Sub-features

- `share-enable` turns on a public `/t/…` link from the Collection ISO/UFT post preview.
- `share-open` loads an existing share and shows the collector name, ISO, and UFT.
- `share-missing` shows `This list isn't shared anymore` for an unknown or revoked id, with `Start your own collection on ShardStash`.
- `share-updated` shows a `Last updated` line when the share has a timestamp.

## How to get to it (user POV)

- Open `/t/<shareId>` directly.
- Sign in, open Collection, choose `Copy ISO/UFT post`, check `Share a public trade list link (/t/…)`, then open the `/t/<id>` path from the preview URL.

## Driving it with verify-lost-tales

Preconditions:

- ShardStash is healthy at `http://127.0.0.1:5173`.
- Seed user `collector.one@example.com` / `replace-me-local-only` exists.
- `doctor` reports `ok=true`.
- Web launch does not pre-seed `shares/mobilescreens`. Enable a share through the Collection UI, or run mobile launch / `scripts/seed-emulator-share.mjs` first if you only need the read-only page.

- **Enable share.** Sign in and open Collection. Run `$VERIFY drive login --email collector.one@example.com --password replace-me-local-only`, `$VERIFY drive click --role link --name Collection --scope nav`, and `$VERIFY drive click --role button --name "Copy ISO/UFT post"`. Dialog `ISO/UFT post preview` is visible. Run `$VERIFY drive click --role checkbox --name "Share a public trade list link (/t/…)"`. Wait until the preview text includes `/t/` and a share id. The preview host is `https://shardstash.web.app`. The UFT section `Story Dun` starts unchecked, so the preview can say `None available yet` even though Collector One has an extra dun.
- **Open list.** Copy the share id from that preview (or from an ARIA snapshot) and open only the local path. Run `$VERIFY drive goto --path /t/<id>`. Wait until heading `Loading trade list…` is gone. Heading `Collector One's trade list` is visible, with regions `ISO (looking for)` and `UFT (up for trade)`. List lines use collectible names such as `Elsecaller #01`, not raw SKU ids.
- **Missing id.** Run `$VERIFY drive goto --path /t/not-a-real-share`. Heading `This list isn't shared anymore` is visible, with `Start your own collection on ShardStash`.
- **Proof.** Capture the ready list. Run `$VERIFY drive screenshot --path /tmp/lost-tales-verify/artifacts/public-trade-list/ready.png --full-page` and `$VERIFY drive snapshot --path /tmp/lost-tales-verify/artifacts/public-trade-list/ready.aria.txt`.

## Gotchas

- Preview URLs use the production host `shardstash.web.app`. Open only the `/t/<id>` path on `http://127.0.0.1:5173`. Do not follow the full production URL.
- Enabling the share is async. The first read of the preview can still show the getting-started link. Wait until the preview contains `/t/<id>` before opening the page.
- The public page first paints `Loading trade list…`. Wait for `Collector One's trade list` before treating the page as loaded or missing.
- On the Vite dev server the browser tab title stays `ShardStash`. Prove the list by the page heading, not the document title.
- Checking the share box writes Firestore. `$VERIFY seed` does not delete share docs; a later missing-id proof should use a fresh unknown id.
- Default ISO/UFT preview exclusions can hide Story Dun rows in the Discord preview (`None available yet`) while the public page still lists those cards. UFT `Story Dun` starts unchecked in the preview, so the copied post can say `None available yet` while the public page lists dun extras such as `Elsecaller #01`. Check that box only when you mean to prove the preview text, not the public page.
- The share id is created per enable. Do not hard-code an id from an older run.
- `Last updated` currently renders a raw ISO timestamp on the web page. `PublicTradeList` passes an `Intl.DateTimeFormat` into `formatShareUpdatedAt`, which only formats when the second argument is a function. Record that product copy; do not treat a formatted local time as the live proof until the page changes.
