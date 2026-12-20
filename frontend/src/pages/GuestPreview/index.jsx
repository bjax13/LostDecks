import { Link } from "react-router-dom";
import GuestPreviewBanner from "../../components/GuestPreviewBanner.jsx";

function GuestPreviewActions() {
  return (
    <p className="guest-preview-page__actions">
      <Link to="/auth/login">Sign in</Link>
      <Link to="/auth/register">Create an account</Link>
      <Link to="/getting-started">Getting Started</Link>
      <Link to="/collectibles">Browse collectibles</Link>
    </p>
  );
}

export function GuestCollectionPreview() {
  return (
    <section className="collection-page guest-preview-page">
      <GuestPreviewBanner />
      <header className="collection-page__header">
        <h1>Your Collection</h1>
        <p>
          This guest preview shows the collection page without an account. Sign in to save
          quantities and see your real inventory.
        </p>
      </header>
      <div className="collection-page__empty">
        <strong>No collectibles catalogued yet</strong>
        <span>
          Browse the Collectibles page or Getting Started to see how tracking works. Additions stay
          on this device only after you sign in.
        </span>
      </div>
      <GuestPreviewActions />
    </section>
  );
}

export function GuestMatchesPreview() {
  return (
    <section className="matches-page guest-preview-page">
      <GuestPreviewBanner />
      <header>
        <h1>Matches</h1>
        <p>
          Trade matches compare your saved extras with other collectors. Guest preview does not join
          matching or show other people&apos;s lists.
        </p>
      </header>
      <section className="matches-panel">
        <h2>No reciprocal matches yet</h2>
        <p>Sign in and save a collection to look for reciprocal trades.</p>
      </section>
      <GuestPreviewActions />
    </section>
  );
}

export function GuestAccountPreview() {
  return (
    <section className="account-page guest-preview-page">
      <GuestPreviewBanner />
      <header className="account-header">
        <h1>Account Settings</h1>
        <p className="account-hint">
          Guest preview has no profile, email, or match preferences to save.
        </p>
      </header>
      <section className="account-section">
        <h2>Profile overview</h2>
        <ul className="account-summary">
          <li>
            <span className="account-summary-label">Display name</span>
            <span>Guest</span>
          </li>
          <li>
            <span className="account-summary-label">Primary email</span>
            <span>Not signed in</span>
          </li>
        </ul>
      </section>
      <GuestPreviewActions />
    </section>
  );
}
