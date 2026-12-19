import { NextResponse } from "next/server";

const API = process.env.ANILIST_URL ?? "https://graphql.anilist.co";
const QUERY = `query { GenreCollection MediaTagCollection { name category isAdult } }`;

export async function GET() {
  try {
    const response = await fetch(API, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query: QUERY }),
      next: { revalidate: 86400 },
    });
    if (!response.ok) throw new Error(`AniList returned ${response.status}`);
    const json = await response.json();
    if (json.errors?.length) throw new Error("AniList taxonomy query failed");
    const genres = (json.data?.GenreCollection ?? []).filter((name: unknown): name is string => typeof name === "string");
    const tags = (json.data?.MediaTagCollection ?? [])
      .filter((tag: any) => typeof tag?.name === "string")
      .map((tag: any) => ({ name: tag.name, category: tag.category ?? "Other", isAdult: Boolean(tag.isAdult) }))
      .sort((a: any, b: any) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
    return NextResponse.json({ genres, tags }, { headers: { "cache-control": "public, s-maxage=86400, stale-while-revalidate=604800" } });
  } catch (error) {
    console.error("[anilist taxonomy]", error);
    return NextResponse.json({ error: "AniList taxonomy unavailable" }, { status: 502 });
  }
}
