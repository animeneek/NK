import { getJSON } from "@/lib/fetcher";
import type { Episode, Genre, Paged, Person, SeasonInfo, Title, TitleDetail, Video } from "@/types";

type Kind = "movie" | "tv";
type Catalog = {
  lists: Record<string, any>;
  genres: Record<string, Genre[]>;
  details: Record<string, any>;
  seasons: Record<string, any>;
};

const IMG = "https://image.tmdb.org/t/p/";
export const tmdbImage = (path: string | null | undefined, size: string) =>
  path ? `${IMG}${size}${path}` : null;

const catalog = () => getJSON<Catalog>(process.env.NEXT_PUBLIC_NK_DESKTOP === "1" ? "/data/tmdb-catalog.json" : "/NK/data/tmdb-catalog.json", { ttl: 300_000, retries: 1 });

/* eslint-disable @typescript-eslint/no-explicit-any */
function normalize(r: any, kind: Kind): Title {
  const date = (kind === "movie" ? r.release_date : r.first_air_date) || undefined;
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
    genres: (r.genres as Genre[] | undefined) ??
      (r.genre_ids ?? []).map((id: number) => ({ id, name: "" })),
    runtime: r.runtime ?? (Array.isArray(r.episode_run_time) ? r.episode_run_time[0] : undefined),
    seasons: r.number_of_seasons,
    episodes: r.number_of_episodes,
    status: r.status,
    tagline: r.tagline || undefined,
  };
}

function paged(items: Title[], page = 1): Paged<Title> {
  const start = (page - 1) * 20;
  return {
    items: items.slice(start, start + 20),
    page,
    totalPages: Math.max(1, Math.ceil(items.length / 20)),
    total: items.length,
  };
}

function listKey(kind: Kind, list: string) {
  if (kind === "tv" && list === "on_the_air") return "tv_on_the_air";
  return `${kind}_${list}`;
}

