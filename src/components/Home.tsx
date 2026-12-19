"use client";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Calendar, Play, Star } from "lucide-react";
import { useState } from "react";
import { TopBar } from "./TopBar";
import { HeroHeadline } from "./HeroHeadline";
import { GenreRow } from "./GenreRow";
import { Shelf } from "./Shelf";
import { SmartImage } from "./SmartImage";
import { PosterCard } from "./PosterCard";
import { useStore } from "@/lib/store";
import { useQuery } from "@/hooks/useQuery";
import { contentService } from "@/services/contentService";
import { MODES } from "@/config/modes";
import { genreParam, hrefFor, kindLabel } from "@/lib/utils";
import type { Mode } from "@/types";

function HeroArt({ mode }: { mode: Mode }) {
  const cfg = MODES[mode];
  // 0 = primary (GitHub), 1 = bundled fallback, 2 = nothing
  const [stage, setStage] = useState<Record<string, number>>({});
  const n = stage[mode] ?? 0;
  const src = n === 0 ? cfg.character : n === 1 ? cfg.characterFallback : null;
  return (
    <AnimatePresence mode="wait">
      {src && (
        <motion.img
          key={mode + n}
          src={src}
          alt=""
          className="hero-art"
          initial={{ opacity: 0, y: 50, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20 }}
          transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
          onError={() => setStage((m) => ({ ...m, [mode]: n + 1 }))}
          draggable={false}
        />
      )}
    </AnimatePresence>
  );
}

function Featured({ mode, genres }: { mode: Mode; genres: { id: number; name: string }[] }) {
  const q = useQuery(`featured-${mode}`, () => contentService.featured(mode));
  const t = q.data?.items[0];
  const { inWatchlist, toggleWatchlist } = useStore();
  const cfg = MODES[mode];

  return (
    <section className="featured" aria-label={cfg.featuredLabel}>
      <div style={{ minWidth: 0, position: "relative", zIndex: 1 }}>
        <div className="featured-kicker">{cfg.featuredLabel}</div>
        {t ? (
          <>
            <h2 className="featured-title display">{t.title}</h2>
            <p className="featured-desc">{t.overview || "Explore this title on NK."}</p>
            <div className="meta-row">
              <span style={{ display: "inline-flex", gap: 5, alignItems: "center" }}>
                <Star size={14} fill="currentColor" aria-hidden /> {t.rating.toFixed(1)}
              </span>
              {t.year && (
                <span style={{ display: "inline-flex", gap: 5, alignItems: "center" }}>
                  <Calendar size={14} aria-hidden /> {t.year}
                </span>
              )}
              <span>{kindLabel(t.kind)}</span>
              {t.genres
                .map((g) => g.name || genres.find((x) => x.id === g.id)?.name)
                .filter(Boolean)
                .slice(0, 3)
                .map((n) => (
                  <span key={n} className="chip">
                    {n}
                  </span>
                ))}
            </div>
            <div className="featured-actions">
              <Link href={hrefFor(t)} className="btn btn-accent">
                <Play size={15} fill="currentColor" aria-hidden /> Explore
              </Link>
              <button type="button" className="btn btn-ghost btn-sm" aria-pressed={inWatchlist(t.key)} onClick={() => toggleWatchlist(t)}>
                {inWatchlist(t.key) ? "In My List" : "+ My List"}
              </button>
              {genres.slice(0, 3).map((g) => (
                <Link key={g.id} href={`/browse?genre=${genreParam(mode, g)}`} className="chip">
                  {g.name}
                </Link>
              ))}
            </div>
          </>
        ) : q.error ? (
          <>
            <h2 className="featured-title display">{q.error.code === "NOT_CONFIGURED" ? "Connect TMDB" : "Unavailable"}</h2>
            <p className="featured-desc">
              {q.error.code === "NOT_CONFIGURED" ? "Add your TMDB key in .env.local to load movies and series." : q.error.message}
            </p>
            <div className="featured-actions">
              <button className="btn btn-accent" onClick={q.reload}>
                Retry
              </button>
            </div>
          </>
        ) : (
          <div aria-hidden>
            <div className="skeleton" style={{ height: 48, width: "60%", margin: "10px 0", opacity: 0.25 }} />
            <div className="skeleton" style={{ height: 14, width: "85%", opacity: 0.2 }} />
          </div>
        )}
      </div>
      {t && (
        <Link href={hrefFor(t)} className="featured-art" tabIndex={-1} aria-hidden>
          <SmartImage src={t.poster} alt="" label={t.title} />
        </Link>
      )}
    </section>
  );
}

