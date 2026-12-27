import { Link } from "react-router-dom";
import { CTA_CLICKED } from "../../../analytics/events.js";
import { captureEvent } from "../../../analytics/posthog.js";
import { useAuth } from "../../../contexts/AuthContext";

function trackHeroPrimaryClick() {
  captureEvent(CTA_CLICKED, { cta: "hero_primary" });
}

export default function HomeHero() {
  const { user } = useAuth();
  const isSignedIn = Boolean(user);

  return (
    <section className="home-hero" aria-labelledby="home-hero-heading">
      <div className="home-hero__content">
        <h1 id="home-hero-heading">Find trades for your Brandon Sanderson cards and pins.</h1>
        <p className="home-hero__subhead">
          Track your Cosmere collection in minutes, flag your extras and wants, and get matched with
          collectors ready to swap.
        </p>
        <div className="home-hero__actions">
          <Link
            to="/getting-started"
            className="home-cta home-cta--primary"
            onClick={trackHeroPrimaryClick}
          >
            Find my trades
          </Link>
        </div>
        {!isSignedIn ? (
          <p className="home-hero__sign-in">
            <Link to="/auth/login" className="home-hero__sign-in-link">
              Already have a list? Sign in
            </Link>
          </p>
        ) : null}
        {isSignedIn ? (
          <p className="home-hero__welcome">
            Welcome back{user.displayName ? `, ${user.displayName}` : ""}.
          </p>
        ) : null}
      </div>
    </section>
  );
}
