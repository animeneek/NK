import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        nk: {
          bg: "var(--nk-bg)",
          hero: "var(--nk-hero)",
          panel: "var(--nk-panel)",
          dark: "var(--nk-dark)",
          canvas: "var(--nk-canvas)",
          accent: "var(--nk-accent)",
        },
      },
      fontFamily: { display: ["var(--font-display)", "Impact", "sans-serif"] },
      borderRadius: { nk: "28px" },
    },
  },
  plugins: [],
};
export default config;
