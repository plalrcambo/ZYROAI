import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  onIdTokenChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';

export type KhmerFontOption = 'google-sans' | 'kantumruy' | 'noto-khmer';

interface FirebaseContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  idToken: string | null;
  profileFont: KhmerFontOption | null;
  authError: string | null;
  isSigningIn: boolean;
  signInWithGoogle: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
  saveFontPreference: (font: KhmerFontOption) => Promise<void>;
  clearAuthError: () => void;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

function sanitizePhotoUrl(url: string | null | undefined): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed.startsWith('https://') || trimmed.length > 512) return '';
  return trimmed;
}

function sanitizeDisplayName(name: string | null | undefined, email: string): string {
  const raw = (name ?? '').trim() || email.split('@')[0] || 'ZYROAI User';
  return raw.slice(0, 120);
}

function isValidKhmerFont(value: unknown): value is KhmerFontOption {
  return value === 'google-sans' || value === 'kantumruy' || value === 'noto-khmer';
}

function mapFirebaseAuthError(error: unknown): string {
  const code = (error as { code?: string })?.code ?? '';
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in popup was closed before finishing.';
  }
  if (code === 'auth/cancelled-popup-request') {
    return 'A Google sign-in window is already open. Please finish signing in there.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Your browser blocked the Google sign-in popup. Please allow popups and try again.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This domain is not authorized for Google Sign-In yet in Firebase Console.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error while contacting Google. Please check your connection and try again.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Google Sign-In is not enabled in Firebase Authentication yet.';
  }
  return 'Could not sign in with Google. Please try again.';
}

function readLocalKhmerFont(): KhmerFontOption {
  if (typeof window === 'undefined') return 'google-sans';
  try {
    const saved = window.localStorage.getItem('zyroai_khmer_font');
    return isValidKhmerFont(saved) ? saved : 'google-sans';
  } catch {
    return 'google-sans';
  }
}

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [idToken, setIdToken] = useState<string | null>(null);
  const [profileFont, setProfileFont] = useState<KhmerFontOption | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const syncedUidRef = useRef<string | null>(null);

  const syncUserProfile = useCallback(async (user: User): Promise<void> => {
    if (!user.email || !user.emailVerified) return;
    const path = `users/${user.uid}`;
    const userRef = doc(db, 'users', user.uid);
    const displayName = sanitizeDisplayName(user.displayName, user.email);
    const photoURL = sanitizePhotoUrl(user.photoURL);

    try {
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        const defaultFont = readLocalKhmerFont();
        try {
          await setDoc(userRef, {
            uid: user.uid,
            email: user.email,
            displayName,
            photoURL,
            khmerFont: defaultFont,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setProfileFont(defaultFont);
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
        return;
      }

      const data = snap.data();
      if (isValidKhmerFont(data.khmerFont)) {
        setProfileFont(data.khmerFont);
      }

      if (data.displayName !== displayName || data.photoURL !== photoURL) {
        try {
          await updateDoc(userRef, {
            displayName,
            photoURL,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      }
    } catch (err) {
      // Only log/rethrow structured errors from getDoc if not already handled above
      if (err instanceof Error && err.message.startsWith('{"error":')) {
        throw err;
      }
      handleFirestoreError(err, OperationType.GET, path);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onIdTokenChanged(auth, async (user) => {
      if (!user) {
        syncedUidRef.current = null;
        setFirebaseUser(null);
        setIdToken(null);
        setProfileFont(null);
        setAuthReady(true);
        return;
      }

      if (!user.email || !user.emailVerified) {
        syncedUidRef.current = null;
        setFirebaseUser(null);
        setIdToken(null);
        setProfileFont(null);
        setAuthError('Only verified Google/Gmail accounts are allowed to sign in.');
        setAuthReady(true);
        void signOut(auth).catch(() => {});
        return;
      }

      setFirebaseUser(user);
      try {
        const token = await user.getIdToken();
        setIdToken(token);
      } catch {
        setIdToken(null);
      }

      setAuthReady(true);

      if (syncedUidRef.current !== user.uid) {
        syncedUidRef.current = user.uid;
        void syncUserProfile(user).catch(() => {
          // Structured error already logged by handleFirestoreError; keep auth session usable
        });
      }
    });

    return () => unsubscribe();
  }, [syncUserProfile]);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      if (!user.email || !user.emailVerified) {
        await signOut(auth).catch(() => {});
        setAuthError('Only verified Google/Gmail accounts are allowed to sign in.');
        return false;
      }
      const token = await user.getIdToken(true);
      setFirebaseUser(user);
      setIdToken(token);
      syncedUidRef.current = user.uid;
      void syncUserProfile(user).catch(() => {});
      return true;
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
      return false;
    } finally {
      setIsSigningIn(false);
    }
  }, [syncUserProfile]);

  const signOutUser = useCallback(async (): Promise<void> => {
    setAuthError(null);
    syncedUidRef.current = null;
    await signOut(auth);
    setFirebaseUser(null);
    setIdToken(null);
    setProfileFont(null);
  }, []);

  const saveFontPreference = useCallback(
    async (font: KhmerFontOption): Promise<void> => {
      setProfileFont(font);
      const user = auth.currentUser;
      if (!user || !user.email || !user.emailVerified) return;
      const path = `users/${user.uid}`;
      const userRef = doc(db, 'users', user.uid);
      try {
        await updateDoc(userRef, {
          khmerFont: font,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.UPDATE, path);
        } catch {
          // Keep local UI preference even if profile write fails temporarily
        }
      }
    },
    []
  );

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const value = useMemo<FirebaseContextValue>(
    () => ({
      authReady,
      firebaseUser,
      idToken,
      profileFont,
      authError,
      isSigningIn,
      signInWithGoogle,
      signOutUser,
      saveFontPreference,
      clearAuthError,
    }),
    [
      authReady,
      firebaseUser,
      idToken,
      profileFont,
      authError,
      isSigningIn,
      signInWithGoogle,
      signOutUser,
      saveFontPreference,
      clearAuthError,
    ]
  );

  return <FirebaseContext.Provider value={value}>{children}</FirebaseContext.Provider>;
}

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase must be used within a FirebaseProvider');
  }
  return ctx;
}
