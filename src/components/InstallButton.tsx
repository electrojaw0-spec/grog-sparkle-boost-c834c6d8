import { useState } from "react";
import { Download, Share, X, ExternalLink } from "lucide-react";
import { usePwaInstall } from "@/lib/pwaInstall";

const PUBLISHED_URL = "https://grog-sparkle-boost.lovable.app";

function InstallInstructionsModal({
  open,
  onClose,
  isIos,
  isDesktop,
  inIframe,
}: {
  open: boolean;
  onClose: () => void;
  isIos: boolean;
  isDesktop: boolean;
  inIframe: boolean;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-background/80 backdrop-blur p-4 animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="max-w-sm w-full rounded-2xl bg-gradient-card border border-border p-6 relative shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 text-muted-foreground hover:text-foreground"
          aria-label="Close install instructions"
        >
          <X className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-3 mb-3">
          <div className="h-12 w-12 rounded-xl bg-gradient-gold grid place-items-center text-gold-foreground shrink-0">
            <Download className="h-6 w-6" />
          </div>
          <div>
            <h3 className="font-display text-xl font-bold leading-tight">Install Scholly AI</h3>
            <p className="text-xs text-muted-foreground">Get the app on your home screen</p>
          </div>
        </div>

        {inIframe ? (
          <>
            <p className="text-sm text-muted-foreground">
              You're viewing Scholly inside the editor preview, where browsers block app
              installation. Open the live site to install it on your phone.
            </p>
            <div className="mt-5 flex gap-2">
              <a
                href={PUBLISHED_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-gradient-gold px-5 py-2.5 text-sm font-semibold text-gold-foreground glow-gold"
              >
                <ExternalLink className="h-4 w-4" /> Open live app
              </a>
              <button
                type="button"
                onClick={onClose}
                className="flex-1 inline-flex items-center justify-center rounded-full glass px-5 py-2.5 text-sm font-semibold hover:bg-secondary"
              >
                Close
              </button>
            </div>
          </>
        ) : (
          <>
            <ol className="text-sm text-muted-foreground space-y-2 list-decimal list-inside mt-2">
              {isIos ? (
                <>
                  <li>Tap the <Share className="inline h-4 w-4 text-gold" /> Share button in Safari.</li>
                  <li>Choose <strong>Add to Home Screen</strong>.</li>
                  <li>Tap <strong>Add</strong> — Scholly opens like a real app.</li>
                </>
              ) : isDesktop ? (
                <>
                  <li>In Chrome or Edge, look for the <strong>install icon</strong> (⊕ or a monitor with an arrow) at the right of the address bar.</li>
                  <li>Or open the browser menu (⋮) → <strong>Install Scholly</strong> / <strong>Apps → Install this site as an app</strong>.</li>
                  <li>Confirm — Scholly opens in its own window like a desktop app.</li>
                </>
              ) : (
                <>
                  <li>Open the browser menu (⋮).</li>
                  <li>Choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
                  <li>Confirm to finish.</li>
                </>
              )}
            </ol>
            <div className="mt-5 flex">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 inline-flex items-center justify-center rounded-full glass px-5 py-2.5 text-sm font-semibold hover:bg-secondary"
              >
                Got it
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function InstallBanner() {
  const pwa = usePwaInstall();
  const [showHelp, setShowHelp] = useState(false);

  if (!pwa.showBanner) return null;

  const handleInstall = async () => {
    const result = await pwa.promptInstall();
    if (result === "unavailable") setShowHelp(true);
  };

  return (
    <>
      <div role="region" aria-label="Install Scholly AI" className="container mx-auto px-4 pt-3">
        <div className="rounded-2xl bg-gradient-card border border-border px-3.5 py-3 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
            <div className="h-9 w-9 rounded-xl bg-gradient-gold grid place-items-center text-gold-foreground shrink-0">
              <Download className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="font-display text-sm sm:text-base font-bold leading-tight">
                  Install Scholly AI
                </p>
                <button
                  type="button"
                  onClick={pwa.dismissBanner}
                  aria-label="Dismiss install banner"
                  className="sm:hidden inline-flex h-7 w-7 -mr-1 items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors shrink-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="text-xs text-muted-foreground leading-snug">
                Add to your home screen for faster WAEC study access.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0 sm:ml-auto">
            <button
              type="button"
              onClick={handleInstall}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-full bg-gradient-gold px-4 py-2 text-xs sm:text-sm font-semibold text-gold-foreground glow-gold hover:opacity-95 transition-opacity"
            >
              <Download className="h-3.5 w-3.5" /> Install App
            </button>
            <button
              type="button"
              onClick={pwa.dismissBanner}
              aria-label="Dismiss install banner"
              className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
      <InstallInstructionsModal
        open={showHelp}
        onClose={() => setShowHelp(false)}
        isIos={pwa.isIos}
        isDesktop={pwa.isDesktop}
        inIframe={pwa.inIframe}
      />
    </>
  );
}

export function InstallButton({ className = "" }: { className?: string }) {
  const pwa = usePwaInstall();
  const [showHelp, setShowHelp] = useState(false);

  const triggerInstall = async () => {
    const result = await pwa.promptInstall();
    if (result === "unavailable") setShowHelp(true);
  };

  if (!pwa.hydrated || pwa.installed || pwa.native) return null;

  return (
    <>
      <button
        type="button"
        onClick={triggerInstall}
        className={`inline-flex items-center gap-2 rounded-full glass px-6 py-3 text-base font-semibold hover:bg-secondary transition-colors ${className}`}
      >
        <Download className="h-4 w-4" /> Install app
      </button>
      <InstallInstructionsModal
        open={showHelp}
        onClose={() => setShowHelp(false)}
        isIos={pwa.isIos}
        isDesktop={pwa.isDesktop}
        inIframe={pwa.inIframe}
      />
    </>
  );
}
