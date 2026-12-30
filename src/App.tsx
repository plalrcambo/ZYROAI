import { useEffect, useMemo, useRef, useState } from 'react';
import { PanelLeft, Plus, Settings } from 'lucide-react';
import type {
  AssistantMode,
  ChatAttachment,
  ChatConversation,
  ChatMessage,
  GroundedSource,
  LessonImage,
  ResearchMode,
  ResearchTraceItem,
} from './types';
import {
  buildConversationTitle,
  createEmptyConversation,
  deleteConversationById,
  loadConversationsFromStorage,
  saveConversationsToStorage,
  upsertConversation,
} from './utils/chatStorage';
import { resolveEffectiveRequestMode } from './utils/chatMemory';
import { isPraiseMessage } from './utils/textQuality';
import zyroIcon from './assets/images/zyroai_site_icon_1798559063728.jpg';
import { ZyroLogo } from './components/ZyroLogo';
import { ChatSidebar } from './components/ChatSidebar';
import { ChatMessageItem } from './components/ChatMessageItem';
import { ChatComposer, type TextReferenceAttachment } from './components/ChatComposer';
import { WelcomeIntro } from './components/WelcomeIntro';
import { AuthModal, type AuthenticatedUser } from './components/AuthModal';
import { ProUpgradeModal } from './components/ProUpgradeModal';
import { ProAvatar } from './components/ProAvatar';
import { SettingsModal, type KhmerFontOption } from './components/SettingsModal';

const QUICK_PROMPTS = [
  'Write a clean TypeScript debounce hook with unit tests',
  'Audit my website code or PDF and harden its security',
  'Create an interactive quiz and flashcards about photosynthesis',
  'Translate "Nice to meet you" to Khmer with IPA and reading guide',
];

