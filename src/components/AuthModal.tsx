import { ShieldCheck, X } from 'lucide-react';
import zyroIcon from '../assets/images/zyroai_site_icon_1798559063728.jpg';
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
  const { signInWithGoogle, isSigningIn, authError, clearAuthError } = useFirebase();

  if (!open) return null;

  const handleGoogleSignIn = async () => {
    clearAuthError();
    const ok = await signInWithGoogle();
    if (ok) {
      onSignedIn?.();
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/45"
      role="dialog"
      aria-modal="true"
      aria-labelledby="zyro-auth-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[392px] rounded-[28px] bg-white border border-[#E5E7EB] shadow-[0_24px_60px_rgba(15,23,42,0.22)] p-6 sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => {
            clearAuthError();
            onClose();
          }}
          aria-label="Close sign in dialog"
          className="absolute right-4 top-4 w-9 h-9 rounded-full inline-flex items-center justify-center text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        {/* Brand icon & website name */}
        <div className="flex flex-col items-center text-center space-y-2.5 pb-6">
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
          <p className="text-[0.88rem] text-[#4B5563] max-w-[290px] leading-[1.5]">
            Sign in with your verified Google account to save your profile and Pro access permanently.
          </p>
        </div>

        <div className="space-y-4">
          {authError && (
            <div
              role="alert"
              className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3.5 py-2.5 text-[0.82rem] text-[#991B1B]"
            >
              {authError}
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleGoogleSignIn()}
            disabled={isSigningIn}
            className="w-full h-12 px-4 rounded-xl border-2 border-[#D1D5DB] bg-white hover:bg-[#F9FAFB] active:translate-y-[1px] text-[#0F172A] text-[0.94rem] font-bold shadow-[0_3px_0_#E5E7EB] inline-flex items-center justify-center gap-3 transition-colors cursor-pointer disabled:opacity-60"
          >
            <GoogleMark />
            <span>{isSigningIn ? 'Signing in with Google…' : 'Continue with Google'}</span>
          </button>

          <div className="flex items-start gap-2 rounded-xl bg-[#F0F9FF] border border-[#BAE6FD] px-3.5 py-2.5 text-[0.78rem] text-[#0369A1] leading-[1.45]">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#0284C7]" aria-hidden="true" />
            <span>
              Only real, verified Gmail and Google accounts are accepted. Returning users keep their account and Pro subscription automatically.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
