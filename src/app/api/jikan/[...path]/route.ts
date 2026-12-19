import { NextRequest, NextResponse } from "next/server";

/**
 * Jikan proxy with server-side caching, request de-duplication and a
 * serialized rate limiter (Jikan allows ~3 req/s and 60 req/min).
 */
const BASE = process.env.JIKAN_BASE_URL ?? "https://api.jikan.moe/v4";
const ALLOWED = /^(anime|top|seasons|genres|schedules)(\/|$)/;
const TTL = 10 * 60_000;
const MIN_GAP = 400;

const cache = new Map<string, { at: number; status: number; body: string }>();
const inflight = new Map<string, Promise<{ status: number; body: string }>>();
let chain: Promise<unknown> = Promise.resolve();
let lastCall = 0;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function throttled<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(async () => {
    const wait = Math.max(0, lastCall + MIN_GAP - Date.now());
    if (wait) await sleep(wait);
    lastCall = Date.now();
    return fn();
  });
  chain = run.catch(() => undefined);
  return run;
}

async function upstream(url: string): Promise<{ status: number; body: string }> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await throttled(() =>
        fetch(url, { headers: { accept: "application/json", "user-agent": "NK/1.0" }, cache: "no-store", signal: AbortSignal.timeout(15_000) }),
      );
      if (res.status === 429 || res.status >= 500) {
        lastErr = new Error("Jikan " + res.status);
        await sleep(1000 * (attempt + 1));
        continue;
      }
      return { status: res.status, body: await res.text() };
    } catch (e) {
      lastErr = e;
      await sleep(700 * (attempt + 1));
    }
  }
  console.error("[jikan] upstream failed:", url, lastErr);
  if (lastErr instanceof Error && lastErr.message.startsWith("Jikan")) {
    return { status: 503, body: JSON.stringify({ error: "Jikan is busy, try again shortly.", code: "UPSTREAM" }) };
  }
  throw lastErr;
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const joined = path.join("/");
  if (!ALLOWED.test(joined) || joined.includes("..")) {
    return NextResponse.json({ error: "Endpoint not allowed", code: "FORBIDDEN" }, { status: 403 });
  }
  const url = `${BASE}/${joined}${req.nextUrl.search}`;

  const hit = cache.get(url);
  let result: { status: number; body: string };
  if (hit && Date.now() - hit.at < TTL) {
    result = hit;
  } else {
    let p = inflight.get(url);
    if (!p) {
      p = upstream(url).finally(() => inflight.delete(url));
      inflight.set(url, p);
    }
    try {
      result = await p;
    } catch {
      // serve stale data if we have any, otherwise let the client fall back to calling Jikan directly
      if (hit) result = hit;
      else return NextResponse.json({ error: "Jikan is unreachable from the server", code: "UPSTREAM" }, { status: 502 });
    }
    if (result.status === 200) {
      cache.set(url, { at: Date.now(), ...result });
      if (cache.size > 500) cache.delete(cache.keys().next().value as string);
    }
  }
  return new NextResponse(result.body, {
    status: result.status,
    headers: { "content-type": "application/json", "cache-control": "public, s-maxage=300" },
  });
}
