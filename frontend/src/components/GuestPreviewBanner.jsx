import { Link } from "react-router-dom";

export default function GuestPreviewBanner() {
  return (
    <p className="guest-preview-banner" role="status">
      You are previewing ShardStash as a guest. Nothing is saved.{" "}
      <Link to="/auth/login">Sign in</Link> to keep a real collection.
    </p>
  );
}
