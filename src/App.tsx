import { useEffect, useMemo, useRef, useState } from 'react';
import { LayoutTemplate, PanelLeft, Plus } from 'lucide-react';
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
import { extractCanvasHtml } from './utils/canvasHelper';
import { isPraiseMessage } from './utils/textQuality';
import { ChatSidebar } from './components/ChatSidebar';
import { ChatMessageItem } from './components/ChatMessageItem';
import { ChatComposer, type TextReferenceAttachment } from './components/ChatComposer';
import { CanvasPreview } from './components/CanvasPreview';
import { WelcomeIntro } from './components/WelcomeIntro';
import mascotAvatar from './assets/images/mascot_avatar_1798362508378.jpg';

const QUICK_PROMPTS = [
  'Explain quantum computing in simple terms with a real example',
  'Create a serene anime sunrise illustration of Angkor Wat',
  'Solve step-by-step: x^2 - 5x + 6 = 0',
  'Build a modern specialty coffee shop website in Canvas',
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
  const [canvasOpen, setCanvasOpen] = useState(false);
  const [activeCanvasHtml, setActiveCanvasHtml] = useState<string | null>(null);
  const [attachment, setAttachment] = useState<ChatAttachment | null>(null);
  const [textRef, setTextRef] = useState<TextReferenceAttachment | null>(null);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const bottomAnchorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    saveConversationsToStorage(conversations);
  }, [conversations]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? null,
    [conversations, activeId]
  );

  const messages = activeConversation?.messages ?? [];
  const lastMessageContentLength = messages[messages.length - 1]?.content.length ?? 0;

  useEffect(() => {
    if (messages.length > 0) {
      bottomAnchorRef.current?.scrollIntoView({
        behavior: isStreaming ? 'auto' : 'smooth',
        block: 'end',
      });
    }
  }, [messages.length, lastMessageContentLength, isStreaming]);

  const handleNewChat = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setComposerError(null);
    setDraft('');
    setAttachment(null);
    setTextRef(null);
    setActiveCanvasHtml(null);
    setCanvasOpen(false);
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
    setActiveCanvasHtml(null);
    setCanvasOpen(false);
  };

  const handleDeleteChat = (id: string) => {
    setConversations((prev) => deleteConversationById(prev, id));
    if (activeId === id) {
      setActiveId(null);
      setActiveCanvasHtml(null);
      setCanvasOpen(false);
    }
  };

  const openCanvasWithHtml = (html: string) => {
    setActiveCanvasHtml(html);
    setCanvasOpen(true);
    if (window.innerWidth < 1280) {
      setDesktopSidebarOpen(false);
    }
  };

  const handleAssistantModeChange = (nextMode: AssistantMode) => {
    setAssistantMode(nextMode);
    if (nextMode === 'canvas') {
      setCanvasOpen(true);
      if (window.innerWidth < 1280) {
        setDesktopSidebarOpen(false);
      }
    }
  };

  const runChatStream = async (
    targetConversation: ChatConversation,
    historyMessages: ChatMessage[],
    selectedAssistantMode: AssistantMode,
    activeAttachment?: ChatAttachment | null,
    useCanvas: boolean = false,
    extraPromptSuffix?: string
  ) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    let effectiveCanvas = useCanvas;

    if (effectiveCanvas) {
      setActiveCanvasHtml(null);
      setCanvasOpen(true);
      if (window.innerWidth < 1280) {
        setDesktopSidebarOpen(false);
      }
    }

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
      isCanvas: effectiveCanvas,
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
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          mode: targetConversation.mode,
          assistantMode: selectedAssistantMode,
          canvasMode: effectiveCanvas,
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
            const resolvedCanvas = payload.useCanvas === true;
            const resolvedMode: ResearchMode = payload.mode === 'deep' ? 'deep' : 'fast';
            effectiveCanvas = resolvedCanvas;
            if (resolvedCanvas) {
              setCanvasOpen(true);
              if (window.innerWidth < 1280) {
                setDesktopSidebarOpen(false);
              }
            }
            updateAssistant((m) => ({
              ...m,
              mode: resolvedMode,
              isCanvas: resolvedCanvas,
            }));
          } else if (eventName === 'delta' && typeof payload.text === 'string') {
            const deltaText = payload.text;
            updateAssistant((m) => ({ ...m, content: m.content + deltaText }));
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
            const finalUseCanvas = payload.useCanvas === true || effectiveCanvas;
            const extractedHtml =
              finalUseCanvas && finalContent ? extractCanvasHtml(finalContent).html : null;
            if (extractedHtml) {
              setActiveCanvasHtml(extractedHtml);
              setCanvasOpen(true);
            }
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
                              isCanvas: finalUseCanvas,
                              canvasHtml: extractedHtml ?? m.canvasHtml,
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
            const message = payload.message;
            updateAssistant((m) => ({ ...m, error: message }));
          }
        }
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
      resolved.useCanvas,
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
    void runChatStream(nextConv, truncated, assistantMode, null, resolved.useCanvas);
  };

  const handleRegenerate = () => {
    if (!activeConversation || isStreaming) return;
    const msgs = activeConversation.messages;
    const lastUserIdx = [...msgs].reverse().findIndex((m) => m.role === 'user');
    if (lastUserIdx === -1) return;
    const cutIdx = msgs.length - 1 - lastUserIdx;
    const kept = msgs.slice(0, cutIdx + 1);
    const prevAssistant = msgs[cutIdx + 1];
    const lastUserText = msgs[cutIdx]?.content ?? '';
    const resolved = resolveEffectiveRequestMode(assistantMode, lastUserText);
    void runChatStream(
      { ...activeConversation, mode: resolved.mode, assistantMode, lastInteractionId: undefined },
      kept,
      assistantMode,
      null,
      Boolean(prevAssistant?.isCanvas || resolved.useCanvas)
    );
  };

  const lastAssistantId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'assistant') return messages[i].id;
    }
    return null;
  }, [messages]);

  if (showIntro) {
    return (
      <WelcomeIntro
        onStartChat={() => setShowIntro(false)}
        onStartCanvas={() => {
          setShowIntro(false);
          setAssistantMode('canvas');
          setCanvasOpen(true);
          if (window.innerWidth < 1280) {
            setDesktopSidebarOpen(false);
          }
        }}
      />
    );
  }

  return (
    <div className="h-[100dvh] w-full flex overflow-hidden bg-white text-[#111827]">
      <ChatSidebar
        conversations={conversations}
        activeId={activeId}
        isDesktopOpen={desktopSidebarOpen}
        isMobileOpen={mobileDrawerOpen}
        onCloseMobile={() => setMobileDrawerOpen(false)}
        onGoHome={() => setShowIntro(true)}
        onNewChat={handleNewChat}
        onSelectChat={handleSelectChat}
        onDeleteChat={handleDeleteChat}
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
              className={`flex items-center gap-2 text-[1.16rem] font-extrabold tracking-tight gradient-text-orange-red whitespace-nowrap shrink-0 cursor-pointer ${
                desktopSidebarOpen ? 'lg:hidden' : ''
              }`}
            >
              <img
                src={mascotAvatar}
                alt=""
                aria-hidden="true"
                className="w-8 h-8 rounded-full object-cover border-2 border-[#D9F2C2] shrink-0"
              />
              <span>ZYROAI</span>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeCanvasHtml && !canvasOpen && (
              <button
                type="button"
                onClick={() => setCanvasOpen(true)}
                className="btn-liquid-glass h-9 px-3.5 text-[0.8rem] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <LayoutTemplate className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Canvas</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleNewChat}
              className={`btn-hd-primary h-9 px-4 text-[0.83rem] rounded-full inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                desktopSidebarOpen ? 'lg:hidden' : ''
              }`}
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">New Chat</span>
              <span className="sm:hidden">New</span>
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
                    <img
                      src={mascotAvatar}
                      alt="ZYROAI mascot"
                      className="w-16 h-16 rounded-full object-cover border-2 border-[#C2EBA0] shadow-[0_4px_0_#C2EBA0]"
                    />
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
                    onOpenCanvas={openCanvasWithHtml}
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

      {canvasOpen && (
        <CanvasPreview
          html={activeCanvasHtml}
          isStreaming={isStreaming}
          onClose={() => setCanvasOpen(false)}
        />
      )}
    </div>
  );
}
