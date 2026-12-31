import { useRef, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Lock, Mail, X } from 'lucide-react';
import zyroIcon from '../assets/images/zyroai_site_icon_1798559063728.jpg';
import { isValidEmail } from '../utils/plans';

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
  onAuthenticated?: (user: AuthenticatedUser, token: string) => void;
}

export function AuthModal({ open, onClose, onAuthenticated }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleClose = () => {
    setError(null);
    setNotice(null);
    onClose();
  };

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setError(null);
    setNotice(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!isValidEmail(normalizedEmail)) {
      setError('Please enter a valid Gmail or email address.');
      return;
    }
    if (mode === 'register' && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalizedEmail, password }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        token?: string;
        user?: AuthenticatedUser;
        error?: string;
        code?: string;
      };

      if (!response.ok) {
        if (mode === 'register' && payload.code === 'email_exists') {
          setMode('login');
          setPassword('');
          setNotice('This email is already registered. Enter your password to sign in.');
          window.setTimeout(() => passwordInputRef.current?.focus(), 0);
          return;
        }
        if (mode === 'login' && payload.code === 'account_not_found') {
          setMode('register');
          setNotice('No account found for this email yet. Set a password to create one.');
          window.setTimeout(() => passwordInputRef.current?.focus(), 0);
          return;
        }
        setError(payload.error || 'Could not complete sign in. Please try again.');
        return;
      }

      if (!payload.token || !payload.user) {
        setError('Could not start your session. Please try again.');
        return;
      }

      setPassword('');
      onAuthenticated?.(payload.user, payload.token);
      onClose();
    } catch {
      setError('Network error. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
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
        className="relative w-full max-w-[404px] rounded-[28px] bg-white border border-[#E5E7EB] shadow-[0_24px_60px_rgba(15,23,42,0.22)] p-6 sm:p-7 my-auto"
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
          <div className="w-15 h-15 rounded-[19px] overflow-hidden shadow-[0_12px_28px_rgba(2,132,199,0.28)] ring-2 ring-[#E0F2FE]">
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
            {mode === 'login' ? 'Sign in to your account' : 'Create your account'}
          </p>
        </div>

        <div className="space-y-4">
          {/* Sign In | Create Account Switch */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F3F4F6]">
            <button
              type="button"
              onClick={() => switchMode('login')}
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
              onClick={() => switchMode('register')}
              className={`h-9 rounded-lg text-[0.84rem] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3" noValidate>
            <div className="space-y-1">
              <label
                htmlFor="zyro-auth-email"
                className="block text-[0.8rem] font-semibold text-[#374151]"
              >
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
              <label
                htmlFor="zyro-auth-password"
                className="block text-[0.8rem] font-semibold text-[#374151]"
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  ref={passwordInputRef}
                  id="zyro-auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'Minimum 6 characters' : 'Enter your password'}
                  className="w-full h-11 pl-10 pr-10 rounded-xl border border-[#D1D5DB] bg-white text-[0.9rem] text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg inline-flex items-center justify-center text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {notice && (
              <div className="rounded-xl border border-[#BAE6FD] bg-[#F0F9FF] px-3.5 py-2.5 text-[0.8rem] text-[#0369A1]">
                {notice}
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3.5 py-2.5 text-[0.8rem] text-[#991B1B]"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn-hd-primary w-full h-11 text-[0.92rem] rounded-xl cursor-pointer disabled:opacity-60"
            >
              {submitting
                ? 'Please wait…'
                : mode === 'login'
                  ? 'Sign In'
                  : 'Create Account & Sign In'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
