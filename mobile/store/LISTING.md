# ShardStash mobile — App Store & Google Play listing pack

Copy-paste metadata for **ShardStash** (Expo app in `mobile/`). Grounded in the web privacy policy (`frontend/src/pages/Legal/PrivacyPolicy.jsx`), support contacts (`shardstashinfo@gmail.com`), and mobile behavior in `mobile/README.md`.

**Live site:** https://shardstash.web.app  
**Operator:** Bryan Jackson  
**Bundle IDs:** `app.shardstash.mobile` (iOS); Android package `app_shardstash_mobile` (from `mobile/app.config.ts`)

---

## App Store Connect & Google Play metadata

### App Name (both stores)

**ShardStash**

### iOS Subtitle (≤30 characters)

**Track & trade your stash** (28 chars)

### Google Play Short Description (≤80 characters)

**Browse Story Deck collectibles, sync your stash, and find trade matches.** (72 chars)

### Full Description (both stores — adjust line breaks per console)

ShardStash is the mobile companion to shardstash.web.app for Story Deck collectors. Browse the full collectible catalog offline, then sign in to sync your stash with the same Firebase account you use on the web.

**Browse** — Search and filter by category, story, rarity, and trade status. Sort the catalog without creating an account.

**Stash** — Track quantities, ISO (in search of), and UFT (up for trade). See collection progress for stories, heralds, and pins.

**Matches** — When you opt in under Account, find other collectors with complementary ISO/UFT lists. Filter by location; refresh respects the same cooldown rules as the web app.

**Account** — Edit match preferences (lanes, keep counts, contact sharing), optional country/region for match filtering (never shown to other users), and public trade list share links. Update your display name; reset password via email.

**AI photo import** — From Stash, add up to six photos; the app sends resized JPEGs to the `analyzeCollectionPhotos` Cloud Function (Google Gemini vision) to suggest SKUs before you apply them to your collection.

**Getting started** — Save pin picks locally, then merge them into your stash when you sign in.

**Feedback** — Email shardstashinfo@gmail.com or reach the team on Discord (same contacts as the web footer). The mobile app does not include PostHog in-app surveys (those remain web-only).

Sign-in uses Firebase Authentication (email and password). Passwords are handled by Firebase; we never see your password.

### iOS Keywords (≤100 characters)

**story deck,collectibles,trading,cards,stash,iso,uft,shardstash,sanderson** (75 chars)

### Category suggestions

| Store           | Primary           | Secondary (optional) |
| --------------- | ----------------- | -------------------- |
| **Apple**       | Reference         | Entertainment        |
| **Google Play** | Books & Reference | Entertainment        |

### URLs

| Field                        | Value                                                                           |
| ---------------------------- | ------------------------------------------------------------------------------- |
| **Support URL**              | https://shardstash.web.app                                                      |
| **Privacy Policy URL**       | https://shardstash.web.app/privacy (`/privacy` route in `frontend/src/App.jsx`) |
| **Marketing URL** (optional) | https://shardstash.web.app                                                      |

### v1.0 Release Notes

- Initial App Store / Play release: browse the Story Deck catalog, sign in with your ShardStash account, sync stash and trade flags with shardstash.web.app, run Matches, manage match preferences and public trade lists, AI photo import, and getting-started pin picks.

---

## Apple App Privacy & Google Play Data Safety

Answer consistently on both platforms unless noted. **Tracking:** No — the mobile app does not integrate PostHog or other cross-app tracking SDKs (see `mobile/app/(tabs)/account.tsx`).

### Data types collected (when signed in and Firebase is configured)

