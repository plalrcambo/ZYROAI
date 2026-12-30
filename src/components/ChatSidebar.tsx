import { useMemo, useState } from 'react';
import { Crown, Home, LogIn, LogOut, MessageSquare, Plus, Search, Trash2, X } from 'lucide-react';
import { formatShortDate, type ChatConversation } from '../types';
import { filterConversations } from '../utils/chatStorage';
import type { AuthenticatedUser } from './AuthModal';
import { ProAvatar } from './ProAvatar';
import { ZyroLogo } from './ZyroLogo';

interface ChatSidebarProps {
  conversations: ChatConversation[];
  activeId: string | null;
  isDesktopOpen: boolean;
  isMobileOpen: boolean;
  user: AuthenticatedUser | null;
  onCloseMobile: () => void;
  onGoHome: () => void;
  onNewChat: () => void;
  onSelectChat: (id: string) => void;
  onDeleteChat: (id: string) => void;
  onOpenAuth: () => void;
  onOpenUpgrade: () => void;
  onSignOut: () => void;
}

export function ChatSidebar({
  conversations,
  activeId,
  isDesktopOpen,
  isMobileOpen,
  user,
  onCloseMobile,
  onGoHome,
  onNewChat,
  onSelectChat,
  onDeleteChat,
  onOpenAuth,
  onOpenUpgrade,
  onSignOut,
}: ChatSidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(
    () => filterConversations(conversations, searchQuery),
    [conversations, searchQuery]
  );

  const sidebarContent = (
    <div className="h-full flex flex-col bg-[#F6FCEF] border-r-2 border-[#E5E7EB] w-[276px]">
      {/* Top actions */}
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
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

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                onGoHome();
                onCloseMobile();
              }}
              aria-label="Go to home"
              className="btn-liquid-glass w-9 h-9 inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <Home className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close sidebar"
              className="lg:hidden btn-liquid-glass w-9 h-9 inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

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

        {/* Search box */}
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
            className="w-full h-9 pl-9 pr-3 rounded-full bg-white/90 border-2 border-[#E5E7EB] text-[0.85rem] text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#58CC02] focus:outline-none"
          />
        </div>
      </div>

      {/* Conversation list */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden chat-scroll px-3 pb-4">
        <p className="px-2.5 pb-2 text-[0.74rem] font-bold uppercase tracking-wider text-[#3B8700]/80">
          Chats ({filtered.length})
        </p>

        {filtered.length === 0 ? (
          <p className="px-2.5 py-6 text-[0.84rem] text-[#6B7280] text-center leading-[1.55]">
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
                      ? 'bg-[#E9FBE0] border-2 border-[#8ED94A]'
                      : 'bg-white/75 hover:bg-white border-2 border-[#E5E7EB]/80'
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
                        <p className="text-[0.85rem] font-semibold text-[#111827] truncate">
                          {conv.title}
                        </p>
                        <p className="text-[0.72rem] text-[#6B7280] truncate">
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
                          className="btn-voice-recording px-2.5 py-1 text-[0.72rem] rounded-full cursor-pointer whitespace-nowrap"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="btn-liquid-glass px-2 py-1 text-[0.72rem] cursor-pointer whitespace-nowrap"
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

      {/* Account & Pro footer */}
      <div className="p-3 border-t border-[#E5E7EB] bg-white/75 space-y-2 shrink-0">
        {user ? (
          <div className="flex items-center gap-2.5">
            <ProAvatar
              email={user.email}
              isPro={user.isPro}
              isAdmin={user.isAdmin}
              size="md"
              useLogo={user.isPro}
            />
            <div className="flex-1 min-w-0">
              <p className="text-[0.82rem] font-bold text-[#111827] truncate">{user.email}</p>
              <p className="text-[0.7rem] text-[#4B5563] truncate">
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
              className="w-8 h-8 rounded-full inline-flex items-center justify-center text-[#6B7280] hover:text-[#DC2626] hover:bg-red-50 transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                onOpenAuth();
                onCloseMobile();
              }}
              className="btn-liquid-glass h-9 px-3 text-[0.8rem] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign In</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenUpgrade();
                onCloseMobile();
              }}
              className="btn-liquid-glass-active h-9 px-3 text-[0.8rem] rounded-full inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Crown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Pro</span>
            </button>
          </div>
        )}
        {user && !user.isPro && (
          <button
            type="button"
            onClick={() => {
              onOpenUpgrade();
              onCloseMobile();
            }}
            className="btn-liquid-glass-active w-full h-9 px-3 text-[0.82rem] rounded-full inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Crown className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Upgrade to Pro</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside
        aria-label="Conversation history"
        className={`hidden lg:block shrink-0 transition-[width,opacity] duration-200 overflow-hidden ${
          isDesktopOpen ? 'w-[276px] opacity-100' : 'w-0 opacity-0 pointer-events-none'
        }`}
      >
        {sidebarContent}
      </aside>

      {isMobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <button
            type="button"
            aria-label="Close sidebar"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-[#0F172A]/30 backdrop-blur-[2px] cursor-pointer"
          />
          <aside className="relative z-10 h-full shadow-2xl">{sidebarContent}</aside>
        </div>
      )}
    </>
  );
}
