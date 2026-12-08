import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CorePulse 8 — Adaptive Core & Fitness Programme",
  description:
    "Evidence-informed 8-week adaptive core training, nutrition planning, and recovery tracking.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#050505",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#050505] text-zinc-100 antialiased">
        {children}
      </body>
    </html>
  );
}
