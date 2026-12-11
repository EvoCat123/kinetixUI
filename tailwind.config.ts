import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Space Grotesk"', "system-ui", "-apple-system", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
        pixel: ['"Silkscreen"', '"JetBrains Mono"', "monospace"],
      },
      colors: {
        signal: "#FF3B30",
        volt: "#FFE600",
        mint: "#00E599",
      },
    },
  },
  plugins: [],
};

export default config;
