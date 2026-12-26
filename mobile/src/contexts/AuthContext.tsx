import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  type User,
  updateProfile,
} from "firebase/auth";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Platform } from "react-native";
import { captureLoginCompleted, captureSignupCompleted } from "../analytics/authCompletion";
import { resetPostHogUser, syncPostHogUser } from "../analytics/posthog";
import { auth, hasFirebaseConfig } from "../lib/firebase";

const AUTH_WEB_HANG_MS = 8_000;

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  isAdmin: boolean;
  adminLoading: boolean;
  error: Error | null;
  hasFirebaseConfig: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, profile?: { displayName?: string }) => Promise<void>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updateDisplayName: (displayName: string) => Promise<void>;
  clearError: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminLoading, setAdminLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!auth) {
      setUser(null);
      setIsAdmin(false);
      setAdminLoading(false);
      setLoading(false);
      return undefined;
    }

    let request = 0;
    const authHangGuard =
      Platform.OS === "web" && hasFirebaseConfig
        ? setTimeout(() => {
            setLoading(false);
          }, AUTH_WEB_HANG_MS)
        : null;
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (authHangGuard) clearTimeout(authHangGuard);
      const current = ++request;
      setUser(firebaseUser);
      setLoading(false);

      if (!firebaseUser?.getIdTokenResult) {
        setIsAdmin(false);
        setAdminLoading(false);
        return;
      }

      setAdminLoading(true);
      firebaseUser
        .getIdTokenResult(true)
        .then((result) => {
          if (current !== request) return;
          setIsAdmin(result?.claims?.admin === true);
        })
        .catch((err) => {
          console.error("Failed to read admin claim", err);
          if (current !== request) return;
          setIsAdmin(false);
        })
        .finally(() => {
          if (current !== request) return;
          setAdminLoading(false);
        });
    });

    return () => {
      request += 1;
      if (authHangGuard) clearTimeout(authHangGuard);
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    void syncPostHogUser(user);
  }, [user]);

  const handleError = useCallback((err: Error) => {
    console.error("Firebase auth error", err);
    setError(err);
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const login = useCallback(
    async (email: string, password: string) => {
      if (!auth) {
        const err = new Error(
          "Authentication is not configured. Set EXPO_PUBLIC_FIREBASE_* in mobile/.env.",
        );
        handleError(err);
        throw err;
      }
      clearError();
      try {
        const credential = await signInWithEmailAndPassword(auth, email, password);
        await captureLoginCompleted(credential.user, "password");
      } catch (err) {
        handleError(err as Error);
        throw err;
      }
    },
    [clearError, handleError],
  );

  const register = useCallback(
    async (email: string, password: string, profile: { displayName?: string } = {}) => {
      if (!auth) {
        const err = new Error(
          "Authentication is not configured. Set EXPO_PUBLIC_FIREBASE_* in mobile/.env.",
        );
        handleError(err);
        throw err;
      }
      clearError();
      try {
        const credential = await createUserWithEmailAndPassword(auth, email, password);
        await captureSignupCompleted(credential.user, "password");
        const displayName = profile.displayName?.trim();
        if (displayName) {
          await updateProfile(credential.user, { displayName });
        }
        try {
          await sendEmailVerification(credential.user);
        } catch (verificationErr) {
          console.error("Failed to send verification email", verificationErr);
        }
      } catch (err) {
        handleError(err as Error);
        throw err;
      }
    },
    [clearError, handleError],
  );

  const logout = useCallback(async () => {
    if (!auth) return;
    clearError();
    await signOut(auth);
    await resetPostHogUser();
  }, [clearError]);

  const updateDisplayName = useCallback(
    async (displayName: string) => {
      if (!auth?.currentUser) {
        throw new Error("Sign in to update your profile.");
      }
      clearError();
      const trimmed = displayName.trim();
      if (!trimmed) throw new Error("Display name cannot be empty.");
      await updateProfile(auth.currentUser, { displayName: trimmed });
    },
    [clearError],
  );

  const resetPassword = useCallback(
    async (email: string) => {
      if (!auth) {
        const err = new Error("Authentication is not configured.");
        handleError(err);
        throw err;
      }
      clearError();
      try {
        await sendPasswordResetEmail(auth, email);
      } catch (err) {
        handleError(err as Error);
        throw err;
      }
    },
    [clearError, handleError],
  );

  const value = useMemo(
    () => ({
      user,
      loading,
      isAdmin,
      adminLoading,
      error,
      hasFirebaseConfig,
      login,
      register,
      logout,
      resetPassword,
      updateDisplayName,
      clearError,
    }),
    [
      user,
      loading,
      isAdmin,
      adminLoading,
      error,
      login,
      register,
      logout,
      resetPassword,
      updateDisplayName,
      clearError,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
