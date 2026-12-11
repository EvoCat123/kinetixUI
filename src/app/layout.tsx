import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "kinetixUI — Animated components for websites people remember",
  description:
    "GPU-accelerated animated components, sculpted backgrounds, and live customizable color themes.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Space+Grotesk:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans bg-[#09090B] text-zinc-100 selection:bg-white/20">
        {children}
      </body>
    </html>
  );
}
