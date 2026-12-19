import { getJSON } from "@/lib/fetcher";
import { DEFAULT_EMBED_CONFIG, EMBED_CONFIG_URL, type EmbedConfig, type EmbedSource } from "@/config/embed";
import localEmbedConfig from "../../../assets/embedlink.json";

export type StmpEntry = {
  streamUrl?: string;
  subStreamUrl?: string;
  dubStreamUrl?: string;
  subUrl?: string;
  dubUrl?: string;
  streams?: { sub?: string; dub?: string };
  streamUrls?: { sub?: string; dub?: string };
  embed?: { sub?: string; dub?: string };
  subEmbedUrl?: string;
  dubEmbedUrl?: string;
  sub?: string;
  dub?: string;
};
export type StmpData = Record<string, Record<string, StmpEntry>>;

export const hexToRgbString = (hex: string) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "255,255,255";
  const n = parseInt(m[1], 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
};

/** Accepts "url", {name,url} or an array of either → [{name,url}] */
function toSources(v: unknown): EmbedSource[] {
  const arr = Array.isArray(v) ? v : v ? [v] : [];
  return arr
    .map((x, i) => (typeof x === "string" ? { name: `Source ${i + 1}`, url: x } : { name: String(x?.name ?? `Source ${i + 1}`), url: String(x?.url ?? "") }))
    .filter((x) => x.url);
}

export const embedService = {
  /** Remote config merged over defaults. Never throws. */
  async config(): Promise<EmbedConfig> {
    const local = localEmbedConfig as Partial<EmbedConfig>;
    const base: EmbedConfig = {
      ...DEFAULT_EMBED_CONFIG,
      ...local,
      movie: toSources(local.movie),
      tv: toSources(local.tv),
      anime: toSources(local.anime),
      lang: { ...DEFAULT_EMBED_CONFIG.lang, ...(local.lang ?? {}) },
      stmp: { ...DEFAULT_EMBED_CONFIG.stmp, ...(local.stmp ?? {}) },
    };
    // Only fetch a remote config when the owner explicitly configures one.
    if (!EMBED_CONFIG_URL) return base;
    try {
      const remote = await getJSON<Record<string, unknown> & Partial<EmbedConfig>>(EMBED_CONFIG_URL, { ttl: 5 * 60_000, retries: 1 });
      return {
        ...base,
        ...remote,
        movie: toSources(remote.movie ?? base.movie),
        tv: toSources(remote.tv ?? base.tv),
        anime: toSources(remote.anime ?? base.anime),
        lang: { ...base.lang, ...(remote.lang ?? {}) },
        stmp: { ...base.stmp, ...(remote.stmp ?? {}) },
      };
    } catch {
      return base;
    }
  },

  /** Placeholders: {tmdb} {mal} {season} {episode} {currentEpisode} {lang} {color} */
  build(template: string, vars: Record<string, string | number>): string | null {
    if (!template) return null;
    return template.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
  },

  async stmp(url: string): Promise<StmpData | null> {
    try {
      return await getJSON<StmpData>(url, { ttl: 60 * 60_000, retries: 1 });
    } catch {
      return null;
    }
  },

  stmpUrl(data: StmpData, mal: number, episode: number, rgb: string, appendColor: boolean, lang: "sub" | "dub" = "sub"): string | null {
    const entries = data[String(mal)];
    if (!entries) return null;
    const candidates = Object.entries(entries);
    let entry: StmpEntry | undefined = entries[String(episode)];
    if (!entry) entry = entries["S01"];
    if (!entry) {
      const range = candidates.find(([key, value]) => {
        const match = /^(\d{1,3})\s*[-–]\s*(\d{1,3})$/.exec(key);
        return Boolean((value?.streamUrl || value?.subStreamUrl || value?.dubStreamUrl) && match && episode >= Number(match[1]) && episode <= Number(match[2]));
      });
      entry = range?.[1];
    }
    if (!entry) return null;

    // Prefer a language-specific STMP URL when the mapping provides one.
    // Legacy entries with only streamUrl continue to work unchanged.
    const selected = lang === "dub"
      ? entry.dubStreamUrl || entry.dubEmbedUrl || entry.dubUrl || entry.streamUrls?.dub || entry.streams?.dub || entry.embed?.dub || entry.dub
      : entry.subStreamUrl || entry.subEmbedUrl || entry.subUrl || entry.streamUrls?.sub || entry.streams?.sub || entry.embed?.sub || entry.sub;
    let base = selected || entry.streamUrl;
    if (!base) return null;
    base = base.replace(/\{lang\}/gi, lang);
    return appendColor ? `${base}${base.includes("?") ? "&" : "?"}color=${rgb}` : base;
  },
};
