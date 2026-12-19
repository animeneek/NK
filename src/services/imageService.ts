import type { Title } from "@/types";
import { anilistService } from "./anilist/anilistService";

/**
 * Image resolution for anime, in strict priority order:
 *   1. AniList cover / banner (matched by MAL id — never by name)
 *   2. Jikan image already on the normalized title
 *   3. NK fallback (poster = null, imageFallback = true → themed placeholder)
 * The chosen source is stored on the title (posterSource / backdropSource).
 */
export const imageService = {
  async enrichAnime(items: Title[]): Promise<Title[]> {
    const anime = items.filter((t) => t.kind === "anime");
    if (!anime.length) return items;
    const art = await anilistService.imagesByMalIds(anime.map((t) => t.id));
    return items.map((t) => {
      if (t.kind !== "anime") return t;
      const a = art[t.id];
      const poster = a?.cover ?? t.poster;
      const backdrop = a?.banner ?? t.backdrop;
      return {
        ...t,
        poster,
        backdrop,
        posterSource: a?.cover ? "anilist" : t.poster ? "jikan" : "fallback",
        backdropSource: a?.banner ? "anilist" : t.backdrop ? "jikan" : "fallback",
        imageFallback: !poster,
      };
    });
  },
  async enrichOne(t: Title): Promise<Title> {
    return (await this.enrichAnime([t]))[0];
  },
};
