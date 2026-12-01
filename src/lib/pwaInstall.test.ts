import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  INSTALL_BANNER_DISMISSED_KEY,
  readBannerDismissed,
  saveBannerDismissed,
  shouldShowInstallBanner,
} from "./pwaInstall";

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
});