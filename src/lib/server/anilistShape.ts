import type { Title } from "@/types";

/* eslint-disable @typescript-eslint/no-explicit-any */
/** AniList genres shown in NK (names are what AniList filters on). */
export const ANIME_GENRE_NAMES = [
  "Action", "Adventure", "Comedy", "Drama", "Ecchi", "Fantasy", "Hentai", "Horror", "Mahou Shoujo", "Mecha",
  "Music", "Mystery", "Psychological", "Romance", "Sci-Fi", "Slice of Life", "Sports", "Supernatural", "Thriller",
];

export const MEDIA_FIELDS = `idMal title{romaji english native} description(asHtml:false) season seasonYear episodes duration averageScore popularity status format genres
  coverImage{extraLarge large} bannerImage startDate{year month day} studios(isMain:true){nodes{name}} trailer{id site}`;

const STATUS: Record<string, string> = { RELEASING: "Currently Airing", FINISHED: "Finished Airing", NOT_YET_RELEASED: "Not yet aired", CANCELLED: "Cancelled", HIATUS: "On Hiatus" };
const FORMAT: Record<string, string> = { TV: "TV", TV_SHORT: "TV Short", MOVIE: "Movie", SPECIAL: "Special", OVA: "OVA", ONA: "ONA", MUSIC: "Music" };

const httpsOrNull = (u: unknown): string | null => (typeof u === "string" && /^https:\/\//.test(u) ? u : null);

/** AniList descriptions contain <br>, <i>, <b> … even with asHtml:false. */
export const cleanText = (s?: string | null) =>
  (s ?? "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

/** AniList media → NK Title. Anime are identified ONLY by their MyAnimeList id; no MAL id → dropped. */
export function shapeTitle(m: any): Title | null {
  if (!m || !Number.isSafeInteger(m.idMal) || m.idMal <= 0) return null;
  const poster = httpsOrNull(m.coverImage?.extraLarge) ?? httpsOrNull(m.coverImage?.large);
  const banner = httpsOrNull(m.bannerImage);
  const sd = m.startDate ?? {};
  const year: number | undefined = m.seasonYear ?? sd.year ?? undefined;
  return {
    key: `anime-${m.idMal}`,
    id: m.idMal,
    kind: "anime",
    provider: "anilist",
    title: m.title?.english || m.title?.romaji || m.title?.native || "Untitled anime",
    englishTitle: m.title?.english || undefined,
    japaneseTitle: m.title?.native || undefined,
    overview: cleanText(m.description),
    year,
    releaseDate: sd.year ? `${sd.year}-${String(sd.month ?? 1).padStart(2, "0")}-${String(sd.day ?? 1).padStart(2, "0")}` : undefined,
    rating: m.averageScore ? Math.round(m.averageScore) / 10 : 0,
    votes: m.popularity ?? undefined,
    poster,
    backdrop: banner,
    posterSource: poster ? "anilist" : "fallback",
    backdropSource: banner ? "anilist" : "fallback",
    imageFallback: !poster,
    genres: (m.genres ?? []).map((name: string) => ({ id: 0, name })),
    episodes: m.episodes || undefined,
    runtime: m.duration || undefined,
    duration: m.duration ? `${m.duration} min` : undefined,
    status: STATUS[m.status] ?? m.status ?? undefined,
    season: m.season ? `${m.season[0]}${m.season.slice(1).toLowerCase()}${m.seasonYear ? " " + m.seasonYear : ""}` : undefined,
    studios: (m.studios?.nodes ?? []).map((s: any) => s.name),
    format: FORMAT[m.format] ?? m.format ?? undefined,
  };
}
