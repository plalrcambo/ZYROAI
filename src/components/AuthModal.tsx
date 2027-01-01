import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, Eye, EyeOff, Loader2, Lock, Mail, Trash2, X } from 'lucide-react';
import zyroIcon from '../assets/images/zyroai_site_icon_1798559063728.jpg';
import { isValidEmail } from '../utils/plans';
import { AUTH_COPY, type UiLang } from '../utils/i18n';
import { ProAvatar } from './ProAvatar';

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
  lang?: UiLang;
  activeUserId?: string | null;
  savedAccounts?: AuthenticatedUser[];
  rememberedEmails?: string[];
  onClose: () => void;
  onAuthenticated?: (
    user: AuthenticatedUser,
    token: string,
    savedAccounts?: AuthenticatedUser[]
  ) => void;
  onSwitchAccount?: (userId: string) => Promise<void> | void;
  onRemoveSavedAccount?: (userId: string) => Promise<void> | void;
}

export function AuthModal({
  open,
  lang = 'en',
  activeUserId = null,
  savedAccounts = [],
  rememberedEmails = [],
  onClose,
  onAuthenticated,
  onSwitchAccount,
  onRemoveSavedAccount,
}: AuthModalProps) {
  const t = AUTH_COPY[lang];
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setNotice(null);
    if (!email && rememberedEmails.length > 0 && savedAccounts.length === 0) {
      setEmail(rememberedEmails[0]);
    }
  }, [open, rememberedEmails, savedAccounts.length]);

  if (!open) return null;

  const savedEmailSet = new Set(savedAccounts.map((acc) => acc.email.toLowerCase()));
  const hintEmails = rememberedEmails.filter((em) => !savedEmailSet.has(em.toLowerCase()));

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

  const handleQuickSwitch = async (userId: string) => {
    if (!onSwitchAccount || switchingId) return;
    setError(null);
    setNotice(null);
    setSwitchingId(userId);
    try {
      await onSwitchAccount(userId);
      onClose();
    } catch {
      setError(t.genericError);
    } finally {
      setSwitchingId(null);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    setError(null);
    setNotice(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!isValidEmail(normalizedEmail)) {
      setError(t.invalidEmail);
      return;
    }
    if (mode === 'register' && password.length < 6) {
      setError(t.shortPassword);
      return;
    }
    if (!password) {
      setError(t.missingPassword);
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const response = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ email: normalizedEmail, password }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        token?: string;
        user?: AuthenticatedUser;
        savedAccounts?: AuthenticatedUser[];
        error?: string;
        code?: string;
      };

      if (!response.ok) {
        if (mode === 'register' && payload.code === 'email_exists') {
          setMode('login');
          setPassword('');
          setNotice(t.existsNotice);
          window.setTimeout(() => passwordInputRef.current?.focus(), 0);
          return;
        }
        if (mode === 'login' && payload.code === 'account_not_found') {
          setMode('register');
          setNotice(t.notFoundNotice);
          window.setTimeout(() => passwordInputRef.current?.focus(), 0);
          return;
        }
        setError(payload.error || t.genericError);
        return;
      }

      if (!payload.token || !payload.user) {
        setError(t.sessionError);
        return;
      }

      setPassword('');
      onAuthenticated?.(payload.user, payload.token, payload.savedAccounts);
      onClose();
    } catch {
      setError(t.networkError);
    } finally {
      submittingRef.current = false;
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
        className="relative w-full max-w-[408px] rounded-[28px] bg-white border border-[#E5E7EB] shadow-[0_24px_60px_rgba(15,23,42,0.22)] p-6 sm:p-7 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={handleClose}
          aria-label={t.closeLabel}
          className="absolute right-4 top-4 w-9 h-9 rounded-full inline-flex items-center justify-center text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        {/* Brand icon & website name */}
        <div className="flex flex-col items-center text-center space-y-2 pb-4">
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
            className="text-[1.42rem] font-extrabold tracking-[-0.03em] leading-none"
          >
            <span className="text-[#0F172A]">ZYRO</span>
            <span className="bg-gradient-to-r from-[#0284C7] via-[#06B6D4] to-[#46A302] bg-clip-text text-transparent">
              AI
            </span>
          </h2>
          <p className="text-[0.84rem] text-[#4B5563]">
            {savedAccounts.length > 0
              ? t.subtitleAddAccount
              : mode === 'login'
                ? t.subtitleLogin
                : t.subtitleRegister}
          </p>
        </div>

        <div className="space-y-4">
          {/* Active accounts on this device — 1-tap instant switch */}
          {savedAccounts.length > 0 && (
            <div className="space-y-2">
              <div className="flex flex-col gap-0.5 px-0.5">
                <p className="text-[0.76rem] font-bold text-[#374151]">{t.savedAccountsTitle}</p>
                <span className="text-[0.7rem] text-[#6B7280]">{t.savedAccountsHint}</span>
              </div>
              <ul className="space-y-1.5">
                {savedAccounts.map((acc) => {
                  const isActive = acc.id === activeUserId;
                  const isSwitching = switchingId === acc.id;
                  return (
                    <li
                      key={acc.id}
                      className={`flex items-center gap-2 rounded-2xl border p-2 transition-colors ${
                        isActive
                          ? 'bg-[#F0F9FF] border-[#7DD3FC]'
                          : 'bg-[#F9FAFB] border-[#E5E7EB] hover:bg-white hover:border-[#0284C7]/50'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={Boolean(switchingId)}
                        onClick={() => void handleQuickSwitch(acc.id)}
                        className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer disabled:opacity-70"
                      >
                        <ProAvatar
                          email={acc.email}
                          isPro={acc.isPro}
                          isAdmin={acc.isAdmin}
                          size="sm"
                          useLogo={acc.isPro}
                          photoURL={acc.photoURL}
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-[0.82rem] font-bold text-[#0F172A] truncate">
                            {acc.displayName || acc.email.split('@')[0]}
                          </p>
                          <p className="text-[0.71rem] text-[#6B7280] truncate">{acc.email}</p>
                        </div>
                        {isSwitching ? (
                          <Loader2 className="w-4 h-4 text-[#0284C7] animate-spin shrink-0" />
                        ) : isActive ? (
                          <span className="inline-flex items-center gap-1 text-[0.7rem] font-bold text-[#0369A1] shrink-0 px-2 py-0.5 rounded-full bg-white border border-[#BAE6FD]">
                            <Check className="w-3 h-3" aria-hidden="true" />
                            <span>{t.activeBadge}</span>
                          </span>
                        ) : null}
                      </button>

                      {onRemoveSavedAccount && (
                        <button
                          type="button"
                          onClick={() => void onRemoveSavedAccount(acc.id)}
                          aria-label={t.removeLabel}
                          title={t.removeLabel}
                          className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-[#9CA3AF] hover:text-[#DC2626] hover:bg-[#FEF2F2] transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>

              <div className="relative py-1 flex items-center">
                <div className="flex-1 border-t border-[#E5E7EB]" />
                <span className="px-2.5 text-[0.7rem] font-medium text-[#6B7280]">
                  {t.orUseAnother}
                </span>
                <div className="flex-1 border-t border-[#E5E7EB]" />
              </div>
            </div>
          )}

          {/* Non-sensitive remembered email chips (tap to pre-fill email) */}
          {hintEmails.length > 0 && savedAccounts.length === 0 && (
            <div className="space-y-1.5">
              <p className="text-[0.72rem] font-semibold text-[#6B7280]">{t.rememberedTitle}</p>
              <div className="flex flex-wrap gap-1.5">
                {hintEmails.slice(0, 4).map((em) => {
                  const selected = email.trim().toLowerCase() === em.toLowerCase();
                  return (
                    <button
                      key={em}
                      type="button"
                      onClick={() => {
                        setEmail(em);
                        setMode('login');
                        setError(null);
                        setNotice(null);
                        window.setTimeout(() => passwordInputRef.current?.focus(), 0);
                      }}
                      className={`max-w-full px-2.5 py-1 rounded-full text-[0.73rem] font-medium border truncate transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#EFF6FF] border-[#0284C7] text-[#0369A1]'
                          : 'bg-[#F9FAFB] border-[#E5E7EB] text-[#374151] hover:bg-[#F3F4F6]'
                      }`}
                    >
                      {em}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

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
              {t.tabLogin}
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
              {t.tabRegister}
            </button>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3" noValidate>
            <div className="space-y-1">
              <label
                htmlFor="zyro-auth-email"
                className="block text-[0.8rem] font-semibold text-[#374151]"
              >
                {t.emailLabel}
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
                {t.passwordLabel}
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
                  placeholder={
                    mode === 'register' ? t.passwordPlaceholderRegister : t.passwordPlaceholderLogin
                  }
                  className="w-full h-11 pl-10 pr-10 rounded-xl border border-[#D1D5DB] bg-white text-[0.9rem] text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? t.hidePassword : t.showPassword}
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
              className="btn-hd-primary w-full h-11 text-[0.92rem] rounded-xl cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>
                {submitting
                  ? t.submitWait
                  : mode === 'login'
                    ? t.submitLogin
                    : t.submitRegister}
              </span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
