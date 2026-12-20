# Trade list

A signed-in collector can publish a public trade list from Collection. Anyone with the link can open `/t/<shareId>` and read that collector's ISO and UFT lines without an extra sign-in step.

## Sub-features

- `trade-list-publish` turns on a public link from the ISO/UFT post preview.
- `trade-list-public` shows that collector's ISO and UFT sections at `/t/<shareId>`.
- `trade-list-revoked` shows `This list isn't shared anymore` after the collector unchecks the public link.

## How to get to it (user POV)

- On Collection, choose `Copy ISO/UFT post`, then check `Share a public trade list link (/t/…)`.
- Open the `/t/<shareId>` path from that preview. The preview prints `https://shardstash.web.app/t/<shareId>`. On this harness the same id loads at `http://127.0.0.1:5173/t/<shareId>`.
- Uncheck `Share a public trade list link (/t/…)` to stop sharing. The old path then shows the revoked heading.

## Driving it with verify-lost-tales

Preconditions:

- ShardStash is healthy at `http://127.0.0.1:5173`.
- Seed data has not been overwritten since launch (or `$VERIFY seed` was just run).
- Signed in as `collector.one@example.com` / `replace-me-local-only`.
- `doctor` reports `ok=true`.

- **Open the preview.** On Collection, choose Copy ISO/UFT post. Run `$VERIFY drive click --role link --name Collection --scope nav` and `$VERIFY drive click --role button --name "Copy ISO/UFT post"`. The dialog `ISO/UFT post preview` is visible.
- **Publish.** Check the public link. Run `$VERIFY drive click --role checkbox --name "Share a public trade list link"`. The preview includes `shardstash.web.app/t/` and a share id. Run `$VERIFY drive expect --text "shardstash.web.app/t/"`. Read the id from that preview before closing.
- **Public page.** Open `/t/<shareId>` with the id from the preview. Run `$VERIFY drive goto --path /t/<shareId>`. Heading `Collector One's trade list` is visible, with `ISO (looking for)` and `UFT (up for trade)`. Seeded Collector One lists `Elsecaller #01` under UFT.
- **Revoke.** Return to Collection, open Copy ISO/UFT post again, and uncheck the same checkbox. Run `$VERIFY drive click --role link --name Collection --scope nav`, `$VERIFY drive click --role button --name "Copy ISO/UFT post"`, and `$VERIFY drive click --role checkbox --name "Share a public trade list link"`. Close with `$VERIFY drive click --role button --name Cancel`. Open the same `/t/<shareId>`. Heading `This list isn't shared anymore` is visible.
- **Proof.** Capture the public page before revoking. Run `$VERIFY drive screenshot --path /tmp/lost-tales-verify/artifacts/trade-list/public.png --full-page` and `$VERIFY drive snapshot --path /tmp/lost-tales-verify/artifacts/trade-list/public.aria.txt`. Artifacts show `Collector One's trade list`, the ISO and UFT headings, and `Elsecaller #01`.

## Gotchas

- The preview host is `shardstash.web.app`. Local proof uses only the `/t/<shareId>` path. Do not open the production host from this harness.
- The checkbox toggles. The publish click checks it; the revoke click unchecks it. Read the share id while the preview still contains `shardstash.web.app/t/`.
- The preview opens with UFT Story Dun unchecked, so the copied post can say `None available yet` under UFT while the public page still lists seeded extras such as `Elsecaller #01`. Judge the public page by its own ISO and UFT sections.
- A new check after a revoke creates a new id. Do not reuse an id that already shows `This list isn't shared anymore`.
