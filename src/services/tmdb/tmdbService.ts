import { getJSON, qs } from "@/lib/fetcher";
import type { Episode, Genre, Paged, Person, SeasonInfo, Title, TitleDetail, Video } from "@/types";

type Kind = "movie" | "tv";
const IMG = "https://image.tmdb.org/t/p/";

export const tmdbImage = (path: string | null | undefined, size: string) => (path ? `${IMG}${size}${path}` : null);

/* eslint-disable @typescript-eslint/no-explicit-any */
function normalize(r: any, kind: Kind): Title {
  const date: string | undefined = (kind === "movie" ? r.release_date : r.first_air_date) || undefined;
  const poster = tmdbImage(r.poster_path, "w500");
  const backdrop = tmdbImage(r.backdrop_path, "w1280");
  return {
    key: `${kind}-${r.id}`,
    id: r.id,
    kind,
    provider: "tmdb",
    title: (kind === "movie" ? r.title : r.name) ?? "Untitled",
    overview: r.overview ?? "",
    year: date ? Number(date.slice(0, 4)) || undefined : undefined,
    releaseDate: date,
    rating: Math.round((r.vote_average ?? 0) * 10) / 10,
    votes: r.vote_count,
    poster,
    backdrop,
    posterSource: poster ? "tmdb" : "fallback",
    backdropSource: backdrop ? "tmdb" : "fallback",
    imageFallback: !poster,
    genres: (r.genres as Genre[] | undefined) ?? (r.genre_ids ?? []).map((id: number) => ({ id, name: "" })),
    runtime: r.runtime ?? (Array.isArray(r.episode_run_time) ? r.episode_run_time[0] : undefined),
    seasons: r.number_of_seasons,
    episodes: r.number_of_episodes,
    status: r.status,
    tagline: r.tagline || undefined,
  };
}

function paged(json: any, kind: Kind): Paged<Title> {
  return {
    items: (json.results ?? []).map((r: any) => normalize(r, kind)),
    page: json.page ?? 1,
    totalPages: Math.min(json.total_pages ?? 1, 500),
    total: json.total_results,
  };
}

const get = <T>(path: string, params: Record<string, any> = {}) => getJSON<T>(`/api/tmdb/${path}${qs(params)}`);

export const tmdbService = {
  async trending(kind: Kind, page = 1) {
    return paged(await get(`trending/${kind}/week`, { page }), kind);
  },
  /** Today's most-trending title across movies and series. */
  async trendingAll(): Promise<Paged<Title>> {
    const json: any = await get("trending/all/week");
    const items = (json.results ?? [])
      .filter((r: any) => r.media_type === "movie" || r.media_type === "tv")
      .map((r: any) => normalize(r, r.media_type));
    return { items, page: 1, totalPages: 1 };
  },
  async list(kind: Kind, list: "popular" | "top_rated" | "upcoming" | "now_playing" | "on_the_air" | "airing_today", page = 1) {
    return paged(await get(`${kind}/${list}`, { page }), kind);
  },
  async genres(kind: Kind): Promise<Genre[]> {
    const json: any = await get(`genre/${kind}/list`);
    return json.genres ?? [];
  },
  async discover(
    kind: Kind,
    o: { genre?: string; year?: number; minRating?: number; sort?: string; page?: number; includeAdult?: boolean },
  ) {
    const dateKey = kind === "movie" ? "primary_release_year" : "first_air_date_year";
    const sort = o.sort ?? "popularity.desc";
    const json: any = await get(`discover/${kind}`, {
      with_genres: o.genre,
      [dateKey]: o.year,
      "vote_average.gte": o.minRating,
      "vote_count.gte": sort.startsWith("vote_average") || o.minRating ? 150 : undefined,
      sort_by: sort,
      page: o.page ?? 1,
      include_adult: Boolean(o.includeAdult),
    });
    return paged(json, kind);
  },
  async search(query: string, page = 1, includeAdult = false): Promise<Paged<Title>> {
    const json: any = await get("search/multi", { query, page, include_adult: includeAdult });
    const items = (json.results ?? [])
      .filter((r: any) => r.media_type === "movie" || r.media_type === "tv")
      .map((r: any) => normalize(r, r.media_type));
    return { items, page: json.page ?? 1, totalPages: Math.min(json.total_pages ?? 1, 50), total: json.total_results };
  },
  async details(kind: Kind, id: number): Promise<TitleDetail> {
    const r: any = await get(`${kind}/${id}`, { append_to_response: "credits,videos,similar,recommendations" });
    const base = normalize(r, kind);
    const cast: Person[] = (r.credits?.cast ?? []).slice(0, 20).map((c: any) => ({
      id: c.id,
      name: c.name,
      role: c.character,
      image: tmdbImage(c.profile_path, "w185"),
    }));
    const crew: Person[] = (r.credits?.crew ?? [])
      .filter((c: any) => ["Director", "Writer", "Screenplay", "Producer", "Creator", "Executive Producer"].includes(c.job))
      .slice(0, 12)
      .map((c: any) => ({ id: c.id, name: c.name, role: c.job, image: tmdbImage(c.profile_path, "w185") }));
    const videos: Video[] = (r.videos?.results ?? [])
      .filter((v: any) => v.site === "YouTube")
      .sort((a: any, b: any) => Number(b.type === "Trailer") - Number(a.type === "Trailer"))
      .map((v: any) => ({ key: v.key, name: v.name, site: v.site, type: v.type }));
    const seasonList: SeasonInfo[] = (r.seasons ?? [])
      .filter((s: any) => s.season_number > 0)
      .map((s: any) => ({ number: s.season_number, name: s.name, episodeCount: s.episode_count, airDate: s.air_date }));
    return {
      ...base,
      cast,
      crew,
      videos,
      similar: (r.similar?.results ?? []).slice(0, 18).map((x: any) => normalize(x, kind)),
      recommendations: (r.recommendations?.results ?? []).slice(0, 18).map((x: any) => normalize(x, kind)),
      production: (r.production_companies ?? []).map((c: any) => c.name),
      seasonList,
      related: [],
      trailerUrl: videos[0] ? `https://www.youtube-nocookie.com/embed/${videos[0].key}` : undefined,
    };
  },
  async season(id: number, season: number): Promise<Episode[]> {
    const r: any = await get(`tv/${id}/season/${season}`);
    return (r.episodes ?? []).map((e: any) => ({
      number: e.episode_number,
      season,
      title: e.name,
      overview: e.overview,
      airDate: e.air_date,
      runtime: e.runtime,
      still: tmdbImage(e.still_path, "w300"),
    }));
  },
};
