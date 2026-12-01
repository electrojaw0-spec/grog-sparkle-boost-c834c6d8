import { useEffect, useState } from "react";
import { isNativeApp } from "@/lib/nativeApp";

export type BIPEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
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

function detectStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true;
}

function ensureWindowListeners() {
  if (typeof window === "undefined" || listenersAttached) return;
  listenersAttached = true;
  sharedInstalled = detectStandalone();
  sharedDismissed = readBannerDismissed(window.localStorage);

  window.addEventListener("beforeinstallprompt", (e: Event) => {
    e.preventDefault();
    sharedDeferred = e as BIPEvent;
    notify();
  });

  window.addEventListener("appinstalled", () => {
    sharedInstalled = true;
    sharedDeferred = null;
    notify();
  });

  const mql = window.matchMedia("(display-mode: standalone)");
  const onDisplayChange = () => {
    if (detectStandalone()) {
      sharedInstalled = true;
      sharedDeferred = null;
      notify();
    }
  };
  mql.addEventListener?.("change", onDisplayChange);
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
    sharedInstalled = sharedInstalled || detectStandalone();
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
    if (!sharedDeferred) return "unavailable";
    const event = sharedDeferred;
    sharedDeferred = null;
    notify();
    await event.prompt();
    const { outcome } = await event.userChoice;
    if (outcome === "accepted") {
      sharedInstalled = true;
      notify();
    }
    return outcome;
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