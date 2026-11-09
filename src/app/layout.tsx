import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Savitribai Phule Pune University Exam Operations Terminal | Center 0234 (BJCA)",
  description: "Hon. B. J. College, Ale - Senior College Savitribai Phule Pune University Examination Operations & Seating Terminal",
  manifest: "/manifest.webmanifest",
  applicationName: "Savitribai Phule Pune University EMS",
};

/** Mobile-first viewport + PWA theme color. */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#178b85",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
