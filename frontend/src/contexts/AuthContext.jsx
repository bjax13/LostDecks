import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from "firebase/auth";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  captureLoginCompleted,
  captureProviderAuthCompletion,
  captureSignupCompleted,
} from "../analytics/authCompletion.js";
import { resetPostHogUser, syncPostHogUser } from "../analytics/posthog.js";
import { clearDiscordLinkToken } from "../lib/discordLinkToken.js";
import { auth, googleProvider, hasFirebaseConfig } from "../lib/firebase";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminLoading, setAdminLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!auth) {
      setUser(null);
      setIsAdmin(false);
      setAdminLoading(false);
      setLoading(false);
      return undefined;
    }

    let request = 0;
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      const current = ++request;
      setUser(firebaseUser);
      setLoading(false);

      if (!firebaseUser || typeof firebaseUser.getIdTokenResult !== "function") {
        setIsAdmin(false);
        setAdminLoading(false);
        return;
      }

      setAdminLoading(true);
      firebaseUser
        .getIdTokenResult(true)
        .then((result) => {
          if (current !== request) {
            return;
          }
          setIsAdmin(result?.claims?.admin === true);
        })
        .catch((err) => {
          console.error("Failed to read admin claim", err);
          if (current !== request) {
            return;
          }
          setIsAdmin(false);
        })
        .finally(() => {
          if (current !== request) {
            return;
          }
          setAdminLoading(false);
        });
    });

    return () => {
      request += 1;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    syncPostHogUser(user);
  }, [user]);

  const handleError = useCallback((err) => {
    console.error("Firebase auth error", err);
    setError(err);
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const login = useCallback(
    async (email, password) => {
      if (!auth) {
        const err = new Error(
          "Authentication is not configured. Set VITE_FIREBASE_* variables in frontend/.env to enable sign-in.",
        );
        handleError(err);
        throw err;
      }

      clearError();
      try {
        const credential = await signInWithEmailAndPassword(auth, email, password);
        captureLoginCompleted(credential.user, "password");
      } catch (err) {
        handleError(err);
        throw err;
      }
    },
    [clearError, handleError],
  );

  const register = useCallback(
    async (email, password, profile = {}) => {
      if (!auth) {
        const err = new Error(
          "Authentication is not configured. Set VITE_FIREBASE_* variables in frontend/.env to enable registration.",
        );
        handleError(err);
        throw err;
      }

      clearError();
      try {
        const credentials = await createUserWithEmailAndPassword(auth, email, password);
        captureSignupCompleted(credentials.user, "password");
        if (profile.displayName) {
          await updateProfile(credentials.user, { displayName: profile.displayName });
        }
        try {
          await sendEmailVerification(credentials.user);
        } catch (verificationErr) {
          console.error("Failed to send verification email", verificationErr);
        }
      } catch (err) {
        handleError(err);
        throw err;
      }
    },
    [clearError, handleError],
  );

  const logout = useCallback(async () => {
    clearError();
    clearDiscordLinkToken();
    try {
      await signOut(auth);
      resetPostHogUser();
    } catch (err) {
      handleError(err);
      throw err;
    }
  }, [clearError, handleError]);

  const resetPassword = useCallback(
    async (email) => {
      if (!auth) {
        const err = new Error(
          "Authentication is not configured. Set VITE_FIREBASE_* variables in frontend/.env to enable password reset.",
        );
        handleError(err);
        throw err;
      }

      clearError();
      try {
        await sendPasswordResetEmail(auth, email);
      } catch (err) {
        handleError(err);
        throw err;
      }
    },
    [clearError, handleError],
  );

  const signInWithProvider = useCallback(
    async (provider) => {
      if (!auth || !provider) {
        const err = new Error(
          "Authentication is not configured. Set VITE_FIREBASE_* variables in frontend/.env to enable social sign-in.",
        );
        handleError(err);
        throw err;
      }

      clearError();
      try {
        const result = await signInWithPopup(auth, provider);
        captureProviderAuthCompletion(result, provider.providerId);
      } catch (err) {
        handleError(err);
        throw err;
      }
    },
    [clearError, handleError],
  );

  const loginWithGoogle = useCallback(
    () => signInWithProvider(googleProvider),
    [signInWithProvider],
  );

  const updateDisplayName = useCallback(
    async (displayName) => {
      if (!auth) {
        const err = new Error(
          "Authentication is not configured. Set VITE_FIREBASE_* variables in frontend/.env to enable profile updates.",
        );
        handleError(err);
        throw err;
      }

      const currentUser = auth.currentUser;
      if (!currentUser) {
        const err = new Error("You must be signed in to update your display name.");
        handleError(err);
        throw err;
      }

      const trimmed = String(displayName ?? "").trim();
      if (!trimmed) {
        const err = new Error("Display name cannot be empty.");
        handleError(err);
        throw err;
      }

      clearError();
      try {
        await updateProfile(currentUser, { displayName: trimmed });
        // updateProfile mutates the Firebase user in place; clone so React re-renders.
        // Skip if the signed-in session changed while the write was in flight.
        if (auth.currentUser !== currentUser) {
          return;
        }
        setUser({ ...currentUser, displayName: trimmed });
      } catch (err) {
        handleError(err);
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
      clearError,
      login,
      register,
      logout,
      resetPassword,
      loginWithGoogle,
      updateDisplayName,
      hasFirebaseConfig,
    }),
    [
      user,
      loading,
      isAdmin,
      adminLoading,
      error,
      clearError,
      login,
      register,
      logout,
      resetPassword,
      loginWithGoogle,
      updateDisplayName,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
