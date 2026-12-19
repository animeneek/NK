import { ApiError, getJSON, qs } from "@/lib/fetcher";
import { imageService } from "@/services/imageService";
import { anilistMediaService } from "@/services/anilist/anilistService";
import type { Episode, Genre, Paged, Person, Title, TitleDetail } from "@/types";

/* eslint-disable @typescript-eslint/no-explicit-any */
const DIRECT = "https://api.jikan.moe/v4";
let directChain: Promise<unknown> = Promise.resolve();

/** Direct browser calls (fallback) are spaced out to respect Jikan's ~3 req/s limit. */
function direct<T>(url: string): Promise<T> {
  const run = directChain.then(async () => {
    await new Promise((r) => setTimeout(r, 380));
    return getJSON<T>(url, { ttl: 10 * 60_000, retries: 2 });
  });
  directChain = run.catch(() => undefined);
  return run;
}

/** Server proxy first; if the server can't reach Jikan, the browser asks Jikan directly (it allows CORS). */
async function get<T>(path: string, params: Record<string, any> = {}): Promise<T> {
  const query = qs(params);
  try {
    return await getJSON<T>(`/api/jikan/${path}${query}`, { ttl: 10 * 60_000 });
  } catch (e) {
    if (e instanceof ApiError && (e.code === "UPSTREAM" || e.code === "NETWORK" || e.status >= 500 || e.status === 429)) {
      return direct<T>(`${DIRECT}/${path}${query}`);
    }
    throw e;
  }
}

/** MyAnimeList genre ids are stable — used only if the genre endpoint can't be reached. */
const MAL_GENRES: Genre[] = [
  [1, "Action"], [2, "Adventure"], [5, "Avant Garde"], [46, "Award Winning"], [28, "Boys Love"], [4, "Comedy"], [8, "Drama"],
  [10, "Fantasy"], [26, "Girls Love"], [47, "Gourmet"], [14, "Horror"], [7, "Mystery"], [22, "Romance"], [24, "Sci-Fi"],
  [36, "Slice of Life"], [30, "Sports"], [37, "Supernatural"], [41, "Suspense"], [42, "Thriller"],
].map(([id, name]) => ({ id: id as number, name: name as string }));

/** Jikan → normalized title. Artwork here is the Jikan *fallback* layer. */
function normalize(r: any): Title {
  const jikanPoster: string | null = r.images?.webp?.large_image_url ?? r.images?.jpg?.large_image_url ?? null;
  const jikanBanner: string | null = r.trailer?.images?.maximum_image_url ?? r.trailer?.images?.large_image_url ?? null;
  const date: string | undefined = r.aired?.from ?? undefined;
  const year: number | undefined = r.year ?? (date ? Number(date.slice(0, 4)) : undefined) ?? undefined;
  return {
    key: `anime-${r.mal_id}`,
    id: r.mal_id,
    kind: "anime",
    provider: "jikan",
    title: r.title_english || r.title,
    englishTitle: r.title_english ?? undefined,
    japaneseTitle: r.title_japanese ?? undefined,
    overview: r.synopsis ?? "",
    year: year || undefined,
    releaseDate: date,
    rating: r.score ? Math.round(r.score * 10) / 10 : 0,
    votes: r.scored_by ?? undefined,
    poster: jikanPoster,
    backdrop: jikanBanner,
    posterSource: jikanPoster ? "jikan" : "fallback",
    backdropSource: jikanBanner ? "jikan" : "fallback",
    imageFallback: !jikanPoster,
    genres: [...(r.genres ?? []), ...(r.themes ?? [])].map((g: any) => ({ id: g.mal_id, name: g.name })),
    episodes: r.episodes ?? undefined,
    status: r.status ?? undefined,
    season: r.season ? `${r.season[0].toUpperCase()}${r.season.slice(1)}${r.year ? " " + r.year : ""}` : undefined,
    studios: (r.studios ?? []).map((s: any) => s.name),
    format: r.type ?? undefined,
    duration: r.duration ?? undefined,
  };
}

async function pagedAnime(json: any): Promise<Paged<Title>> {
  const seen = new Set<number>();
  const raw = (json.data ?? []).filter((r: any) => (seen.has(r.mal_id) ? false : (seen.add(r.mal_id), true)));
  const items = await imageService.enrichAnime(raw.map(normalize));
  return {
    items,
    page: json.pagination?.current_page ?? 1,
    totalPages: json.pagination?.last_visible_page ?? 1,
    total: json.pagination?.items?.total,
  };
}

