import { anilistCatalogService } from "./anilist/anilistService";
import { tmdbService } from "./tmdb/tmdbService";
import type { Mode, Paged, Title } from "@/types";

export interface AnimeSearchFilters { genre?: string; tag?: string; adult?: boolean; year?: number; minScore?: number; type?: string }
export interface MovieSearchFilters { adult?: boolean }

export const searchService = {
  async search(mode: Mode, query: string, page = 1, filters: AnimeSearchFilters & MovieSearchFilters = {}): Promise<Paged<Title>> {
    const q = query.trim();
    if (!q) return { items: [], page: 1, totalPages: 1, total: 0 };
    return mode === "anime" ? anilistCatalogService.list({ search: q, page, limit: 24, ...filters }) : tmdbService.search(q, page, Boolean(filters.adult));
  },
  async suggest(mode: Mode, query: string): Promise<Title[]> {
    const q = query.trim();
    if (q.length < 2) return [];
    const res = mode === "anime" ? await anilistCatalogService.list({ search: q, limit: 6 }) : await tmdbService.search(q);
    return res.items.slice(0, 6);
  },
};