| Data type                    | Examples in app                                                                                                                          | Linked to user?                | Purpose                                                                                                                                         | Shared with other users?                                                                                     |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| **Email address**            | Account email from Firebase Auth; optional separate **trading email** in match preferences                                               | Yes                            | Account, authentication, match contact (if you choose trading email)                                                                            | Trading/contact email or account email only as configured in Match preferences                               |
| **User ID**                  | Firebase Authentication UID                                                                                                              | Yes                            | Account, Firestore documents, Cloud Functions                                                                                                   | No (UID not shown to other users)                                                                            |
| **Name**                     | Display name (optional at registration); Google profile name applies on web Google sign-in only — **mobile uses email/password sign-in** | Yes                            | Profile, shown to matched collectors as display name                                                                                            | Display name visible to matched collectors per privacy policy                                                |
| **Other user contact info**  | Optional Discord handle and Discord server/channel name                                                                                  | Yes                            | Match contact if you choose Discord sharing                                                                                                     | Visible to matched collectors when you select Discord contact                                                |
| **User-generated content**   | Collection quantities, ISO/UFT flags, optional public trade list encoding                                                                | Yes                            | Core product                                                                                                                                    | Matched collectors see trade-relevant stash info; public share links expose encoded ISO/UFT lists you enable |
| **Approximate location**     | Optional **country** and **state/province** for Matches filtering only                                                                   | Yes                            | Match filtering                                                                                                                                 | **Not** shown to other users (per privacy policy)                                                            |
| **Photos**                   | Up to six images you choose for **AI photo import**                                                                                      | Yes (request is authenticated) | Sent to `analyzeCollectionPhotos` Cloud Function for SKU detection via Gemini; not stored as a separate photo gallery in Firestore by this flow | No                                                                                                           |
| **Other diagnostic / usage** | Firebase/Google processor logs as described in privacy policy                                                                            | Yes                            | Security and operation of Auth, Firestore, Functions                                                                                            | No                                                                                                           |

**Not collected by the mobile app:** PostHog analytics, ad identifiers, or in-app purchase/financial data. **Feedback** opens your email client or Discord; the app does not upload feedback text to Firestore.

**Passwords:** Handled only by Firebase Authentication (not collected by the app operator).

### Third-party processors (disclose in privacy questionnaire)

- **Google Firebase** — Authentication, Firestore, Cloud Functions (same backend as shardstash.web.app).
- **Google Gemini** (via Cloud Function) — processes AI photo import images transiently for vision extraction (`functions/aiPhotoImport.js`).

### Account deletion

- **In-app (mobile v1.0):** No dedicated “Delete account” button on mobile.
- **Supported path:** Sign in on https://shardstash.web.app → **Account** → **Danger zone** → delete account (callable `deleteMyAccount` removes Firestore collection entries, preferences, share tombstones, and the Firebase Auth user). Mobile **Account → Privacy & terms** opens the web privacy policy.
- **Support:** shardstashinfo@gmail.com for deletion help or data questions.

---

## App Store Review Notes

Paste into **App Review Information → Notes**:

```
ShardStash is a companion to our existing web app at https://shardstash.web.app.

Guest / no-login path (required for review):
• Open the app with production Firebase config (EXPO_PUBLIC_FIREBASE_*).
• The default tab is Browse: search and filter the full collectible catalog without signing in.
• No account is required to explore catalog screens.

Signed-in path (for stash, matches, photo import):
• Tap Sign in on the Account tab (or “sign in to track your stash” on Browse).
• Use email + password (Firebase Auth). Registration accepts optional display name.

Demo credentials (production Firebase — provide active test account in “Sign-in required” field):
• Email: [YOUR_REVIEW_ACCOUNT_EMAIL]
• Password: [YOUR_REVIEW_ACCOUNT_PASSWORD]
Suggested: seed-style account with a small collection and “Include me in Matches” enabled under Account so Matches tab returns results. (Local emulator seeds use collector.one@example.com in functions/seed.local.example.json — not valid for production review unless you create that user in prod.)

AI photo import: Account must be signed in; uses camera/photo library permission only on the Import from photos flow (Stash tab).

Privacy policy: https://shardstash.web.app/privacy
Support: shardstashinfo@gmail.com
```

**Before submit:** Replace bracketed demo credentials with a live review account you control in production Firebase.
