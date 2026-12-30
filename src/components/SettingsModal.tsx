import { useState } from 'react';
import {
  Crown,
  Home,
  LogIn,
  LogOut,
  Plus,
  ShieldCheck,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import type { AuthenticatedUser } from './AuthModal';
import { ProAvatar } from './ProAvatar';

export type KhmerFontOption = 'google-sans' | 'kantumruy' | 'noto-khmer';

interface SettingsModalProps {
  open: boolean;
  user: AuthenticatedUser | null;
  khmerFont: KhmerFontOption;
  conversationCount: number;
  onClose: () => void;
  onOpenAuth: () => void;
  onOpenUpgrade: () => void;
  onSignOut: () => void;
  onKhmerFontChange: (font: KhmerFontOption) => void;
  onNewChat: () => void;
  onGoHome: () => void;
  onClearAllChats: () => void;
}

const FONT_OPTIONS: Array<{ id: KhmerFontOption; label: string; sample: string }> = [
  { id: 'google-sans', label: 'Google Sans', sample: 'សួស្តី ZYROAI' },
  { id: 'kantumruy', label: 'Kantumruy Pro', sample: 'សួស្តី ZYROAI' },
  { id: 'noto-khmer', label: 'Noto Sans Khmer', sample: 'សួស្តី ZYROAI' },
];

export function SettingsModal({
  open,
  user,
  khmerFont,
  conversationCount,
  onClose,
  onOpenAuth,
  onOpenUpgrade,
  onSignOut,
  onKhmerFontChange,
  onNewChat,
  onGoHome,
  onClearAllChats,
}: SettingsModalProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0F172A]/45 backdrop-blur-[3px] overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="zyro-settings-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[520px] rounded-[28px] bg-white border border-[#E5E7EB] shadow-[0_24px_64px_rgba(15,23,42,0.24)] p-5 sm:p-6 my-auto max-h-[92dvh] overflow-y-auto space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="zyro-settings-title"
              className="text-[1.35rem] font-extrabold tracking-[-0.025em] text-[#0F172A]"
            >
              Settings
            </h2>
            <p className="text-[0.84rem] text-[#6B7280]">
              Account, Pro billing, typography, and workspace controls.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings menu"
            className="w-9 h-9 rounded-full inline-flex items-center justify-center text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Account Section */}
        <section className="rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] p-4 space-y-3">
          <h3 className="text-[0.78rem] font-bold uppercase tracking-wider text-[#64748B]">
            Account
          </h3>
          {user ? (
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <ProAvatar
                  email={user.email}
                  isPro={user.isPro}
                  isAdmin={user.isAdmin}
                  size="md"
                  useLogo={user.isPro}
                />
                <div className="min-w-0">
                  <p className="text-[0.9rem] font-bold text-[#0F172A] truncate">
                    {user.email}
                  </p>
                  <p className="text-[0.78rem] text-[#4B5563]">
                    {user.isAdmin
                      ? 'Owner Admin · Free Pro'
                      : user.isPro
                        ? 'ZYROAI Pro Active'
                        : 'Free Plan'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onSignOut();
                  onClose();
                }}
                className="btn-liquid-glass h-9 px-3.5 text-[0.8rem] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[0.85rem] text-[#4B5563]">
                Sign in to link your Pro subscription and profile badge.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth();
                }}
                className="btn-hd-primary h-10 px-4 text-[0.84rem] rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span>Sign In</span>
              </button>
            </div>
          )}
        </section>

        {/* Pro Subscription & Billing */}
        <section className="rounded-2xl border border-[#D9F99D] bg-gradient-to-br from-[#F7FEE7] via-white to-[#ECFCCB]/60 p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-0.5">
              <h3 className="text-[0.95rem] font-extrabold text-[#1A3A00] flex items-center gap-1.5">
                {user?.isPro ? (
                  <ShieldCheck className="w-4 h-4 text-[#4D7C0F]" aria-hidden="true" />
                ) : (
                  <Crown className="w-4 h-4 text-[#4D7C0F]" aria-hidden="true" />
                )}
                <span>{user?.isPro ? 'ZYROAI Pro Active' : 'Upgrade to ZYROAI Pro'}</span>
              </h3>
              <p className="text-[0.8rem] text-[#3F6212] tabular-nums">
                {user?.isAdmin
                  ? 'Free unlimited owner access enabled.'
                  : user?.isPro
                    ? 'Stronger reasoning, code verification, maps & document studio unlocked.'
                    : '$6 / month · $25 / 6 months · $48 / year via ABA KHQR'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenUpgrade();
            }}
            className="btn-hd-banana w-full h-11 px-5 text-[0.9rem] inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Crown className="w-4 h-4" aria-hidden="true" />
            <span>{user?.isPro ? 'View Pro Plans & Benefits' : 'Upgrade to Pro — Pay with KHQR'}</span>
          </button>
        </section>

        {/* Khmer Font Selector */}
        <section className="space-y-2.5">
          <div className="flex items-center gap-1.5 text-[0.78rem] font-bold uppercase tracking-wider text-[#64748B]">
            <Type className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Khmer &amp; Code Comment Font</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {FONT_OPTIONS.map((opt) => {
              const active = khmerFont === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onKhmerFontChange(opt.id)}
                  className={`rounded-xl border-2 px-3 py-2.5 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-[#65A30D] bg-[#F7FEE7] text-[#1A3A00]'
                      : 'border-[#E5E7EB] bg-white text-[#374151] hover:border-[#BEF264]'
                  }`}
                >
                  <p className="text-[0.8rem] font-bold truncate">{opt.label}</p>
                  <p
                    className="text-[0.76rem] text-[#4B5563] mt-0.5 truncate"
                    style={{
                      fontFamily:
                        opt.id === 'google-sans'
                          ? '"Google Sans", "Noto Sans Khmer", sans-serif'
                          : opt.id === 'kantumruy'
                            ? '"Kantumruy Pro", sans-serif'
                            : '"Noto Sans Khmer", sans-serif',
                    }}
                  >
                    {opt.sample}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Workspace Quick Actions (New Chat, Exit to Home, Clear History) */}
        <section className="pt-3 border-t border-[#E5E7EB] space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                onNewChat();
                onClose();
              }}
              className="btn-liquid-glass h-10 px-4 text-[0.83rem] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>New Chat</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onGoHome();
                onClose();
              }}
              className="btn-liquid-glass h-10 px-4 text-[0.83rem] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Home className="w-4 h-4" aria-hidden="true" />
              <span>Exit to Home</span>
            </button>
          </div>

          {conversationCount > 0 && (
            <div className="pt-1">
              {confirmClear ? (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-3 py-2">
                  <span className="text-[0.8rem] font-semibold text-[#991B1B]">
                    Delete all {conversationCount} chats?
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onClearAllChats();
                        setConfirmClear(false);
                        onClose();
                      }}
                      className="btn-voice-recording h-7 px-3 text-[0.74rem] rounded-full cursor-pointer whitespace-nowrap"
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="btn-liquid-glass h-7 px-3 text-[0.74rem] cursor-pointer whitespace-nowrap"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="w-full h-9 px-3 rounded-xl text-[0.8rem] font-semibold text-[#DC2626] hover:bg-[#FEF2F2] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Clear all chat history ({conversationCount})</span>
                </button>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