export function Home() {
  const { mode, history } = useStore();
  const cfg = MODES[mode];
  const genres = useQuery(`genres-${mode}`, () => contentService.genres(mode));
  const g = genres.data ?? [];

  const trending = useQuery(`trend-${mode}`, () => contentService.trending(mode));
  const trendingSeries = useQuery(mode === "movies" ? "trend-tv" : null, () => contentService.trendingSeries());
  const popular = useQuery(`popular-${mode}`, () => contentService.popular(mode));
  const topRated = useQuery(`top-${mode}`, () => contentService.topRated(mode));
  const upcoming = useQuery(`upcoming-${mode}`, () => contentService.upcoming(mode));
  const airing = useQuery(`airing-${mode}`, () => contentService.nowPlaying(mode));
  const recent = history.filter((h) => (mode === "anime" ? h.title.kind === "anime" : h.title.kind !== "anime")).slice(0, 12);

  return (
    <>
      <div className="hero-grid">
        <TopBar variant="carve" />

        <div className="hero-char">
          <HeroArt mode={mode} />
        </div>

        <div className="hero-text">
          <AnimatePresence mode="wait">
            <motion.div
              key={mode}
              className="hero-text-inner"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
            >
              <HeroHeadline lines={cfg.heroLines} />
            </motion.div>
          </AnimatePresence>
          <div className="hero-foot">
            <p className="hero-sub">{cfg.heroSub}</p>
            <div className="hero-cta">
              <Link href="/browse" className="btn btn-light">
                Explore {cfg.short}
              </Link>
              <Link href="/my-list" className="btn btn-ghost">
                My List
              </Link>
            </div>
          </div>
        </div>

        <div className="hero-fillet" aria-hidden />
        <Featured mode={mode} genres={g} />
      </div>

      <section className="section" aria-label="Genres">
        <div className="section-head">
          <h2 className="section-title display">Jump into a genre</h2>
          <Link href="/browse" className="link-more">
            Browse all <ArrowUpRight size={14} aria-hidden />
          </Link>
        </div>
        <GenreRow label="Genres">
          {g.length === 0 && !genres.error && Array.from({ length: 8 }, (_, i) => <div key={i} className="skeleton" style={{ width: 96, height: 38, borderRadius: 999, flex: "none" }} aria-hidden />)}
          {g.slice(0, 24).map((x) => (
            <Link key={x.id} href={`/browse?genre=${genreParam(mode, x)}`} className="pill">
              {x.name}
            </Link>
          ))}
          {genres.error && <span className="card-sub">Genres unavailable right now.</span>}
        </GenreRow>
      </section>

      <Shelf title={mode === "anime" ? "Trending Anime" : "Trending Movies"} query={trending} href="/browse?sort=popularity" />
      {mode === "movies" && <Shelf title="Trending Series" query={trendingSeries} href="/browse?type=tv" />}
      <Shelf title={cfg.popularLabel} query={popular} href="/browse?sort=popularity" />
      <Shelf title={mode === "anime" ? "Airing This Season" : "Currently Airing Series"} query={airing} href="/browse?type=tv" />
      <Shelf title={cfg.recommendedLabel} query={topRated} href="/browse?sort=rating" />
      <Shelf title={cfg.upcomingLabel} query={upcoming} href="/browse?sort=newest" />

      <section className="section" aria-label="Continue exploring">
        <div className="section-head">
          <h2 className="section-title display">Continue exploring</h2>
          <Link href="/history" className="link-more">
            History <ArrowUpRight size={14} aria-hidden />
          </Link>
        </div>
        {recent.length ? (
          <div className="shelf">
            {recent.map((h) => (
              <PosterCard key={h.title.key + h.at} title={h.title} showType />
            ))}
          </div>
        ) : (
          <p className="card-sub" style={{ margin: "0 6px 20px" }}>
            Titles you open will show up here so you can pick up where you left off.
          </p>
        )}
      </section>
    </>
  );
}
