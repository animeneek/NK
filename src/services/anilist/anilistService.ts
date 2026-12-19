import { getJSON } from "@/lib/fetcher";

export interface AniListArt {
  cover: string | null;
  banner: string | null;
}

const valid = (u: unknown): u is string => typeof u === "string" && /^https:\/\//.test(u);

export const anilistService = {
  /** Look up artwork by MAL id. Never throws — failures mean "use Jikan". */
  async imagesByMalIds(ids: number[]): Promise<Record<number, AniListArt | null>> {
    const unique = [...new Set(ids)].filter(Boolean);
    const out: Record<number, AniListArt | null> = {};
    const chunks: number[][] = [];
    for (let i = 0; i < unique.length; i += 50) chunks.push(unique.slice(i, i + 50));
    await Promise.all(chunks.map(async (chunk) => {
      try {
        const res = await getJSON<Record<string, AniListArt | null>>("/api/anilist/images", {
          ttl: 6 * 60 * 60_000,
          retries: 1,
          init: { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ids: chunk }) },
        });
        for (const id of chunk) {
          const art = res[String(id)];
          out[id] = art ? { cover: valid(art.cover) ? art.cover : null, banner: valid(art.banner) ? art.banner : null } : null;
        }
      } catch {
        for (const id of chunk) out[id] = null;
      }
    }));
    return out;
  },
};

import type { AnimeMedia } from "@/app/api/anilist/media/[id]/route";

export type AniListMediaByMal = AnimeMedia;

export const anilistMediaService = {
  /** Metadata lookup is always keyed by the MyAnimeList id. */
  async byMalId(malId: number): Promise<AniListMediaByMal | null> {
    try {
      return await getJSON<AniListMediaByMal | null>(`/api/anilist/media/${malId}`, { ttl: 10 * 60_000, retries: 1 });
    } catch {
      return null;
    }
  },
};

import type { Genre, Paged, Title } from "@/types";

/** AniList genre names (the filter value is the name). ids are only list indexes. */
export const ANIME_GENRES: Genre[] = [
  "Action", "Adventure", "Comedy", "Drama", "Ecchi", "Fantasy", "Hentai", "Horror", "Mahou Shoujo", "Mecha",
  "Music", "Mystery", "Psychological", "Romance", "Sci-Fi", "Slice of Life", "Sports", "Supernatural", "Thriller",
].map((name, i) => ({ id: i + 1, name }));

export interface AniListTag { name: string; category: string; isAdult: boolean }
export interface AniListTaxonomy { genres: string[]; tags: AniListTag[] }

export const anilistCatalogService = {
  genres(): Promise<Genre[]> { return Promise.resolve(ANIME_GENRES); },
  taxonomy(): Promise<AniListTaxonomy> { return getJSON<AniListTaxonomy>("/api/anilist/taxonomy", { ttl: 24 * 60 * 60_000, retries: 1 }); },
  async list(options: { search?: string; status?: string; genre?: string; tag?: string; adult?: boolean; year?: number; minScore?: number; type?: string; sort?: string; page?: number; limit?: number } = {}): Promise<Paged<Title>> {
    const params = new URLSearchParams();
    const sortMap: Record<string,string> = { trending:"TRENDING_DESC", popularity:"POPULARITY_DESC", rating:"SCORE_DESC", newest:"START_DATE_DESC", title:"TITLE_ROMAJI" };
    for (const [key,value] of Object.entries({ search: options.search, status: options.status, genre: options.genre, tag: options.tag, adult: options.adult ? 1 : undefined, year: options.year, score: options.minScore, format: options.type, sort: options.search && !options.sort ? undefined : sortMap[options.sort || "popularity"] || "POPULARITY_DESC", page: options.page || 1, limit: options.limit || 18 })) {
      if (value !== undefined && value !== "") params.set(key, String(value));
    }
    return getJSON<Paged<Title>>(`/api/anilist/catalog?${params.toString()}`, { ttl: 5 * 60_000, retries: 1 });
  },
};
