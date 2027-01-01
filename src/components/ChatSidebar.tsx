import { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  Crown,
  Home,
  LogIn,
  LogOut,
  MessageSquare,
  Plus,
  Search,
  Settings,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { formatShortDate, type ChatConversation } from '../types';
import { filterConversations } from '../utils/chatStorage';
import type { AuthenticatedUser } from './AuthModal';
import { ProAvatar } from './ProAvatar';
import { ZyroLogo } from './ZyroLogo';
import { CambodiaFlag, UsFlag } from './FlagIcons';
import { SIDEBAR_COPY, type UiLang } from '../utils/i18n';

interface ChatSidebarProps {
  conversations: ChatConversation[];
  activeId: string | null;
  isDesktopOpen: boolean;
  isMobileOpen: boolean;
  user: AuthenticatedUser | null;
  savedAccounts?: AuthenticatedUser[];
  lang: UiLang;
  onChangeLang: (lang: UiLang) => void;
  onCloseMobile: () => void;
  onCloseDesktop: () => void;
  onGoHome: () => void;
  onNewChat: () => void;
  onSelectChat: (id: string) => void;
  onDeleteChat: (id: string) => void;
  onClearAllChats: () => void;
  onOpenAuth: () => void;
  onSwitchAccount?: (userId: string) => void;
  onRemoveSavedAccount?: (userId: string) => void;
  onOpenUpgrade: () => void;
  onSignOut: () => void;
}

export function ChatSidebar({
  conversations,
  activeId,
  isDesktopOpen,
  isMobileOpen,
  user,
  savedAccounts = [],
  lang,
  onChangeLang,
  onCloseMobile,
  onCloseDesktop,
  onGoHome,
  onNewChat,
  onSelectChat,
  onDeleteChat,
  onClearAllChats,
  onOpenAuth,
  onSwitchAccount,
  onRemoveSavedAccount,
  onOpenUpgrade,
  onSignOut,
}: ChatSidebarProps) {
  const t = SIDEBAR_COPY[lang];
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [settingsExpanded, setSettingsExpanded] = useState(true);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);

  const filtered = useMemo(
    () => filterConversations(conversations, searchQuery),
    [conversations, searchQuery]
  );

  const sidebarContent = (
    <div className="h-full flex flex-col bg-[#F6FCEF] border-r border-[#E5E7EB] w-[288px]">
      {/* Brand header */}
      <div className="px-4 pt-3.5 pb-2.5 flex items-center justify-between gap-2 shrink-0 border-b border-[#E5E7EB]/80 bg-white">
        <button
          type="button"
          onClick={() => {
            onGoHome();
            onCloseMobile();
          }}
          className="flex items-center min-w-0 cursor-pointer"
        >
          <ZyroLogo size="md" />
        </button>

        <button
          type="button"
          onClick={() => {
            if (window.innerWidth >= 1024) onCloseDesktop();
            onCloseMobile();
          }}
          aria-label={t.closeMenu}
          className="w-8 h-8 rounded-full inline-flex items-center justify-center text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Scrollable left-menu stack: 1. Settings & Account, 2. New Chat, 3. Search & Chats */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden chat-scroll px-3.5 py-3 space-y-3">
        {/* 1. Settings & Account (first inside menu as requested) */}
        <section
          aria-label={t.settings}
          className="rounded-2xl bg-white border border-[#E5E7EB] overflow-hidden shadow-[0_2px_8px_rgba(15,23,42,0.04)]"
        >
          <button
            type="button"
            onClick={() => setSettingsExpanded((prev) => !prev)}
            aria-expanded={settingsExpanded}
            className="w-full flex items-center justify-between gap-2 px-3 py-2.5 hover:bg-[#F9FAFB] transition-colors cursor-pointer text-left"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Settings className="w-4 h-4 text-[#374151] shrink-0" aria-hidden="true" />
              <span className="text-[0.86rem] font-bold text-[#0F172A]">{t.settings}</span>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-[#6B7280] transition-transform duration-150 shrink-0 ${
                settingsExpanded ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {settingsExpanded && (
            <div className="px-3 pb-3 pt-1 space-y-2.5 border-t border-[#F3F4F6]">
              {/* Account */}
              {user ? (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center gap-2.5">
                    <ProAvatar
                      email={user.email}
                      isPro={user.isPro}
                      isAdmin={user.isAdmin}
                      size="sm"
                      useLogo={user.isPro}
                      photoURL={user.photoURL}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-[0.8rem] font-bold text-[#0F172A] truncate">
                        {user.displayName || user.email.split('@')[0]}
                      </p>
                      <p className="text-[0.7rem] text-[#6B7280] truncate">{user.email}</p>
                      <p className="text-[0.68rem] font-semibold text-[#0369A1]">
                        {user.isAdmin ? t.adminPro : user.isPro ? t.proActive : t.freePlan}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setConfirmSignOut((prev) => !prev)}
                      aria-label={t.signOut}
                      title={t.signOut}
                      className={`w-8 h-8 rounded-lg border inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                        confirmSignOut
                          ? 'border-[#FCA5A5] bg-[#FEF2F2] text-[#DC2626]'
                          : 'border-[#E5E7EB] text-[#6B7280] hover:text-[#DC2626] hover:bg-[#FEF2F2]'
                      }`}
                    >
                      <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Inline accidental-logout safeguard */}
                  {confirmSignOut && (
                    <div className="flex items-center justify-between gap-1.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-2.5 py-2">
                      <span className="text-[0.72rem] font-semibold text-[#991B1B] leading-tight">
                        {t.signOutConfirm}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmSignOut(false);
                            onSignOut();
                            onCloseMobile();
                          }}
                          className="px-2 py-0.5 rounded-md bg-[#DC2626] text-white text-[0.7rem] font-bold cursor-pointer"
                        >
                          {t.yes}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmSignOut(false)}
                          className="px-2 py-0.5 rounded-md bg-white border border-[#E5E7EB] text-[#374151] text-[0.7rem] font-semibold cursor-pointer"
                        >
                          {t.no}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Switch Account trigger & expandable multi-account list */}
                  <button
                    type="button"
                    onClick={() => setSwitcherOpen((prev) => !prev)}
                    aria-expanded={switcherOpen}
                    className="w-full h-8 px-2.5 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] hover:bg-[#F3F4F6] text-[0.76rem] font-semibold text-[#374151] inline-flex items-center justify-between gap-2 transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                      <Users className="w-3.5 h-3.5 text-[#0284C7] shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {t.switchAccount}
                        {savedAccounts.length > 1 ? ` (${savedAccounts.length})` : ''}
                      </span>
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-[#6B7280] transition-transform shrink-0 ${
                        switcherOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {switcherOpen && (
                    <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-1.5 space-y-1">
                      {savedAccounts.map((acc) => {
                        const isActive = acc.id === user.id;
                        return (
                          <div
                            key={acc.id}
                            className={`flex items-center gap-1.5 rounded-lg px-2 py-1.5 ${
                              isActive ? 'bg-white border border-[#BAE6FD]' : 'hover:bg-white'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                if (!isActive && onSwitchAccount) {
                                  onSwitchAccount(acc.id);
                                  onCloseMobile();
                                }
                                setSwitcherOpen(false);
                              }}
                              className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer"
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
                                <p className="text-[0.74rem] font-bold text-[#0F172A] truncate">
                                  {acc.displayName || acc.email.split('@')[0]}
                                </p>
                                <p className="text-[0.65rem] text-[#6B7280] truncate">
                                  {acc.email}
                                </p>
                              </div>
                              {isActive && (
                                <Check
                                  className="w-3.5 h-3.5 text-[#0284C7] shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                            {!isActive && onRemoveSavedAccount && (
                              <button
                                type="button"
                                onClick={() => onRemoveSavedAccount(acc.id)}
                                aria-label={t.removeAccount}
                                title={t.removeAccount}
                                className="w-6 h-6 rounded-md inline-flex items-center justify-center text-[#9CA3AF] hover:text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-3 h-3" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        );
                      })}

                      <button
                        type="button"
                        onClick={() => {
                          setSwitcherOpen(false);
                          onCloseMobile();
                          onOpenAuth();
                        }}
                        className="w-full h-8 px-2 rounded-lg text-[0.74rem] font-semibold text-[#0284C7] hover:bg-[#EFF6FF] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <UserPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{t.addAccount}</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onCloseMobile();
                    onOpenAuth();
                  }}
                  className="mt-1 w-full h-9 px-3 rounded-xl border border-[#D1D5DB] bg-[#F9FAFB] hover:bg-[#F3F4F6] text-[0.82rem] font-bold text-[#0F172A] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5 text-[#0284C7]" aria-hidden="true" />
                  <span>{t.signIn}</span>
                </button>
              )}

              {/* Dedicated Standalone Pro Billing Screen Trigger (Banana-leaf green) */}
              <button
                type="button"
                onClick={() => {
                  onCloseMobile();
                  onOpenUpgrade();
                }}
                className="btn-hd-banana w-full h-10 px-3 text-[0.82rem] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Crown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{user?.isPro ? t.viewPro : t.upgradePro}</span>
              </button>

              {/* Bilingual Flag Language Switcher */}
              <div className="pt-1.5 border-t border-[#F3F4F6] space-y-1.5">
                <p className="px-1 text-[0.7rem] font-semibold text-[#6B7280]">{t.language}</p>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onChangeLang('en')}
                    className={`h-8 px-2 rounded-lg text-[0.78rem] font-semibold inline-flex items-center justify-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap ${
                      lang === 'en'
                        ? 'bg-[#EFF6FF] border-[#0A6CFF]/50 text-[#0A6CFF]'
                        : 'bg-white border-[#E5E7EB] text-[#374151] hover:bg-[#F9FAFB]'
                    }`}
                  >
                    <UsFlag className="w-4 h-3" />
                    <span>English</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeLang('km')}
                    className={`h-8 px-2 rounded-lg text-[0.78rem] font-semibold inline-flex items-center justify-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap ${
                      lang === 'km'
                        ? 'bg-[#EFF6FF] border-[#0A6CFF]/50 text-[#0A6CFF]'
                        : 'bg-white border-[#E5E7EB] text-[#374151] hover:bg-[#F9FAFB]'
                    }`}
                  >
                    <CambodiaFlag className="w-4 h-3" />
                    <span>ខ្មែរ</span>
                  </button>
                </div>
              </div>

              {/* Workspace actions: Exit to Home & Clear all */}
              <div className="pt-1.5 border-t border-[#F3F4F6] space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onGoHome();
                    onCloseMobile();
                  }}
                  className="w-full h-8 px-2.5 rounded-lg text-[0.78rem] font-semibold text-[#374151] hover:bg-[#F3F4F6] inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Home className="w-3.5 h-3.5 text-[#6B7280]" aria-hidden="true" />
                  <span>{t.exitHome}</span>
                </button>

                {conversations.length > 0 && (
                  confirmClearAll ? (
                    <div className="flex items-center justify-between gap-1.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-2.5 py-1.5">
                      <span className="text-[0.72rem] font-semibold text-[#991B1B]">
                        {t.clearAllAsk} ({conversations.length})?
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onClearAllChats();
                            setConfirmClearAll(false);
                            onCloseMobile();
                          }}
                          className="px-2 py-0.5 rounded-md bg-[#DC2626] text-white text-[0.7rem] font-bold cursor-pointer"
                        >
                          {t.yes}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClearAll(false)}
                          className="px-2 py-0.5 rounded-md bg-white border border-[#E5E7EB] text-[#374151] text-[0.7rem] font-semibold cursor-pointer"
                        >
                          {t.no}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(true)}
                      className="w-full h-8 px-2.5 rounded-lg text-[0.78rem] font-semibold text-[#DC2626] hover:bg-[#FEF2F2] inline-flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.clearHistory}</span>
                    </button>
                  )
                )}
              </div>
            </div>
          )}
        </section>

        {/* 2. New Chat (moved to left menu below Settings) */}
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="btn-hd-primary w-full h-10 px-4 inline-flex items-center justify-center gap-2 text-[0.88rem] whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#58CC02] focus-visible:ring-offset-2"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
          <span>{t.newChat}</span>
        </button>

        {/* 3. Search box */}
        <div className="relative">
          <Search
            className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <label htmlFor="chat-search-input" className="sr-only">
            {t.searchLabel}
          </label>
          <input
            id="chat-search-input"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full h-9 pl-9 pr-3 rounded-full bg-white border border-[#E5E7EB] text-[0.84rem] text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#58CC02] focus:outline-none"
          />
        </div>

        {/* 4. Conversation list */}
        <div className="pt-1">
          <p className="px-2 pb-2 text-[0.72rem] font-bold uppercase tracking-wider text-[#3B8700]/80">
            {t.chatsHeading} ({filtered.length})
          </p>

          {filtered.length === 0 ? (
            <p className="px-2.5 py-5 text-[0.82rem] text-[#6B7280] text-center leading-[1.55]">
              {conversations.length === 0 ? t.noChats : t.noMatches}
            </p>
          ) : (
            <ul className="space-y-1.5">
              {filtered.map((conv) => {
                const isActive = conv.id === activeId;
                const isConfirming = confirmDeleteId === conv.id;
                return (
                  <li
                    key={conv.id}
                    className={`rounded-2xl transition-colors ${
                      isActive
                        ? 'bg-[#E9FBE0] border border-[#8ED94A]'
                        : 'bg-white hover:bg-white border border-[#E5E7EB]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 px-2.5 py-2">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectChat(conv.id);
                          onCloseMobile();
                        }}
                        className="flex-1 min-w-0 text-left flex items-start gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#58CC02] rounded-xl"
                      >
                        <MessageSquare
                          className={`w-4 h-4 mt-0.5 shrink-0 ${
                            isActive ? 'text-[#3B8700]' : 'text-[#58CC02]'
                          }`}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="text-[0.84rem] font-semibold text-[#111827] truncate">
                            {conv.title}
                          </p>
                          <p className="text-[0.7rem] text-[#6B7280] truncate">
                            {formatShortDate(conv.updatedAt)}
                          </p>
                        </div>
                      </button>

                      {isConfirming ? (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteChat(conv.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-0.5 bg-[#DC2626] text-white text-[0.7rem] font-bold rounded-full cursor-pointer whitespace-nowrap"
                          >
                            {t.deleteBtn}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-0.5 bg-[#F3F4F6] text-[#374151] text-[0.7rem] font-semibold rounded-full cursor-pointer whitespace-nowrap"
                          >
                            {t.no}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(conv.id)}
                          aria-label={`Delete chat ${conv.title}`}
                          className="w-7 h-7 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer text-[#6B7280] hover:text-[#DC2626] hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside
        aria-label="Menu and conversation history"
        className={`hidden lg:block shrink-0 transition-[width,opacity] duration-200 overflow-hidden ${
          isDesktopOpen ? 'w-[288px] opacity-100' : 'w-0 opacity-0 pointer-events-none'
        }`}
      >
        {sidebarContent}
      </aside>

      {isMobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <button
            type="button"
            aria-label="Close menu"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-[#0F172A]/40 cursor-pointer"
          />
          <aside className="relative z-10 h-full shadow-2xl">{sidebarContent}</aside>
        </div>
      )}
    </>
  );
}
