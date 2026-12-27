import { useEffect, useState } from "react";
import { BrowserRouter, Link, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { PostHogPageviews } from "./analytics/PostHogPageviews.jsx";
import { SITE_NAME } from "./brand.js";
import FeedbackFab from "./components/FeedbackFab.jsx";
import RouteErrorBoundary from "./components/RouteErrorBoundary.jsx";
import SiteFeedback from "./components/SiteFeedback.jsx";
import { useAuth } from "./contexts/AuthContext";
import { AuthModalProvider } from "./contexts/AuthModalContext.jsx";
import { GuestPreviewProvider, useGuestPreview } from "./contexts/GuestPreviewContext.jsx";
import { PendingPicksApplier } from "./hooks/useApplyPendingPicks.js";
import { resolvePostAuthPath } from "./lib/postAuthRedirect.js";
import AboutPage from "./pages/About";
import AccountPage from "./pages/Account";
import AdminPage from "./pages/Admin";
import ForgotPassword from "./pages/Auth/ForgotPassword";
import Login from "./pages/Auth/Login";
import Register from "./pages/Auth/Register";
import CollectibleDetailPage from "./pages/CollectibleDetail";
import CollectiblesPage from "./pages/Collectibles";
import CollectionPage from "./pages/Collection";
import DiscordLinkPage from "./pages/DiscordLink";
import GettingStartedPage from "./pages/GettingStarted";
import Home from "./pages/Home";
import PrivacyPolicy from "./pages/Legal/PrivacyPolicy.jsx";
import Terms from "./pages/Legal/Terms.jsx";
import MatchesPage from "./pages/Matches";
import NotFound from "./pages/NotFound";
import PublicTradeListPage from "./pages/PublicTradeList";
import RouteSeo from "./seo/RouteSeo.jsx";

function MainNav() {
  const { user, logout, loading, isAdmin } = useAuth();
  const { isGuestPreview, startGuestPreview, endGuestPreview } = useGuestPreview();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset menu when the route changes (body only calls stable setState)
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) {
      return;
    }
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  const handleSignOut = async () => {
    try {
      await logout();
    } catch (err) {
      console.error("Sign out failed", err);
    }
  };

  const handleStartGuestPreview = () => {
    startGuestPreview();
    if (location.pathname.startsWith("/auth")) {
      navigate(resolvePostAuthPath(location, "/collections"), { replace: true });
    }
  };

  const panelClassName = menuOpen ? "main-nav__panel main-nav__panel--open" : "main-nav__panel";

  return (
    <nav className="main-nav" aria-label="Primary">
      <Link to="/" className="main-nav__brand">
        {SITE_NAME}
      </Link>
      <button
        type="button"
        className="main-nav__menu-toggle"
        aria-expanded={menuOpen}
        aria-controls="main-nav-panel"
        onClick={() => setMenuOpen((open) => !open)}
      >
        <span className="main-nav__menu-toggle-bars" aria-hidden="true">
          <span className="main-nav__menu-toggle-bar" />
          <span className="main-nav__menu-toggle-bar" />
          <span className="main-nav__menu-toggle-bar" />
        </span>
        <span className="main-nav__menu-toggle-label">{menuOpen ? "Close" : "Menu"}</span>
      </button>
      <div className={panelClassName} id="main-nav-panel">
        <div className="main-nav__links">
          <Link to="/">Home</Link>
          <Link to="/collectibles">Collectibles</Link>
          <Link to="/collections">Collection</Link>
          <Link to="/matches">Matches</Link>
          <Link to="/account">Account</Link>
          {isAdmin ? <Link to="/admin">Admin</Link> : null}
        </div>
        <div className="main-nav__auth">
          {loading ? (
            <span className="main-nav__welcome">Checking session…</span>
          ) : user ? (
            <>
              <span className="main-nav__welcome">Hi, {user.displayName || user.email}</span>
              <button type="button" onClick={handleSignOut}>
                Sign out
              </button>
            </>
          ) : isGuestPreview ? (
            <>
              <span className="main-nav__welcome">Hi, Guest</span>
              <Link to="/auth/login">Sign in</Link>
              <button type="button" onClick={endGuestPreview}>
                End preview
              </button>
            </>
          ) : (
            <>
              <Link to="/auth/login">Sign in</Link>
              <button type="button" onClick={handleStartGuestPreview}>
                Preview as guest
              </button>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}

function App() {
  return (
    <BrowserRouter>
      <GuestPreviewProvider>
        {/* AuthModal (SignupConsent Links) must render inside the router. */}
        <AuthModalProvider>
          <PostHogPageviews />
          <RouteSeo />
          <PendingPicksApplier />
          <MainNav />
          <hr />
          <RouteErrorBoundary>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/collectibles" element={<CollectiblesPage />} />
              <Route path="/collectibles/:collectibleId" element={<CollectibleDetailPage />} />
              <Route
                path="/collectibles/:collectibleId/:skuId"
                element={<CollectibleDetailPage />}
              />
              <Route path="/collections" element={<CollectionPage />} />
              <Route path="/getting-started" element={<GettingStartedPage />} />
              <Route path="/t/:shareId" element={<PublicTradeListPage />} />
              <Route path="/matches" element={<MatchesPage />} />
              <Route path="/account" element={<AccountPage />} />
              <Route path="/discord/link" element={<DiscordLinkPage />} />
              <Route path="/admin/*" element={<AdminPage />} />
              <Route path="/auth/login" element={<Login />} />
              <Route path="/auth/register" element={<Register />} />
              <Route path="/auth/forgot" element={<ForgotPassword />} />
              <Route path="/privacy" element={<PrivacyPolicy />} />
              <Route path="/terms" element={<Terms />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </RouteErrorBoundary>
          <SiteFeedback />
          <FeedbackFab />
        </AuthModalProvider>
      </GuestPreviewProvider>
    </BrowserRouter>
  );
}

export default App;
