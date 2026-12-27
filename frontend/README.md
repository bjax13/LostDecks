# ShardStash Frontend

This Vite-powered React application implements the ShardStash experience, including Firebase Authentication scaffolding for managing user sessions and protecting collection-oriented routes.

## Prerequisites

- Node.js 20.9+ (GitHub Actions and deploy workflows use Node 22)
- npm 9+
- A Firebase project with Email/Password and Google authentication providers configured. Production Google sign-in also needs `shardstash.web.app` (and `shardstash.firebaseapp.com`) on that project's Auth authorized domains; deploy scripts try to add them automatically.
- Production Hosting URL: https://shardstash.web.app (Firebase project id remains `storydeck-16`).
- Production deploys set `VITE_FIREBASE_AUTH_DOMAIN` to `shardstash.web.app` (see `scripts/productionAuthDomain.js`). Local emulator auth does not use that Google chooser domain.

## Setup

For local Firebase emulators + Vite from a fresh worktree, prefer the repo-root
helper (`npm run dev:local`) documented in the root `README.md` / `AGENTS.md`.
That path copies the full `frontend/.env.emulator.example` (SDK placeholders +
`VITE_USE_EMULATORS=true`), installs missing deps, and waits for emulators.
**Restart Vite** after any `.env` edit. Empty `VITE_FIREBASE_MEASUREMENT_ID`
blocks Auth the same as a missing config.

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and populate it with your Firebase project credentials:

   ```bash
   cp .env.example .env
   ```

   Required variables (see `src/lib/firebase.js`):
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_FIREBASE_MEASUREMENT_ID`

3. Start the development server:

   ```bash
   npm run dev
   ```

## Authentication Features

- Centralized `AuthProvider` context wraps the app and exposes helpers for login, registration, password reset, and social sign-in.
- Dedicated pages for login, registration, and password resets with graceful error handling.
- `AuthGuard` component and utility hooks (`useRequireAuth`, `useAuthGuard`) for protecting authenticated routes.
- Modal-based sign-in (`AuthModal`) for in-page CTAs (Home hero, Collectibles add, Getting Started) with email/password and social login shortcuts; primary nav uses the `/auth/login` link.
- **Preview as guest** starts a local, session-only preview of Collection, Matches, and Account. It does not create a Firebase user or write collection data.

## Protected Routes

The following routes require authentication and automatically redirect unauthenticated visitors to the `/auth/login` page, unless a guest preview is active:

- `/collections`
- `/matches`
- `/account`

Guest preview shows read-only empty states. Saving a collection, matching, and account changes still require a real sign-in.

Additional collection management, offers, and account customization features can be layered on top of these protected shells.
