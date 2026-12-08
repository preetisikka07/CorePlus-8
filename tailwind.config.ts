import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          black: "#050505",
          surface: "#121214",
          card: "#18181b",
          border: "#27272a",
          red: "#E10600",
          redHover: "#ff1e17",
          muted: "#a1a1aa",
        },
      },
    },
  },
  plugins: [],
};

export default config;
