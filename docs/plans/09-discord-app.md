# 09 — ShardStash Discord App MVP

Grounded in `bjax13/LostDecks` (`main`). One branch + one PR.

## Goal

Ship a Discord application integration: account linking, `/stash` commands (`link`, `share`, `iso`, `uft`), and the message context menu **Find matches in ShardStash**, backed by Firebase Functions v2 and the existing ISO/UFT + share snapshot logic.

## In scope (MVP)

- HTTP interactions endpoint `discordInteractions` (Ed25519 verification, PING/PONG, `minInstances: 0`)
- Firestore server collections: `discordLinkTokens/{token}`, `discordLinks/{discordUserId}`
- Callable link lifecycle: `completeDiscordLink`, `getDiscordLinkStatus`, `unlinkDiscordAccount`
- Web route `/discord/link` + Account unlink UI
- Catalog sync: `npm run sync:catalog` → `functions/data/`
- `functions/scripts/register-discord-commands.js`
- Parser for pins + Storydeck shorthand in trade messages (context menu)
- Unit tests (functions + frontend) and plan doc (this file)

## Out of scope (Phase 2)

- `/stash pin`, `/stash trade`, user context menu **Compare collections**
- Cloud Tasks / Pub/Sub (inline responses only)

## Manual steps for Bryan

1. **Discord Developer Portal**
   - Create an application (guild + user install; contexts: guild, bot DM, private channel).
   - Copy the **public key**, **application ID**, and create a bot token.
2. **Firebase / GCP**
   - Add Secret Manager secret `DISCORD_PUBLIC_KEY` (Discord public key hex).
   - Deploy functions (includes `discordInteractions`).
   - Set the Interactions Endpoint URL to the deployed `discordInteractions` HTTPS URL.
3. **Register commands** (after deploy, with catalogs synced):

   ```bash
   cd functions
   npm run sync:catalog
   DISCORD_APP_ID=... DISCORD_BOT_TOKEN=... npm run register:discord
   ```
4. Smoke: `/stash link` → confirm on `/discord/link` → `/stash share`, `/stash iso`, context menu on a trade post.

## Checks

- [ ] `npm run check`
- [ ] `npm run sync:catalog`
- [ ] `npm run test:scripts`
- [ ] `cd functions && npm test`
- [ ] `cd frontend && npm run typecheck && npm run test:coverage && npm run build`
- [ ] `npm run test:rules` (if rules unchanged, should still pass)

## Suggested PR title

Discord app MVP: `/stash` commands, linking, and trade-message matches
