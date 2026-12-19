/**
 * Shared client fetch layer: TTL cache, in-flight request de-duplication and
 * retry with backoff. All services go through getJSON — UI never calls fetch.
 */
export class ApiError extends Error {
  status: number;
  code: string;
  constructor(message: string, status = 500, code = "API_ERROR") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const cache = new Map<string, { at: number; value: unknown }>();
const inflight = new Map<string, Promise<unknown>>();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface Opts {
  ttl?: number; // ms
  retries?: number;
  init?: RequestInit;
}

export async function getJSON<T>(url: string, { ttl = 5 * 60_000, retries = 2, init }: Opts = {}): Promise<T> {
  const key = (init?.method ?? "GET") + " " + url + (init?.body ? String(init.body) : "");
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.value as T;
  const pending = inflight.get(key);
  if (pending) return pending as Promise<T>;

  const run = (async () => {
    let attempt = 0;
    for (;;) {
      try {
        const res = await fetch(url, init);
        if (res.ok) {
          const json = (await res.json()) as T;
          cache.set(key, { at: Date.now(), value: json });
          return json;
        }
        let code = "HTTP_" + res.status;
        let message = res.statusText || "Request failed";
        try {
          const body = await res.json();
          code = body.code ?? code;
          message = body.error ?? message;
        } catch {
          /* non-JSON error body */
        }
        const retryable = res.status === 429 || res.status >= 500;
        if (retryable && code !== "NOT_CONFIGURED" && attempt < retries) {
          attempt++;
          await sleep(350 * 2 ** (attempt - 1));
          continue;
        }
        throw new ApiError(message, res.status, code);
      } catch (e) {
        if (e instanceof ApiError) throw e;
        if (attempt < retries) {
          attempt++;
          await sleep(350 * 2 ** (attempt - 1));
          continue;
        }
        throw new ApiError("Network error — check your connection.", 0, "NETWORK");
      }
    }
  })();

  inflight.set(key, run);
  try {
    return await run;
  } finally {
    inflight.delete(key);
  }
}

export function clearFetchCache() {
  cache.clear();
}

export function qs(params: Record<string, string | number | boolean | undefined | null>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") p.set(k, String(v));
  }
  const s = p.toString();
  return s ? "?" + s : "";
}
