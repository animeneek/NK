"use client";
import { useMemo } from "react";
import { useQuery } from "./useQuery";
import { anilistMediaService } from "@/services/anilist/anilistService";
import { embedService, type StmpData } from "@/services/streaming/embedService";
import type { Episode } from "@/types";

/** Episode numbers available in the STMP/hianime JSON for one MAL id (single keys + "01-03" ranges). */
export function stmpEpisodeNumbers(data: StmpData | null | undefined, mal: number): number[] {
  const entries = data?.[String(mal)];
  if (!entries) return [];
  const out = new Set<number>();
  for (const key of Object.keys(entries)) {
    if (/^\d{1,4}$/.test(key)) out.add(Number(key));
    const r = /^(\d{1,4})\s*[-–]\s*(\d{1,4})$/.exec(key);
    if (r) for (let n = Number(r[1]); n <= Math.min(Number(r[2]), Number(r[1]) + 2000); n++) out.add(n);
  }
  return [...out].filter((n) => n > 0).sort((a, b) => a - b);
}

/**
 * Released episodes (from AniList's airing schedule / episode count and the STMP JSON)
 * followed by exactly one disabled "Upcoming" episode when the show is still airing.
 */
export function useAnimeEpisodes(mal: number | null, totalHint?: number) {
  const media = useQuery(mal ? `anilist-media-${mal}` : null, () => anilistMediaService.byMalId(mal!));
  const embed = useQuery(mal ? "embed-config" : null, () => embedService.config());
  const stmp = useQuery(mal && embed.data?.stmp.enabled ? `stmp-${embed.data.stmp.dataUrl}` : null, () => embedService.stmp(embed.data!.stmp.dataUrl));

  const episodes = useMemo<Episode[] | undefined>(() => {
    if (!mal || media.loading || embed.loading || (embed.data?.stmp.enabled && stmp.loading)) return undefined;
    const m = media.data;
    const next = m?.nextEpisode ?? null;
    const total = m?.episodes ?? totalHint ?? 0;
    const nums = new Set<number>(stmpEpisodeNumbers(stmp.data, mal));
    const released = next ? next - 1 : m?.status === "Not yet aired" ? 0 : total;
    for (let n = 1; n <= Math.min(released, 3000); n++) nums.add(n);
    const titles = m?.episodeTitles ?? {};
    const list: Episode[] = [...nums].sort((a, b) => a - b).map((n) => ({ number: n, title: titles[String(n)] || `Episode ${n}` }));
    if (next && !nums.has(next)) {
      list.push({ number: next, title: "Upcoming", upcoming: true, airDate: m?.airingAt ? new Date(m.airingAt * 1000).toISOString() : undefined });
    } else if (!next && m?.status === "Currently Airing") {
      list.push({ number: (list[list.length - 1]?.number ?? 0) + 1, title: "Upcoming", upcoming: true });
    }
    return list;
  }, [mal, media.loading, media.data, embed.loading, embed.data, stmp.loading, stmp.data, totalHint]);

  return { episodes, loading: episodes === undefined };
}
