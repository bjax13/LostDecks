import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "./AuthContext.jsx";

export const GUEST_PREVIEW_STORAGE_KEY = "shardstash.guestPreview";

const GuestPreviewContext = createContext({
  isGuestPreview: false,
  startGuestPreview: () => {},
  endGuestPreview: () => {},
});

function readStoredPreview() {
  try {
    return sessionStorage.getItem(GUEST_PREVIEW_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeStoredPreview(active) {
  try {
    if (active) {
      sessionStorage.setItem(GUEST_PREVIEW_STORAGE_KEY, "1");
    } else {
      sessionStorage.removeItem(GUEST_PREVIEW_STORAGE_KEY);
    }
  } catch {
    // Ignore storage failures; preview stays in memory for this visit.
  }
}

export function GuestPreviewProvider({ children }) {
  const { user } = useAuth();
  const [previewRequested, setPreviewRequested] = useState(() => readStoredPreview());

  const startGuestPreview = useCallback(() => {
    writeStoredPreview(true);
    setPreviewRequested(true);
  }, []);

  const endGuestPreview = useCallback(() => {
    writeStoredPreview(false);
    setPreviewRequested(false);
  }, []);

  useEffect(() => {
    if (user && previewRequested) {
      endGuestPreview();
    }
  }, [user, previewRequested, endGuestPreview]);

  const value = useMemo(
    () => ({
      isGuestPreview: Boolean(!user && previewRequested),
      startGuestPreview,
      endGuestPreview,
    }),
    [user, previewRequested, startGuestPreview, endGuestPreview],
  );

  return <GuestPreviewContext.Provider value={value}>{children}</GuestPreviewContext.Provider>;
}

export function useGuestPreview() {
  return useContext(GuestPreviewContext);
}
