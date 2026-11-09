// src/app/manifest.ts
import type { MetadataRoute } from "next";

/**
 * PWA manifest — the app installs to the home screen and, together with the
 * service worker (public/sw.js), keeps working when the network drops.
 * All data already lives in IndexedDB, so the shell only needs to stay
 * available offline.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Savitribai Phule Pune University Exam Operations Terminal — BJ College Ale (Center 0234)",
    short_name: "Savitribai Phule Pune University EMS",
    description:
      "Examination operations, seating, attendance and records for Savitribai Phule Pune University affiliated college examination centres.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f4f6f9",
    theme_color: "#178b85",
    icons: [
      {
        src: "/college-logo.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/college-logo.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/sppu-logo.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
