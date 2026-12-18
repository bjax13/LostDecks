# Public trade list

A signed-in collector can publish a public trade list from the ISO/UFT preview. Anyone with the link can open `/t/<id>` and read that collector's ISO and UFT lines. A link that was never shared, or was revoked, shows that the list is no longer shared.

## Sub-features

- `trade-list-enable` turns on `Share a public trade list link (/t/…)` in the ISO/UFT preview and puts a `/t/<id>` link in the preview.
- `trade-list-public` shows `<display name>'s trade list` with `ISO (looking for)` and `UFT (up for trade)`.
- `trade-list-missing` shows `This list isn't shared anymore` for an unknown id.

## How to get to it (user POV)

- Signed in, open Collection, choose `Copy ISO/UFT post`, then check `Share a public trade list link (/t/…)`.
- Open the `/t/<id>` path from that preview on this dev server.
- Open `/t/<id>` directly when a share already exists.
- Open a `/t/` path that does not match a live share.

## Driving it with verify-lost-tales

Preconditions:

- ShardStash is healthy at `http://127.0.0.1:5173`.
- Seed data has not been overwritten since launch (or `$VERIFY seed` was just run).
- `doctor` reports `ok=true`.

- **Open the preview.** Sign in as Collector One and open Collection. Run `$VERIFY drive login --email collector.one@example.com --password replace-me-local-only` and `$VERIFY drive click --role link --name Collection --scope nav`. Run `$VERIFY drive click --role button --name "Copy ISO/UFT post"`. Heading `ISO/UFT post preview` is visible.
- **Enable the public link.** Check the share box. Run `$VERIFY drive click --role checkbox --name "Share a public trade list link (/t/…)"`. Wait until the preview text includes `/t/` and a share id. The preview host is `https://shardstash.web.app`. The UFT section `Story Dun` starts unchecked, so the preview can say `None available yet` even though Collector One has an extra dun.
- **Open the list.** Take the id from that preview URL and run `$VERIFY drive goto --path /t/<id>`. Wait until heading `Loading trade list…` is gone. Heading `Collector One's trade list` is visible, with `ISO (looking for)` and `UFT (up for trade)`. `Elsecaller #01` is under UFT. Capture `$VERIFY drive screenshot --path /tmp/lost-tales-verify/artifacts/trade-list/public.png --full-page` and `$VERIFY drive snapshot --path /tmp/lost-tales-verify/artifacts/trade-list/public.aria.txt`.
- **Unknown id.** Run `$VERIFY drive goto --path /t/not-a-real-share`. Heading `This list isn't shared anymore` is visible, with `Start your own collection on ShardStash`.

## Gotchas

- The preview link uses the production host. On this dev server, open only the `/t/<id>` path. Do not follow `https://shardstash.web.app/t/...`.
- Enabling the share is async. The first read of the preview can still show the getting-started link. Wait until the preview contains `/t/<id>` before opening the page.
- The public page first paints `Loading trade list…`. Wait for `Collector One's trade list` before treating the page as loaded or missing.
- On the Vite dev server the browser tab title stays `ShardStash`. Prove the list by the page heading, not the document title.
- UFT `Story Dun` starts unchecked in the preview, so the copied post can say `None available yet` while the public page lists dun extras such as `Elsecaller #01`. Check that box only when you mean to prove the preview text, not the public page.
- The share id is created per enable. Do not hard-code an id from an older run.
