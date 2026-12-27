import { httpsCallable } from "firebase/functions";
import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import AuthGuard from "../../components/Auth/AuthGuard";
import { useAuth } from "../../contexts/AuthContext";
import {
  clearDiscordLinkToken,
  persistDiscordLinkToken,
  readDiscordLinkToken,
} from "../../lib/discordLinkToken";
import { functions } from "../../lib/firebase";
import "./DiscordLink.css";

function DiscordLinkPage() {
  const { user, loading: authLoading } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [linkToken, setLinkToken] = useState("");

  useLayoutEffect(() => {
    const fromUrl = searchParams.get("token")?.trim() ?? "";
    if (fromUrl) {
      persistDiscordLinkToken(fromUrl);
      setLinkToken(fromUrl);
      navigate("/discord/link", { replace: true });
      return;
    }
    setLinkToken(readDiscordLinkToken());
  }, [navigate, searchParams]);

  const [statusLoading, setStatusLoading] = useState(true);
  const [existingLink, setExistingLink] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [needsForce, setNeedsForce] = useState(false);
  const [tokenPreview, setTokenPreview] = useState(null);
  const [tokenPreviewError, setTokenPreviewError] = useState(null);

  useEffect(() => {
    if (!user?.uid || !functions || !linkToken) {
      setStatusLoading(false);
      setTokenPreview(null);
      return undefined;
    }
    const previewCallable = httpsCallable(functions, "previewDiscordLink");
    previewCallable({ token: linkToken })
      .then((result) => {
        const data = /** @type {{ discordUsername?: string }} */ (result.data);
        setTokenPreview(data);
        setTokenPreviewError(null);
      })
      .catch((err) => {
        console.error("Failed to preview Discord link token", err);
        setTokenPreview(null);
        setTokenPreviewError(err?.message || "This link is invalid or expired.");
      });

    const callable = httpsCallable(functions, "getDiscordLinkStatus");
    setStatusLoading(true);
    callable()
      .then((result) => {
        const data = /** @type {{ linked?: boolean, discordUsername?: string }} */ (result.data);
        if (data?.linked) {
          setExistingLink(data);
        } else {
          setExistingLink(null);
        }
      })
      .catch((err) => {
        console.error("Failed to load Discord link status", err);
        setError("Could not load your link status. Try again.");
      })
      .finally(() => setStatusLoading(false));
  }, [linkToken, user?.uid]);

  useEffect(() => {
    if (authLoading) {
      return;
    }
    if (!user && linkToken) {
      persistDiscordLinkToken(linkToken);
      navigate("/auth/login?redirect=/discord/link", { replace: true });
    }
  }, [authLoading, linkToken, navigate, user]);

  const confirmLink = useCallback(
    async (force = false) => {
      if (!functions || !linkToken) {
        return;
      }
      setSubmitting(true);
      setError(null);
      setSuccess(null);
      try {
        const callable = httpsCallable(functions, "completeDiscordLink");
        const result = await callable({ token: linkToken, force });
        const data = /** @type {{ discordUsername?: string }} */ (result.data);
        clearDiscordLinkToken();
        setSuccess(
          data?.discordUsername
            ? `Linked Discord user ${data.discordUsername}.`
            : "Discord account linked.",
        );
        setNeedsForce(false);
      } catch (err) {
        const code = err?.code ?? "";
        if (code.includes("already-exists")) {
          setNeedsForce(true);
          setError(
            "This Discord account or your ShardStash account is already linked elsewhere. Confirm to replace the existing link.",
          );
        } else {
          setError(err?.message || "Could not complete linking.");
        }
      } finally {
        setSubmitting(false);
      }
    },
    [linkToken],
  );

  if (!linkToken) {
    return (
      <section className="discord-link-page">
        <h1>Discord link</h1>
        <p>
          Missing link token. Run <code>/stash link</code> in Discord to get a new link.
        </p>
        <Link to="/account">Account settings</Link>
      </section>
    );
  }

  return (
    <AuthGuard>
      <section className="discord-link-page">
        <h1>Link Discord to ShardStash</h1>
        <p>
          Confirm linking the Discord account that ran <code>/stash link</code>. The link expires
          after 10 minutes.
        </p>

        {tokenPreviewError ? (
          <p className="discord-link-page__error" role="alert">
            {tokenPreviewError}
          </p>
        ) : null}
        {tokenPreview ? (
          <p className="discord-link-page__notice" role="status">
            You are linking Discord user{" "}
            <strong>{tokenPreview.discordUsername || tokenPreview.discordUserId}</strong> to your
            signed-in ShardStash account. Only confirm if you ran <code>/stash link</code> as that
            user.
          </p>
        ) : null}

        {statusLoading ? <p>Checking existing links…</p> : null}
        {existingLink?.linked ? (
          <p className="discord-link-page__notice" role="status">
            This ShardStash account is already linked to Discord
            {existingLink.discordUsername ? ` (${existingLink.discordUsername})` : ""}. Confirming
            will replace it if the token is for a different Discord user.
          </p>
        ) : null}

        {error ? (
          <p className="discord-link-page__error" role="alert">
            {error}
          </p>
        ) : null}
        {success ? (
          <p className="discord-link-page__success" role="status">
            {success} Return to Discord and try <code>/stash share</code>.
          </p>
        ) : null}

        <div className="discord-link-page__actions">
          <button
            type="button"
            disabled={submitting || Boolean(success) || !tokenPreview || Boolean(tokenPreviewError)}
            onClick={() => confirmLink(needsForce)}
          >
            {submitting ? "Linking…" : needsForce ? "Replace existing link" : "Confirm link"}
          </button>
          <Link to="/account">Account</Link>
        </div>
      </section>
    </AuthGuard>
  );
}

export default DiscordLinkPage;
