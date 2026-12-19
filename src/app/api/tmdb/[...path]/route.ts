import { NextRequest, NextResponse } from "next/server";

/**
 * Server-side TMDB proxy. Credentials stay in env vars and never reach the
 * browser. Only read-only, allow-listed endpoints are forwarded.
 */
const BASE = "https://api.themoviedb.org/3";
const ALLOWED = /^(trending|movie|tv|search|discover|genre|configuration)(\/|$)/;

export async function GET(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const joined = path.join("/");
  if (!ALLOWED.test(joined) || joined.includes("..")) {
    return NextResponse.json({ error: "Endpoint not allowed", code: "FORBIDDEN" }, { status: 403 });
  }

  const token = process.env.TMDB_API_READ_TOKEN;
  const key = process.env.TMDB_API_KEY;
  if (!token && !key) {
    return NextResponse.json(
      {
        error: "TMDB is not configured. Set TMDB_API_READ_TOKEN or TMDB_API_KEY in .env.local.",
        code: "NOT_CONFIGURED",
      },
      { status: 503 },
    );
  }

  const url = new URL(`${BASE}/${joined}`);
  req.nextUrl.searchParams.forEach((v, k) => {
    if (k !== "api_key") url.searchParams.set(k, v);
  });
  if (!token && key) url.searchParams.set("api_key", key);

  try {
    const res = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}`, accept: "application/json" } : { accept: "application/json" },
      next: { revalidate: 600 },
    });
    const body = await res.text();
    return new NextResponse(body, {
      status: res.status,
      headers: {
        "content-type": "application/json",
        "cache-control": "public, s-maxage=600, stale-while-revalidate=1800",
      },
    });
  } catch {
    return NextResponse.json({ error: "TMDB is unreachable", code: "UPSTREAM" }, { status: 502 });
  }
}
