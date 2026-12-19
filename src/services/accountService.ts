import { ApiError } from "@/lib/fetcher";

/** Client for /api/account/*. Uses the httpOnly session cookie; no tokens in JS. */
async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/account/${path}`, { credentials: "same-origin", ...init, headers: { "content-type": "application/json", ...(init.headers ?? {}) } });
  } catch {
    throw new ApiError("Network error — check your connection.", 0, "NETWORK");
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(body.error ?? "Request failed", res.status, body.code ?? "ERROR");
  return body as T;
}

export interface SyncPayload {
  profile: unknown;
  watchlist: unknown;
  history: unknown;
  searchHistory: unknown;
}

export const accountService = {
  me: () => call<{ username: string }>("me"),
  register: (username: string, password: string, data: SyncPayload) =>
    call<{ username: string }>("register", { method: "POST", body: JSON.stringify({ username, password, data }) }),
  login: (username: string, password: string) =>
    call<{ username: string; data: SyncPayload | null; updatedAt: number }>("login", { method: "POST", body: JSON.stringify({ username, password }) }),
  logout: () => call<{ ok: true }>("logout", { method: "POST" }),
  pull: () => call<{ data: SyncPayload | null; updatedAt: number }>("sync"),
  push: (data: SyncPayload) => call<{ updatedAt: number }>("sync", { method: "PUT", body: JSON.stringify({ data }) }),
};
