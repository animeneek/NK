"use client";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { PageHeader } from "./Shell";
import { GenreRow } from "./GenreRow";
import { PosterCard } from "./PosterCard";
import { EmptyState, ErrorState, Skeletons } from "./States";
import { useStore } from "@/lib/store";
import { useQuery } from "@/hooks/useQuery";
import { ApiError } from "@/lib/fetcher";
import { contentService } from "@/services/contentService";
import { tmdbService } from "@/services/tmdb/tmdbService";
import { anilistCatalogService } from "@/services/anilist/anilistService";
import { YEARS } from "@/lib/utils";
import { AdultToggle, TagPicker } from "./AnimeFilters";
import type { Paged, Title } from "@/types";

const ANIME_TYPES = [
  ["", "All formats"],
  ["tv", "TV"],
  ["movie", "Movie"],
  ["ova", "OVA"],
  ["ona", "ONA"],
  ["special", "Special"],
] as const;

const RATINGS = [0, 6, 7, 8, 9];

export function BrowseView() {
  const { mode } = useStore();
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();

  const type = sp.get("type") ?? (mode === "anime" ? "" : "movie");
  // anime genres are AniList names; movie/TV genres are TMDB ids (both kept as strings)
  const picked = useMemo(
    () => (sp.get("genre") ?? "").split(",").map((v) => decodeURIComponent(v.trim())).filter((v) => (mode === "anime" ? /\D/.test(v) : Number(v) > 0)),
    [sp, mode],
  );
  const genre = picked.length ? picked.join(",") : undefined;
  const tagNames = useMemo(() => (sp.get("tag") ?? "").split(",").map((v) => v.trim()).filter(Boolean), [sp]);
  const tag = tagNames.length ? tagNames.join(",") : undefined;
  const showAdult = sp.get("adult") === "1";
  const year = Number(sp.get("year")) || undefined;
  const rating = Number(sp.get("rating")) || 0;
  const sort = sp.get("sort") ?? "popularity";

  // A "tv"/"movie" type from the other mode is meaningless — normalise.
  const effType = mode === "anime" ? (ANIME_TYPES.some((t) => t[0] === type) ? type : "") : type === "tv" ? "tv" : "movie";

  const setParam = useCallback(
    (patch: Record<string, string | undefined>) => {
      const n = new URLSearchParams(sp.toString());
      Object.entries(patch).forEach(([k, v]) => (v ? n.set(k, v) : n.delete(k)));
      router.replace(`${path}?${n.toString()}`, { scroll: false });
    },
    [sp, router, path],
  );

  // Drop filters that belong to the other mode when the mode flips.
  const lastMode = useRef(mode);
  useEffect(() => {
    if (lastMode.current !== mode) {
      lastMode.current = mode;
      router.replace(path, { scroll: false });
    }
  }, [mode, router, path]);

  const genres = useQuery(`browse-genres-${mode}-${effType}`, () =>
    contentService.genres(mode, effType === "tv" ? "tv" : "movie"),
  );

  const filterKey = [mode, effType, genre, tag, showAdult, year, rating, sort].join("|");
  const [items, setItems] = useState<Title[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError>();
  const [nonce, setNonce] = useState(0);
  const seenKey = useRef("");

  useEffect(() => {
    // new filter set → restart at page 1
    if (seenKey.current !== filterKey) {
      seenKey.current = filterKey;
      if (page !== 1) {
        setPage(1);
        return;
      }
      setItems([]);
    }
    let alive = true;
    setLoading(true);
    setError(undefined);
    const run = async (): Promise<Paged<Title>> => {
      if (mode === "anime") {
        return anilistCatalogService.list({ genre, tag, adult: showAdult, year, minScore: rating || undefined, type: effType || undefined, sort, page, limit: 24 });
      }
      const k = effType === "tv" ? "tv" : "movie";
      const sortMap: Record<string, string> = {
        popularity: "popularity.desc",
        rating: "vote_average.desc",
        newest: k === "movie" ? "primary_release_date.desc" : "first_air_date.desc",
        title: k === "movie" ? "original_title.asc" : "name.asc",
      };
      return tmdbService.discover(k, { genre, year, minRating: rating || undefined, sort: sortMap[sort] ?? sortMap.popularity, page, includeAdult: showAdult });
    };
    run()
      .then((r) => {
        if (!alive) return;
        setTotalPages(r.totalPages);
        setItems((prev) => {
          const base = page === 1 ? [] : prev;
          const seen = new Set(base.map((t) => t.key));
          return [...base, ...r.items.filter((t) => !seen.has(t.key))];
        });
      })
      .catch((e) => alive && setError(e instanceof ApiError ? e : new ApiError(String(e))))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterKey, page, nonce]);

  // infinite scroll
  const sentinel = useRef<HTMLDivElement>(null);
  const canMore = page < totalPages && !loading && !error;
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !canMore) return;
    const io = new IntersectionObserver((e) => e[0].isIntersecting && setPage((p) => p + 1), { rootMargin: "600px" });
    io.observe(el);
    return () => io.disconnect();
  }, [canMore, items.length]);

  const genreKey = (g: { id: number; name: string }) => (mode === "anime" ? g.name : String(g.id));
  const visibleGenres = genres.data ?? [];
  const activeGenre = useMemo(() => genres.data?.filter((g) => picked.includes(mode === "anime" ? g.name : String(g.id))).map((g) => g.name).join(" + "), [genres.data, picked, mode]);

  return (
    <>
      <PageHeader title={mode === "anime" ? "Explore Anime" : "Browse"} sub={mode === "anime" ? "Every world has a hero" : "Movies & series, your way"} />

      <section aria-label="Filters" className="section">
        <div className="filters">
          {mode === "movies" ? (
            <div role="group" aria-label="Type" style={{ display: "flex", gap: 8 }}>
              <button className="pill" aria-pressed={effType === "movie"} onClick={() => setParam({ type: "movie", genre: undefined })}>
                Movies
              </button>
              <button className="pill" aria-pressed={effType === "tv"} onClick={() => setParam({ type: "tv", genre: undefined })}>
                Series
              </button>
            </div>
          ) : (
            <select className="select" aria-label="Anime format" value={effType} onChange={(e) => setParam({ type: e.target.value || undefined })}>
              {ANIME_TYPES.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          )}
          <select className="select" aria-label="Year" value={year ?? ""} onChange={(e) => setParam({ year: e.target.value || undefined })}>
            <option value="">Any year</option>
            {YEARS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <select className="select" aria-label="Minimum rating" value={rating} onChange={(e) => setParam({ rating: e.target.value === "0" ? undefined : e.target.value })}>
            {RATINGS.map((r) => (
              <option key={r} value={r}>
                {r ? `${r}+ rating` : "Any rating"}
              </option>
            ))}
          </select>
          <select className="select" aria-label="Sort by" value={sort} onChange={(e) => setParam({ sort: e.target.value })}>
            <option value="popularity">Most popular</option>
            <option value="rating">Highest rated</option>
            <option value="newest">Newest</option>
            <option value="title">Title A–Z</option>
          </select>
          {(genre || tag || showAdult || year || rating > 0 || sort !== "popularity") && (
            <button className="btn btn-outline btn-sm" onClick={() => router.replace(`${path}?type=${effType}`, { scroll: false })}>
              Reset filters
            </button>
          )}
        </div>
        <GenreRow label="Genres">
          <button className="pill" aria-pressed={!genre} onClick={() => setParam({ genre: undefined })}>
            All genres
          </button>
          {visibleGenres.map((g) => {
            const key = genreKey(g);
            const on = picked.includes(key);
            return (
              <button key={g.id} className="pill" aria-pressed={on} onClick={() => { const next = on ? picked.filter((x) => x !== key) : [...picked, key]; setParam({ genre: next.join(",") || undefined, ...(mode === "anime" && key === "Hentai" && !on ? { adult: "1" } : {}) }); }}>
                {g.name}
              </button>
            );
          })}
          {genres.loading && Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton" style={{ width: 90, height: 38, borderRadius: 999, flex: "none" }} aria-hidden />)}
        </GenreRow>
        {(mode === "anime" || mode === "movies") && (
          <div className="filters" style={{ alignItems: "flex-start", marginTop: 12 }}>
            {mode === "anime" && <TagPicker value={tagNames} onChange={(v) => setParam({ tag: v.join(",") || undefined })} adult={showAdult} />}
            <AdultToggle checked={showAdult} onChange={(v) => setParam({ adult: v ? "1" : undefined, ...(mode === "anime" && !v ? { genre: picked.filter((g) => g !== "Hentai").join(",") || undefined } : {}) })} />
          </div>
        )}
        {picked.length > 1 && <p className="card-sub" style={{ margin: "0 4px" }}>Showing titles that match {mode === "anime" ? "any of" : "all"} {picked.length} selected genres.</p>}
      </section>

      <section aria-live="polite" className="section" aria-label="Results">
        {error && items.length === 0 ? (
          <ErrorState error={error} onRetry={() => setNonce((n) => n + 1)} />
        ) : loading && items.length === 0 ? (
          <Skeletons count={18} />
        ) : items.length === 0 ? (
          <EmptyState title="Nothing found" text={`No titles match these filters${activeGenre ? ` in ${activeGenre}` : ""}. Try loosening them.`} />
        ) : (
          <>
            <div className="grid">
              {items.map((t) => (
                <PosterCard key={t.key} title={t} />
              ))}
            </div>
            <div ref={sentinel} style={{ height: 1 }} />
            <div style={{ display: "grid", placeItems: "center", padding: 24 }}>
              {loading ? (
                <Loader2 className="animate-spin" aria-label="Loading more" />
              ) : error ? (
                <button className="btn btn-accent" onClick={() => setNonce((n) => n + 1)}>
                  Couldn’t load more — retry
                </button>
              ) : page < totalPages ? (
                <button className="btn btn-outline" onClick={() => setPage((p) => p + 1)}>
                  Load more
                </button>
              ) : (
                <span className="card-sub">You’ve reached the end.</span>
              )}
            </div>
          </>
        )}
      </section>
    </>
  );
}