export const tmdbService = {
  async trending(kind: Kind, page = 1) {
    const data = await catalog();
    return paged((data.lists[`trending_${kind}`]?.results ?? []).map((r: any) => normalize(r, kind)), page);
  },

  async trendingAll(): Promise<Paged<Title>> {
    const data = await catalog();
    const items = (data.lists.trending_all?.results ?? [])
      .filter((r: any) => r.media_type === "movie" || r.media_type === "tv")
      .map((r: any) => normalize(r, r.media_type));
    return paged(items);
  },

  async list(kind: Kind, list: "popular" | "top_rated" | "upcoming" | "now_playing" | "on_the_air" | "airing_today", page = 1) {
    const data = await catalog();
    return paged((data.lists[listKey(kind, list)]?.results ?? []).map((r: any) => normalize(r, kind)), page);
  },

  async genres(kind: Kind): Promise<Genre[]> {
    const data = await catalog();
    return data.genres[kind] ?? [];
  },

  async discover(kind: Kind, options: {
    genre?: string;
    year?: number;
    minRating?: number;
    sort?: string;
    page?: number;
    includeAdult?: boolean;
  }) {
    const proxy = process.env.NEXT_PUBLIC_TMDB_PROXY_URL?.replace(/\/$/, "");
    if (proxy) {
      const params = new URLSearchParams({
        page: String(options.page ?? 1),
        include_adult: String(options.includeAdult ?? false),
        sort_by: options.sort ?? "popularity.desc",
      });
      if (options.genre) params.set("with_genres", options.genre);
      if (options.year) params.set(kind === "movie" ? "primary_release_year" : "first_air_date_year", String(options.year));
      if (options.minRating) params.set("vote_average.gte", String(options.minRating));
      const response = await getJSON<{ results?: any[]; page?: number; total_pages?: number; total_results?: number }>(
        `${proxy}/3/discover/${kind}?${params.toString()}`,
        { ttl: 120_000, retries: 1, init: { headers: { Accept: "application/json" } } },
      );
      const items = (response.results ?? []).map(item => normalize(item, kind));
      return {
        items,
        page: response.page ?? options.page ?? 1,
        totalPages: Math.max(1, response.total_pages ?? 1),
        total: response.total_results ?? items.length,
      };
    }
    const data = await catalog();
    const keys = kind === "movie"
      ? ["trending_movie", "movie_popular", "movie_top_rated", "movie_upcoming"]
      : ["trending_tv", "tv_popular", "tv_top_rated", "tv_on_the_air"];
    const unique = new Map<number, any>();
    for (const key of keys) {
      for (const item of data.lists[key]?.results ?? []) unique.set(item.id, item);
    }

    let items = [...unique.values()].map(item => normalize(item, kind));
    const genreIds = (options.genre ?? "").split(",").map(Number).filter(id => Number.isFinite(id) && id > 0);
    if (genreIds.length) {
      items = items.filter(item => {
        const ids = item.genres?.map(g => g.id) ?? [];
        return genreIds.some(id => ids.includes(id));
      });
    }
    if (options.year) items = items.filter(item => item.year === options.year);
    if (options.minRating) items = items.filter(item => item.rating >= options.minRating!);

    const sort = options.sort ?? "popularity.desc";
    items.sort((a, b) => {
      if (sort.startsWith("vote_average")) return b.rating - a.rating;
      if (sort.startsWith("release_date") || sort.startsWith("first_air_date")) {
        return (b.releaseDate ?? "").localeCompare(a.releaseDate ?? "");
      }
      if (sort.startsWith("original_title") || sort.startsWith("name")) return a.title.localeCompare(b.title);
      return (b.votes ?? 0) - (a.votes ?? 0);
    });
    return paged(items, options.page ?? 1);
  },

  async search(query: string, page = 1, includeAdult = false): Promise<Paged<Title>> {
    const q = query.trim();
    if (!q) return paged([]);
    const proxy = process.env.NEXT_PUBLIC_TMDB_PROXY_URL;
    if (proxy) {
      const params = new URLSearchParams({ query: q, page: String(page), include_adult: String(includeAdult) });
      const response = await getJSON<{ results?: any[]; page?: number; total_pages?: number; total_results?: number }>(
        `${proxy.replace(/\/$/, "")}/3/search/multi?${params.toString()}`,
        { ttl: 60_000, retries: 1, init: { headers: { Accept: "application/json" } } },
      );
      const items = (response.results ?? [])
        .filter((item: any) => item.media_type === "movie" || item.media_type === "tv")
        .map((item: any) => normalize(item, item.media_type as Kind));
      return {
        items,
        page: response.page ?? page,
        totalPages: Math.max(1, response.total_pages ?? 1),
        total: response.total_results ?? items.length,
      };
    }

    // Temporary fallback until the public Pages build is configured with the Worker URL.
    const data = await catalog();
    const needle = q.toLocaleLowerCase();
    const unique = new Map<string, Title>();
    for (const [key, value] of Object.entries(data.lists)) {
      const kind: Kind | null = key.endsWith("_tv") || key.startsWith("tv_") ? "tv"
        : key.endsWith("_movie") || key.startsWith("movie_") ? "movie" : null;
      if (!kind) continue;
      for (const item of value?.results ?? []) {
        const title = normalize(item, kind);
        if (`${title.title} ${title.overview}`.toLocaleLowerCase().includes(needle)) unique.set(title.key, title);
      }
    }
    return paged([...unique.values()], page);
  },

  async details(kind: Kind, id: number): Promise<TitleDetail> {
    const proxy = process.env.NEXT_PUBLIC_TMDB_PROXY_URL?.replace(/\/$/, "");
    const r = proxy
      ? await getJSON<any>(`${proxy}/3/${kind}/${id}?append_to_response=credits,videos,similar,recommendations`, { ttl: 300_000, retries: 1, init: { headers: { Accept: "application/json" } } })
      : (await catalog()).details[`${kind}-${id}`];
    if (!r) throw new Error("Title details are unavailable.");
    const base = normalize(r, kind);
    const cast: Person[] = (r.credits?.cast ?? []).slice(0, 20).map((c: any) => ({
      id: c.id, name: c.name, role: c.character, image: tmdbImage(c.profile_path, "w185"),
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
    const proxy = process.env.NEXT_PUBLIC_TMDB_PROXY_URL?.replace(/\/$/, "");
    const result = proxy
      ? await getJSON<any>(`${proxy}/3/tv/${id}/season/${season}`, { ttl: 300_000, retries: 1, init: { headers: { Accept: "application/json" } } })
      : (await catalog()).seasons[`${id}-${season}`];
    if (!result) return [];
    return (result.episodes ?? []).map((e: any) => ({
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
