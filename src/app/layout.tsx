import type { Metadata } from "next";
import "./globals.css";
import { WinterLayer } from "@/components/WinterLayer";

export const metadata: Metadata = {
  title: "kinetixUI — Custom animations for projects people remember",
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
      <body className="font-sans bg-[#120F16] text-zinc-100 selection:bg-white/20">
        {children}
        <WinterLayer />
      </body>
    </html>
  );
}
