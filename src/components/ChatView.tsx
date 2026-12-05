import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AppWindow,
  Bot,
  Check,
  Code2,
  Compass,
  Copy,
  Download,
  ExternalLink,
  Eye,
  GitCompare,
  Globe,
  History,
  Image as ImageIcon,
  ImagePlus,
  Layers,
  Loader2,
  MessageSquarePlus,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  ChatConversation,
  ChatMessage,
  COMPASS_VOICES,
  CompassFocusMode,
  CompassVoiceId,
  InteractiveWindowArtifact,
  TEXT_MODELS,
} from '../types';
import {
  appendChatMessage,
  createChat,
  listChatMessages,
  makeId,
  saveGeneratedImage,
} from '../services/firestoreStore';
import { streamGeminiChat } from '../services/geminiClient';
import { compassVoicePlayer } from '../services/ttsClient';
import { useVoiceInput } from '../hooks/useVoiceInput';
import { createCompactThumbnail, getChatArtifacts, saveChatArtifacts } from '../services/localMediaStore';
import { CodeBlock } from './CodeBlock';
import { InteractiveWindowModal } from './InteractiveWindowModal';

export function ChatView() {
  const {
    user,
    t,
    language,
    preferredModel,
    setPreferredModel,
    preferredVoice,
    setPreferredVoice,
    autoSpeakReplies,
    setAutoSpeakReplies,
    chats,
    setChats,
    setImages,
    activeChatId,
    setActiveChatId,
    removeChat,
    pendingPrompt,
    setPendingPrompt,
    activeSection,
    openHtmlInBuilder,
    logDownload,
  } = useWorkspace();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [focusMode, setFocusMode] = useState<CompassFocusMode>('balanced');
  const [streamingText, setStreamingText] = useState('');
  const [streamingArtifacts, setStreamingArtifacts] = useState<Partial<ChatMessage>>({});
  const [isGenerating, setIsGenerating] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(compassVoicePlayer.getActiveId());
  const [error, setError] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [showMobileHistory, setShowMobileHistory] = useState(false);
  const [inlinePreviewIds, setInlinePreviewIds] = useState<Record<string, boolean>>({});
  const [activeFloatingWindow, setActiveFloatingWindow] = useState<InteractiveWindowArtifact | null>(null);

  const [attachedImage, setAttachedImage] = useState<{
    name: string;
    base64: string;
    mimeType: string;
    dataUrl: string;
  } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const handleSendRef = useRef<(overrideText?: string) => Promise<void>>(async () => {});
  const voiceBufferRef = useRef('');
  const voiceSendTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const unsub = compassVoicePlayer.subscribe(setSpeakingMsgId);
    return () => {
      unsub();
      compassVoicePlayer.stop();
      if (voiceSendTimerRef.current !== null) {
        window.clearTimeout(voiceSendTimerRef.current);
      }
    };
  }, []);

  const voiceInput = useVoiceInput({
    language,
    onStartListening: () => {
      compassVoicePlayer.stop();
      setError(null);
    },
    onTranscript: (transcript) => {
      setInput((prev) => {
        const next = prev.trim() ? `${prev.trim()} ${transcript}` : transcript;
        voiceBufferRef.current = next;
        return next;
      });
      composerRef.current?.focus();

      if (autoSpeakReplies) {
        if (voiceSendTimerRef.current !== null) {
          window.clearTimeout(voiceSendTimerRef.current);
        }
        voiceSendTimerRef.current = window.setTimeout(() => {
          const textToSend = voiceBufferRef.current.trim();
          voiceBufferRef.current = '';
          if (textToSend) {
            setInput('');
            void handleSendRef.current(textToSend);
          }
        }, 1600);
      }
    },
    onError: (msg) => setError(msg),
  });

  useEffect(() => {
    if (!activeChatId || !user) {
      if (!activeChatId) setMessages([]);
      return;
    }
    let cancelled = false;
    Promise.all([listChatMessages(user.uid, activeChatId), getChatArtifacts(activeChatId)])
      .then(([loaded, artifactMap]) => {
        if (cancelled) return;
        const hydrated = loaded.map((msg) => {
          const extra = artifactMap[msg.id] as Partial<ChatMessage> | undefined;
          return extra ? { ...msg, ...extra } : msg;
        });
        setMessages(hydrated);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load conversation.');
      });
    return () => {
      cancelled = true;
    };
  }, [activeChatId, user]);

  useEffect(() => {
    if (activeSection === 'chat' && pendingPrompt.trim()) {
      const promptToSend = pendingPrompt.trim();
      setPendingPrompt('');
      void handleSend(promptToSend);
    }
  }, [activeSection, pendingPrompt]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText, streamingArtifacts]);

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.split(',')[1] || '';
      const compactPreview = await createCompactThumbnail(dataUrl, 360);
      setAttachedImage({
        name: file.name,
        base64,
        mimeType: file.type,
        dataUrl: compactPreview,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleStop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsGenerating(false);
  };

  const handleNewChat = () => {
    handleStop();
    setActiveChatId(null);
    setMessages([]);
    setStreamingText('');
    setStreamingArtifacts({});
    setError(null);
    setShowMobileHistory(false);
  };

  const downloadHtmlWindow = async (win: InteractiveWindowArtifact) => {
    const fileName = `${win.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'interactive-window'}.html`;
    const blob = new Blob([win.html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    await logDownload(win.title, fileName, 'code', win.id);
  };

  const downloadUrlAsset = async (url: string, title: string, category: 'image' | 'code' = 'image') => {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error('Download failed');
      const blob = await res.blob();
      const mime = blob.type.toLowerCase();
      const ext = mime.includes('jpeg') || mime.includes('jpg')
        ? 'jpg'
        : mime.includes('webp')
          ? 'webp'
          : mime.includes('gif')
            ? 'gif'
            : 'png';
      const fileName = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'compass-asset'}.${ext}`;
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(objectUrl);
      await logDownload(title, fileName, category, `chat_${Date.now()}`);
    } catch {
      const a = document.createElement('a');
      a.href = url;
      a.download = 'compass-image.png';
      a.click();
    }
  };

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if ((!text && !attachedImage) || isGenerating) return;

    setError(null);
    if (!overrideText) setInput('');
    const currentImage = attachedImage;
    setAttachedImage(null);

    let currentChatId = activeChatId;
    const titleSeed = text.slice(0, 48) || currentImage?.name || 'New Chat';

    if (!currentChatId) {
      if (user) {
        try {
          const created = await createChat(user.uid, titleSeed, preferredModel);
          currentChatId = created.id;
          setActiveChatId(created.id);
          setChats((prev) => [created, ...prev]);
        } catch (err) {
          console.error('Failed to create Firestore chat, continuing locally:', err);
        }
      }
      if (!currentChatId) {
        const guestChat: ChatConversation = {
          id: makeId('chat'),
          ownerId: user?.uid || 'guest',
          title: titleSeed,
          model: preferredModel,
          lastMessagePreview: text.slice(0, 120),
          messageCount: 0,
          createdAtMs: Date.now(),
          updatedAtMs: Date.now(),
        };
        currentChatId = guestChat.id;
        setActiveChatId(guestChat.id);
        setChats((prev) => [guestChat, ...prev]);
      }
    }

    const userMsg: ChatMessage = {
      id: makeId('msg'),
      ownerId: user?.uid || 'guest',
      chatId: currentChatId,
      role: 'user',
      text: text || `[Image: ${currentImage?.name}]`,
      attachmentName: currentImage?.name,
      attachmentPreview: currentImage?.dataUrl,
      createdAtMs: Date.now(),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);

    if (user) {
      try {
        await appendChatMessage(
          user.uid,
          currentChatId,
          {
            role: 'user',
            text: userMsg.text,
            attachmentName: currentImage?.name,
            attachmentPreview: currentImage?.dataUrl,
          },
          {
            title: messages.length === 0 ? titleSeed : undefined,
            model: preferredModel,
            messageCount: nextMessages.length,
          }
        );
      } catch (err) {
        console.error('Failed to persist user message:', err);
      }
    }

    setIsGenerating(true);
    setStreamingText('');
    setStreamingArtifacts({});
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const apiMessages = nextMessages.map((m, idx) => {
        const isLatest = idx === nextMessages.length - 1;
        return {
          role: m.role,
          text: m.text,
          imageBase64: isLatest && currentImage ? currentImage.base64 : undefined,
          imageMimeType: isLatest && currentImage ? currentImage.mimeType : undefined,
        };
      });

      const result = await streamGeminiChat({
        messages: apiMessages,
        model: preferredModel,
        language,
        focusMode,
        signal: controller.signal,
        onUpdate: (artifacts) => {
          setStreamingText(artifacts.text);
          setStreamingArtifacts({
            modelUsed: artifacts.modelUsed,
            interactiveWindow: artifacts.interactiveWindow,
            generatedImage: artifacts.generatedImage,
            googleImages: artifacts.googleImages,
            groundingSources: artifacts.groundingSources,
            toolNotice: artifacts.toolNotice,
          });
        },
      });

      const finalText =
        result.text.trim() ||
        (result.interactiveWindow
          ? result.interactiveWindow.description || result.interactiveWindow.title
          : result.generatedImage
            ? result.generatedImage.prompt
            : result.googleImages && result.googleImages.length > 0
              ? 'Google Images results:'
              : result.toolNotice || '');

      if (!finalText && !result.interactiveWindow && !result.generatedImage && !result.googleImages) {
        throw new Error('Compass AI received an empty response. Please try again.');
      }

      const msgId = makeId('msg');
      const modelMsg: ChatMessage = {
        id: msgId,
        ownerId: user?.uid || 'guest',
        chatId: currentChatId,
        role: 'model',
        text: finalText,
        modelUsed: result.modelUsed,
        interactiveWindow: result.interactiveWindow,
        generatedImage: result.generatedImage,
        googleImages: result.googleImages,
        groundingSources: result.groundingSources,
        toolNotice: result.toolNotice,
        createdAtMs: Date.now(),
      };

      if (result.interactiveWindow) {
        setInlinePreviewIds((prev) => ({ ...prev, [msgId]: true }));
      }

      const completed = [...nextMessages, modelMsg];
      setMessages(completed);
      setStreamingText('');
      setStreamingArtifacts({});

      if (autoSpeakReplies && finalText.trim()) {
        void compassVoicePlayer.speak(msgId, finalText, {
          voice: preferredVoice,
          language,
        });
      }

      if (user && result.generatedImage) {
        try {
          const savedImg = await saveGeneratedImage(user.uid, {
            prompt: result.generatedImage.prompt,
            style: result.generatedImage.style,
            aspectRatio: result.generatedImage.aspectRatio,
            model: result.generatedImage.model,
            fullDataUrl: result.generatedImage.imageDataUrl,
          });
          setImages((prev) => [savedImg, ...prev]);
        } catch {
          // Ignore image library save error
        }
      }

      let persistedMsgId = msgId;
      if (user) {
        try {
          const savedMsg = await appendChatMessage(
            user.uid,
            currentChatId,
            { role: 'model', text: finalText },
            {
              model: preferredModel,
              messageCount: completed.length,
            }
          );
          persistedMsgId = savedMsg.id;
        } catch (err) {
          console.error('Failed to persist model message:', err);
        }
      }

      if (
        result.modelUsed ||
        result.interactiveWindow ||
        result.generatedImage ||
        (result.googleImages && result.googleImages.length > 0) ||
        (result.groundingSources && result.groundingSources.length > 0)
      ) {
        await saveChatArtifacts(currentChatId, persistedMsgId, {
          modelUsed: result.modelUsed,
          interactiveWindow: result.interactiveWindow,
          generatedImage: result.generatedImage,
          googleImages: result.googleImages,
          groundingSources: result.groundingSources,
          toolNotice: result.toolNotice,
        });
      }

      setChats((prev) =>
        prev.map((c) =>
          c.id === currentChatId
            ? {
                ...c,
                lastMessagePreview: finalText.replace(/\s+/g, ' ').slice(0, 140),
                messageCount: completed.length,
                updatedAtMs: Date.now(),
              }
            : c
        )
      );
      } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setError(err instanceof Error ? err.message : 'Failed to stream Compass AI response.');
      } else if (streamingText.trim()) {
        const partialMsg: ChatMessage = {
          id: makeId('msg'),
          ownerId: user?.uid || 'guest',
          chatId: currentChatId,
          role: 'model',
          text: streamingText,
          createdAtMs: Date.now(),
        };
        setMessages((prev) => [...prev, partialMsg]);
        setStreamingText('');
        setStreamingArtifacts({});
      }
    } finally {
      setIsGenerating(false);
      abortRef.current = null;
    }
  };

  const handleSecondOpinion = async (targetMsgIndex: number) => {
    if (isGenerating || !activeChatId) return;
    const targetMsg = messages[targetMsgIndex];
    if (!targetMsg || targetMsg.role !== 'model') return;

    // Pick alternate engine to compare perspectives
    const usedLabel = (targetMsg.modelUsed || '').toLowerCase();
    const altModelId = usedLabel.includes('high') ? 'free-pollinations-gpt' : 'gemini-3.1-flash-lite';

    // Slice context up to the preceding user message so the alternate model answers the same prompt cleanly
    const contextMessages = messages
      .slice(0, targetMsgIndex)
      .filter((m) => m.role === 'user' || m.role === 'model')
      .map((m) => ({ role: m.role, text: m.text }));

    if (contextMessages.length === 0) return;

    setError(null);
    setIsGenerating(true);
    setStreamingText('');
    setStreamingArtifacts({});
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await streamGeminiChat({
        messages: contextMessages,
        model: altModelId,
        language,
        focusMode,
        signal: controller.signal,
        onUpdate: (artifacts) => {
          setStreamingText(artifacts.text);
          setStreamingArtifacts({
            modelUsed: artifacts.modelUsed,
            interactiveWindow: artifacts.interactiveWindow,
            generatedImage: artifacts.generatedImage,
            googleImages: artifacts.googleImages,
            groundingSources: artifacts.groundingSources,
            toolNotice: artifacts.toolNotice,
          });
        },
      });

      const finalText = result.text.trim() || result.toolNotice || '';
      if (!finalText && !result.interactiveWindow) {
        throw new Error('Alternate engine returned an empty comparison response.');
      }

      const msgId = makeId('msg');
      const altBadge = result.modelUsed
        ? `${language === 'es' ? '2ª opinión' : '2nd opinion'} · ${result.modelUsed}`
        : language === 'es'
          ? '2ª opinión'
          : '2nd opinion';

      const altMsg: ChatMessage = {
        id: msgId,
        ownerId: user?.uid || 'guest',
        chatId: activeChatId,
        role: 'model',
        text: finalText,
        modelUsed: altBadge,
        interactiveWindow: result.interactiveWindow,
        generatedImage: result.generatedImage,
        googleImages: result.googleImages,
        groundingSources: result.groundingSources,
        toolNotice: result.toolNotice,
        createdAtMs: Date.now(),
      };

      if (result.interactiveWindow) {
        setInlinePreviewIds((prev) => ({ ...prev, [msgId]: true }));
      }

      const completed = [...messages, altMsg];
      setMessages(completed);
      setStreamingText('');
      setStreamingArtifacts({});

      let persistedId = msgId;
      if (user) {
        try {
          const savedMsg = await appendChatMessage(
            user.uid,
            activeChatId,
            { role: 'model', text: finalText },
            { model: altModelId, messageCount: completed.length }
          );
          persistedId = savedMsg.id;
        } catch {
          // Ignore persistence error
        }
      }
      await saveChatArtifacts(activeChatId, persistedId, {
        modelUsed: altBadge,
        interactiveWindow: result.interactiveWindow,
        generatedImage: result.generatedImage,
        googleImages: result.googleImages,
        groundingSources: result.groundingSources,
        toolNotice: result.toolNotice,
      });
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setError(err instanceof Error ? err.message : 'Unable to fetch second opinion.');
      }
    } finally {
      setIsGenerating(false);
      abortRef.current = null;
    }
  };

  handleSendRef.current = handleSend;

  const toggleSpeakMessage = (msgId: string, text: string) => {
    if (speakingMsgId === msgId) {
      compassVoicePlayer.stop();
      return;
    }
    void compassVoicePlayer.speak(msgId, text, {
      voice: preferredVoice,
      language,
    });
  };

  const handleCopy = async (id: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMsgId(id);
      setTimeout(() => setCopiedMsgId(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const renderMarkdown = (content: string) => (
    <div className="prose prose-sm dark:prose-invert max-w-none prose-p:leading-relaxed prose-pre:p-0 prose-pre:bg-transparent">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          code({ className, children }) {
            const match = /language-(\w+)/.exec(className || '');
            const text = String(children).replace(/\n$/, '');
            if (match || text.includes('\n')) {
              const lang = match?.[1] || 'text';
              return (
                <CodeBlock
                  code={text}
                  language={lang}
                  maxHeightClass="max-h-96"
                  onOpenWindow={(win) => setActiveFloatingWindow(win)}
                  onDownload={() => {
                    const ext = lang === 'html' ? 'html' : lang === 'javascript' ? 'js' : lang === 'typescript' ? 'ts' : lang === 'python' ? 'py' : 'txt';
                    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `compass-snippet.${ext}`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                />
              );
            }
            return (
              <code className="px-1.5 py-0.5 rounded bg-sky-500/15 dark:bg-cyan-400/15 text-[#075B9E] dark:text-[#50DDE0] font-mono text-xs">
                {children}
              </code>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );

  const renderRichArtifacts = (msgId: string, msg: Partial<ChatMessage>) => (
    <div className="space-y-3">
      {msg.toolNotice && !msg.generatedImage && (
        <div className="rounded-xl bg-sky-500/10 border border-sky-500/25 px-3 py-2.5 text-xs text-[#075B9E] dark:text-[#B7F3F5] space-y-2">
          <p>{msg.toolNotice}</p>
          {/cuota|quota|limit|espera/i.test(msg.toolNotice) && !msg.googleImages && (
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.text || 'nature landscape';
                  void handleSend(
                    language === 'es'
                      ? `Muéstrame imágenes reales de Google sobre: ${lastUser}`
                      : `Show me real Google images of: ${lastUser}`
                  );
                }}
                className="px-2.5 py-1 rounded-lg bg-[#168BCE] text-white font-medium inline-flex items-center gap-1"
              >
                <Globe className="w-3 h-3" />
                <span>{language === 'es' ? 'Buscar fotos reales (Gratis)' : 'Search Real Photos (Free)'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.text || 'abstract compass';
                  void handleSend(
                    language === 'es'
                      ? `Crea una ventana interactiva con una ilustración SVG artística y un botón para descargarla sobre: ${lastUser}`
                      : `Create an interactive window with an artistic SVG illustration and a download button for: ${lastUser}`
                  );
                }}
                className="px-2.5 py-1 rounded-lg glass-surface font-medium inline-flex items-center gap-1"
              >
                <Code2 className="w-3 h-3" />
                <span>{language === 'es' ? 'Crear ilustración SVG (Gratis)' : 'Create SVG Art (Free)'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Interactive Window Artifact */}
      {msg.interactiveWindow && (
        <div className="rounded-2xl border border-sky-500/25 bg-white/75 dark:bg-slate-900/75 overflow-hidden shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2.5 border-b border-sky-500/15 bg-gradient-to-r from-[#075B9E]/10 to-[#50DDE0]/10">
            <div className="flex items-center gap-2 min-w-0">
              <AppWindow className="w-4 h-4 text-[#168BCE] dark:text-[#50DDE0] shrink-0" />
              <span className="text-xs font-semibold truncate">{msg.interactiveWindow.title}</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setInlinePreviewIds((prev) => ({ ...prev, [msgId]: !(prev[msgId] ?? true) }))
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-[#168BCE] text-white whitespace-nowrap"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveFloatingWindow(msg.interactiveWindow!)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium glass-surface hover:bg-white/80 dark:hover:bg-slate-800/80 whitespace-nowrap"
              >
                <AppWindow className="w-3.5 h-3.5" />
                <span>{language === 'es' ? 'Abrir ventana' : 'Open Window'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  openHtmlInBuilder(
                    msg.interactiveWindow!.title,
                    msg.interactiveWindow!.html,
                    msg.interactiveWindow!.description
                  )
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium glass-surface hover:bg-white/80 dark:hover:bg-slate-800/80 whitespace-nowrap"
              >
                <Layers className="w-3.5 h-3.5 text-[#168BCE] dark:text-[#50DDE0]" />
                <span>{language === 'es' ? 'Editar en App Builder' : 'Edit in Builder'}</span>
              </button>
              <button
                type="button"
                onClick={() => void downloadHtmlWindow(msg.interactiveWindow!)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium glass-surface hover:bg-white/80 dark:hover:bg-slate-800/80 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>HTML</span>
              </button>
            </div>
          </div>

          {(inlinePreviewIds[msgId] ?? true) && (
            <iframe
              title={msg.interactiveWindow.title}
              srcDoc={msg.interactiveWindow.html}
              sandbox="allow-scripts allow-forms"
              className="w-full h-[380px] border-0 bg-white"
            />
          )}
        </div>
      )}

      {/* Generated Image Artifact */}
      {msg.generatedImage && (
        <div className="rounded-2xl border border-sky-500/20 bg-white/60 dark:bg-slate-900/60 p-3 space-y-2.5">
          <img
            src={msg.generatedImage.imageDataUrl}
            alt={msg.generatedImage.prompt}
            referrerPolicy="no-referrer"
            className="w-full max-h-[380px] object-contain rounded-xl bg-slate-950/5"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[240px]">
              {msg.generatedImage.style} · {msg.generatedImage.aspectRatio}
            </span>
            <button
              type="button"
              onClick={() =>
                void downloadUrlAsset(
                  msg.generatedImage!.imageDataUrl,
                  msg.generatedImage!.prompt,
                  'image'
                )
              }
              className="compass-gradient-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t.image.download}</span>
            </button>
          </div>
        </div>
      )}

      {/* Google Images Grid */}
      {msg.googleImages && msg.googleImages.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-[#168BCE]" />
              <span>{language === 'es' ? 'Imágenes de Google / Web' : 'Google / Web Images'}</span>
            </div>
            {(() => {
              const googleLink = msg.groundingSources?.find((s) => s.uri.includes('google.com/search'));
              if (!googleLink) return null;
              return (
                <a
                  href={googleLink.uri}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#168BCE] dark:text-[#50DDE0] hover:underline"
                >
                  <span>Google Images</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              );
            })()}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {msg.googleImages.map((img, idx) => (
              <div
                key={`${img.imageUrl}-${idx}`}
                className="rounded-2xl overflow-hidden border border-white/60 dark:border-white/10 bg-white/70 dark:bg-slate-900/70 flex flex-col"
              >
                <div className="relative aspect-[4/3] bg-slate-900/5 overflow-hidden">
                  <img
                    src={img.proxyUrl}
                    alt={img.sourceTitle}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.currentTarget.parentElement as HTMLElement).style.display = 'none';
                    }}
                  />
                </div>
                <div className="p-2.5 flex items-center justify-between gap-2 text-xs">
                  <a
                    href={img.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="truncate text-[#075B9E] dark:text-[#50DDE0] hover:underline inline-flex items-center gap-1"
                  >
                    <span className="truncate">{img.sourceTitle}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                  <button
                    type="button"
                    onClick={() => void downloadUrlAsset(img.proxyUrl, img.sourceTitle, 'image')}
                    title={t.image.download}
                    className="p-1.5 rounded-lg glass-surface hover:text-[#168BCE] shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Grounding Sources */}
      {msg.groundingSources && msg.groundingSources.length > 0 && (
        <div className="pt-1 border-t border-slate-200/50 dark:border-slate-700/40 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
          {msg.groundingSources.slice(0, 5).map((src, idx) => (
            <a
              key={`${src.uri}-${idx}`}
              href={src.uri}
              target="_blank"
              rel="noreferrer"
              className="hover:text-[#168BCE] dark:hover:text-[#50DDE0] inline-flex items-center gap-1 max-w-[200px]"
            >
              <span className="truncate">{src.title}</span>
              <ExternalLink className="w-2.5 h-2.5 shrink-0" />
            </a>
          ))}
        </div>
      )}
    </div>
  );

  const quickPrompts =
    language === 'es'
      ? [
          { label: 'Ventana interactiva', icon: AppWindow, template: 'Crea una ventana interactiva con ' },
          { label: 'Generar imagen', icon: ImageIcon, template: 'Genera una imagen de ' },
          { label: 'Imágenes de Google', icon: Globe, template: 'Muéstrame imágenes de Google de ' },
          { label: 'Código + Preview', icon: Code2, template: 'Crea el código HTML/CSS/JS interactivo para ' },
        ]
      : [
          { label: 'Interactive Window', icon: AppWindow, template: 'Create an interactive window with ' },
          { label: 'Generate Image', icon: ImageIcon, template: 'Generate an image of ' },
          { label: 'Google Images', icon: Globe, template: 'Show me Google images of ' },
          { label: 'Code + Preview', icon: Code2, template: 'Write interactive HTML/CSS/JS code for ' },
        ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-4 h-[calc(100vh-148px)] md:h-[calc(100vh-108px)] min-h-[520px]">
      {/* Desktop Chat History Sidebar */}
      <aside className="hidden lg:flex flex-col glass-panel rounded-3xl p-4 overflow-hidden">
        <button
          type="button"
          onClick={handleNewChat}
          className="compass-gradient-btn w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-medium mb-4"
        >
          <MessageSquarePlus className="w-4 h-4" />
          <span>{t.chat.newChat}</span>
        </button>

        <div className="text-xs font-medium text-slate-500 dark:text-slate-400 px-2 mb-2">
          {t.chat.history}
        </div>

        <div className="flex-1 overflow-y-auto space-y-1 pr-1">
          {chats.map((chat) => (
            <div
              key={chat.id}
              className={`group flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs cursor-pointer transition-colors ${
                activeChatId === chat.id
                  ? 'bg-[#168BCE]/15 text-[#075B9E] dark:text-[#50DDE0] font-medium'
                  : 'hover:bg-white/60 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300'
              }`}
              onClick={() => setActiveChatId(chat.id)}
            >
              <span className="truncate">{chat.title}</span>
              <button
                type="button"
                aria-label={t.chat.deleteChat}
                onClick={(e) => {
                  e.stopPropagation();
                  void removeChat(chat.id);
                }}
                className="opacity-0 group-hover:opacity-100 p-1 rounded-md hover:bg-red-500/15 hover:text-red-500 transition-all shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </aside>

      {/* Main Chat Panel */}
      <section className="glass-panel rounded-3xl flex flex-col overflow-hidden relative">
        {/* Top Chat Header Bar (Model Switcher, Voice Mode, Focus & Mobile History) */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2.5 border-b border-white/40 dark:border-white/10">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setShowMobileHistory((v) => !v)}
              className="lg:hidden inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg glass-surface min-h-[36px] shrink-0"
            >
              <History className="w-3.5 h-3.5" />
              <span>({chats.length})</span>
            </button>
            <button
              type="button"
              onClick={handleNewChat}
              className="lg:hidden inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg compass-gradient-btn min-h-[36px] shrink-0"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline whitespace-nowrap">{t.chat.newChat}</span>
            </button>
            <span className="hidden lg:inline text-xs font-semibold text-slate-600 dark:text-slate-300 truncate max-w-[200px]">
              {chats.find((c) => c.id === activeChatId)?.title || t.chat.newChat}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0 justify-end">
            <button
              type="button"
              onClick={() => {
                const next = !autoSpeakReplies;
                setAutoSpeakReplies(next);
                if (!next) compassVoicePlayer.stop();
              }}
              title={
                language === 'es'
                  ? 'Modo Voz: habla por micrófono y Compass AI responde con voz'
                  : 'Voice Mode: speak by mic and Compass AI replies aloud'
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                autoSpeakReplies
                  ? 'bg-[#168BCE] text-white border-[#168BCE]'
                  : 'glass-surface border-white/50 dark:border-white/10 text-slate-600 dark:text-slate-300'
              }`}
            >
              {autoSpeakReplies ? <Volume2 className="w-3.5 h-3.5 shrink-0" /> : <VolumeX className="w-3.5 h-3.5 shrink-0" />}
              <span>{language === 'es' ? 'Modo Voz' : 'Voice Mode'}</span>
            </button>

            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl glass-surface text-xs shrink-0 border border-white/50 dark:border-white/10">
              <Volume2 className="w-3.5 h-3.5 text-[#168BCE] dark:text-[#50DDE0] shrink-0" />
              <select
                aria-label={language === 'es' ? 'Voz TTS' : 'TTS Voice'}
                value={preferredVoice}
                onChange={(e) => setPreferredVoice(e.target.value as CompassVoiceId)}
                className="bg-transparent text-xs font-medium outline-none cursor-pointer max-w-[115px] dark:bg-slate-900"
              >
                {COMPASS_VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl glass-surface text-xs shrink-0 border border-white/50 dark:border-white/10">
              <Compass className="w-3.5 h-3.5 text-[#168BCE] dark:text-[#50DDE0] shrink-0" />
              <select
                aria-label={language === 'es' ? 'Modo de enfoque' : 'Focus mode'}
                value={focusMode}
                onChange={(e) => setFocusMode(e.target.value as CompassFocusMode)}
                className="bg-transparent text-xs font-medium outline-none cursor-pointer max-w-[130px] dark:bg-slate-900"
              >
                <option value="balanced">{language === 'es' ? 'Enfoque: Normal' : 'Focus: Balanced'}</option>
                <option value="step-by-step">{language === 'es' ? 'Enfoque: Paso a Paso' : 'Focus: Step-by-Step'}</option>
                <option value="expert">{language === 'es' ? 'Enfoque: Experto' : 'Focus: Expert'}</option>
                <option value="concise">{language === 'es' ? 'Enfoque: Breve' : 'Focus: Concise'}</option>
              </select>
            </label>

            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl glass-surface text-xs shrink-0 border border-white/50 dark:border-white/10">
              <Bot className="w-3.5 h-3.5 text-[#168BCE] dark:text-[#50DDE0] shrink-0" />
              <select
                aria-label={t.settings.aiModel}
                value={preferredModel}
                onChange={(e) => setPreferredModel(e.target.value)}
                className="bg-transparent text-xs font-semibold outline-none cursor-pointer max-w-[135px] dark:bg-slate-900"
              >
                {TEXT_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Mobile History Drawer */}
        {showMobileHistory && (
          <div className="lg:hidden border-b border-white/40 dark:border-white/10 p-3 max-h-56 overflow-y-auto space-y-1 bg-white/75 dark:bg-slate-900/80">
            {chats.length === 0 ? (
              <p className="text-xs text-slate-500 py-2 text-center">{t.chat.emptyTitle}</p>
            ) : (
              chats.map((chat) => (
                <div
                  key={chat.id}
                  onClick={() => {
                    setActiveChatId(chat.id);
                    setShowMobileHistory(false);
                  }}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs hover:bg-sky-500/10 cursor-pointer"
                >
                  <span className="truncate font-medium">{chat.title}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void removeChat(chat.id);
                    }}
                    className="p-1 text-red-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-5">
          {messages.length === 0 && !streamingText && !streamingArtifacts.interactiveWindow && !streamingArtifacts.googleImages ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-lg mx-auto space-y-3 py-10">
              <img
                src="/assets/aistudio/file_000000009908820e9becdc255438edaa_42024c59.png"
                alt="Compass AI"
                className="w-14 h-14 rounded-2xl shadow-md"
              />
              <h2 className="text-xl font-semibold">{t.chat.emptyTitle}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">{t.chat.emptySubtitle}</p>
            </div>
          ) : (
            messages.map((msg, msgIndex) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[94%] md:max-w-[84%] rounded-2xl px-4 py-3 space-y-3 ${
                    msg.role === 'user'
                      ? 'bg-gradient-to-br from-[#075B9E] to-[#168BCE] text-white shadow-sm'
                      : 'glass-surface text-slate-800 dark:text-slate-100 w-full md:w-auto'
                  }`}
                >
                  {msg.attachmentPreview && (
                    <img
                      src={msg.attachmentPreview}
                      alt={msg.attachmentName || 'Attachment'}
                      className="max-h-48 rounded-xl object-cover"
                    />
                  )}
                  {msg.role === 'user' ? (
                    <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                  ) : (
                    <>
                      {msg.text && renderMarkdown(msg.text)}
                      {renderRichArtifacts(msg.id, msg)}
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        {msg.modelUsed ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            <Bot className="w-3 h-3 text-[#168BCE] dark:text-[#50DDE0] shrink-0" />
                            <span className="truncate">{msg.modelUsed}</span>
                          </span>
                        ) : (
                          <span />
                        )}
                        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                          {msg.text.trim() && (
                            <button
                              type="button"
                              onClick={() => toggleSpeakMessage(msg.id, msg.text)}
                              title={
                                speakingMsgId === msg.id
                                  ? language === 'es'
                                    ? 'Detener voz'
                                    : 'Stop voice'
                                  : language === 'es'
                                    ? 'Escuchar respuesta'
                                    : 'Listen aloud'
                              }
                              className={`inline-flex items-center gap-1 text-xs transition-colors ${
                                speakingMsgId === msg.id
                                  ? 'text-[#168BCE] dark:text-[#50DDE0] font-semibold'
                                  : 'text-slate-500 hover:text-[#168BCE] dark:text-slate-400 dark:hover:text-[#50DDE0]'
                              }`}
                            >
                              {speakingMsgId === msg.id ? (
                                <Square className="w-3 h-3 fill-current" />
                              ) : (
                                <Volume2 className="w-3.5 h-3.5" />
                              )}
                              <span>
                                {speakingMsgId === msg.id
                                  ? language === 'es'
                                    ? 'Detener'
                                    : 'Stop'
                                  : language === 'es'
                                    ? 'Escuchar'
                                    : 'Listen'}
                              </span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isGenerating}
                            onClick={() => void handleSecondOpinion(msgIndex)}
                            title={language === 'es' ? 'Comparar con otro motor Compass' : 'Compare with another Compass engine'}
                            className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-[#168BCE] dark:text-slate-400 dark:hover:text-[#50DDE0] transition-colors disabled:opacity-40"
                          >
                            <GitCompare className="w-3.5 h-3.5" />
                            <span>{language === 'es' ? '2ª opinión' : '2nd opinion'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleCopy(msg.id, msg.text)}
                            className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-[#168BCE] dark:text-slate-400 dark:hover:text-[#50DDE0] transition-colors"
                          >
                            {copiedMsgId === msg.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedMsgId === msg.id ? t.chat.copied : t.chat.copy}</span>
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            ))
          )}

          {(streamingText ||
            streamingArtifacts.interactiveWindow ||
            streamingArtifacts.generatedImage ||
            streamingArtifacts.googleImages ||
            streamingArtifacts.toolNotice) && (
            <div className="flex justify-start">
              <div className="max-w-[94%] md:max-w-[84%] rounded-2xl px-4 py-3 glass-surface space-y-3 w-full md:w-auto">
                {streamingText && renderMarkdown(streamingText)}
                {renderRichArtifacts('streaming', streamingArtifacts)}
              </div>
            </div>
          )}

          {isGenerating && !streamingText && !streamingArtifacts.toolNotice && (
            <div className="flex items-center gap-2 text-xs text-[#168BCE] dark:text-[#50DDE0] px-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{t.chat.generating}</span>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Input Composer */}
        <div className="p-3 md:p-4 border-t border-white/40 dark:border-white/10 space-y-2.5">
          {/* Quick Capability Action Bar */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {quickPrompts.map((qp) => {
              const Icon = qp.icon;
              return (
                <button
                  key={qp.label}
                  type="button"
                  onClick={() => {
                    setInput(qp.template);
                    composerRef.current?.focus();
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium glass-surface hover:bg-white/80 dark:hover:bg-slate-800/70 transition-colors whitespace-nowrap shrink-0"
                >
                  <Icon className="w-3.5 h-3.5 text-[#168BCE] dark:text-[#50DDE0]" />
                  <span>{qp.label}</span>
                </button>
              );
            })}
          </div>

          {attachedImage && (
            <div className="inline-flex items-center gap-2 glass-surface rounded-xl px-3 py-1.5 text-xs">
              <img src={attachedImage.dataUrl} alt={attachedImage.name} className="w-7 h-7 rounded object-cover" />
              <span className="truncate max-w-[180px]">{attachedImage.name}</span>
              <button
                type="button"
                onClick={() => setAttachedImage(null)}
                className="p-0.5 hover:text-red-500"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {(voiceInput.isListening || voiceInput.isTranscribing) && (
            <div className="rounded-xl px-3 py-2 text-xs glass-surface border border-sky-500/25 text-[#075B9E] dark:text-[#B7F3F5] flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0 truncate">
                {voiceInput.isTranscribing
                  ? language === 'es'
                    ? 'Transcribiendo tu voz...'
                    : 'Transcribing your voice...'
                  : voiceInput.mode === 'recorder'
                    ? language === 'es'
                      ? `Grabando audio (${voiceInput.recordingSeconds}s) · Habla y toca el micrófono de nuevo para transcribir`
                      : `Recording audio (${voiceInput.recordingSeconds}s) · Speak and tap mic again to transcribe`
                    : voiceInput.interimText
                      ? `${language === 'es' ? 'Dictado en vivo' : 'Live dictation'}: "${voiceInput.interimText}"`
                      : language === 'es'
                        ? 'Escuchando... habla ahora'
                        : 'Listening... speak now'}
              </span>
              {voiceInput.isListening && (
                <button
                  type="button"
                  onClick={voiceInput.stop}
                  className="px-2.5 py-1 rounded-lg bg-[#168BCE] text-white font-medium shrink-0"
                >
                  {language === 'es' ? 'Listo' : 'Done'}
                </button>
              )}
            </div>
          )}

          <div className="glass-input rounded-2xl p-2 flex items-end gap-1.5 sm:gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImagePick}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title={t.chat.attachImage}
              aria-label={t.chat.attachImage}
              className="p-2 sm:p-2.5 rounded-xl text-slate-500 hover:text-[#168BCE] dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800/60 transition-colors min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] flex items-center justify-center shrink-0"
            >
              <ImagePlus className="w-5 h-5" />
            </button>

            <textarea
              ref={composerRef}
              rows={1}
              value={
                voiceInput.isListening && voiceInput.interimText
                  ? input.trim()
                    ? `${input.trim()} ${voiceInput.interimText}`
                    : voiceInput.interimText
                  : input
              }
              onChange={(e) => {
                voiceBufferRef.current = e.target.value;
                setInput(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  if (voiceSendTimerRef.current !== null) {
                    window.clearTimeout(voiceSendTimerRef.current);
                    voiceSendTimerRef.current = null;
                  }
                  voiceBufferRef.current = '';
                  void handleSend();
                }
              }}
              placeholder={t.chat.placeholder}
              className="flex-1 min-w-0 bg-transparent py-2.5 px-1 text-sm outline-none resize-none max-h-32"
            />

            {voiceInput.supported && (
              <button
                type="button"
                disabled={voiceInput.isTranscribing}
                onClick={voiceInput.toggle}
                title={
                  voiceInput.isListening
                    ? language === 'es'
                      ? 'Detener micrófono'
                      : 'Stop microphone'
                    : language === 'es'
                      ? 'Hablar por micrófono'
                      : 'Speak with microphone'
                }
                aria-label={language === 'es' ? 'Hablar por micrófono' : 'Speak with microphone'}
                className={`p-2 sm:p-2.5 rounded-xl transition-colors min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] flex items-center justify-center shrink-0 ${
                  voiceInput.isListening
                    ? 'bg-red-500/15 text-red-600 dark:text-red-400 animate-pulse'
                    : 'text-slate-500 hover:text-[#168BCE] dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800/60'
                }`}
              >
                {voiceInput.isTranscribing ? (
                  <Loader2 className="w-5 h-5 animate-spin text-[#168BCE]" />
                ) : voiceInput.isListening ? (
                  <MicOff className="w-5 h-5" />
                ) : (
                  <Mic className="w-5 h-5" />
                )}
              </button>
            )}

            {isGenerating ? (
              <button
                type="button"
                onClick={handleStop}
                className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2.5 rounded-xl bg-red-600 text-white text-xs font-medium hover:bg-red-700 transition-colors min-h-[40px] sm:min-h-[44px] shrink-0"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>{t.chat.stop}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={!input.trim() && !attachedImage}
                onClick={() => {
                  if (voiceSendTimerRef.current !== null) {
                    window.clearTimeout(voiceSendTimerRef.current);
                    voiceSendTimerRef.current = null;
                  }
                  voiceBufferRef.current = '';
                  void handleSend();
                }}
                className="compass-gradient-btn inline-flex items-center gap-1.5 px-3 sm:px-4 py-2.5 rounded-xl text-xs font-medium transition-all disabled:opacity-45 min-h-[40px] sm:min-h-[44px] shrink-0"
              >
                <Sparkles className="w-4 h-4 hidden sm:block" />
                <Send className="w-4 h-4 sm:hidden" />
                <span className="hidden sm:inline">{t.chat.send}</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {activeFloatingWindow && (
        <InteractiveWindowModal
          windowData={activeFloatingWindow}
          onClose={() => setActiveFloatingWindow(null)}
          onDownload={(win) => void downloadHtmlWindow(win)}
        />
      )}
    </div>
  );
}
