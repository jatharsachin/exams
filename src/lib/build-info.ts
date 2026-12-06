// src/lib/build-info.ts
/**
 * Build identifier shared by the app and the service worker registration.
 * Injected at build time by next.config.ts (package version + build time).
 */

export const BUILD_ID = process.env.NEXT_PUBLIC_BUILD_ID || "dev";

/** URL used to register the service worker with a per-build cache version. */
export function serviceWorkerUrl(buildId: string = BUILD_ID): string {
  return `/sw.js?v=${encodeURIComponent(buildId)}`;
}
