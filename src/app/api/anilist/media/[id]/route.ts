import { NextResponse } from "next/server";
import { MEDIA_FIELDS, cleanText, shapeTitle } from "@/lib/server/anilistShape";
import type { Person, TitleDetail, Title } from "@/types";

/* eslint-disable @typescript-eslint/no-explicit-any */
const API = process.env.ANILIST_URL ?? "https://graphql.anilist.co";
const QUERY = `query ($malId:Int) {
  Media(idMal:$malId, type:ANIME) {
    ${MEDIA_FIELDS}
    nextAiringEpisode { episode airingAt }
    streamingEpisodes { title }
    characters(perPage:20, sort:[ROLE,RELEVANCE]) { edges { role node { id name { full } image { large } } } }
    recommendations(perPage:15, sort:RATING_DESC) { nodes { mediaRecommendation { ${MEDIA_FIELDS} } } }
    relations { edges { relationType node { idMal title { romaji english } type } } }
  }
}`;

export interface AnimeMedia extends TitleDetail {
  nextEpisode: number | null;
  airingAt: number | null; // unix seconds
  episodeTitles: Record<string, string>;
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const malId = Number(id);
  if (!Number.isSafeInteger(malId) || malId <= 0) return NextResponse.json({ error: "Invalid MAL id" }, { status: 400 });
  try {
    const response = await fetch(API, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query: QUERY, variables: { malId } }),
      next: { revalidate: 600 },
    });
    if (!response.ok && response.status !== 404) throw new Error(`AniList returned ${response.status}`);
    const json = await response.json();
    const m = json?.data?.Media;
    const base = m && m.idMal === malId ? shapeTitle(m) : null;
    if (!base) return NextResponse.json(null, { headers: { "cache-control": "public, s-maxage=600" } });

    const cast: Person[] = (m.characters?.edges ?? []).map((e: any) => ({
      id: e.node.id,
      name: e.node.name?.full ?? "",
      role: e.role ? e.role[0] + e.role.slice(1).toLowerCase() : undefined,
      image: typeof e.node.image?.large === "string" ? e.node.image.large : null,
    }));
    const recommendations = (m.recommendations?.nodes ?? []).map((n: any) => shapeTitle(n.mediaRecommendation)).filter((t: Title | null): t is Title => t !== null);
    const rel = new Map<string, { id: number; title: string; kind: "anime" }[]>();
    for (const e of m.relations?.edges ?? []) {
      if (e.node?.type !== "ANIME" || !e.node.idMal) continue;
      const label = String(e.relationType).replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
      rel.set(label, [...(rel.get(label) ?? []), { id: e.node.idMal, title: e.node.title?.english || e.node.title?.romaji || `Anime ${e.node.idMal}`, kind: "anime" }]);
    }
    const trailer = m.trailer?.site === "youtube" ? m.trailer.id : undefined;
    const episodeTitles: Record<string, string> = {};
    for (const e of m.streamingEpisodes ?? []) {
      const r = /^Episode\s+(\d+)\s*[-:–]\s*(.+)$/i.exec(e.title ?? "");
      if (r) episodeTitles[r[1]] = cleanText(r[2]);
    }
    const detail: AnimeMedia = {
      ...base,
      cast, crew: [], similar: [], recommendations,
      videos: trailer ? [{ key: trailer, name: "Trailer", site: "YouTube", type: "Trailer" }] : [],
      production: base.studios ?? [], seasonList: [],
      related: [...rel].map(([relation, items]) => ({ relation, items })),
      trailerUrl: trailer ? `https://www.youtube-nocookie.com/embed/${trailer}` : undefined,
      nextEpisode: m.nextAiringEpisode?.episode ?? null,
      airingAt: m.nextAiringEpisode?.airingAt ?? null,
      episodeTitles,
    };
    return NextResponse.json(detail, { headers: { "cache-control": "public, s-maxage=600, stale-while-revalidate=3600" } });
  } catch (error) {
    console.error("[anilist media]", error);
    return NextResponse.json({ error: "AniList metadata unavailable" }, { status: 502 });
  }
}
