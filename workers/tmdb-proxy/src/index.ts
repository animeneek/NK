export interface Env {
  TMDB_API_KEY: string;
}

const ALLOWED_ORIGIN = "https://animeneek.github.io";
const API_ORIGIN = "https://api.themoviedb.org";

function cors() {
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Accept, Content-Type",
    "Vary": "Origin",
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const headers = cors();
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (request.method !== "GET") return Response.json({ error: "Method not allowed" }, { status: 405, headers });
    const origin = request.headers.get("Origin");
    if (origin && origin !== ALLOWED_ORIGIN) return Response.json({ error: "Origin not allowed" }, { status: 403, headers });
    if (!env.TMDB_API_KEY) return Response.json({ error: "TMDB proxy is not configured" }, { status: 503, headers });

    const path = url.pathname.replace(/^\/+/, "");
    const allowedPath =
      /^3\/(search\/(movie|tv|multi)|discover\/(movie|tv)|movie(\/\d+)?|tv(\/\d+)?|genre\/(movie|tv)\/list|trending\/(movie|tv|all)\/(day|week))$/.test(path) ||
      /^3\/(movie|tv)\/\d+\/(credits|videos|similar|recommendations|season\/\d+)$/.test(path);
    if (!allowedPath) return Response.json({ error: "Endpoint not allowed" }, { status: 404, headers });

    const upstream = new URL(`${API_ORIGIN}/${path}`);
    upstream.searchParams.set("api_key", env.TMDB_API_KEY);
    url.searchParams.forEach((value, key) => {
      if (key !== "api_key") upstream.searchParams.set(key, value);
    });

    const cacheKey = new Request(upstream.toString(), { method: "GET" });
    const cached = await (caches as unknown as { default: Cache }).default.match(cacheKey);
    if (cached) {
      const response = new Response(cached.body, cached);
      Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
      return response;
    }

    const upstreamResponse = await fetch(upstream);
    const response = new Response(upstreamResponse.body, upstreamResponse);
    Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
    if (upstreamResponse.ok) {
      response.headers.set("Cache-Control", "public, max-age=300");
      await (caches as unknown as { default: Cache }).default.put(cacheKey, response.clone());
    }
    return response;
  },
};
