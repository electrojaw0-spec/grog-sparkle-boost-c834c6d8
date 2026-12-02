import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  type BIPEvent,
  detectStandalone,
  INSTALL_BANNER_DISMISSED_KEY,
  readBannerDismissed,
  saveBannerDismissed,
  shouldShowInstallBanner,
  triggerDeferredInstall,
} from "./pwaInstall";
import { isBlockedSwHost } from "./registerSW";

describe("PWA install banner persistence rules", () => {
  test("stays visible after hydration when not installed and not dismissed", () => {
    assert.equal(
      shouldShowInstallBanner({ hydrated: true, installed: false, native: false, dismissed: false }),
      true,
    );
  });

  test("does not render before hydration", () => {
    assert.equal(
      shouldShowInstallBanner({ hydrated: false, installed: false, native: false, dismissed: false }),
      false,
    );
  });

  test("hides automatically once installed", () => {
    assert.equal(
      shouldShowInstallBanner({ hydrated: true, installed: true, native: false, dismissed: false }),
      false,
    );
  });

  test("hides inside the native Capacitor shell", () => {
    assert.equal(
      shouldShowInstallBanner({ hydrated: true, installed: false, native: true, dismissed: false }),
      false,
    );
  });

  test("hides when manually dismissed and remembers the choice in storage", () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    };

    assert.equal(readBannerDismissed(storage), false);
    saveBannerDismissed(storage);
    assert.equal(store.get(INSTALL_BANNER_DISMISSED_KEY), "1");
    assert.equal(readBannerDismissed(storage), true);
    assert.equal(
      shouldShowInstallBanner({
        hydrated: true,
        installed: false,
        native: false,
        dismissed: readBannerDismissed(storage),
      }),
      false,
    );
  });

  test("detects standalone mode via display-mode media query and iOS navigator.standalone", () => {
    assert.equal(
      detectStandalone({
        matchMedia: () => ({ matches: true }) as MediaQueryList,
        navigator: {} as Navigator,
      }),
      true,
    );
    assert.equal(
      detectStandalone({
        matchMedia: () => ({ matches: false }) as MediaQueryList,
        navigator: { standalone: true } as unknown as Navigator,
      }),
      true,
    );
    assert.equal(
      detectStandalone({
        matchMedia: () => ({ matches: false }) as MediaQueryList,
        navigator: { standalone: false } as unknown as Navigator,
      }),
      false,
    );
  });

  test("calls deferredPrompt.prompt() and returns accepted/dismissed without falling back", async () => {
    let prompted = 0;
    let cleared = 0;
    const fakeEvent = {
      prompt: async () => {
        prompted += 1;
      },
      userChoice: Promise.resolve({ outcome: "accepted" as const }),
    } as BIPEvent;

    const outcome = await triggerDeferredInstall(fakeEvent, () => {
      cleared += 1;
    });
    assert.equal(prompted, 1);
    assert.equal(cleared, 1);
    assert.equal(outcome, "accepted");

    const unavailable = await triggerDeferredInstall(null, () => {
      cleared += 1;
    });
    assert.equal(unavailable, "unavailable");
  });

  test("blocks service worker on Lovable preview hosts but allows published app host", () => {
    assert.equal(isBlockedSwHost("id-preview--eda03b14-692d-4010-93ae-d88c73703dae.lovable.app"), true);
    assert.equal(isBlockedSwHost("preview--demo.lovable.app"), true);
    assert.equal(isBlockedSwHost("grog-sparkle-boost.lovable.app"), false);
    assert.equal(isBlockedSwHost("schollyai.com"), false);
  });
});