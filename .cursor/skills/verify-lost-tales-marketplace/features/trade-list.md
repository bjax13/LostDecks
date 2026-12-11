# Public trade list

A collector can publish a read-only ISO/UFT page from the collection post preview. Anyone with the link can open it while signed out. Turning the share off replaces that page with an unavailable message.

## Sub-features

- `trade-list-enable` turns on a public `/t/<id>` link from the ISO/UFT post preview.
- `trade-list-public` shows that collector's ISO and UFT sections to a signed-out visitor.
- `trade-list-revoke` replaces the page with `This list isn't shared anymore` after the share is turned off.

## How to get to it (user POV)

- On Collection, choose `Copy ISO/UFT post`, then check `Share a public trade list link (/t/…)`. The preview footer contains `https://shardstash.web.app/t/<id>`.
- Open `/t/<id>` directly, signed in or signed out.
- Uncheck that same box to stop sharing, then open the same `/t/<id>`.

## Driving it with verify-lost-tales

Preconditions:

- ShardStash is healthy at `http://127.0.0.1:5173`.
- Seed user `collector.one@example.com` / `replace-me-local-only` is signed in on Collection.
- `doctor` reports `ok=true`.

- **Enable.** Open the post preview and turn on the public link. Run `$VERIFY drive click --role button --name "Copy ISO/UFT post"` then `$VERIFY drive click --role checkbox --name "Share a public trade list link (/t/…)"`. Heading `ISO/UFT post preview` is visible and the preview text includes `https://shardstash.web.app/t/`. Read the id from that URL. The Discord preview's UFT section can read `None available yet`.
- **Public page.** Open that id on the local app. Run `$VERIFY drive goto --path /t/<id>`. Heading `Collector One's trade list` is visible, with `ISO (looking for)` and `UFT (up for trade)`. UFT includes `Elsecaller #01`. A `Last updated` line is visible. Sign out and open the same path; the same heading remains.
- **Revoke.** Sign in, return to Collection, open `Copy ISO/UFT post`, and uncheck `Share a public trade list link (/t/…)`. Run `$VERIFY drive goto --path /t/<id>`. Heading `This list isn't shared anymore` is visible.
- **Proof.** Capture the public page before revoke. Run `$VERIFY drive screenshot --path /tmp/lost-tales-verify/artifacts/trade-list/collector-one.png --full-page` and `$VERIFY drive snapshot --path /tmp/lost-tales-verify/artifacts/trade-list/collector-one.aria.txt`. Artifacts show `Collector One's trade list`, both section headings, and `Elsecaller #01` under UFT.

## Gotchas

- The preview URL host is `https://shardstash.web.app`. Drive `/t/<id>` on `http://127.0.0.1:5173`. Do not open the production host.
- The id changes each time sharing is enabled. Do not reuse an id from an earlier run.
- The Discord preview leaves out Story Dun UFT by default, so it can say `None available yet` while the public page lists `Elsecaller #01` for Collector One.
- Close the preview with `Cancel` if you still need the collection page. `Copy to clipboard` can dismiss the dialog.
