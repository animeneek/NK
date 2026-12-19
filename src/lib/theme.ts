import type { Mode } from "@/types";

export interface ThemeColors {
  hero: string;
  accent: string;
}

export const DEFAULT_THEME: Record<Mode, ThemeColors> = {
  movies: { hero: "#39766c", accent: "#9ed9ca" },
  anime: { hero: "#514477", accent: "#c6a5ff" },
};

export const PRESETS: Record<Mode, (ThemeColors & { id: string; name: string })[]> = {
  movies: [
    { id: "teal", name: "Teal", ...DEFAULT_THEME.movies },
    { id: "ocean", name: "Ocean", hero: "#2f6f9f", accent: "#9fd3ff" },
    { id: "forest", name: "Forest", hero: "#4a7a3f", accent: "#c3e8a8" },
    { id: "crimson", name: "Crimson", hero: "#9a3340", accent: "#ffb3bd" },
    { id: "amber", name: "Amber", hero: "#a8742a", accent: "#ffd9a0" },
    { id: "graphite", name: "Graphite", hero: "#505a63", accent: "#cfd8df" },
  ],
  anime: [
    { id: "violet", name: "Violet", ...DEFAULT_THEME.anime },
    { id: "sakura", name: "Sakura", hero: "#a2487a", accent: "#ffb7dd" },
    { id: "cyber", name: "Cyber", hero: "#2c6a82", accent: "#7ef0ff" },
    { id: "sunset", name: "Sunset", hero: "#b05a3a", accent: "#ffc19a" },
    { id: "emerald", name: "Emerald", hero: "#2f7a63", accent: "#9ff0cf" },
    { id: "midnight", name: "Midnight", hero: "#35408a", accent: "#aab4ff" },
  ],
};

export const THEME_VARS = ["--nk-bg", "--nk-hero", "--nk-panel", "--nk-dark", "--nk-canvas", "--nk-accent", "--nk-ink", "--nk-muted", "--nk-line", "--nk-glow"];

function hexToHsl(hex: string): [number, number, number] {
  const n = parseInt(hex.replace("#", ""), 16);
  const r = ((n >> 16) & 255) / 255,
    g = ((n >> 8) & 255) / 255,
    b = (n & 255) / 255;
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}
const hsl = (h: number, s: number, l: number) => `hsl(${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;

/** Derives the whole palette from the two colours the user picks. */
export function buildTokens(t: ThemeColors): Record<string, string> {
  const [h, s, l] = hexToHsl(t.hero);
  return {
    "--nk-hero": t.hero,
    "--nk-accent": t.accent,
    "--nk-panel": hsl(h, s, l * 0.74),
    "--nk-bg": hsl(h, s * 0.8, l * 0.42),
    "--nk-dark": hsl(h, s * 0.7, 0.07),
    "--nk-canvas": hsl(h, 0.28, 0.97),
    "--nk-ink": hsl(h, 0.4, 0.09),
    "--nk-muted": hsl(h, 0.14, 0.4),
    "--nk-line": hsl(h, 0.22, 0.88),
    "--nk-glow": t.accent,
  };
}

export const isDefaultTheme = (mode: Mode, t: ThemeColors) =>
  t.hero.toLowerCase() === DEFAULT_THEME[mode].hero && t.accent.toLowerCase() === DEFAULT_THEME[mode].accent;

export function applyTheme(mode: Mode, t: ThemeColors) {
  const root = document.documentElement;
  THEME_VARS.forEach((k) => root.style.removeProperty(k));
  if (!isDefaultTheme(mode, t)) Object.entries(buildTokens(t)).forEach(([k, v]) => root.style.setProperty(k, v));
}
