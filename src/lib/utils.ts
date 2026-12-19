import type { Kind, Title } from "@/types";

export const hrefFor = (t: { kind: Kind; id: number }) => `/title?kind=${t.kind}&id=${t.id}`;

export const kindLabel = (k: Kind) => (k === "movie" ? "Movie" : k === "tv" ? "Series" : "Anime");

export function formatRuntime(min?: number) {
  if (!min) return undefined;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
}

export function formatDate(ts: number) {
  const d = new Date(ts);
  const today = new Date();
  const diff = Math.floor((+new Date(today.toDateString()) - +new Date(d.toDateString())) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: d.getFullYear() === today.getFullYear() ? undefined : "numeric" });
}

export function genreNames(t: Title, map?: Map<number, string>) {
  return t.genres.map((g) => g.name || map?.get(g.id) || "").filter(Boolean);
}

export const YEARS = Array.from({ length: 40 }, (_, i) => new Date().getFullYear() + 1 - i);

/** Browse URL value for a genre: anime filter by AniList genre name, movies/TV by TMDB id. */
export const genreParam = (kind: string, g: { id: number; name: string }) => (kind === "anime" ? encodeURIComponent(g.name) : String(g.id));
