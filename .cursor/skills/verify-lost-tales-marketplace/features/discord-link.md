# Discord link

Discord link is the web page that finishes `/stash link` from the ShardStash Discord bot. Account Settings also shows whether the signed-in collector is already linked.

## Sub-features

- `discord-missing-token` shows heading `Discord link` and asks the collector to run `/stash link` when `/discord/link` has no token.
- `discord-invalid-token` accepts a token, opens `Link Discord to ShardStash`, and reports an invalid or expired token without linking.
- `discord-account-status` shows Account region `Discord app` with `Not linked.` for a seed user who has not linked.
- `discord-complete` confirms a live Discord token. That path needs a real `/stash link` token from Discord.

## How to get to it (user POV)

- Open `/discord/link` directly.
- Follow the URL from Discord after running `/stash link` (includes a `token` query param that the page stores, then strips from the address bar).
- Choose `Account` in the primary navigation and read the `Discord app` section.
- From the missing-token page, choose `Account settings`.

## Driving it with verify-lost-tales

Preconditions:

- ShardStash is healthy at `http://127.0.0.1:5173`.
- Seed user `collector.one@example.com` / `replace-me-local-only` exists.
- `doctor` reports `ok=true`.

- **Missing token.** Open the link page with no token. Run `$VERIFY drive goto --path /discord/link`. Heading `Discord link` is visible, with `Missing link token` and `Account settings`.
- **Account status.** Sign in and open Account. Run `$VERIFY drive login --email collector.one@example.com --password replace-me-local-only` and `$VERIFY drive click --role link --name Account --scope nav`. Heading `Discord app` is visible and the page shows `Not linked.`
- **Invalid token.** While signed in, open a fake token. Run `$VERIFY drive goto --path "/discord/link?token=not-a-real-token"`. The address bar becomes `/discord/link`. Heading `Link Discord to ShardStash` is visible and the page shows `Invalid link token. [400]`. `Confirm link` stays disabled.
- **Proof.** Capture the missing-token page. Run `$VERIFY drive goto --path /discord/link`, `$VERIFY drive screenshot --path /tmp/lost-tales-verify/artifacts/discord-link/missing-token.png --full-page`, and `$VERIFY drive snapshot --path /tmp/lost-tales-verify/artifacts/discord-link/missing-token.aria.txt`.

## Gotchas

- Completing `discord-complete` is **verified-unreachable** on emulators without a real Discord `/stash link` token. Do not invent a token or call `completeDiscordLink` from the harness.
- A signed-out visit that still has a stored token redirects to `/auth/login?redirect=/discord/link`.
- The missing-token page is reachable while signed in or signed out. The confirm page uses `AuthGuard`.
- Account `Unlink Discord` stays disabled while the seed user is not linked.
