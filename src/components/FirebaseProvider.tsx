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
  createUserWithEmailAndPassword,
  onIdTokenChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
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
  authPersistenceReady,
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
  authNotice: string | null;
  pendingVerificationEmail: string | null;
  isSigningIn: boolean;
  signInWithGoogle: () => Promise<boolean>;
  signInWithEmail: (email: string, password: string) => Promise<boolean>;
  registerWithEmail: (email: string, password: string) => Promise<'verified' | 'verification_sent' | 'error'>;
  resendVerificationEmail: () => Promise<void>;
  checkEmailVerification: () => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<void>;
  signOutUser: () => Promise<void>;
  saveFontPreference: (font: KhmerFontOption) => Promise<void>;
  clearAuthMessages: () => void;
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
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before finishing.';
    case 'auth/cancelled-popup-request':
      return 'A Google sign-in window is already open. Please finish signing in there.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google sign-in popup. Please allow popups and try again.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized for sign-in yet in Firebase Console.';
    case 'auth/network-request-failed':
      return 'Network error while contacting Google. Please check your connection and try again.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled yet in Firebase Console → Authentication → Sign-in method. Please enable it or use Continue with Google.';
    case 'auth/invalid-email':
      return 'Please enter a valid Gmail or email address.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please check and try again.';
    case 'auth/email-already-in-use':
      return 'This email is already registered. Please switch to Sign In or use Continue with Google.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters (8+ recommended).';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a minute and try again.';
    default:
      return 'Could not complete sign in. Please try again.';
  }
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
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null);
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
      if (err instanceof Error && err.message.startsWith('{"error":')) {
        throw err;
      }
      handleFirestoreError(err, OperationType.GET, path);
    }
  }, []);

  const activateVerifiedUser = useCallback(
    async (user: User, forceRefreshToken = false): Promise<void> => {
      const token = await user.getIdToken(forceRefreshToken);
      setPendingVerificationEmail(null);
      setFirebaseUser(user);
      setIdToken(token);
      setAuthReady(true);
      if (syncedUidRef.current !== user.uid) {
        syncedUidRef.current = user.uid;
        void syncUserProfile(user).catch(() => {});
      }
    },
    [syncUserProfile]
  );

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};

    void authPersistenceReady.finally(() => {
      if (!active) return;
      unsubscribe = onIdTokenChanged(auth, async (user) => {
        if (!active) return;
        if (!user) {
          syncedUidRef.current = null;
          setFirebaseUser(null);
          setIdToken(null);
          setProfileFont(null);
          setAuthReady(true);
          return;
        }

        if (!user.email || !user.emailVerified) {
          // Keep account registered in Firebase, but block app access until Gmail link is clicked
          syncedUidRef.current = null;
          setFirebaseUser(null);
          setIdToken(null);
          setProfileFont(null);
          setPendingVerificationEmail(user.email ?? null);
          setAuthReady(true);
          return;
        }

        try {
          await activateVerifiedUser(user, false);
        } catch {
          setIdToken(null);
          setAuthReady(true);
        }
      });
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [activateVerifiedUser]);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthError(null);
    setAuthNotice(null);
    setIsSigningIn(true);
    try {
      await authPersistenceReady;
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      if (!user.email || !user.emailVerified) {
        setPendingVerificationEmail(user.email ?? null);
        setAuthError('Please verify your Gmail address before entering ZYROAI.');
        return false;
      }
      await activateVerifiedUser(user, true);
      return true;
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
      return false;
    } finally {
      setIsSigningIn(false);
    }
  }, [activateVerifiedUser]);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      setAuthError(null);
      setAuthNotice(null);
      setIsSigningIn(true);
      try {
        await authPersistenceReady;
        const result = await signInWithEmailAndPassword(auth, email.trim(), password);
        await result.user.reload();
        const freshUser = auth.currentUser ?? result.user;
        if (!freshUser.email || !freshUser.emailVerified) {
          setPendingVerificationEmail(freshUser.email ?? email.trim());
          setAuthNotice(
            'Your account is saved, but your Gmail is not verified yet. Please click the verification link in your inbox, then tap "I\'ve verified my email".'
          );
          return false;
        }
        await activateVerifiedUser(freshUser, true);
        return true;
      } catch (err) {
        setAuthError(mapFirebaseAuthError(err));
        return false;
      } finally {
        setIsSigningIn(false);
      }
    },
    [activateVerifiedUser]
  );

  const registerWithEmail = useCallback(
    async (email: string, password: string): Promise<'verified' | 'verification_sent' | 'error'> => {
      setAuthError(null);
      setAuthNotice(null);
      setIsSigningIn(true);
      try {
        await authPersistenceReady;
        const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await sendEmailVerification(result.user);
        setPendingVerificationEmail(result.user.email ?? email.trim());
        setAuthNotice(
          `We sent a verification link to ${result.user.email ?? email.trim()}. Open your Gmail inbox (check Spam too) and click the link to activate your account.`
        );
        return 'verification_sent';
      } catch (err) {
        setAuthError(mapFirebaseAuthError(err));
        return 'error';
      } finally {
        setIsSigningIn(false);
      }
    },
    []
  );

  const resendVerificationEmail = useCallback(async (): Promise<void> => {
    setAuthError(null);
    setAuthNotice(null);
    const user = auth.currentUser;
    if (!user) {
      setAuthError('Please sign in first to resend the verification email.');
      return;
    }
    setIsSigningIn(true);
    try {
      await sendEmailVerification(user);
      setAuthNotice(
        `A new verification email was sent to ${user.email}. Please check your inbox and Spam folder.`
      );
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const checkEmailVerification = useCallback(async (): Promise<boolean> => {
    setAuthError(null);
    setAuthNotice(null);
    const user = auth.currentUser;
    if (!user) {
      setAuthError('Please sign in first.');
      return false;
    }
    setIsSigningIn(true);
    try {
      await user.reload();
      const fresh = auth.currentUser ?? user;
      if (!fresh.email || !fresh.emailVerified) {
        setAuthError(
          'Your email is still not verified yet. Please open the link sent to your Gmail inbox first.'
        );
        return false;
      }
      await activateVerifiedUser(fresh, true);
      return true;
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
      return false;
    } finally {
      setIsSigningIn(false);
    }
  }, [activateVerifiedUser]);

  const sendPasswordReset = useCallback(async (email: string): Promise<void> => {
    setAuthError(null);
    setAuthNotice(null);
    const trimmed = email.trim();
    if (!trimmed) {
      setAuthError('Enter your email address first, then click Forgot password.');
      return;
    }
    setIsSigningIn(true);
    try {
      await sendPasswordResetEmail(auth, trimmed);
      setAuthNotice(
        `If an account exists for ${trimmed}, a password reset link has been sent to your inbox.`
      );
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async (): Promise<void> => {
    setAuthError(null);
    setAuthNotice(null);
    setPendingVerificationEmail(null);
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

  const clearAuthMessages = useCallback(() => {
    setAuthError(null);
    setAuthNotice(null);
  }, []);

  const value = useMemo<FirebaseContextValue>(
    () => ({
      authReady,
      firebaseUser,
      idToken,
      profileFont,
      authError,
      authNotice,
      pendingVerificationEmail,
      isSigningIn,
      signInWithGoogle,
      signInWithEmail,
      registerWithEmail,
      resendVerificationEmail,
      checkEmailVerification,
      sendPasswordReset,
      signOutUser,
      saveFontPreference,
      clearAuthMessages,
    }),
    [
      authReady,
      firebaseUser,
      idToken,
      profileFont,
      authError,
      authNotice,
      pendingVerificationEmail,
      isSigningIn,
      signInWithGoogle,
      signInWithEmail,
      registerWithEmail,
      resendVerificationEmail,
      checkEmailVerification,
      sendPasswordReset,
      signOutUser,
      saveFontPreference,
      clearAuthMessages,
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
