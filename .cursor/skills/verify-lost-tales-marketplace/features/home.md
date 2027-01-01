# Home

Home is the signed-out landing page: a trade-focused hero that sends collectors into Getting Started or sign-in, tiles for supported sets and for what you can do today, a snapshot that stays empty until sign-in, and a footer band that repeats Getting Started and catalog links.

## Sub-features

- `home-load` shows the primary nav with the ShardStash brand, the document title `ShardStash`, and the page heading `Find trades for your Brandon Sanderson cards and pins.`
- `home-nav` reaches Collectibles, Collection, Matches, Account, and Sign in from the primary nav.
- `home-hero-cta` opens Getting Started from `Find my trades` and the login page from `Already have a list? Sign in`.
- `home-supported` opens the catalog from the Story Deck Cards and Pins tiles.
- `home-today` opens Collection from `Track What You Own` and `See What's Missing`. Signed out, those links redirect to sign-in unless guest preview is active.
- `home-snapshot-signed-out` shows Collection Snapshot values as placeholders with Sign in hints.
- `home-footer-cta` opens Getting Started from the footer `Getting Started` link and the catalog from `Browse Items`.

## How to get to it (user POV)

- Open `http://127.0.0.1:5173/` directly.
- Choose the `Home` link in the primary navigation from any other route.
- Follow `Back to home` on Getting Started or `Back to Home` on the not-found page.

## Driving it with verify-lost-tales

Preconditions:

- ShardStash is healthy at `http://127.0.0.1:5173`.
- The browser session is signed out.
- `doctor` reports `ok=true`.

- **Direct load.** Open home. Run `$VERIFY drive goto --path /`. The heading `Find trades for your Brandon Sanderson cards and pins.` is visible, the primary nav shows the `ShardStash` brand, and the document title is `ShardStash`. The subhead `Track your Cosmere collection in minutes, flag your extras and wants, and get matched with collectors ready to swap.` is visible.
- **Primary nav.** Confirm nav targets. Run `$VERIFY drive expect --role navigation --name Primary` then `$VERIFY drive click --role link --name Collectibles --scope nav`. The heading `Collectibles` is visible. Return with `$VERIFY drive click --role link --name Home --scope nav`.
- **Hero getting started.** From home, choose the hero CTA. Run `$VERIFY drive click --role link --name "Find my trades"`. The heading `Build your collection without entering every card.` is visible.
- **Hero sign in.** Return home, then choose the quiet sign-in link. Run `$VERIFY drive goto --path /` and `$VERIFY drive click --role link --name "Already have a list? Sign in"`. The heading `Sign in to ShardStash` is visible.
- **Footer getting started.** Return home, then choose the footer Getting Started control. Run `$VERIFY drive goto --path /` and `$VERIFY drive click --role link --name "Getting Started"`. The heading `Build your collection without entering every card.` is visible.
- **Footer catalog.** Return home, then choose Browse Items. Run `$VERIFY drive goto --path /` and `$VERIFY drive click --role link --name "Browse Items"`. The heading `Collectibles` is visible.
- **Today tiles.** Exercise both feature tiles signed out. Run `$VERIFY drive goto --path /` and `$VERIFY drive click --role link --name "Track What You Own"`. The heading `Sign in to ShardStash` is visible. Return home with `$VERIFY drive goto --path /` and `$VERIFY drive click --role link --name "See What's Missing"`. The heading `Sign in to ShardStash` is visible again.
- **Supported collections.** Return home and choose Browse catalog. Run `$VERIFY drive goto --path /` and `$VERIFY drive click --role link --name "Browse catalog"`. The heading `Collectibles` is visible and the page still shows all categories.
- **Pin tile.** Return home and choose Browse pins. Run `$VERIFY drive goto --path /` and `$VERIFY drive click --role link --name "Browse pins"`. The Category filter is `Pins` (the catalog heading remains `Collectibles`). The Rarity filter is not shown.
- **Signed-out snapshot.** Return home. Run `$VERIFY drive goto --path /` and `$VERIFY drive expect --role heading --name "Collection Snapshot"`. Snapshot stats include the hint `Sign in` rather than owned counts.
- **Proof.** Capture home signed-out. Run `$VERIFY drive screenshot --path /tmp/lost-tales-verify/artifacts/home/signed-out.png --full-page` and `$VERIFY drive snapshot --path /tmp/lost-tales-verify/artifacts/home/signed-out.aria.txt`. Artifacts show the hero heading, `Find my trades`, Supported Collections, and primary nav Sign in.

## Gotchas

- The hero controls are `Find my trades` and, while signed out, `Already have a list? Sign in`. Getting Started also appears in the footer band `Start tracking your collection`. The chasm-friends picker lives at `/getting-started?pins=chasmfriends`; Home does not link to it.
- `Collection`, `Matches`, and `Account` in the nav are visible while signed out; following them redirects to `/auth/login` unless `Preview as guest` is active. That redirect is auth-gate behavior, not a broken home link.
- Home hero `Already have a list? Sign in` goes to `/auth/login`. Nav `Sign in` does the same. Collectibles add and Getting Started save still open the auth modal.
- Collection Snapshot loading skeletons disappear; wait for the `Collection Snapshot` heading and the `Sign in` hints, not a fixed sleep.
- The pin tile label is `Pins`. ChasmFriends is not the name of the Pins tile.
- Signed in, the hero shows `Welcome back` (plus the display name when present) and hides `Already have a list? Sign in`.
- `Submit feedback` (the floating button) stays hidden unless a PostHog survey id is configured and that survey is still active. The footer `Feedback` button is a separate control and is not that survey.
