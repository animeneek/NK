import type { Title, WatchlistEntry } from "@/types";

export const snapshot = (t: Title): WatchlistEntry["title"] => ({
  key: t.key,
  id: t.id,
  kind: t.kind,
  title: t.title,
  poster: t.poster,
  year: t.year,
  rating: t.rating,
});

/** Pure list operations. Persistence lives in the store so it can later be swapped for a DB. */
export const watchlistService = {
  has: (list: WatchlistEntry[], key: string) => list.some((e) => e.title.key === key),
  add: (list: WatchlistEntry[], t: Title): WatchlistEntry[] =>
    watchlistService.has(list, t.key) ? list : [{ title: snapshot(t), addedAt: Date.now() }, ...list],
  remove: (list: WatchlistEntry[], key: string) => list.filter((e) => e.title.key !== key),
};
