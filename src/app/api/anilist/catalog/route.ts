import { NextRequest, NextResponse } from "next/server";
import { ANIME_GENRE_NAMES, MEDIA_FIELDS, shapeTitle } from "@/lib/server/anilistShape";
import type { Title } from "@/types";

const API = process.env.ANILIST_URL ?? "https://graphql.anilist.co";
const QUERY_WITH_ADULT_FILTER = `query ($page:Int,$perPage:Int,$sort:[MediaSort],$search:String,$status:MediaStatus,$genreIn:[String],$tagIn:[String],$formatIn:[MediaFormat],$seasonYear:Int,$score:Int) {
  Page(page:$page,perPage:$perPage) { pageInfo { total currentPage lastPage }
    media(type:ANIME,isAdult:false,sort:$sort,search:$search,status:$status,genre_in:$genreIn,tag_in:$tagIn,format_in:$formatIn,seasonYear:$seasonYear,averageScore_greater:$score) { ${MEDIA_FIELDS} } } }`;
const QUERY_INCLUDE_ADULT = `query ($page:Int,$perPage:Int,$sort:[MediaSort],$search:String,$status:MediaStatus,$genreIn:[String],$tagIn:[String],$formatIn:[MediaFormat],$seasonYear:Int,$score:Int) {
  Page(page:$page,perPage:$perPage) { pageInfo { total currentPage lastPage }
    media(type:ANIME,sort:$sort,search:$search,status:$status,genre_in:$genreIn,tag_in:$tagIn,format_in:$formatIn,seasonYear:$seasonYear,averageScore_greater:$score) { ${MEDIA_FIELDS} } } }`;

const SORTS = ["POPULARITY_DESC", "TRENDING_DESC", "SCORE_DESC", "START_DATE_DESC", "TITLE_ROMAJI"];
const STATUSES = ["RELEASING", "NOT_YET_RELEASED", "FINISHED"];
const FORMATS = ["TV", "TV_SHORT", "MOVIE", "SPECIAL", "OVA", "ONA", "MUSIC"];

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const page = Math.max(1, Number(p.get("page") || 1));
  const perPage = Math.min(30, Math.max(1, Number(p.get("limit") || 18)));
  const sortKey = p.get("sort") || "POPULARITY_DESC";
  const search = p.get("search") || undefined;
  const sort = SORTS.includes(sortKey) ? sortKey : "POPULARITY_DESC";
  const genres = (p.get("genre") || "").split(",").map((g) => g.trim()).filter((g) => ANIME_GENRE_NAMES.includes(g));
  const tags = (p.get("tag") || "").split(",").map((t) => t.trim()).filter(Boolean).slice(0, 12);
  const format = p.get("format")?.toUpperCase();
  const formats = format && FORMATS.includes(format) ? (format === "TV" ? ["TV", "TV_SHORT"] : [format]) : undefined;
  const status = STATUSES.includes(p.get("status") || "") ? p.get("status")! : undefined;
  const year = Number(p.get("year")) || undefined;
  const score = Number(p.get("score")) ? Number(p.get("score")) * 10 - 1 : undefined;
  // AniList defaults isAdult to false. When adult content is enabled, omit
  // the isAdult argument entirely so both regular and adult anime can match.
  // When disabled, explicitly exclude adult entries.
  const includeAdult = p.get("adult") === "1" || genres.includes("Hentai");
  const query = includeAdult ? QUERY_INCLUDE_ADULT : QUERY_WITH_ADULT_FILTER;
  const variables = {
    page, perPage, sort: search && !p.get("sort") ? undefined : [sort], search, status,
    genreIn: genres.length ? genres : undefined, tagIn: tags.length ? tags : undefined,
    formatIn: formats, seasonYear: year, score,
  };
  try {
    const res = await fetch(API, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query, variables }),
      next: { revalidate: 300 },
    });
    if (!res.ok) throw new Error(`AniList HTTP ${res.status}`);
    const json = await res.json();
    if (json.errors?.length) throw new Error("AniList GraphQL: " + json.errors[0]?.message);
    const data = json.data?.Page;
    const items = (data?.media ?? []).map(shapeTitle).filter((t: Title | null): t is Title => t !== null);
    return NextResponse.json(
      { items, page: data?.pageInfo?.currentPage ?? page, totalPages: Math.min(data?.pageInfo?.lastPage ?? 1, 100), total: data?.pageInfo?.total ?? items.length },
      { headers: { "cache-control": "public, s-maxage=300, stale-while-revalidate=900" } },
    );
  } catch (error) {
    console.error("[anilist catalog]", error);
    return NextResponse.json({ error: "AniList catalog is temporarily unavailable", code: "UPSTREAM" }, { status: 502 });
  }
}
