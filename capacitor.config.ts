import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Scholly native shell.
 *
 * The app itself is a server-rendered site (AI tutor, community, versus rooms all
 * need the hosted backend), so the native shell loads the live site instead of a
 * local static copy. `native-shell/` holds only the offline fallback page shown
 * when the device has no network.
 */
const config: CapacitorConfig = {
  appId: "ai.scholly.app",
  appName: "Scholly",
  webDir: "native-shell",
  server: {
    url: "https://grog-sparkle-boost.lovable.app",
    allowNavigation: ["grog-sparkle-boost.lovable.app"],
  },
  android: {
    allowMixedContent: false,
    backgroundColor: "#0F172A",
  },
};

export default config;
