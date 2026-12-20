import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { SITE_NAME } from "../../brand.js";
import SocialLoginButtons from "../../components/Auth/SocialLoginButtons";
import { useAuth } from "../../contexts/AuthContext";
import { useGuestPreview } from "../../contexts/GuestPreviewContext.jsx";
import { getAuthErrorMessage } from "../../lib/authErrorMessage";
import { resolvePostAuthPath, usePostAuthRedirect } from "../../lib/postAuthRedirect";

function Login() {
  const { login, error, clearError } = useAuth();
  const { startGuestPreview } = useGuestPreview();
  const [formState, setFormState] = useState({ email: "", password: "" });
  const [submitting, setSubmitting] = useState(false);
  const redirectAfterAuth = usePostAuthRedirect();
  const location = useLocation();
  const navigate = useNavigate();

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormState((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    clearError();
    try {
      await login(formState.email, formState.password);
      redirectAfterAuth();
    } catch (err) {
      console.error("Login failed", err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGuestPreview = () => {
    startGuestPreview();
    navigate(resolvePostAuthPath(location, "/collections"), { replace: true });
  };

  return (
    <section className="auth-page">
      <h1>Sign in to {SITE_NAME}</h1>
      {error ? (
        <p className="auth-page__error">{getAuthErrorMessage(error, { operation: "login" })}</p>
      ) : null}
      <form className="auth-page__form" onSubmit={handleSubmit}>
        <label>
          <span>Email</span>
          <input
            name="email"
            type="email"
            value={formState.email}
            onChange={handleChange}
            required
          />
        </label>
        <label>
          <span>Password</span>
          <input
            name="password"
            type="password"
            value={formState.password}
            onChange={handleChange}
            required
          />
        </label>
        <button type="submit" disabled={submitting}>
          {submitting ? "Signing in…" : "Sign In"}
        </button>
      </form>
      <div className="auth-page__links">
        <Link to="/auth/forgot">Forgot password?</Link>
        <Link to={{ pathname: "/auth/register", search: location.search }} state={location.state}>
          Need an account? Sign up
        </Link>
      </div>
      <SocialLoginButtons onSuccess={redirectAfterAuth} />
      <p className="auth-page__guest">
        <button type="button" onClick={handleGuestPreview}>
          Preview as guest
        </button>
        <span>Look around Collection, Matches, and Account without creating an account.</span>
      </p>
    </section>
  );
}

export default Login;