export default function App() {
  const [conversations, setConversations] = useState<ChatConversation[]>(() =>
    loadConversationsFromStorage()
  );
  const [activeId, setActiveId] = useState<string | null>(() => {
    const initial = loadConversationsFromStorage();
    return initial[0]?.id ?? null;
  });
  const [showIntro, setShowIntro] = useState(() => {
    if (typeof window === 'undefined') return true;
    return !new URLSearchParams(window.location.search).has('autostart');
  });
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const [draft, setDraft] = useState('');
  const [assistantMode, setAssistantMode] = useState<AssistantMode>('auto');
  const [attachment, setAttachment] = useState<ChatAttachment | null>(null);
  const [textRef, setTextRef] = useState<TextReferenceAttachment | null>(null);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);

  // Auth session token stays strictly in JS/React memory (never stored in localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [proModalOpen, setProModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [khmerFont, setKhmerFont] = useState<KhmerFontOption>(() => {
    if (typeof window === 'undefined') return 'google-sans';
    const saved = window.localStorage.getItem('zyroai_khmer_font');
    return saved === 'kantumruy' || saved === 'noto-khmer' ? saved : 'google-sans';
  });

  useEffect(() => {
    document.documentElement.dataset.khmerFont = khmerFont;
    try {
      window.localStorage.setItem('zyroai_khmer_font', khmerFont);
    } catch {
      // Ignore storage errors
    }
  }, [khmerFont]);

  const abortRef = useRef<AbortController | null>(null);
  const bottomAnchorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isStreaming) return;
    saveConversationsToStorage(conversations);
  }, [conversations, isStreaming]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? null,
    [conversations, activeId]
  );

  const messages = activeConversation?.messages ?? [];
  const lastMessageContentLength = messages[messages.length - 1]?.content.length ?? 0;

  useEffect(() => {
    if (messages.length === 0) return;
    const rafId = window.requestAnimationFrame(() => {
      bottomAnchorRef.current?.scrollIntoView({
        behavior: isStreaming ? 'auto' : 'smooth',
        block: 'end',
      });
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [messages.length, lastMessageContentLength, isStreaming]);

  const handleNewChat = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setComposerError(null);
    setDraft('');
    setAttachment(null);
    setTextRef(null);
    setActiveId(null);
  };

  const handleStopStreaming = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
  };

  const handleSelectChat = (id: string) => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setComposerError(null);
    setActiveId(id);
    const found = conversations.find((c) => c.id === id);
    if (found) setAssistantMode(found.assistantMode ?? found.mode ?? 'auto');
  };

  const handleDeleteChat = (id: string) => {
    setConversations((prev) => deleteConversationById(prev, id));
    if (activeId === id) {
      setActiveId(null);
    }
  };

  const handleAssistantModeChange = (nextMode: AssistantMode) => {
    setAssistantMode(nextMode);
  };

  const runChatStream = async (
    targetConversation: ChatConversation,
    historyMessages: ChatMessage[],
    selectedAssistantMode: AssistantMode,
    activeAttachment?: ChatAttachment | null,
    extraPromptSuffix?: string
  ) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const assistantId = `ast-${Date.now()}`;
    const assistantPlaceholder: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      sources: [],
      images: [],
      trace: [],
      mode: targetConversation.mode,
      assistantMode: selectedAssistantMode,
      isCanvas: false,
      createdAt: new Date().toISOString(),
    };

    const withPlaceholder: ChatConversation = {
      ...targetConversation,
      messages: [...historyMessages, assistantPlaceholder],
      updatedAt: new Date().toISOString(),
    };

    setConversations((prev) => upsertConversation(prev, withPlaceholder));
    setActiveId(withPlaceholder.id);
    setIsStreaming(true);

    const updateAssistant = (updater: (msg: ChatMessage) => ChatMessage) => {
      setConversations((prev) =>
        prev.map((conv) =>
          conv.id === withPlaceholder.id
            ? {
                ...conv,
                messages: conv.messages.map((m) => (m.id === assistantId ? updater(m) : m)),
                updatedAt: new Date().toISOString(),
              }
            : conv
        )
      );
    };

    const apiMessages = historyMessages.map((m, idx) => ({
      role: m.role,
      content:
        idx === historyMessages.length - 1 && extraPromptSuffix
          ? `${m.content}\n\n${extraPromptSuffix}`.trim()
          : m.content,
    }));

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          mode: targetConversation.mode,
          assistantMode: selectedAssistantMode,
          previousInteractionId: targetConversation.lastInteractionId || undefined,
          messages: apiMessages,
          attachment: activeAttachment
            ? {
                name: activeAttachment.name,
                mimeType: activeAttachment.mimeType,
                base64: activeAttachment.base64,
                sizeBytes: activeAttachment.sizeBytes,
              }
            : undefined,
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      if (!response.ok || !contentType.includes('text/event-stream')) {
        const errPayload = await response.json().catch(() => ({}));
        throw new Error(errPayload.error || 'Could not connect to ZYROAI. Please try again.');
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('Could not read the live response stream.');
      }

      const decoder = new TextDecoder();
      let buffer = '';
      let pendingDelta = '';
      let deltaRafId: number | null = null;

      const flushPendingDelta = () => {
        if (deltaRafId !== null) {
          window.cancelAnimationFrame(deltaRafId);
          deltaRafId = null;
        }
        if (!pendingDelta) return;
        const chunkToAppend = pendingDelta;
        pendingDelta = '';
        updateAssistant((m) => ({ ...m, content: m.content + chunkToAppend }));
      };

      const scheduleDeltaFlush = () => {
        if (deltaRafId !== null) return;
        deltaRafId = window.requestAnimationFrame(() => {
          deltaRafId = null;
          if (!pendingDelta) return;
          const chunkToAppend = pendingDelta;
          pendingDelta = '';
          updateAssistant((m) => ({ ...m, content: m.content + chunkToAppend }));
        });
      };

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const chunks = buffer.split('\n\n');
          buffer = chunks.pop() ?? '';

          for (const chunk of chunks) {
            const lines = chunk.split('\n');
            let eventName = 'message';
            let dataLine = '';
            for (const line of lines) {
              if (line.startsWith('event:')) eventName = line.slice(6).trim();
              else if (line.startsWith('data:')) dataLine += line.slice(5).trim();
            }
            if (!dataLine) continue;

            let payload: Record<string, unknown>;
            try {
              payload = JSON.parse(dataLine);
            } catch {
              continue;
            }

            if (eventName === 'mode') {
              const resolvedMode: ResearchMode = payload.mode === 'deep' ? 'deep' : 'fast';
              updateAssistant((m) => ({
                ...m,
                mode: resolvedMode,
                isCanvas: false,
              }));
            } else if (eventName === 'delta' && typeof payload.text === 'string') {
              pendingDelta += payload.text;
              scheduleDeltaFlush();
            } else if (eventName === 'trace' && typeof payload.label === 'string') {
              const step = payload as unknown as ResearchTraceItem;
              updateAssistant((m) => {
                const list = m.trace ?? [];
                if (list.some((t) => t.id === step.id)) return m;
                return { ...m, trace: [...list, step] };
              });
            } else if (eventName === 'sources' && Array.isArray(payload.sources)) {
              const nextSources = payload.sources as GroundedSource[];
              updateAssistant((m) => ({ ...m, sources: nextSources }));
            } else if (eventName === 'images' && Array.isArray(payload.images)) {
              const nextImages = payload.images as LessonImage[];
              updateAssistant((m) => ({ ...m, images: nextImages }));
            } else if (eventName === 'done') {
              flushPendingDelta();
              const finalContent = typeof payload.content === 'string' ? payload.content : undefined;
              const finalInteractionId =
                typeof payload.interactionId === 'string' && payload.interactionId.trim()
                  ? payload.interactionId.trim()
                  : undefined;
              const finalSources = Array.isArray(payload.sources)
                ? (payload.sources as GroundedSource[])
                : undefined;
              const finalImages = Array.isArray(payload.images)
                ? (payload.images as LessonImage[])
                : undefined;
              setConversations((prev) =>
                prev.map((conv) =>
                  conv.id === withPlaceholder.id
                    ? {
                        ...conv,
                        lastInteractionId: finalInteractionId ?? conv.lastInteractionId,
                        messages: conv.messages.map((m) =>
                          m.id === assistantId
                            ? {
                                ...m,
                                content:
                                  finalContent && finalContent.length > 0 ? finalContent : m.content,
                                isCanvas: false,
                                sources: finalSources ?? m.sources,
                                images: finalImages && finalImages.length > 0 ? finalImages : m.images,
                              }
                            : m
                        ),
                        updatedAt: new Date().toISOString(),
                      }
                    : conv
                )
              );
            } else if (eventName === 'error' && typeof payload.message === 'string') {
              flushPendingDelta();
              const message = payload.message;
              updateAssistant((m) => ({ ...m, error: message }));
            }
          }
        }
      } finally {
        flushPendingDelta();
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      const errMsg = err instanceof Error ? err.message : 'An unexpected error occurred while replying.';
      updateAssistant((m) => ({ ...m, error: errMsg }));
    } finally {
      setIsStreaming(false);
    }
  };

  const handleSend = (overrideText?: string) => {
    const text = (overrideText ?? draft).trim();
    const currentAttachment = overrideText ? null : attachment;
    const currentTextRef = overrideText ? null : textRef;

    if (!text && !currentAttachment && !currentTextRef) {
      setComposerError('Please enter a message or attach a file first.');
      return;
    }

    setComposerError(null);
    const now = new Date().toISOString();
    const resolved = resolveEffectiveRequestMode(assistantMode, text);
    const baseConv = activeConversation ?? createEmptyConversation(resolved.mode);
    const displayUserText =
      text || (currentTextRef ? `Create from file ${currentTextRef.name}` : '');
    const userMessage: ChatMessage = {
      id: `usr-${Date.now()}`,
      role: 'user',
      content: displayUserText,
      attachment: currentAttachment
        ? {
            name: currentAttachment.name,
            mimeType: currentAttachment.mimeType,
            sizeBytes: currentAttachment.sizeBytes,
            previewUrl: currentAttachment.previewUrl,
          }
        : currentTextRef
          ? {
              name: currentTextRef.name,
              mimeType: 'text/plain',
              sizeBytes: currentTextRef.sizeBytes,
            }
          : undefined,
      createdAt: now,
    };

    const nextConv: ChatConversation = {
      ...baseConv,
      mode: resolved.mode,
      assistantMode,
      title:
        baseConv.messages.length === 0
          ? buildConversationTitle(displayUserText, currentAttachment?.name ?? currentTextRef?.name)
          : baseConv.title,
      updatedAt: now,
    };

    const extraPrompt = currentTextRef
      ? `Reference file (${currentTextRef.name}):\n\`\`\`\n${currentTextRef.content.slice(0, 18000)}\n\`\`\``
      : undefined;

    setDraft('');
    setAttachment(null);
    setTextRef(null);
    void runChatStream(
      nextConv,
      [...baseConv.messages, userMessage],
      assistantMode,
      currentAttachment,
      extraPrompt
    );
  };

  const handleEditResend = (messageId: string, newText: string) => {
    if (!activeConversation) return;
    const idx = activeConversation.messages.findIndex((m) => m.id === messageId);
    if (idx === -1) return;
    const editedUserMsg: ChatMessage = {
      ...activeConversation.messages[idx],
      content: newText,
      createdAt: new Date().toISOString(),
    };
    const truncated = [...activeConversation.messages.slice(0, idx), editedUserMsg];
    const resolved = resolveEffectiveRequestMode(assistantMode, newText);
    const nextConv: ChatConversation = {
      ...activeConversation,
      mode: resolved.mode,
      assistantMode,
      lastInteractionId: undefined,
      title: idx === 0 ? buildConversationTitle(newText) : activeConversation.title,
    };
    void runChatStream(nextConv, truncated, assistantMode, null);
  };

  const handleRegenerate = () => {
    if (!activeConversation || isStreaming) return;
    const msgs = activeConversation.messages;
    const lastUserIdx = [...msgs].reverse().findIndex((m) => m.role === 'user');
    if (lastUserIdx === -1) return;
    const cutIdx = msgs.length - 1 - lastUserIdx;
    const kept = msgs.slice(0, cutIdx + 1);
    const lastUserText = msgs[cutIdx]?.content ?? '';
    const resolved = resolveEffectiveRequestMode(assistantMode, lastUserText);
    void runChatStream(
      { ...activeConversation, mode: resolved.mode, assistantMode, lastInteractionId: undefined },
      kept,
      assistantMode,
      null
    );
  };

  const lastAssistantId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'assistant') return messages[i].id;
    }
    return null;
  }, [messages]);

  const handleAuthenticated = (token: string, user: AuthenticatedUser) => {
    setAuthToken(token);
    setCurrentUser(user);
  };

  const handleSignOut = () => {
    const tokenToRevoke = authToken;
    setAuthToken(null);
    setCurrentUser(null);
    if (tokenToRevoke) {
      void fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenToRevoke}` },
      }).catch(() => {});
    }
  };

  const handleClearAllChats = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setConversations([]);
    setActiveId(null);
    saveConversationsToStorage([]);
  };

  if (showIntro) {
    return (
      <>
        <WelcomeIntro
          onStartChat={() => setShowIntro(false)}
          onStartCode={() => {
            setShowIntro(false);
            setAssistantMode('code');
          }}
          onOpenAuth={() => setAuthModalOpen(true)}
          onOpenUpgrade={() => setProModalOpen(true)}
        />
        <AuthModal
          open={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onAuthenticated={handleAuthenticated}
        />
        <ProUpgradeModal
          open={proModalOpen}
          user={currentUser}
          token={authToken}
          onClose={() => setProModalOpen(false)}
          onRequireLogin={() => setAuthModalOpen(true)}
          onUserUpdated={setCurrentUser}
        />
      </>
    );
  }

  return (
    <div className="h-[100dvh] w-full flex overflow-hidden bg-white text-[#111827]">
      <ChatSidebar
        conversations={conversations}
        activeId={activeId}
        isDesktopOpen={desktopSidebarOpen}
        isMobileOpen={mobileDrawerOpen}
        user={currentUser}
        onCloseMobile={() => setMobileDrawerOpen(false)}
        onGoHome={() => setShowIntro(true)}
        onNewChat={handleNewChat}
        onSelectChat={handleSelectChat}
        onDeleteChat={handleDeleteChat}
        onOpenSettings={() => setSettingsModalOpen(true)}
      />

      <div className="flex-1 min-w-0 flex flex-col h-full bg-pastel-ambient">
        {/* Clean top bar with Liquid Glass utility buttons */}
        <header className="h-[64px] shrink-0 px-3 sm:px-5 flex items-center justify-between gap-3 border-b-2 border-[#E5E7EB]/80 bg-white/80 backdrop-blur-md">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth >= 1024) {
                  setDesktopSidebarOpen((prev) => !prev);
                } else {
                  setMobileDrawerOpen((prev) => !prev);
                }
              }}
              aria-label="Toggle sidebar"
              className="btn-liquid-glass w-9 h-9 inline-flex items-center justify-center shrink-0 cursor-pointer"
            >
              <PanelLeft className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setShowIntro(true)}
              aria-label="ZYROAI Home"
              className={`flex items-center shrink-0 cursor-pointer ${
                desktopSidebarOpen ? 'lg:hidden' : ''
              }`}
            >
              <ZyroLogo size="sm" />
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {currentUser && (
              <button
                type="button"
                onClick={() => setSettingsModalOpen(true)}
                aria-label={`Account ${currentUser.email}`}
                className="inline-flex items-center gap-2 pl-0.5 pr-1.5 py-0.5 rounded-full hover:bg-[#F3F4F6] transition-colors cursor-pointer shrink-0"
              >
                <ProAvatar
                  email={currentUser.email}
                  isPro={currentUser.isPro}
                  isAdmin={currentUser.isAdmin}
                  size="sm"
                  useLogo={currentUser.isPro}
                />
                <span className="hidden md:inline text-[0.8rem] font-semibold text-[#374151] max-w-[130px] truncate">
                  {currentUser.email.split('@')[0]}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleNewChat}
              aria-label="New Chat"
              className="btn-liquid-glass h-9 px-3.5 text-[0.82rem] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">New Chat</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsModalOpen(true)}
              aria-label="Open settings menu"
              className="btn-liquid-glass h-9 px-3 text-[0.82rem] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Settings className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Settings</span>
            </button>
          </div>
        </header>

        {/* Main Chat Area */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden chat-scroll">
          {messages.length === 0 ? (
            <div className="min-h-full flex flex-col items-center justify-center px-4 sm:px-6 py-10">
              <div className="w-full max-w-[760px] space-y-6">
                <div className="text-center space-y-2.5">
                  <div className="flex justify-center">
                    <div className="w-16 h-16 sm:w-[76px] sm:h-[76px] rounded-[20px] sm:rounded-[22px] overflow-hidden shadow-[0_14px_32px_rgba(2,132,199,0.28)] ring-2 ring-white/95">
                      <img
                        src={zyroIcon}
                        alt="ZYROAI"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover scale-[1.52] select-none"
                      />
                    </div>
                  </div>
                  <h1 className="text-[clamp(1.75rem,3.6vw,2.6rem)] font-extrabold leading-[1.2] tracking-[-0.03em] gradient-text-orange-red [text-wrap:balance]">
                    Hi! How can ZYROAI help today?
                  </h1>
                  <p className="text-[0.95rem] text-[#4B5563] leading-[1.6] max-w-xl mx-auto [text-wrap:balance]">
                    Ask in any language — English, Khmer, or beyond. Paste screenshots with Ctrl+V or speak by voice.
                  </p>
                </div>

                <ChatComposer
                  value={draft}
                  assistantMode={assistantMode}
                  attachment={attachment}
                  textRef={textRef}
                  error={composerError}
                  isStreaming={isStreaming}
                  menuPlacement="down"
                  onChange={setDraft}
                  onAssistantModeChange={handleAssistantModeChange}
                  onAttachmentChange={setAttachment}
                  onTextRefChange={setTextRef}
                  onErrorChange={setComposerError}
                  onSend={handleSend}
                  onStop={handleStopStreaming}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => handleSend(prompt)}
                      className="btn-hd-soft text-left px-4 py-3 text-[0.86rem] leading-[1.55] rounded-2xl cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="w-full max-w-[820px] min-w-0 mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5 sm:space-y-6">
              {messages.map((msg, idx) => {
                const prevUser =
                  msg.role === 'assistant' && idx > 0 && messages[idx - 1]?.role === 'user'
                    ? messages[idx - 1].content
                    : '';
                return (
                  <ChatMessageItem
                    key={msg.id}
                    message={msg}
                    isLastAssistant={msg.id === lastAssistantId}
                    isStreaming={isStreaming}
                    allowPraiseEmoji={isPraiseMessage(prevUser)}
                    prevUserText={prevUser}
                    onEditResend={handleEditResend}
                    onRegenerate={handleRegenerate}
                    onQuickFollowUp={(prompt) => handleSend(prompt)}
                  />
                );
              })}
              <div ref={bottomAnchorRef} />
            </div>
          )}
        </main>

        {/* Bottom sticky composer when chatting */}
        {messages.length > 0 && (
          <div className="shrink-0 bg-gradient-to-t from-white via-white/95 to-transparent pt-1 pb-2 sm:pb-3 px-2.5 sm:px-6">
            <div className="max-w-[760px] mx-auto space-y-1">
              <ChatComposer
                value={draft}
                assistantMode={assistantMode}
                attachment={attachment}
                textRef={textRef}
                error={composerError}
                isStreaming={isStreaming}
                onChange={setDraft}
                onAssistantModeChange={handleAssistantModeChange}
                onAttachmentChange={setAttachment}
                onTextRefChange={setTextRef}
                onErrorChange={setComposerError}
                onSend={handleSend}
                onStop={handleStopStreaming}
              />
              <p className="text-center text-[0.68rem] sm:text-[0.72rem] text-[#6B7280] leading-[1.3] truncate">
                ZYROAI can make mistakes — verify important information.
              </p>
            </div>
          </div>
        )}
      </div>

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />
      <ProUpgradeModal
        open={proModalOpen}
        user={currentUser}
        token={authToken}
        onClose={() => setProModalOpen(false)}
        onRequireLogin={() => setAuthModalOpen(true)}
        onUserUpdated={setCurrentUser}
      />
      <SettingsModal
        open={settingsModalOpen}
        user={currentUser}
        khmerFont={khmerFont}
        conversationCount={conversations.length}
        onClose={() => setSettingsModalOpen(false)}
        onOpenAuth={() => setAuthModalOpen(true)}
        onOpenUpgrade={() => setProModalOpen(true)}
        onSignOut={handleSignOut}
        onKhmerFontChange={setKhmerFont}
        onNewChat={handleNewChat}
        onGoHome={() => setShowIntro(true)}
        onClearAllChats={handleClearAllChats}
      />
    </div>
  );
}
