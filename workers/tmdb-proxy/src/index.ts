export interface Env {
  TMDB_API_KEY: string;
}

const ALLOWED_ORIGINS = new Set([
  "https://animeneek.github.io",
  "http://tauri.localhost",
  "tauri://localhost",
  "http://localhost:3000",
]);

const API_ORIGIN = "https://api.themoviedb.org";

function cors(origin: string | null) {
  const headers = new Headers({
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Accept, Content-Type",
    "Vary": "Origin",
  });

  if (origin && ALLOWED_ORIGINS.has(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
  }

  return headers;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");
    const headers = cors(origin);

    if (origin && !ALLOWED_ORIGINS.has(origin)) {
      return Response.json({ error: "Origin not allowed" }, { status: 403, headers });
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }

    if (request.method !== "GET") {
      return Response.json({ error: "Method not allowed" }, { status: 405, headers });
    }

    if (!env.TMDB_API_KEY) {
      return Response.json({ error: "TMDB proxy is not configured" }, { status: 503, headers });
    }

    const path = url.pathname.replace(/^\/+/, "");
    const allowedPath =
      /^3\/(search\/(movie|tv|multi)|discover\/(movie|tv)|movie(\/\d+)?|tv(\/\d+)?|genre\/(movie|tv)\/list|trending\/(movie|tv|all)\/(day|week))$/.test(path) ||
      /^3\/(movie|tv)\/\d+\/(credits|videos|similar|recommendations|season\/\d+)$/.test(path);

    if (!allowedPath) {
      return Response.json({ error: "Endpoint not allowed" }, { status: 404, headers });
    }

    const upstream = new URL(`${API_ORIGIN}/${path}`);
    upstream.searchParams.set("api_key", env.TMDB_API_KEY);
    url.searchParams.forEach((value, key) => {
      if (key !== "api_key") upstream.searchParams.set(key, value);
    });

    const cacheKey = new Request(upstream.toString(), { method: "GET" });
    const cached = await (caches as unknown as { default: Cache }).default.match(cacheKey);

    if (cached) {
      const response = new Response(cached.body, cached);
      headers.forEach((value, key) => response.headers.set(key, value));
      return response;
    }

    const upstreamResponse = await fetch(upstream);
    const response = new Response(upstreamResponse.body, upstreamResponse);
    headers.forEach((value, key) => response.headers.set(key, value));

    if (upstreamResponse.ok) {
      response.headers.set("Cache-Control", "public, max-age=300");
      await (caches as unknown as { default: Cache }).default.put(cacheKey, response.clone());
    }

    return response;
  },
};