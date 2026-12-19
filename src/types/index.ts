export type Mode = "movies" | "anime";
export type Kind = "movie" | "tv" | "anime";
export type ImageSource = "tmdb" | "anilist" | "jikan" | "fallback";

export interface Genre {
  id: number;
  name: string;
}

/** Normalized title used by every UI component, regardless of provider. */
export interface Title {
  key: string; // e.g. "movie-603", "anime-5114"
  id: number;
  kind: Kind;
  provider: "tmdb" | "jikan" | "anilist";
  title: string;
  englishTitle?: string;
  japaneseTitle?: string;
  overview: string;
  year?: number;
  releaseDate?: string;
  rating: number; // 0–10
  votes?: number;
  poster: string | null;
  backdrop: string | null;
  posterSource: ImageSource;
  backdropSource: ImageSource;
  /** true when neither AniList/TMDB nor Jikan produced a usable image */
  imageFallback: boolean;
  genres: Genre[];
  runtime?: number; // minutes
  episodes?: number;
  seasons?: number;
  status?: string;
  season?: string;
  studios?: string[];
  format?: string;
  duration?: string;
  tagline?: string;
}

export interface Person {
  id: number | string;
  name: string;
  role?: string;
  image: string | null;
}

export interface Video {
  key: string;
  name: string;
  site: string;
  type: string;
}

export interface SeasonInfo {
  number: number;
  name: string;
  episodeCount: number;
  airDate?: string;
}

export interface Episode {
  number: number;
  season?: number;
  title: string;
  overview?: string;
  airDate?: string;
  runtime?: number;
  still?: string | null;
  /** announced but not released yet — shown disabled */
  upcoming?: boolean;
}

export interface TitleDetail extends Title {
  cast: Person[];
  crew: Person[];
  videos: Video[];
  similar: Title[];
  recommendations: Title[];
  production: string[];
  seasonList: SeasonInfo[];
  related: { relation: string; items: { id: number; title: string; kind: Kind }[] }[];
  trailerUrl?: string;
}

export interface Paged<T> {
  items: T[];
  page: number;
  totalPages: number;
  total?: number;
}

export interface WatchlistEntry {
  title: Pick<Title, "key" | "id" | "kind" | "title" | "poster" | "year" | "rating">;
  addedAt: number;
}

export interface HistoryEntry {
  title: WatchlistEntry["title"];
  at: number;
  type: "viewed" | "watched" | "explored";
  season?: number;
  episode?: number;
}

export interface Profile {
  name: string;
  avatarColor: string;
  theme: Record<Mode, { hero: string; accent: string }>;
  favoriteGenres: string[];
  language: string;
  defaultMode: Mode;
  startup: "last" | "movies" | "anime";
  reducedMotion: boolean;
  saveHistory: boolean;
}
