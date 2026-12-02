import { useEffect, useState } from "react";
import { isNativeApp } from "@/lib/nativeApp";

export type BIPEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type PwaWindow = Window & {
  __schollyPwaBootstrapped?: boolean;
  __schollyDeferredPrompt?: BIPEvent | null;
  __schollyAppInstalled?: boolean;
  __schollyOnPwaChange?: () => void;
};

export const INSTALL_BANNER_DISMISSED_KEY = "scholly-install-banner-dismissed";

export interface InstallBannerState {
  hydrated: boolean;
  installed: boolean;
  native: boolean;
  dismissed: boolean;
}

export function shouldShowInstallBanner(state: InstallBannerState): boolean {
  return state.hydrated && !state.installed && !state.native && !state.dismissed;
}

export function readBannerDismissed(storage: Pick<Storage, "getItem"> | null): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(INSTALL_BANNER_DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveBannerDismissed(storage: Pick<Storage, "setItem"> | null): void {
  if (!storage) return;
  try {
    storage.setItem(INSTALL_BANNER_DISMISSED_KEY, "1");
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

type Listener = () => void;

let sharedDeferred: BIPEvent | null = null;
let sharedInstalled = false;
let sharedDismissed = false;
let listenersAttached = false;
const subscribers = new Set<Listener>();

function notify() {
  for (const fn of subscribers) fn();
}

export function detectStandalone(win: Pick<Window, "matchMedia" | "navigator"> | null = typeof window !== "undefined" ? window : null): boolean {
  if (!win) return false;
  const nav = win.navigator as Navigator & { standalone?: boolean };
  const matchesStandalone =
    typeof win.matchMedia === "function" && win.matchMedia("(display-mode: standalone)").matches;
  return matchesStandalone || nav.standalone === true;
}

function syncFromWindow(win: PwaWindow) {
  if (win.__schollyDeferredPrompt) {
    sharedDeferred = win.__schollyDeferredPrompt;
  }
  if (win.__schollyAppInstalled || detectStandalone(win)) {
    sharedInstalled = true;
    sharedDeferred = null;
    win.__schollyDeferredPrompt = null;
  }
}

function ensureWindowListeners() {
  if (typeof window === "undefined" || listenersAttached) return;
  listenersAttached = true;
  const win = window as PwaWindow;
  sharedInstalled = Boolean(win.__schollyAppInstalled) || detectStandalone(win);
  sharedDeferred = win.__schollyDeferredPrompt ?? null;
  sharedDismissed = readBannerDismissed(window.localStorage);

  // Connect to the single early-capture script from __root.tsx when present,
  // avoiding duplicate beforeinstallprompt / appinstalled listeners.
  win.__schollyOnPwaChange = () => {
    syncFromWindow(win);
    notify();
  };

  if (!win.__schollyPwaBootstrapped) {
    win.__schollyPwaBootstrapped = true;
    window.addEventListener("beforeinstallprompt", (e: Event) => {
      e.preventDefault();
      sharedDeferred = e as BIPEvent;
      win.__schollyDeferredPrompt = sharedDeferred;
      notify();
    });

    window.addEventListener("appinstalled", () => {
      sharedInstalled = true;
      sharedDeferred = null;
      win.__schollyAppInstalled = true;
      win.__schollyDeferredPrompt = null;
      notify();
    });
  }

  const mql = window.matchMedia("(display-mode: standalone)");
  const onDisplayChange = () => {
    if (detectStandalone(win)) {
      sharedInstalled = true;
      sharedDeferred = null;
      win.__schollyAppInstalled = true;
      win.__schollyDeferredPrompt = null;
      notify();
    }
  };
  mql.addEventListener?.("change", onDisplayChange);
}

export async function triggerDeferredInstall(
  deferred: BIPEvent | null,
  clearDeferred: () => void,
): Promise<"accepted" | "dismissed" | "unavailable"> {
  if (!deferred) return "unavailable";
  clearDeferred();
  try {
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    return outcome;
  } catch {
    return "unavailable";
  }
}

export function usePwaInstall() {
  const [hydrated, setHydrated] = useState(false);
  const [native, setNative] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [inIframe, setInIframe] = useState(false);
  const [, setTick] = useState(0);

  useEffect(() => {
    ensureWindowListeners();
    const win = window as PwaWindow;
    syncFromWindow(win);
    sharedDismissed = readBannerDismissed(window.localStorage);

    const ua = window.navigator.userAgent.toLowerCase();
    setNative(isNativeApp());
    setIsIos(/iphone|ipad|ipod/.test(ua));
    setIsDesktop(!/android|iphone|ipad|ipod|mobile/.test(ua));
    setInIframe(() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    });
    setHydrated(true);

    const onChange = () => setTick((t) => t + 1);
    subscribers.add(onChange);
    return () => {
      subscribers.delete(onChange);
    };
  }, []);

  const promptInstall = async (): Promise<"accepted" | "dismissed" | "unavailable"> => {
    const win = typeof window !== "undefined" ? (window as PwaWindow) : null;
    const event = sharedDeferred ?? win?.__schollyDeferredPrompt ?? null;
    return triggerDeferredInstall(event, () => {
      sharedDeferred = null;
      if (win) win.__schollyDeferredPrompt = null;
      notify();
    });
  };

  const dismissBanner = () => {
    saveBannerDismissed(typeof window !== "undefined" ? window.localStorage : null);
    sharedDismissed = true;
    notify();
  };

  return {
    hydrated,
    native,
    installed: sharedInstalled,
    dismissed: sharedDismissed,
    canNativePrompt: sharedDeferred !== null,
    isIos,
    isDesktop,
    inIframe,
    showBanner: shouldShowInstallBanner({
      hydrated,
      installed: sharedInstalled,
      native,
      dismissed: sharedDismissed,
    }),
    promptInstall,
    dismissBanner,
  };
}