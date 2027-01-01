# Sign in

Sign in lets a collector create a session with email and password, register a new account, reset a password, or use the in-page auth modal, then reach auth-gated pages.

## Sub-features

- `auth-login-page` signs in from `/auth/login` and shows a signed-in nav.
- `auth-login-redirect` sends Collection, Matches, and Account visitors to login, then back after success.
- `auth-guest-preview` starts a local guest preview from nav or the login page so those pages can be viewed without an account.
- `auth-modal` opens from Collectibles add and Getting Started save CTAs and closes on success without leaving the current page.
- `auth-register` creates an account from `/auth/register` and lands on Home.
- `auth-forgot` submits the reset form on `/auth/forgot`.
- `auth-logout` returns the primary nav to Sign in.

## How to get to it (user POV)

- Choose `Sign in` in the primary navigation (goes to `/auth/login`).
- Choose `Preview as guest` in the primary navigation or on `/auth/login`.
- Choose `Already have a list? Sign in` on the Home hero (signed out; goes to `/auth/login`).
- Follow Collection, Matches, or Account while signed out (redirect to `/auth/login`). During guest preview those pages open with empty read-only states.
- Choose `Need an account? Sign up` on the login page.
- Choose `Forgot password?` on the login page.
- Open `/auth/login`, `/auth/register`, or `/auth/forgot` directly.

## Driving it with verify-lost-tales

Preconditions:

- ShardStash is healthy at `http://127.0.0.1:5173`.
- The browser session is signed out.
- Seed user `collector.one@example.com` / `replace-me-local-only` exists.
- `doctor` reports `ok=true`.

- **Login page.** Open sign in. Run `$VERIFY drive click --role link --name "Sign in" --scope nav`. The heading `Sign in to ShardStash` is visible with Email and Password fields.
- **Successful login.** Submit the seeded collector. Run `$VERIFY drive login --email collector.one@example.com --password replace-me-local-only`. Primary nav shows `Hi, Collector One` and a `Sign out` button. Default landing is `/` with heading `Find trades for your Brandon Sanderson cards and pins.` If local pending picks exist from a signed-out add or Getting Started save, login can land on `/collectibles`, `/collections`, or `/matches?welcome=1` instead.
- **Logout.** Sign out. Run `$VERIFY drive logout`. Primary nav shows `Sign in` again.
- **Gated redirect.** Choose Collection while signed out. Run `$VERIFY drive click --role link --name Collection --scope nav`. The login heading is visible (not Collection). After `$VERIFY drive login --email collector.one@example.com --password replace-me-local-only`, heading `Your Collection` appears. Pass `--exact`; `Bulk update your collection` also matches a substring heading search.
- **Guest preview.** Sign out, then start a preview. Run `$VERIFY drive logout`, `$VERIFY drive click --role button --name "Preview as guest" --scope nav`. Nav shows `Hi, Guest` and `End preview`. Open Collection, Matches, and Account. Headings `Your Collection`, `Matches`, and `Account Settings` are visible, with the guest banner. Pass `--exact` on `Your Collection` and `Matches`; guest Matches also shows heading `No reciprocal matches yet`. End with `$VERIFY drive click --role button --name "End preview" --scope nav`.
- **Auth modal (Collectibles add).** Sign out, open Collectibles, then add a card. Run `$VERIFY drive logout`, `$VERIFY drive goto --path /collectibles`, `$VERIFY drive click --role button --name "Add Dun" --nth 0`. Heading `Create Account` is visible (modal, not the login page h1). Close with `$VERIFY drive click --role button --name ×`.
- **Register page.** Open sign up. Run `$VERIFY drive goto --path /auth/register`. The heading `Create your ShardStash account` is visible with Display Name, Email, and Password.
- **Forgot password.** Open reset. Run `$VERIFY drive goto --path /auth/forgot`. The heading `Reset your password` is visible. Fill `$VERIFY drive fill --label Email --value collector.one@example.com` and `$VERIFY drive click --role button --name "Send reset email"`. The page shows `Check your inbox for a password reset link.` (emulator does not deliver mail; the in-app confirmation is the proof).
- **Proof.** Capture the signed-in home landing after login. Run `$VERIFY drive login --email collector.one@example.com --password replace-me-local-only`, `$VERIFY drive goto --path /` if pending picks redirected away, `$VERIFY drive screenshot --path /tmp/lost-tales-verify/artifacts/auth/signed-in-home.png --full-page`, and `$VERIFY drive snapshot --path /tmp/lost-tales-verify/artifacts/auth/signed-in-home.aria.txt`. Artifacts show `Hi, Collector One`, `Sign out`, and `Find trades for your Brandon Sanderson cards and pins.`

## Gotchas

- `$VERIFY drive login` fills `/auth/login` and presses `Sign In`. It is the same user path as the labeled steps, not an Auth REST shortcut.
- Login `Sign In` and modal headings are different. After a gated redirect the page heading includes `ShardStash`. Collectibles add and Getting Started save open the modal in register mode, so the modal heading is `Create Account`, not `Sign In`.
- `$VERIFY drive login` waits for nav `Sign out`. It does not assert the landing path. After a signed-out catalog add, expect `/collectibles` until pending picks are applied.
- Google is visible as `Google` under `Or continue with`. Skip it on emulators; the popup is not the email/password path.
- Registering a new random email mutates emulator Auth. Prefer the seeded user unless proving `auth-register`. If you register, use a unique address and `$VERIFY seed` afterward.
- Nav shows `Checking session…` briefly on load. Wait for `Sign in` or `Sign out` before clicking auth controls.
