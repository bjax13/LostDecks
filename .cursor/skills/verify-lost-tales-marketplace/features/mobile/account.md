# Mobile Account

Account tab (`mobile/app/(tabs)/account.tsx`) covers session, display name, match preferences (`AccountTradePreferences`), public trade list (`PublicSharePanel`), Getting started link, and feedback (`FeedbackModal`).

## Sub-features

- `mobile-account-session` shows email, display name editor, sign out.
- `mobile-account-preferences` edits match lanes, keep quantities, location, contact handles, matching opt-out.
- `mobile-account-public-share` enables, refreshes, revokes, and copies public trade list links.
- `mobile-account-feedback` opens the feedback modal (email + Discord contacts).

## How to get to it (user POV)

- Tap **Account** in the tab bar.
- From signed-out Account, **Getting started (pin picks)** opens `/getting-started`.

## Driving it with verify-lost-tales

Preconditions:

- Signed in as `collector.one@example.com`; mobile launch ran `seed-emulator-share.mjs` (public share id `mobilescreens`).

- **Session card.** Run `$VERIFY drive goto --path /` then `$VERIFY drive click --role tab --name Account --scope tab`. Headings `Account` and in-body `ShardStash` are visible; display name field placeholder `Display name`. Email `collector.one@example.com` appears in Session and again under contact sharing.
- **Display name.** Run `$VERIFY drive fill --placeholder "Display name" --value "Collector One Verified"`, `$VERIFY drive click --role button --name "Save display name"`. Name persists after tab switch away and back.
- **Public trade list.** Section label `Public trade list` shows URL containing `/t/mobilescreens`; run `$VERIFY drive click --role button --name "Copy link"` and expect status text `Link copied` or clipboard success without error banner.
- **Open in app.** Run `$VERIFY drive click --role button --name "Open in app"`. Path `/t/mobilescreens` loads public lists (see public-trade-list feature).
- **Feedback.** Run `$VERIFY drive click --role tab --name Account --scope tab`, `$VERIFY drive click --role button --name "Send feedback"`. Dialog copy includes `Send site feedback` plus email and Discord contacts; dismiss with `Close`.
- **Proof.** `$VERIFY drive screenshot --path /tmp/lost-tales-verify/artifacts/mobile/account-share.png --full-page`.

## Gotchas

- Without `EXPO_PUBLIC_FIREBASE_*`, Account explains browse-only mode — launch injects placeholders so this should not appear in harness runs.
- Preference saves hit Firestore; conflicting parallel edits can show `ErrorBanner`.
- **verified-unreachable:** clipboard on some web builds may not expose OS clipboard — `Copy link` still sets in-app status text.
