import { NextRequest, NextResponse } from "next/server";

/**
 * AniList artwork lookup by MyAnimeList id (idMal) — ID matching only, never
 * name matching, so similarly named anime can't be mixed up.
 * Body: { ids: number[] }  →  { [malId]: { cover: string|null, banner: string|null } | null }
 */
const URL_ = process.env.ANILIST_URL ?? "https://graphql.anilist.co";
const QUERY = `query ($ids:[Int], $n:Int){ Page(perPage:$n){ media(idMal_in:$ids, type:ANIME){ idMal coverImage{ extraLarge large } bannerImage } } }`;

type Art = { cover: string | null; banner: string | null } | null;
const cache = new Map<number, { at: number; art: Art }>();
const TTL = 6 * 60 * 60_000;

export async function POST(req: NextRequest) {
  let ids: number[] = [];
  try {
    const body = await req.json();
    ids = Array.isArray(body.ids) ? body.ids.map(Number).filter((n: number) => Number.isInteger(n) && n > 0) : [];
  } catch {
    return NextResponse.json({ error: "Invalid body", code: "BAD_REQUEST" }, { status: 400 });
  }
  ids = [...new Set(ids)].slice(0, 50);

  const out: Record<number, Art> = {};
  const missing: number[] = [];
  for (const id of ids) {
    const hit = cache.get(id);
    if (hit && Date.now() - hit.at < TTL) out[id] = hit.art;
    else missing.push(id);
  }

  if (missing.length) {
    try {
      const res = await fetch(URL_, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ query: QUERY, variables: { ids: missing, n: missing.length } }),
        cache: "no-store",
      });
      if (!res.ok) throw new Error("AniList " + res.status);
      const json = await res.json();
      const media: { idMal: number; coverImage?: { extraLarge?: string; large?: string }; bannerImage?: string | null }[] =
        json?.data?.Page?.media ?? [];
      const found = new Map(media.map((m) => [m.idMal, m]));
      for (const id of missing) {
        const m = found.get(id);
        const art: Art = m
          ? { cover: m.coverImage?.extraLarge ?? m.coverImage?.large ?? null, banner: m.bannerImage ?? null }
          : null;
        cache.set(id, { at: Date.now(), art });
        out[id] = art;
      }
    } catch {
      // AniList down → report null so the client falls back to Jikan. Not cached.
      for (const id of missing) out[id] = null;
    }
  }
  return NextResponse.json(out, { headers: { "cache-control": "public, s-maxage=3600" } });
}
