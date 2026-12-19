"use client";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Loader2, Search } from "lucide-react";
import { PageHeader } from "./Shell";
import { GenreRow } from "./GenreRow";
import { PosterCard } from "./PosterCard";
import { EmptyState, ErrorState, Skeletons } from "./States";
import { useStore } from "@/lib/store";
import { ApiError } from "@/lib/fetcher";
import { searchService } from "@/services/searchService";
import { tmdbService } from "@/services/tmdb/tmdbService";
import { anilistCatalogService } from "@/services/anilist/anilistService";
import { useQuery } from "@/hooks/useQuery";
import { YEARS } from "@/lib/utils";
import { AdultToggle, TagPicker } from "./AnimeFilters";
import type { Title } from "@/types";

export function SearchView() {
  const q = (useSearchParams().get("q") ?? "").trim();
  const { mode } = useStore();
  const [items, setItems] = useState<Title[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState<number | undefined>();
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError>();
  const [nonce, setNonce] = useState(0);
  const [type, setType] = useState("all");
  const [sort, setSort] = useState("relevance");
  // filters: anime are applied by AniList (server side); movies/series are applied to TMDB results
  const [genre, setGenre] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [year, setYear] = useState("");
  const [rating, setRating] = useState(0);
  const [adult, setAdult] = useState(false);
  const [format, setFormat] = useState("");
  const genreList = useQuery(`search-genres-${mode}`, async () => {
    if (mode === "anime") return anilistCatalogService.genres();
    const [m, t] = await Promise.all([tmdbService.genres("movie"), tmdbService.genres("tv")]);
    return [...new Map([...m, ...t].map((g) => [g.id, g])).values()].sort((a, b) => a.name.localeCompare(b.name));
  });
  const animeFilters = useMemo(
    () => (mode === "anime" ? { genre: genre.join(",") || undefined, tag: tags.join(",") || undefined, adult, year: Number(year) || undefined, minScore: rating || undefined, type: format || undefined } : { adult }),
    [mode, genre, tags, adult, year, rating, format],
  );
  const animeKey = JSON.stringify(animeFilters);
  const activeFilters = genre.length + tags.length + (year ? 1 : 0) + (rating ? 1 : 0) + (adult ? 1 : 0) + (format ? 1 : 0);

  // new query / mode → reset
  useEffect(() => {
    setItems([]);
    setPage(1);
    setTotal(undefined);
    setType("all");
  }, [q, mode]);
  useEffect(() => {
    setGenre([]); setTags([]); setYear(""); setRating(0); setAdult(false); setFormat("");
  }, [mode]);
  // anime filters change the server query → restart from page 1
  useEffect(() => {
    setItems([]);
    setPage(1);
  }, [animeKey]);

  useEffect(() => {
    if (!q) return;
    let alive = true;
    setLoading(true);
    setError(undefined);
    searchService
      .search(mode, q, page, animeFilters)
      .then((r) => {
        if (!alive) return;
        setTotal(r.total);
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
  }, [q, mode, page, nonce, animeKey]);

  const types = useMemo(() => {
    const set = new Map<string, string>();
    items.forEach((t) => set.set(t.kind === "anime" ? (t.format ?? "Anime") : t.kind === "tv" ? "Series" : "Movie", ""));
    return [...set.keys()];
  }, [items]);

  const shown = useMemo(() => {
    let r = items;
    if (mode === "movies") {
      r = r.filter(
        (t) =>
          (!genre.length ||
          genre.every((id) =>
            t.genres.some((g) => String(g.id) === id)
          )) &&
          (!year || t.year === Number(year)) &&
          (!rating || t.rating >= rating),
      );
    }
    r = r.filter((t) => type === "all" || (t.kind === "anime" ? (t.format ?? "Anime") : t.kind === "tv" ? "Series" : "Movie") === type);
    if (sort === "rating") r = [...r].sort((a, b) => b.rating - a.rating);
    if (sort === "year") r = [...r].sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
    if (sort === "title") r = [...r].sort((a, b) => a.title.localeCompare(b.title));
    return r;
  }, [items, type, sort, mode, genre, year, rating]);

  // movie filters are client-side: keep pulling pages (up to 8) until something matches
  useEffect(() => {
    if (mode === "movies" && activeFilters > 0 && shown.length < 12 && page < totalPages && page < 8 && !loading && !error && items.length > 0) setPage((p) => p + 1);
  }, [mode, activeFilters, shown.length, page, totalPages, loading, error, items.length]);

  return (
    <>
      <PageHeader title="Search" sub={q ? `Results for “${q}”` : mode === "anime" ? "Find any anime" : "Find any movie or series"} />
      <section className="section" aria-label="Search results">
        {!q ? (
          <EmptyState icon={<Search size={44} />} title="What are you looking for?" text="Use the search bar above to find titles in the current mode." />
        ) : (
          <>
            <div className="filters" aria-label="Result filters">
              <strong style={{ marginRight: 6 }} role="status">
                {loading && items.length === 0 ? "Searching…" : `${total ?? items.length} result${(total ?? items.length) === 1 ? "" : "s"}`}
              </strong>
              <button className="pill" aria-pressed={type === "all"} onClick={() => setType("all")}>
                All
              </button>
              {types.map((t) => (
                <button key={t} className="pill" aria-pressed={type === t} onClick={() => setType(t)}>
                  {t}
                </button>
              ))}
              <select className="select" aria-label="Sort results" value={sort} onChange={(e) => setSort(e.target.value)} style={{ marginLeft: "auto" }}>
                <option value="relevance">Relevance</option>
                <option value="rating">Rating</option>
                <option value="year">Newest</option>
                <option value="title">Title A–Z</option>
              </select>
            </div>
            {genreList.data && <GenreRow label="Genres">
              <button className="pill" aria-pressed={genre.length === 0} onClick={() => setGenre([])}>All genres</button>
              {genreList.data.map((g) => {
                const value = mode === "anime" ? g.name : String(g.id);
                const selected = genre.includes(value);
                return <button key={`${g.id}-${g.name}`} className="pill" aria-pressed={selected} onClick={() => {
                  const next = selected ? genre.filter((x) => x !== value) : [...genre, value];
                  setGenre(next);
                  if (mode === "anime" && value === "Hentai" && !selected) setAdult(true);
                }}>{g.name}</button>;
              })}
            </GenreRow>}
            <div className="filters" aria-label="Refine results" style={{ alignItems: "flex-start" }}>

              <select className="select" aria-label="Year" value={year} onChange={(e) => setYear(e.target.value)}>
                <option value="">Any year</option>
                {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
              <select className="select" aria-label="Minimum rating" value={rating} onChange={(e) => setRating(Number(e.target.value))}>
                {[0, 6, 7, 8, 9].map((r) => <option key={r} value={r}>{r ? `${r}+ rating` : "Any rating"}</option>)}
              </select>
              {mode === "anime" && (
                <>
                  <select className="select" aria-label="Format" value={format} onChange={(e) => setFormat(e.target.value)}>
                    {[["", "All formats"], ["tv", "TV"], ["movie", "Movie"], ["ova", "OVA"], ["ona", "ONA"], ["special", "Special"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                  <TagPicker value={tags} onChange={setTags} adult={adult} />
                </>
              )}
              <AdultToggle checked={adult} onChange={(v) => { setAdult(v); if (!v && mode === "anime") { setGenre((g) => g.filter((x) => x !== "Hentai")); setTags((g) => g.filter((x) => x !== "Incest" && x !== "Rape")); } }} />
              {activeFilters > 0 && (
                <button className="btn btn-outline btn-sm" onClick={() => { setGenre([]); setTags([]); setYear(""); setRating(0); setAdult(false); setFormat(""); }}>
                  Reset filters
                </button>
              )}
            </div>
            {error && items.length === 0 ? (
              <ErrorState error={error} onRetry={() => setNonce((n) => n + 1)} />
            ) : loading && items.length === 0 ? (
              <Skeletons count={12} />
            ) : shown.length === 0 ? (
              <EmptyState title="No results" text={`Nothing matched “${q}”. Check the spelling or switch mode with the three-line button.`} />
            ) : (
              <>
                <div className="grid">
                  {shown.map((t) => (
                    <PosterCard key={t.key} title={t} showType={mode === "movies"} />
                  ))}
                </div>
                <div style={{ display: "grid", placeItems: "center", padding: 24 }}>
                  {loading ? (
                    <Loader2 className="animate-spin" aria-label="Loading more" />
                  ) : page < totalPages ? (
                    <button className="btn btn-outline" onClick={() => setPage((p) => p + 1)}>
                      Load more
                    </button>
                  ) : null}
                </div>
              </>
            )}
          </>
        )}
      </section>
    </>
  );
}
