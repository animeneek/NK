import { ApiError, getJSON } from "@/lib/fetcher";
import { ANIME_GENRE_NAMES, MEDIA_FIELDS, cleanText, shapeTitle } from "@/lib/anilist/anilistShape";
import type { Genre, Paged, Person, Title, TitleDetail } from "@/types";
import type { AnimeMedia } from "@/types/anilist";

const API = "https://graphql.anilist.co";

async function graphQL<T>(query: string, variables: Record<string, unknown> = {}, ttl = 5 * 60_000): Promise<T> {
  const result = await getJSON<{ data?: T; errors?: { message?: string }[] }>(API, {
    ttl,
    retries: 1,
    init: {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query, variables }),
    },
  });
  if (result.errors?.length) throw new ApiError(result.errors[0].message || "AniList request failed", 502, "ANILIST_GRAPHQL");
  if (!result.data) throw new ApiError("AniList returned no data", 502, "ANILIST_EMPTY");
  return result.data;
}

export interface AniListArt {
  cover: string | null;
  banner: string | null;
}

const valid = (u: unknown): u is string => typeof u === "string" && /^https:\/\//.test(u);

export const anilistService = {
  async imagesByMalIds(ids: number[]): Promise<Record<number, AniListArt | null>> {
    const unique = [...new Set(ids)].filter((id) => Number.isSafeInteger(id) && id > 0);
    const out: Record<number, AniListArt | null> = {};
    const query = `query ($ids:[Int],$n:Int) {
      Page(perPage:$n) {
        media(idMal_in:$ids,type:ANIME) {
          idMal coverImage { extraLarge large } bannerImage
        }
      }
    }`;
    for (let i = 0; i < unique.length; i += 50) {
      const chunk = unique.slice(i, i + 50);
      try {
        const data = await graphQL<{ Page?: { media?: { idMal: number; coverImage?: { extraLarge?: string; large?: string }; bannerImage?: string }[] } }>(
          query, { ids: chunk, n: chunk.length }, 6 * 60 * 60_000
        );
        const found = new Map((data.Page?.media ?? []).map((m) => [m.idMal, m]));
        for (const id of chunk) {
          const m = found.get(id);
          out[id] = m ? {
            cover: valid(m.coverImage?.extraLarge) ? m.coverImage!.extraLarge! : valid(m.coverImage?.large) ? m.coverImage!.large! : null,
            banner: valid(m.bannerImage) ? m.bannerImage : null,
          } : null;
        }
      } catch {
        for (const id of chunk) out[id] = null;
      }
    }
    return out;
  },
};

export type AniListMediaByMal = AnimeMedia;

const DETAIL_QUERY = `query ($malId:Int) {
  Media(idMal:$malId,type:ANIME) {
    ${MEDIA_FIELDS}
    nextAiringEpisode { episode airingAt }
    streamingEpisodes { title }
    characters(perPage:20,sort:[ROLE,RELEVANCE]) {
      edges { role node { id name { full } image { large } } }
    }
    recommendations(perPage:15,sort:RATING_DESC) {
      nodes { mediaRecommendation { ${MEDIA_FIELDS} } }
    }
    relations {
      edges { relationType node { idMal title { romaji english } type } }
    }
  }
}`;

export const anilistMediaService = {
  async byMalId(malId: number): Promise<AniListMediaByMal | null> {
    if (!Number.isSafeInteger(malId) || malId <= 0) return null;
    try {
      const data = await graphQL<{ Media?: any }>(DETAIL_QUERY, { malId }, 10 * 60_000);
      const m = data.Media;
      const base = m && m.idMal === malId ? shapeTitle(m) : null;
      if (!base) return null;

      const cast: Person[] = (m.characters?.edges ?? []).map((e: any) => ({
        id: e.node.id,
        name: e.node.name?.full ?? "",
        role: e.role ? e.role[0] + e.role.slice(1).toLowerCase() : undefined,
        image: typeof e.node.image?.large === "string" ? e.node.image.large : null,
      }));
      const recommendations = (m.recommendations?.nodes ?? [])
        .map((n: any) => shapeTitle(n.mediaRecommendation))
        .filter((t: Title | null): t is Title => t !== null);

      const relations = new Map<string, { id: number; title: string; kind: "anime" }[]>();
      for (const e of m.relations?.edges ?? []) {
        if (e.node?.type !== "ANIME" || !e.node.idMal) continue;
        const label = String(e.relationType).replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
        relations.set(label, [...(relations.get(label) ?? []), {
          id: e.node.idMal,
          title: e.node.title?.english || e.node.title?.romaji || `Anime ${e.node.idMal}`,
          kind: "anime",
        }]);
      }

      const trailer = m.trailer?.site === "youtube" ? m.trailer.id : undefined;
      const episodeTitles: Record<string, string> = {};
      for (const e of m.streamingEpisodes ?? []) {
        const match = /^Episode\s+(\d+)\s*[-:–]\s*(.+)$/i.exec(e.title ?? "");
        if (match) episodeTitles[match[1]] = cleanText(match[2]);
      }

      return {
        ...base,
        cast,
        crew: [],
        similar: [],
        recommendations,
        videos: trailer ? [{ key: trailer, name: "Trailer", site: "YouTube", type: "Trailer" }] : [],
        production: base.studios ?? [],
        seasonList: [],
        related: [...relations].map(([relation, items]) => ({ relation, items })),
        trailerUrl: trailer ? `https://www.youtube-nocookie.com/embed/${trailer}` : undefined,
        nextEpisode: m.nextAiringEpisode?.episode ?? null,
        airingAt: m.nextAiringEpisode?.airingAt ?? null,
        episodeTitles,
      } as AnimeMedia;
    } catch {
      return null;
    }
  },
};

