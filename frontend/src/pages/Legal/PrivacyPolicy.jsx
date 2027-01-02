import { Link } from "react-router-dom";
import { SITE_NAME } from "../../brand.js";
import {
  SITE_FEEDBACK_CONTACTS,
  SITE_FEEDBACK_EMAIL,
  SITE_FEEDBACK_MAILTO,
  SITE_FEEDBACK_PLACES,
} from "../../siteFeedback.js";
import "./Legal.css";

/* TEMPLATE – Bryan must review before launch */
export default function PrivacyPolicy() {
  return (
    <main className="legal-page">
      <h1>Privacy Policy</h1>
      <p className="legal-page__updated">Last updated: January 2, 2027</p>
      <div className="legal-page__body">
        <p>
          This template describes how {SITE_NAME} (operated by Bryan Jackson) handles information
          when you use the site at shardstash.web.app. It is not legal advice. Contact us at{" "}
          <a href={SITE_FEEDBACK_MAILTO}>{SITE_FEEDBACK_EMAIL}</a>, or ping{" "}
          {SITE_FEEDBACK_CONTACTS[0]} or {SITE_FEEDBACK_CONTACTS[1]} in the{" "}
          {SITE_FEEDBACK_PLACES[0]} or {SITE_FEEDBACK_PLACES[1]} Discord.
        </p>

        <h2>What we collect</h2>
        <ul>
          <li>
            Account email and display name (and Google profile name if you use Google sign-in).
          </li>
          <li>Passwords are handled by Firebase Authentication; we never see your password.</li>
          <li>Collection quantities and notes you save.</li>
          <li>
            Match preferences: trading email, Discord handle/channel, lanes, keep counts, and
            whether you opt out of matching.
          </li>
          <li>
            We store an optional country and state or province, used only to filter Matches, and
            never shown to other users.
          </li>
        </ul>

        <h2>Sharing with other users</h2>
        <p>
          When your collection matches another collector, they can see your display name and the
          contact method you chose in Account. New accounts share no email or Discord details until
          you choose a contact method. You can share your account email, a trading email, or a
          Discord handle, or opt out of matching entirely under Account → Match preferences.
        </p>

        <h2>Processors</h2>
        <ul>
          <li>
            Google Firebase (Authentication, Firestore, Cloud Functions, Hosting at
            shardstash.web.app). Google reCAPTCHA / App Check may apply when that feature is
            enabled.
          </li>
          <li>
            PostHog (US cloud by default): page views, product events, and surveys. When signed in,
            we identify you by your Firebase uid only and no longer send your email or display name
            to PostHog. If you signed in before late November 2026, your PostHog profile may still
            contain them; contact us to have them removed. Automatic click and page-view tracking
            can still record link text, link addresses, and page titles on pages you visit, and
            those can include names or email addresses (for example another collector's email link
            on Matches or a shared trade list title). Session data may be collected if enabled in
            PostHog. Deleting your {SITE_NAME} account does not automatically delete your PostHog
            person profile; contact us if you want that removed as well.
          </li>
        </ul>

        <h2>Cookies and local storage</h2>
        <p>
          We use Firebase Auth persistence in the browser (`browserLocalPersistence`), PostHog
          cookies/localStorage for analytics, and may store temporary onboarding picks in
          localStorage for growth flows. We do not sell your data and we do not run ads.
        </p>

        <h2>Retention and deletion</h2>
        <p>
          You can delete your account any time under Account → Danger zone. That removes your
          Firestore collection entries and preferences and deletes your Firebase Auth user. Backups
          (when enabled) may retain copies for up to 14 days (daily scheduled backups) and up to 13
          weeks (weekly scheduled backups).
        </p>

        <h2>Children</h2>
        <p>{SITE_NAME} is not directed at children under 13.</p>

        <h2>Changes</h2>
        <p>
          We may update this page. The “Last updated” date above will change when we do. See also
          our <Link to="/terms">Terms of Use</Link>.
        </p>
      </div>
    </main>
  );
}
