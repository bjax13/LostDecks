# Mobile AI photo import

`/photo-import` (`mobile/app/photo-import.tsx`) uses `expo-image-picker` and `analyzeCollectionPhotos` callable (same payload as web). Stash links **Import from photos**.

## Sub-features

- `mobile-photo-gate` requires Firebase config and sign-in.
- `mobile-photo-ui` shows Take photo / Choose from library actions and explainer copy.
- `mobile-photo-review` lists detected SKUs with adjustable quantities before apply.
- `mobile-photo-vision` calls Cloud Function (needs `GEMINI_API_KEY` in Functions env — often fails on bare emulators).

## How to get to it (user POV)

- Stash → **Import from photos**.
- Open `/photo-import`.

## Driving it with verify-lost-tales

Preconditions:

- Signed in; mobile launch injected Firebase env.

- **Shell.** Run `$VERIFY drive goto --path /photo-import`. Stack heading `Photo import` is visible, body text includes `AI photo import`, and buttons `Take photo` / `Choose from library` are visible.
- **Vision skip.** Do not require a successful Gemini response on Linux CI. If `Choose from library` cannot attach files in headless Playwright, record **verified-unreachable** for end-to-end vision and still capture the idle shell screenshot.
- **Proof.** `$VERIFY drive screenshot --path /tmp/lost-tales-verify/artifacts/mobile/photo-import-shell.png --full-page`.

## Gotchas

- **verified-unreachable:** `Take photo` needs camera hardware or iOS Simulator with `npx expo run:ios` — not Expo Web on Linux.
- **verified-unreachable:** File picker wiring in headless Chromium may not expose OS dialogs; optional maintainer script: `node .cursor/skills/verify-lost-tales-marketplace/scripts/capture-mobile-signed-in.mjs` after manual asset staging.
- Emulator callable without `GEMINI_API_KEY` returns errors — UI should show `ErrorBanner`, not a silent hang.
- Expo Web can show a red toast `useFeatureFlagEnabled was called without…`. That toast can intercept tab clicks; use `$VERIFY drive goto --path /matches` (or another path) instead of fighting the overlay.
