import { jikanService } from "./jikan/jikanService";
import { anilistCatalogService, anilistMediaService } from "./anilist/anilistService";
import { tmdbService } from "./tmdb/tmdbService";
import type { Genre, Mode, Paged, Title, TitleDetail, Kind } from "@/types";

/** Mode-aware façade used by the UI so components stay provider-agnostic. */
export const contentService = {
  trending: (mode: Mode): Promise<Paged<Title>> =>
    mode === "anime" ? anilistCatalogService.list({ sort: "trending" }) : tmdbService.trending("movie"),
  /** The single most trending title right now (movies/series via TMDB, anime via MAL airing ranking). */
  featured: (mode: Mode): Promise<Paged<Title>> => (mode === "anime" ? anilistCatalogService.list({ sort: "trending" }) : tmdbService.trendingAll()),
  trendingSeries: () => tmdbService.trending("tv"),
  popular: (mode: Mode): Promise<Paged<Title>> =>
    mode === "anime" ? anilistCatalogService.list({ sort: "popularity" }) : tmdbService.list("movie", "popular"),
  popularSeries: () => tmdbService.list("tv", "popular"),
  topRated: (mode: Mode): Promise<Paged<Title>> =>
    mode === "anime" ? anilistCatalogService.list({ sort: "rating" }) : tmdbService.list("movie", "top_rated"),
  upcoming: (mode: Mode): Promise<Paged<Title>> =>
    mode === "anime" ? anilistCatalogService.list({ sort: "popularity", status: "NOT_YET_RELEASED" }) : tmdbService.list("movie", "upcoming"),
  nowPlaying: (mode: Mode): Promise<Paged<Title>> =>
    mode === "anime" ? anilistCatalogService.list({ sort: "popularity", status: "RELEASING" }) : tmdbService.list("tv", "on_the_air"),
  /** Genres for the active mode. Movies mode uses the movie list (TV-only genres are listed per type in Browse). */
  async genres(mode: Mode, kind: "movie" | "tv" = "movie"): Promise<Genre[]> {
    return mode === "anime" ? anilistCatalogService.genres() : tmdbService.genres(kind);
  },
  async details(kind: Kind, id: number): Promise<TitleDetail> {
    if (kind !== "anime") return tmdbService.details(kind, id);
    const media = await anilistMediaService.byMalId(id);
    if (media && media.id === id) return media;
    return jikanService.details(id);
  },
};

export type { Title };
