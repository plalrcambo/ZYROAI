import { useState, type FormEvent } from 'react';
import { CheckCircle2, Lock, Mail, RefreshCw, ShieldCheck, X } from 'lucide-react';
import zyroIcon from '../assets/images/zyroai_site_icon_1798559063728.jpg';
import { isValidEmail } from '../utils/plans';
import { useFirebase } from './FirebaseProvider';

export interface AuthenticatedUser {
  id: string;
  email: string;
  isAdmin: boolean;
  isPro: boolean;
  proExpiresAt: string | null;
  displayName?: string | null;
  photoURL?: string | null;
}

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onSignedIn?: () => void;
}

function GoogleMark() {
  return (
    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96Z"
      />
    </svg>
  );
}

export function AuthModal({ open, onClose, onSignedIn }: AuthModalProps) {
  const {
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    resendVerificationEmail,
    checkEmailVerification,
    sendPasswordReset,
    signOutUser,
    pendingVerificationEmail,
    isSigningIn,
    authError,
    authNotice,
    clearAuthMessages,
  } = useFirebase();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  if (!open) return null;

  const displayError = localError || authError;

  const handleClose = () => {
    setLocalError(null);
    clearAuthMessages();
    onClose();
  };

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearAuthMessages();

    const normalizedEmail = email.trim().toLowerCase();
    if (!isValidEmail(normalizedEmail)) {
      setLocalError('Please enter a valid Gmail or email address.');
      return;
    }
    if (mode === 'register' && password.length < 8) {
      setLocalError('Password must be at least 8 characters.');
      return;
    }
    if (!password) {
      setLocalError('Please enter your password.');
      return;
    }

    if (mode === 'login') {
      const ok = await signInWithEmail(normalizedEmail, password);
      if (ok) {
        setPassword('');
        onSignedIn?.();
        onClose();
      }
    } else {
      const result = await registerWithEmail(normalizedEmail, password);
      if (result === 'verified') {
        setPassword('');
        onSignedIn?.();
        onClose();
      }
    }
  };

  const handleGoogleSignIn = async () => {
    setLocalError(null);
    clearAuthMessages();
    const ok = await signInWithGoogle();
    if (ok) {
      setPassword('');
      onSignedIn?.();
      onClose();
    }
  };

  const handleVerifyCheck = async () => {
    setLocalError(null);
    const ok = await checkEmailVerification();
    if (ok) {
      setPassword('');
      onSignedIn?.();
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/45 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="zyro-auth-title"
      onClick={handleClose}
    >
      <div
        className="relative w-full max-w-[412px] rounded-[28px] bg-white border border-[#E5E7EB] shadow-[0_24px_60px_rgba(15,23,42,0.22)] p-6 sm:p-7 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close sign in dialog"
          className="absolute right-4 top-4 w-9 h-9 rounded-full inline-flex items-center justify-center text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        {/* Brand icon & website name */}
        <div className="flex flex-col items-center text-center space-y-2 pb-5">
          <div className="w-14 h-14 rounded-[18px] overflow-hidden shadow-[0_12px_28px_rgba(2,132,199,0.28)] ring-2 ring-[#E0F2FE]">
            <img
              src={zyroIcon}
              alt="ZYROAI"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover scale-[1.52] select-none"
            />
          </div>
          <h2
            id="zyro-auth-title"
            className="text-[1.45rem] font-extrabold tracking-[-0.03em] leading-none"
          >
            <span className="text-[#0F172A]">ZYRO</span>
            <span className="bg-gradient-to-r from-[#0284C7] via-[#06B6D4] to-[#46A302] bg-clip-text text-transparent">
              AI
            </span>
          </h2>
          <p className="text-[0.86rem] text-[#4B5563]">
            {pendingVerificationEmail
              ? 'Verify your Gmail to finish'
              : mode === 'login'
                ? 'Sign in to continue to ZYROAI'
                : 'Create your verified account'}
          </p>
        </div>

        {pendingVerificationEmail ? (
          <div className="space-y-3.5">
            <div className="rounded-2xl border border-[#BAE6FD] bg-[#F0F9FF] p-4 space-y-2 text-center">
              <CheckCircle2 className="w-8 h-8 text-[#0284C7] mx-auto" aria-hidden="true" />
              <p className="text-[0.88rem] font-bold text-[#0F172A] break-all">
                {pendingVerificationEmail}
              </p>
              <p className="text-[0.8rem] text-[#0369A1] leading-[1.5]">
                Open your Gmail inbox (and check Spam) and click the verification link. Your account stays saved permanently once verified.
              </p>
            </div>

            {authNotice && (
              <div className="rounded-xl border border-[#86EFAC] bg-[#F0FDF4] px-3.5 py-2.5 text-[0.8rem] text-[#166534]">
                {authNotice}
              </div>
            )}

            {displayError && (
              <div
                role="alert"
                className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3.5 py-2.5 text-[0.8rem] text-[#991B1B]"
              >
                {displayError}
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleVerifyCheck()}
              disabled={isSigningIn}
              className="btn-hd-primary w-full h-11 text-[0.92rem] rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>{isSigningIn ? 'Checking…' : "I've verified my email"}</span>
            </button>

            <button
              type="button"
              onClick={() => void resendVerificationEmail()}
              disabled={isSigningIn}
              className="w-full h-10 rounded-xl border border-[#D1D5DB] bg-white hover:bg-[#F9FAFB] text-[0.84rem] font-semibold text-[#0F172A] cursor-pointer disabled:opacity-60"
            >
              Resend verification email
            </button>

            <button
              type="button"
              onClick={() => {
                setLocalError(null);
                void signOutUser();
              }}
              className="w-full h-9 text-[0.8rem] font-semibold text-[#6B7280] hover:text-[#111827] cursor-pointer"
            >
              Use a different email or Google account
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Mode Switch */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F3F4F6]">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setLocalError(null);
                  clearAuthMessages();
                }}
                className={`h-9 rounded-lg text-[0.84rem] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setLocalError(null);
                  clearAuthMessages();
                }}
                className={`h-9 rounded-lg text-[0.84rem] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                Create Account
              </button>
            </div>

            {/* Email & Password Form */}
            <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-3" noValidate>
              <div className="space-y-1">
                <label htmlFor="zyro-auth-email" className="block text-[0.8rem] font-semibold text-[#374151]">
                  Gmail / Email
                </label>
                <div className="relative">
                  <Mail
                    className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="zyro-auth-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@gmail.com"
                    className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-[#D1D5DB] bg-white text-[0.9rem] text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="zyro-auth-password"
                    className="block text-[0.8rem] font-semibold text-[#374151]"
                  >
                    Password
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setLocalError(null);
                        void sendPasswordReset(email);
                      }}
                      className="text-[0.76rem] font-semibold text-[#0284C7] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="zyro-auth-password"
                    type="password"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter your password'}
                    className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-[#D1D5DB] bg-white text-[0.9rem] text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                  />
                </div>
              </div>

              {authNotice && (
                <div className="rounded-xl border border-[#86EFAC] bg-[#F0FDF4] px-3.5 py-2.5 text-[0.8rem] text-[#166534]">
                  {authNotice}
                </div>
              )}

              {displayError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3.5 py-2.5 text-[0.8rem] text-[#991B1B]"
                >
                  {displayError}
                </div>
              )}

              <button
                type="submit"
                disabled={isSigningIn}
                className="btn-hd-primary w-full h-11 text-[0.92rem] rounded-xl cursor-pointer disabled:opacity-60"
              >
                {isSigningIn
                  ? 'Please wait…'
                  : mode === 'login'
                    ? 'Sign In'
                    : 'Create Account'}
              </button>
            </form>

            {/* Divider */}
            <div className="relative flex items-center py-0.5">
              <div className="flex-grow border-t border-[#E5E7EB]" />
              <span className="shrink-0 mx-3 text-[0.72rem] font-bold uppercase tracking-wider text-[#9CA3AF]">
                or
              </span>
              <div className="flex-grow border-t border-[#E5E7EB]" />
            </div>

            {/* Google Sign-In Button */}
            <button
              type="button"
              onClick={() => void handleGoogleSignIn()}
              disabled={isSigningIn}
              className="w-full h-11 px-4 rounded-xl border-2 border-[#D1D5DB] bg-white hover:bg-[#F9FAFB] active:translate-y-[1px] text-[#0F172A] text-[0.9rem] font-bold shadow-[0_3px_0_#E5E7EB] inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
            >
              <GoogleMark />
              <span>Continue with Google</span>
            </button>

            <div className="flex items-start gap-2 rounded-xl bg-[#F0F9FF] border border-[#BAE6FD] px-3 py-2 text-[0.74rem] text-[#0369A1] leading-[1.45]">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#0284C7]" aria-hidden="true" />
              <span>
                New email accounts must verify via the link sent to their Gmail inbox. Verified accounts stay signed in automatically on return.
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