export const jikanService = {
  async top(filter: "airing" | "upcoming" | "bypopularity" | "favorite" | undefined, page = 1, limit = 18, type?: string) {
    return pagedAnime(await get("top/anime", { filter, page, limit, type, sfw: true }));
  },
  async seasonNow(page = 1, limit = 18) {
    return pagedAnime(await get("seasons/now", { page, limit, sfw: true }));
  },
  async seasonUpcoming(page = 1, limit = 18) {
    return pagedAnime(await get("seasons/upcoming", { page, limit, sfw: true }));
  },
  async genres(): Promise<Genre[]> {
    try {
      const json: any = await get("genres/anime", { filter: "genres" });
      const list: Genre[] = (json.data ?? []).map((g: any) => ({ id: g.mal_id, name: g.name }));
      return list.length ? list : MAL_GENRES;
    } catch {
      return MAL_GENRES;
    }
  },
  async search(
    o: { q?: string; genre?: string; year?: number; minScore?: number; type?: string; sort?: string; page?: number; limit?: number },
  ) {
    const sortMap: Record<string, [string, string]> = {
      popularity: ["members", "desc"],
      rating: ["score", "desc"],
      newest: ["start_date", "desc"],
      title: ["title", "asc"],
    };
    const [order_by, sort] = o.sort && sortMap[o.sort] ? sortMap[o.sort] : o.q ? [undefined, undefined] : sortMap.popularity;
    return pagedAnime(
      await get("anime", {
        q: o.q,
        genres: o.genre,
        start_date: o.year ? `${o.year}-01-01` : undefined,
        end_date: o.year ? `${o.year}-12-31` : undefined,
        min_score: o.minScore,
        type: o.type,
        order_by,
        sort,
        page: o.page ?? 1,
        limit: o.limit ?? 24,
        sfw: true,
      }),
    );
  },
  async details(id: number): Promise<TitleDetail> {
    const [full, chars, recs]: any[] = await Promise.all([
      get(`anime/${id}/full`),
      get(`anime/${id}/characters`).catch(() => ({ data: [] })),
      get(`anime/${id}/recommendations`).catch(() => ({ data: [] })),
    ]);
    const r = full.data;
    const base = await imageService.enrichOne(normalize(r));
    // AniList supplies the primary anime metadata; Jikan remains the MAL-id
    // catalogue/episode fallback. No AniList internal id is exposed to routes.
    const ani = await anilistMediaService.byMalId(id);
    if (ani && ani.id === id) {
      base.title = ani.title || base.title;
      base.englishTitle = ani.englishTitle || base.englishTitle;
      base.japaneseTitle = ani.japaneseTitle || base.japaneseTitle;
      base.overview = ani.overview || base.overview;
      base.year = ani.year || base.year;
      base.season = ani.season || base.season;
      base.episodes = ani.episodes || base.episodes;
      base.runtime = ani.runtime || base.runtime;
      base.rating = ani.rating || base.rating;
      base.status = ani.status || base.status;
      base.format = ani.format || base.format;
      base.studios = ani.studios?.length ? ani.studios : base.studios;
      if (ani.poster) {
        base.poster = ani.poster;
        base.posterSource = "anilist";
        base.imageFallback = false;
      }
      if (ani.backdrop) {
        base.backdrop = ani.backdrop;
        base.backdropSource = "anilist";
      }
    }
    const characters: Person[] = (chars.data ?? [])
      .slice(0, 20)
      .map((c: any) => ({
        id: c.character.mal_id,
        name: c.character.name,
        role: c.role,
        image: c.character.images?.webp?.image_url ?? c.character.images?.jpg?.image_url ?? null,
      }));
    const recItems = await imageService.enrichAnime(
      (recs.data ?? []).slice(0, 18).map((x: any) => normalize({ ...x.entry, title_english: null })),
    );
    const trailerId: string | undefined = r.trailer?.youtube_id ?? undefined;
    return {
      ...base,
      cast: characters, // characters shown via the same Person model
      crew: [],
      videos: trailerId ? [{ key: trailerId, name: "Trailer", site: "YouTube", type: "Trailer" }] : [],
      similar: [],
      recommendations: recItems,
      production: (r.producers ?? []).map((p: any) => p.name),
      seasonList: [],
      related: (r.relations ?? []).map((rel: any) => ({
        relation: rel.relation,
        items: (rel.entry ?? [])
          .filter((e: any) => e.type === "anime")
          .map((e: any) => ({ id: e.mal_id, title: e.name, kind: "anime" as const })),
      })).filter((rel: any) => rel.items.length),
      trailerUrl: trailerId ? `https://www.youtube-nocookie.com/embed/${trailerId}` : undefined,
    };
  },
  async episodes(id: number, page = 1): Promise<{ episodes: Episode[]; hasNext: boolean }> {
    const limit = 100;
    const json: any = await get(`anime/${id}/episodes`, { page, limit });
    return {
      // Jikan episode records expose their own MAL record id, not a reliable
      // episode number. Their order in the paginated response is the sequence.
      episodes: (json.data ?? []).map((e: any, index: number) => ({
        number: (page - 1) * limit + index + 1,
        title: e.title || e.title_romanji || e.title_japanese || `Episode ${(page - 1) * limit + index + 1}`,
        airDate: e.aired ?? undefined,
      })),
      hasNext: Boolean(json.pagination?.has_next_page),
    };
  },
};