export const ANIME_GENRES: Genre[] = ANIME_GENRE_NAMES.map((name, i) => ({ id: i + 1, name }));

export interface AniListTag {
  name: string;
  category: string;
  isAdult: boolean;
}
export interface AniListTaxonomy {
  genres: string[];
  tags: AniListTag[];
}

const TAXONOMY_QUERY = `query {
  GenreCollection
  MediaTagCollection { name category isAdult }
}`;

const CATALOG_QUERY = `query (
  $page:Int,$perPage:Int,$sort:[MediaSort],$search:String,$status:MediaStatus,
  $genreIn:[String],$tagIn:[String],$formatIn:[MediaFormat],$seasonYear:Int,$score:Int,
  $isAdult:Boolean
) {
  Page(page:$page,perPage:$perPage) {
    pageInfo { total currentPage lastPage }
    media(
      type:ANIME,isAdult:$isAdult,sort:$sort,search:$search,status:$status,
      genre_in:$genreIn,tag_in:$tagIn,format_in:$formatIn,
      seasonYear:$seasonYear,averageScore_greater:$score
    ) { ${MEDIA_FIELDS} }
  }
}`;

export const anilistCatalogService = {
  genres(): Promise<Genre[]> {
    return Promise.resolve(ANIME_GENRES);
  },

  async taxonomy(): Promise<AniListTaxonomy> {
    const data = await graphQL<{ GenreCollection?: string[]; MediaTagCollection?: AniListTag[] }>(
      TAXONOMY_QUERY, {}, 24 * 60 * 60_000
    );
    const genres = (data.GenreCollection ?? []).filter((name): name is string => typeof name === "string");
    const tags = (data.MediaTagCollection ?? [])
      .filter((tag) => typeof tag?.name === "string")
      .map((tag) => ({ name: tag.name, category: tag.category || "Other", isAdult: Boolean(tag.isAdult) }))
      .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
    return { genres, tags };
  },

  async list(options: {
    search?: string; status?: string; genre?: string; tag?: string; adult?: boolean;
    year?: number; minScore?: number; type?: string; sort?: string; page?: number; limit?: number;
  } = {}): Promise<Paged<Title>> {
    const sortMap: Record<string, string> = {
      trending: "TRENDING_DESC", popularity: "POPULARITY_DESC", rating: "SCORE_DESC",
      newest: "START_DATE_DESC", title: "TITLE_ROMAJI",
    };
    const sortKey = options.sort || "popularity";
    const sort = options.search && !options.sort ? undefined : [sortMap[sortKey] || "POPULARITY_DESC"];
    const genres = (options.genre || "").split(",").map((g) => g.trim()).filter((g) => ANIME_GENRE_NAMES.includes(g));
    const tags = (options.tag || "").split(",").map((t) => t.trim()).filter(Boolean).slice(0, 12);
    const format = options.type?.toUpperCase();
    const allowedFormats = ["TV", "TV_SHORT", "MOVIE", "SPECIAL", "OVA", "ONA", "MUSIC"];
    const formatIn = format && allowedFormats.includes(format)
      ? (format === "TV" ? ["TV", "TV_SHORT"] : [format])
      : undefined;
    const statuses = ["RELEASING", "NOT_YET_RELEASED", "FINISHED"];
    const status = statuses.includes(options.status || "") ? options.status : undefined;
    const score = options.minScore ? options.minScore * 10 - 1 : undefined;
    const includeAdult = Boolean(options.adult || genres.includes("Hentai"));

    const data = await graphQL<{ Page?: { pageInfo?: { total?: number; currentPage?: number; lastPage?: number }; media?: any[] } }>(
      CATALOG_QUERY,
      {
        page: Math.max(1, options.page || 1),
        perPage: Math.min(30, Math.max(1, options.limit || 18)),
        sort,
        search: options.search || undefined,
        status,
        genreIn: genres.length ? genres : undefined,
        tagIn: tags.length ? tags : undefined,
        formatIn,
        seasonYear: options.year || undefined,
        score,
        isAdult: includeAdult ? undefined : false,
      },
      5 * 60_000
    );

    const page = data.Page;
    const items = (page?.media ?? []).map(shapeTitle).filter((t): t is Title => t !== null);
    return {
      items,
      page: page?.pageInfo?.currentPage ?? Math.max(1, options.page || 1),
      totalPages: Math.min(page?.pageInfo?.lastPage ?? 1, 100),
      total: page?.pageInfo?.total ?? items.length,
    };
  },
};