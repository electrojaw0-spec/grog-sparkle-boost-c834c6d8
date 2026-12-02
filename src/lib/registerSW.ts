/**
 * Single, guarded service-worker registration point.
 * Never registers in dev, iframes, Lovable preview hosts, or the native app shell.
 * `?sw=off` acts as a kill switch.
 */

import { isNativeApp } from "@/lib/nativeApp";

const SW_URL = "/sw.js";
let swInitialized = false;

export function isBlockedSwHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  const isLovablePreviewDomain =
    host.endsWith(".lovable.app") ||
    host.endsWith(".gpt-eng.com") ||
    host.endsWith(".gptengineer.run");
  const firstLabel = host.split(".")[0] ?? "";
  if (
    isLovablePreviewDomain &&
    (/^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/i.test(firstLabel) ||
      /^project--.+?-dev$/i.test(firstLabel))
  ) {
    return true;
  }
  if (host === "lovableproject.com" || host.endsWith(".lovableproject.com")) return true;
  if (host === "lovableproject-dev.com" || host.endsWith(".lovableproject-dev.com")) return true;
  if (host === "beta.lovable.dev" || host.endsWith(".beta.lovable.dev")) return true;
  return false;
}

function isBlockedContext(): boolean {
  if (typeof window === "undefined") return true;
  if (!import.meta.env.PROD) return true;
  if (isNativeApp()) return true;

  try {
    if (window.self !== window.top) return true;
  } catch {
    return true;
  }

  if (isBlockedSwHost(window.location.hostname)) return true;
  if (new URLSearchParams(window.location.search).get("sw") === "off") return true;

  return false;
}

async function unregisterAppServiceWorkers() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  const regs = await navigator.serviceWorker.getRegistrations();
  await Promise.allSettled(
    regs
      .filter((r) => (r.active?.scriptURL ?? r.installing?.scriptURL ?? "").endsWith(SW_URL))
      .map((r) => r.unregister()),
  );
}

export function registerServiceWorker() {
  if (swInitialized || typeof window === "undefined" || typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return;
  }
  swInitialized = true;

  if (isBlockedContext()) {
    void unregisterAppServiceWorkers();
    return;
  }

  const doRegister = () => {
    navigator.serviceWorker
      .register(SW_URL, { scope: "/" })
      .then((registration) => {
        if (typeof caches === "undefined") return;
        const cacheName = `workbox-runtime-${registration.scope}`;
        void caches
          .open(cacheName)
          .then(async (cache) => {
            const existing = await cache.match(window.location.pathname);
            if (!existing) await cache.add(window.location.pathname);
          })
          .catch(() => {});
      })
      .catch(() => {
        /* installability just won't be offered */
      });
  };

  if (document.readyState === "complete") {
    doRegister();
  } else {
    window.addEventListener("load", doRegister, { once: true });
  }
}
