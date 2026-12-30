import { useMemo, useState } from 'react';
import {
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
  Type,
  X,
} from 'lucide-react';
import { formatShortDate, type ChatConversation } from '../types';
import { filterConversations } from '../utils/chatStorage';
import type { AuthenticatedUser } from './AuthModal';
import type { KhmerFontOption } from './FirebaseProvider';
import { ProAvatar } from './ProAvatar';
import { ZyroLogo } from './ZyroLogo';

interface ChatSidebarProps {
  conversations: ChatConversation[];
  activeId: string | null;
  isDesktopOpen: boolean;
  isMobileOpen: boolean;
  user: AuthenticatedUser | null;
  khmerFont: KhmerFontOption;
  onCloseMobile: () => void;
  onCloseDesktop: () => void;
  onGoHome: () => void;
  onNewChat: () => void;
  onSelectChat: (id: string) => void;
  onDeleteChat: (id: string) => void;
  onClearAllChats: () => void;
  onOpenAuth: () => void;
  onOpenUpgrade: () => void;
  onSignOut: () => void;
  onKhmerFontChange: (font: KhmerFontOption) => void;
}

const FONT_OPTIONS: Array<{ id: KhmerFontOption; label: string }> = [
  { id: 'google-sans', label: 'Google Sans' },
  { id: 'kantumruy', label: 'Kantumruy Pro' },
  { id: 'noto-khmer', label: 'Noto Sans Khmer' },
];

export function ChatSidebar({
  conversations,
  activeId,
  isDesktopOpen,
  isMobileOpen,
  user,
  khmerFont,
  onCloseMobile,
  onCloseDesktop,
  onGoHome,
  onNewChat,
  onSelectChat,
  onDeleteChat,
  onClearAllChats,
  onOpenAuth,
  onOpenUpgrade,
  onSignOut,
  onKhmerFontChange,
}: ChatSidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [settingsExpanded, setSettingsExpanded] = useState(true);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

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
          aria-label="Close menu"
          className="w-8 h-8 rounded-full inline-flex items-center justify-center text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Scrollable left-menu stack: 1. Settings & Account, 2. New Chat, 3. Search & Chats */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden chat-scroll px-3.5 py-3 space-y-3">
        {/* 1. Settings & Account (first inside menu as requested) */}
        <section
          aria-label="Settings and account"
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
              <span className="text-[0.86rem] font-bold text-[#0F172A]">Settings</span>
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
              {/* Account / Google Sign-In */}
              {user ? (
                <div className="flex items-center gap-2.5 pt-1">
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
                      {user.isAdmin
                        ? 'Admin · Free Pro'
                        : user.isPro
                          ? 'Pro Active'
                          : 'Free Plan'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onSignOut();
                      onCloseMobile();
                    }}
                    aria-label="Sign out"
                    title="Sign out"
                    className="w-8 h-8 rounded-lg border border-[#E5E7EB] inline-flex items-center justify-center text-[#6B7280] hover:text-[#DC2626] hover:bg-[#FEF2F2] transition-colors cursor-pointer shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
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
                  <span>Sign in with Google</span>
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
                <span>{user?.isPro ? 'View Pro Plan' : 'Upgrade to Pro'}</span>
              </button>

              {/* Khmer & Code Font Switcher */}
              <div className="space-y-1.5 pt-0.5">
                <div className="flex items-center gap-1.5 text-[0.7rem] font-bold uppercase tracking-wider text-[#64748B]">
                  <Type className="w-3 h-3" aria-hidden="true" />
                  <span>Font</span>
                </div>
                <div className="grid grid-cols-1 gap-1">
                  {FONT_OPTIONS.map((opt) => {
                    const active = khmerFont === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onKhmerFontChange(opt.id)}
                        className={`w-full px-2.5 py-1.5 rounded-lg text-left text-[0.78rem] font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#ECFCCB] text-[#1A3A00] border border-[#84CC16]'
                            : 'bg-[#F9FAFB] text-[#374151] border border-transparent hover:bg-[#F3F4F6]'
                        }`}
                      >
                        <span className="truncate">{opt.label}</span>
                        {active && (
                          <span className="text-[0.65rem] font-bold text-[#3F6212]">Active</span>
                        )}
                      </button>
                    );
                  })}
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
                  <span>Exit to Home</span>
                </button>

                {conversations.length > 0 && (
                  confirmClearAll ? (
                    <div className="flex items-center justify-between gap-1.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-2.5 py-1.5">
                      <span className="text-[0.72rem] font-semibold text-[#991B1B]">
                        Clear all ({conversations.length})?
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
                          Yes
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClearAll(false)}
                          className="px-2 py-0.5 rounded-md bg-white border border-[#E5E7EB] text-[#374151] text-[0.7rem] font-semibold cursor-pointer"
                        >
                          No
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
                      <span>Clear chat history</span>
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
          <span>New Chat</span>
        </button>

        {/* 3. Search box */}
        <div className="relative">
          <Search
            className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <label htmlFor="chat-search-input" className="sr-only">
            Search conversations
          </label>
          <input
            id="chat-search-input"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search chats…"
            className="w-full h-9 pl-9 pr-3 rounded-full bg-white border border-[#E5E7EB] text-[0.84rem] text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#58CC02] focus:outline-none"
          />
        </div>

        {/* 4. Conversation list */}
        <div className="pt-1">
          <p className="px-2 pb-2 text-[0.72rem] font-bold uppercase tracking-wider text-[#3B8700]/80">
            Chats ({filtered.length})
          </p>

          {filtered.length === 0 ? (
            <p className="px-2.5 py-5 text-[0.82rem] text-[#6B7280] text-center leading-[1.55]">
              {conversations.length === 0
                ? 'No conversations yet. Ask your first question!'
                : 'No matching chats found.'}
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
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-0.5 bg-[#F3F4F6] text-[#374151] text-[0.7rem] font-semibold rounded-full cursor-pointer whitespace-nowrap"
                          >
                            No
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
