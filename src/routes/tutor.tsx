import { Link, createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useEffect, useRef, useState, useCallback } from "react";
import {
  ArrowLeft,
  ArrowUp,
  BookOpen,
  GraduationCap,
  Square,
  Lock,
  ImagePlus,
  Camera,
  X,
  Loader2,
  User,
} from "lucide-react";
import schollyLogo from "@/assets/scholly-logo.png";
import { Button } from "@/components/ui/button";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputFooter,
  PromptInputSubmit,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { TutorPaywall, useTutorAccess } from "@/components/TutorPaywall";
import { fileToCompressedDataUrl } from "@/lib/imageInput";
import { tutorNeedsPayment } from "@/lib/tutorAccess";

export const Route = createFileRoute("/tutor")({
  component: TutorPage,
  head: () => ({
    meta: [
      { title: "AI Tutor · Scholly.AI" },
      {
        name: "description",
        content: "Chat with the Scholly AI tutor for instant WAEC explanations.",
      },
      { property: "og:title", content: "AI Tutor · Scholly.AI" },
      {
        property: "og:description",
        content: "Study WAEC topics with Scholly AI during your 30-day free trial.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

interface Msg {
  role: "user" | "assistant";
  content: string;
  image?: string;
}

const SUGGESTIONS = [
  "Explain quadratic equations with an example",
  "What's the difference between mitosis and meiosis?",
  "Summarize Things Fall Apart chapter 1",
  "Solve: 3x + 7 = 22",
];

const FREE_LIMIT = 7;
const FREE_KEY = "scholly_tutor_free_used";

function TutorPage() {
  const access = useTutorAccess();
  const [freeUsed, setFreeUsed] = useState(0);

  useEffect(() => {
    const raw = localStorage.getItem(FREE_KEY);
    setFreeUsed(raw ? parseInt(raw, 10) || 0 : 0);
  }, []);

  const freeLeft = Math.max(0, FREE_LIMIT - freeUsed);
  const outOfFree = tutorNeedsPayment(access.ready, access.hasAccess, freeUsed);

  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showFullPaywall, setShowFullPaywall] = useState(false);
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const galleryRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const stoppedRef = useRef(false);

  // Typewriter: target holds the full accumulated stream; liveText is what's shown.
  const targetRef = useRef<string>("");
  const streamingRef = useRef<boolean>(false);
  const [liveText, setLiveText] = useState<string>("");
  const [liveActive, setLiveActive] = useState<boolean>(false);
  const rafRef = useRef<number | null>(null);

  // Follow the visible viewport when mobile keyboards resize or pan the screen.
  useEffect(() => {
    const viewport = window.visualViewport;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const resize = () => {
      viewportRef.current?.style.setProperty(
        "--tutor-height",
        `${viewport?.height ?? window.innerHeight}px`,
      );
      viewportRef.current?.style.setProperty("--tutor-top", `${viewport?.offsetTop ?? 0}px`);
    };
    resize();
    viewport?.addEventListener("resize", resize);
    viewport?.addEventListener("scroll", resize);
    window.addEventListener("resize", resize);
    return () => {
      document.body.style.overflow = previousOverflow;
      viewport?.removeEventListener("resize", resize);
      viewport?.removeEventListener("scroll", resize);
      window.removeEventListener("resize", resize);
    };
  }, []);

  useEffect(() => {
    const textarea = inputRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(textarea.scrollHeight, 160)}px`;
  }, [input]);

  useEffect(() => {
    if (!access.ready) return;
    if (access.hasAccess) setShowFullPaywall(false);
    else if (outOfFree) setShowFullPaywall(true);
  }, [access.ready, access.hasAccess, outOfFree]);

  useEffect(
    () => () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    },
    [],
  );

  const startTypewriter = useCallback((onDrained: () => void) => {
    if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    let displayed = 0;
    let nextAllowedTs = performance.now();
    // ~33 chars/sec baseline (~30ms/char). Slight extra pauses at punctuation.
    const MS_PER_CHAR = 30;
    const PAUSE_AFTER: Record<string, number> = {
      ",": 120,
      ";": 140,
      ":": 120,
      ".": 220,
      "!": 220,
      "?": 220,
      "\n": 180,
    };
    const tick = (ts: number) => {
      const target = targetRef.current;
      // Advance one char at a time, honoring punctuation pauses.
      while (displayed < target.length && ts >= nextAllowedTs) {
        const ch = target[displayed];
        displayed += 1;
        // If buffer is very far ahead (network burst), gently catch up
        // by shortening the per-char delay — never skip characters.
        const backlog = target.length - displayed;
        const speedup = backlog > 200 ? 0.35 : backlog > 80 ? 0.6 : 1;
        const base = MS_PER_CHAR * speedup;
        const pause = (PAUSE_AFTER[ch] ?? 0) * speedup;
        nextAllowedTs = ts + base + pause;
      }
      setLiveText(target.slice(0, displayed));
      if (displayed < targetRef.current.length || streamingRef.current) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
        onDrained();
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const send = useCallback(
    async (text?: string, imageOverride?: string | null) => {
      const content = (text ?? input).trim();
      const image = imageOverride !== undefined ? imageOverride : pendingImage;
      if ((!content && !image) || streaming || !access.ready) return;
      if (outOfFree) {
        setShowFullPaywall(true);
        return;
      }
      setError(null);
      setInput("");
      setPendingImage(null);
      const userMsg: Msg = image
        ? {
            role: "user",
            content: content || "Please solve/explain the question in this photo.",
            image,
          }
        : { role: "user", content };
      const baseMessages: Msg[] = [...messages, userMsg];
      setMessages(baseMessages);
      setStreaming(true);
      streamingRef.current = true;
      targetRef.current = "";
      setLiveText("");
      setLiveActive(true);
      if (!access.hasAccess) {
        const nu = freeUsed + 1;
        setFreeUsed(nu);
        localStorage.setItem(FREE_KEY, String(nu));
      }

      startTypewriter(() => {
        const finalText = targetRef.current;
        setLiveActive(false);
        setLiveText("");
        if (finalText) {
          setMessages((prev) => [...prev, { role: "assistant", content: finalText }]);
        }
      });

      try {
        const payload = baseMessages.map((m) =>
          m.image
            ? {
                role: m.role,
                content: [
                  { type: "text", text: m.content },
                  { type: "image_url", image_url: { url: m.image } },
                ],
              }
            : { role: m.role, content: m.content },
        );
        const controller = new AbortController();
        abortRef.current = controller;
        stoppedRef.current = false;
        const res = await fetch("/api/public/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: payload }),
          signal: controller.signal,
        });
        if (!res.ok || !res.body) {
          const body = await res.text().catch(() => "");
          throw new Error(body || `Request failed (${res.status})`);
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          targetRef.current += decoder.decode(value, { stream: true });
        }
      } catch (e) {
        if (stoppedRef.current || (e instanceof DOMException && e.name === "AbortError")) {
          // Keep whatever was streamed so far; the typewriter drains and commits it.
          setStreaming(false);
          streamingRef.current = false;
          return;
        }
        const msg = e instanceof Error ? e.message : "Something went wrong";
        setError(msg);
        setLiveActive(false);
        setLiveText("");
        targetRef.current = "";
        if (rafRef.current != null) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
      } finally {
        abortRef.current = null;
        setStreaming(false);
        streamingRef.current = false;
      }
    },
    [
      input,
      pendingImage,
      streaming,
      freeUsed,
      access.ready,
      access.hasAccess,
      outOfFree,
      messages,
      startTypewriter,
    ],
  );

  const stop = useCallback(() => {
    stoppedRef.current = true;
    abortRef.current?.abort();
    abortRef.current = null;
    streamingRef.current = false;
    setStreaming(false);
    // Freeze the answer at what's already visible so it commits right away.
    setLiveText((shown) => {
      targetRef.current = shown;
      return shown;
    });
  }, []);

  const onPickFile = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    setPreparing(true);
    try {
      setPendingImage(await fileToCompressedDataUrl(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read that image");
    } finally {
      setPreparing(false);
    }
  }, []);

  return (
    <AppShell>
      <div ref={viewportRef} className="tutor-screen dark bg-background text-foreground">
        <header className="tutor-header border-b border-border">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <Button
                asChild
                variant="ghost"
                size="icon"
                className="shrink-0 text-muted-foreground"
                title="Back to home"
              >
                <Link to="/" aria-label="Back to home">
                  <ArrowLeft />
                </Link>
              </Button>
              <img
                src={schollyLogo}
                alt="Scholly AI"
                className="h-9 w-9 shrink-0 rounded-lg object-contain"
              />
              <div className="min-w-0">
                <h1 className="truncate text-sm font-semibold sm:text-base">
                  Scholly<span className="text-gold">AI</span> Tutor
                </h1>
                <p className="truncate text-[11px] text-muted-foreground">
                  WAEC learning companion
                </p>
              </div>
            </div>
            <Button
              asChild
              variant="ghost"
              size="icon"
              className="text-muted-foreground"
              title="Your profile"
            >
              <Link to="/profile" aria-label="Your profile">
                <User />
              </Link>
            </Button>
          </div>
          {access.ready && (access.onTrial || !access.hasAccess) && (
            <div className="mt-1 flex items-center justify-end gap-2 text-[11px] text-muted-foreground">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
              {access.onTrial && access.trialUntil ? (
                <span>
                  Free trial · {Math.max(1, Math.ceil((access.trialUntil - Date.now()) / 86400000))}{" "}
                  days left
                </span>
              ) : (
                <span>
                  {freeLeft} of {FREE_LIMIT} free messages left
                </span>
              )}
              {outOfFree && (
                <Button
                  variant="link"
                  size="sm"
                  className="h-auto p-0 text-gold"
                  onClick={() => setShowFullPaywall(true)}
                >
                  Unlock
                </Button>
              )}
            </div>
          )}
        </header>

        <Conversation
          className="tutor-conversation min-h-0 min-w-0"
          aria-label="Tutor conversation"
        >
          <ConversationContent className="tutor-transcript mx-auto w-full max-w-4xl gap-7 px-4 py-6 sm:px-8 sm:py-8">
            {messages.length === 0 && (
              <div className="tutor-welcome my-auto flex flex-col items-center text-center">
                <img
                  src={schollyLogo}
                  alt="Scholly AI"
                  className="mb-5 hidden h-20 w-20 rounded-lg object-contain sm:block"
                />
                <h2 className="text-2xl font-semibold sm:text-3xl">What are we learning today?</h2>
                <p className="mt-3 text-sm text-muted-foreground">
                  A little clarity. A lot more confidence.
                </p>
                <div className="mt-7 grid w-full max-w-2xl grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-3">
                  {SUGGESTIONS.map((s, i) => (
                    <Button
                      key={s}
                      variant="outline"
                      onClick={() => send(s)}
                      disabled={!access.ready || outOfFree || streaming || liveActive}
                      className="tutor-suggestion h-auto min-h-14 justify-start gap-3 whitespace-normal rounded-lg px-4 py-3 text-left text-xs font-normal sm:text-sm"
                    >
                      {i % 2 === 0 ? (
                        <BookOpen className="shrink-0 text-primary" />
                      ) : (
                        <GraduationCap className="shrink-0 text-gold" />
                      )}
                      <span className="min-w-0">{s}</span>
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, i) => (
              <Message
                key={i}
                from={m.role}
                className={`tutor-message min-w-0 ${m.role === "assistant" ? "max-w-full" : "max-w-[90%] sm:max-w-[80%]"}`}
              >
                {m.role === "assistant" && (
                  <div className="mb-1 flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                    <img src={schollyLogo} alt="" className="h-6 w-6 rounded object-contain" />
                    SchollyAI
                  </div>
                )}
                <MessageContent
                  className={
                    m.role === "user"
                      ? "tutor-user-message"
                      : "tutor-answer w-full text-sm leading-7 sm:text-base"
                  }
                >
                  {m.image && (
                    <img
                      src={m.image}
                      alt="Question photo sent to the tutor"
                      className="mb-2 max-h-64 max-w-full rounded-lg object-contain"
                    />
                  )}
                  {m.role === "user" ? (
                    <p className="whitespace-pre-wrap break-words">{m.content}</p>
                  ) : (
                    <MessageResponse>{m.content}</MessageResponse>
                  )}
                </MessageContent>
              </Message>
            ))}

            {liveActive && (
              <Message
                from="assistant"
                className="tutor-message max-w-full min-w-0"
                aria-busy="true"
              >
                <div className="mb-1 flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                  <img src={schollyLogo} alt="" className="h-6 w-6 rounded object-contain" />
                  SchollyAI
                </div>
                <MessageContent className="tutor-answer w-full text-sm leading-7 sm:text-base">
                  {liveText.length === 0 ? (
                    <div role="status">
                      <Shimmer>Thinking…</Shimmer>
                    </div>
                  ) : (
                    <MessageResponse isAnimating={streaming}>{liveText}</MessageResponse>
                  )}
                </MessageContent>
              </Message>
            )}
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
              >
                {error}
              </div>
            )}
          </ConversationContent>
          <ConversationScrollButton
            aria-label="Scroll to latest message"
            title="Latest message"
            className="border-border bg-card text-foreground"
          />
        </Conversation>

        <div className="tutor-composer shrink-0">
          <div className="mx-auto w-full max-w-4xl px-3 sm:px-8">
            {outOfFree && !access.hasAccess ? (
              <div className="flex flex-col items-center gap-3 py-3 text-center">
                <p className="flex items-center gap-2 text-sm text-gold">
                  <Lock className="h-4 w-4 shrink-0" />
                  You've used all {FREE_LIMIT} free messages
                </p>
                <Button
                  onClick={() => setShowFullPaywall(true)}
                  className="bg-gold text-gold-foreground hover:bg-gold/90"
                >
                  Unlock Unlimited Tutoring
                </Button>
              </div>
            ) : (
              <>
                <input
                  ref={galleryRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={onPickFile}
                />
                <input
                  ref={cameraRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={onPickFile}
                />
                {(pendingImage || preparing) && (
                  <div className="mb-2 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-lg bg-card p-2">
                    {preparing ? (
                      <div className="grid h-12 w-12 place-items-center">
                        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                      </div>
                    ) : (
                      <img
                        src={pendingImage ?? undefined}
                        alt="Photo preview"
                        className="h-12 w-12 rounded object-cover"
                      />
                    )}
                    <span className="text-xs text-muted-foreground">
                      {preparing ? "Preparing photo…" : "Photo attached"}
                    </span>
                    {!preparing && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setPendingImage(null)}
                        aria-label="Remove photo"
                        title="Remove photo"
                      >
                        <X />
                      </Button>
                    )}
                  </div>
                )}
                <PromptInput
                  onSubmit={() => {
                    if (!preparing && !liveActive) void send();
                  }}
                  className="tutor-prompt"
                >
                  <PromptInputTextarea
                    ref={inputRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey && (streaming || liveActive))
                        e.preventDefault();
                    }}
                    aria-label="Message SchollyAI"
                    placeholder={
                      pendingImage ? "Ask about this photo…" : "Ask about any WAEC topic…"
                    }
                    className="min-h-12 min-w-0 w-full px-4 py-3 text-base"
                    rows={1}
                  />
                  <PromptInputFooter className="px-2 pb-2 pt-0">
                    <div className="flex min-w-0 items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-10 w-10 shrink-0 text-muted-foreground"
                        onClick={() => cameraRef.current?.click()}
                        disabled={preparing}
                        aria-label="Take a photo"
                        title="Take a photo"
                      >
                        <Camera className="h-5 w-5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-10 w-10 shrink-0 text-muted-foreground"
                        onClick={() => galleryRef.current?.click()}
                        disabled={preparing}
                        aria-label="Upload a photo"
                        title="Upload a photo"
                      >
                        <ImagePlus className="h-5 w-5" />
                      </Button>
                    </div>
                    <PromptInputSubmit
                      status={streaming || liveActive ? "streaming" : "ready"}
                      onStop={stop}
                      aria-label={streaming || liveActive ? "Stop response" : "Send message"}
                      title={streaming || liveActive ? "Stop response" : "Send message"}
                      disabled={
                        !(streaming || liveActive) &&
                        (!access.ready || preparing || (!input.trim() && !pendingImage))
                      }
                      className="h-10 w-10 shrink-0 rounded-lg bg-gold text-gold-foreground hover:bg-gold/90"
                    >
                      {streaming || liveActive ? (
                        <Square className="h-4 w-4 fill-current" />
                      ) : (
                        <ArrowUp className="h-5 w-5" />
                      )}
                    </PromptInputSubmit>
                  </PromptInputFooter>
                </PromptInput>
              </>
            )}
          </div>
        </div>

        {showFullPaywall && access.ready && !access.hasAccess && (
          <div
            className="fixed inset-0 z-50 overflow-y-auto bg-background/95 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label="Unlock the AI Tutor"
          >
            <div className="flex justify-end px-4 pt-4">
              <Button
                onClick={() => setShowFullPaywall(false)}
                variant="ghost"
                size="icon"
                aria-label="Close subscription options"
              >
                <X />
              </Button>
            </div>
            <TutorPaywall
              onUnlock={(until) => {
                access.grant(until - Date.now());
                setShowFullPaywall(false);
              }}
              reason={
                outOfFree
                  ? `You've used your ${FREE_LIMIT} free messages. Unlock unlimited tutoring to keep going.`
                  : undefined
              }
            />
          </div>
        )}
      </div>
    </AppShell>
  );
}
