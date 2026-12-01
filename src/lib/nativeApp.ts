/**
 * Detects whether the app is running inside its native Capacitor shell
 * (Android/iOS build) rather than a normal browser tab.
 *
 * Deliberately does NOT import @capacitor/core: the deployed web app must keep
 * working with no native APIs present, and the web bundle should not carry
 * native bridge code.
 */
declare global {
  interface Window {
    Capacitor?: {
      isNativePlatform?: () => boolean;
      getPlatform?: () => string;
    };
  }
}

export function isNativeApp(): boolean {
  if (typeof window === "undefined") return false;
  const bridge = window.Capacitor;
  if (!bridge) return false;
  return bridge.isNativePlatform ? bridge.isNativePlatform() : true;
}
