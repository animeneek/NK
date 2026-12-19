/**
 * Embed/stream links are read at runtime from this JSON file in the NK repo,
 * so you can change servers by editing the file on GitHub (no redeploy).
 * Override with NEXT_PUBLIC_EMBED_CONFIG_URL.
 */
export const EMBED_CONFIG_URL = process.env.NEXT_PUBLIC_EMBED_CONFIG_URL;

export interface EmbedSource {
  name: string;
  url: string;
}

export interface EmbedConfig {
  /** Which theme colour is passed to players as {color} / STMP ?color= : "accent" | "hero" */
  colorSource: "accent" | "hero";
  /** Each kind can have several sources. Plain strings in the JSON are accepted too. */
  movie: EmbedSource[];
  tv: EmbedSource[];
  anime: EmbedSource[];
  /** values substituted for {lang} */
  lang: { sub: string; dub: string };
  stmp: { enabled: boolean; label: string; dataUrl: string; appendColor: boolean };
}

/** Used when the remote file can't be loaded. Templates are empty on purpose: no stream is invented. */
export const DEFAULT_EMBED_CONFIG: EmbedConfig = {
  colorSource: "accent",
  movie: [],
  tv: [],
  anime: [],
  lang: { sub: "sub", dub: "dub" },
  stmp: {
    enabled: true,
    label: "STMP",
    dataUrl: "https://raw.githubusercontent.com/animeneek/Neek/main/anime/hianime.json",
    appendColor: true,
  },
};
