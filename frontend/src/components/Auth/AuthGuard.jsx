import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useGuestPreview } from "../../contexts/GuestPreviewContext.jsx";

function AuthGuard({ children, redirectTo = "/auth/login", fallback = null }) {
  const { user, loading } = useAuth();
  const { isGuestPreview } = useGuestPreview();
  const location = useLocation();

  if (loading) {
    return fallback;
  }

  if (!user && !isGuestPreview) {
    return <Navigate to={redirectTo} replace state={{ from: location }} />;
  }

  return children;
}

export default AuthGuard;
