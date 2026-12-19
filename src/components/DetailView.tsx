"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Heart, Play, PlayCircle, Star, Clapperboard } from "lucide-react";
import { SmartImage } from "./SmartImage";
import { Shelf } from "./Shelf";
import { ErrorState } from "./States";
import { useStore } from "@/lib/store";
import { useQuery, type QueryState } from "@/hooks/useQuery";
import { contentService } from "@/services/contentService";
import { tmdbService } from "@/services/tmdb/tmdbService";
import { formatRuntime, genreParam, kindLabel } from "@/lib/utils";
import { useAnimeEpisodes } from "@/hooks/useAnimeEpisodes";
import type { Episode, Kind, Paged, Person, Title, TitleDetail } from "@/types";

const staticQuery = (items: Title[]): QueryState<Paged<Title>> => ({
  data: { items, page: 1, totalPages: 1 },
  error: undefined,
  loading: false,
  reload: () => undefined,
});

function People({ title, people }: { title: string; people: Person[] }) {
  if (!people.length) return null;
  return (
    <section className="section" aria-label={title}>
      <div className="section-head">
        <h2 className="section-title display">{title}</h2>
      </div>
      <ul className="people" style={{ listStyle: "none", margin: 0 }}>
        {people.map((p) => (
          <li key={`${p.id}-${p.role}`} className="person">
            <div className="person-img">
              <SmartImage src={p.image} alt={p.name} label={p.name[0]} />
            </div>
            <b>{p.name}</b>
            {p.role && <small>{p.role}</small>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Trailer({ d }: { d: TitleDetail }) {
  const [play, setPlay] = useState(false);
  if (!d.trailerUrl) {
    return null;
  }
  return (
    <section className="section" id="trailer" aria-label="Trailer">
      <div className="section-head">
        <h2 className="section-title display">Trailer</h2>
      </div>
      <div className="trailer">
        {play ? (
          <iframe src={`${d.trailerUrl}?autoplay=1&rel=0`} title={`${d.title} trailer`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
        ) : (
          <button type="button" onClick={() => setPlay(true)} aria-label={`Play ${d.title} trailer`} style={{ color: "#fff" }}>
            <SmartImage src={d.backdrop ?? d.poster} alt="" />
            <span style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", background: "rgba(0,0,0,.35)" }}>
              <PlayCircle size={72} aria-hidden />
            </span>
          </button>
        )}
      </div>
    </section>
  );
}

function SeriesEpisodes({ d }: { d: TitleDetail }) {
  const first = d.seasonList[0]?.number ?? 1;
  const [season, setSeason] = useState(first);
  useEffect(() => setSeason(first), [first]);
  const q = useQuery(`season-${d.id}-${season}`, () => tmdbService.season(d.id, season));
  if (!d.seasonList.length) return null;
  return (
    <section className="section" aria-label="Episodes">
      <div className="section-head">
        <h2 className="section-title display">Episodes</h2>
        <select className="select" aria-label="Season" value={season} onChange={(e) => setSeason(Number(e.target.value))}>
          {d.seasonList.map((s) => (
            <option key={s.number} value={s.number}>
              {s.name} ({s.episodeCount})
            </option>
          ))}
        </select>
      </div>
      <EpisodeList q={q} href={(e) => `/watch?kind=tv&id=${d.id}&s=${season}&e=${e.number}`} />
    </section>
  );
}

function EpisodeList({ q, href }: { q: QueryState<Episode[]>; href: (e: Episode) => string }) {
  if (q.error) return <ErrorState error={q.error} onRetry={q.reload} />;
  if (q.loading || !q.data) return <div className="skeleton" style={{ height: 220 }} aria-hidden />;
  if (!q.data.length) return <p className="card-sub">No episode information yet.</p>;
  return (
    <div className="episode-list">
      {q.data.map((e) => (
        e.upcoming ? (
          <div key={e.number} className="episode upcoming" aria-disabled="true">
            <span className="n">{e.number}</span>
            <span style={{ minWidth: 0, flex: 1 }}>
              <b style={{ display: "block" }}>Upcoming</b>
              <small className="card-sub" style={{ margin: 0 }}>{e.airDate ? new Date(e.airDate).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "Not yet aired"}</small>
            </span>
          </div>
        ) : (
        <Link key={e.number} href={href(e)} className="episode">
          <span className="n">{e.number}</span>
          <span style={{ minWidth: 0, flex: 1 }}>
            <b style={{ display: "block" }}>{e.title || `Episode ${e.number}`}</b>
            <small className="card-sub" style={{ margin: 0 }}>
              {[e.airDate?.slice(0, 10), e.runtime ? `${e.runtime}m` : ""].filter(Boolean).join(" · ")}
            </small>
          </span>
          <Play size={16} aria-hidden />
        </Link>
        )
      ))}
    </div>
  );
}

function AnimeEpisodes({ d }: { d: TitleDetail }) {
  const { episodes, loading } = useAnimeEpisodes(d.id, d.episodes);
  const list: QueryState<Episode[]> = { data: episodes, loading, error: undefined, reload: () => {} } as QueryState<Episode[]>;
  return (
    <section className="section" aria-label="Episodes">
      <div className="section-head">
        <h2 className="section-title display">Episodes</h2>
      </div>
      <EpisodeList q={list} href={(e) => `/watch?kind=anime&id=${d.id}&e=${e.number}`} />
    </section>
  );
}

export function DetailView({ kind, id }: { kind: Kind; id: number }) {
  const { setMode, record, inWatchlist, toggleWatchlist } = useStore();
  const q = useQuery(`detail-${kind}-${id}`, () => contentService.details(kind, id));
  const d = q.data;

  useEffect(() => setMode(kind === "anime" ? "anime" : "movies"), [kind, setMode]);
  useEffect(() => {
    if (d) record(d, "viewed");
  }, [d, record]);

  if (q.error) return <ErrorState error={q.error} onRetry={q.reload} />;
  if (!d) {
    return (
      <div aria-busy="true" role="status" aria-label="Loading details">
        <div className="skeleton" style={{ height: 460, borderRadius: "var(--r-xl)" }} />
        <div className="skeleton" style={{ height: 120, marginTop: 14 }} />
      </div>
    );
  }

  const saved = inWatchlist(d.key);
  const alt = d.kind === "anime" && d.japaneseTitle && d.japaneseTitle !== d.title ? d.japaneseTitle : undefined;
  const facts: [string, string | undefined][] =
    d.kind === "movie"
      ? [
          ["Release", d.releaseDate],
          ["Runtime", formatRuntime(d.runtime)],
          ["Status", d.status],
          ["Production", d.production.slice(0, 2).join(", ") || undefined],
        ]
      : d.kind === "tv"
        ? [
            ["First aired", d.releaseDate],
            ["Seasons", d.seasons ? String(d.seasons) : undefined],
            ["Episodes", d.episodes ? String(d.episodes) : undefined],
            ["Status", d.status],
          ]
        : [
            ["Format", d.format],
            ["Episodes", d.episodes ? String(d.episodes) : undefined],
            ["Duration", d.duration?.replace(" per ep", "")],
            ["Season", d.season],
            ["Studio", d.studios?.join(", ")],
            ["Status", d.status],
            ["English title", d.englishTitle && d.englishTitle !== d.title ? d.englishTitle : undefined],
          ];

  return (
    <>
      <motion.section className="detail-hero" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }} aria-label={d.title}>
        {(d.backdrop ?? d.poster) && <SmartImage src={d.backdrop ?? d.poster} alt="" className="detail-backdrop" eager />}
        <div className="detail-body">
          <div className="detail-poster">
            <SmartImage src={d.poster} alt={`${d.title} poster`} label={d.title} eager />
          </div>
          <div>
            <h1 className="detail-title display">{d.title}</h1>
            {alt && <p className="detail-alt">{alt}</p>}
            {d.tagline && <p className="tagline">{d.tagline}</p>}
            <div className="meta-row">
              {d.rating > 0 && (
                <span style={{ display: "inline-flex", gap: 5, alignItems: "center" }}>
                  <Star size={15} fill="currentColor" aria-hidden /> {d.rating.toFixed(1)}
                  {d.votes ? <small style={{ opacity: 0.7 }}>({d.votes.toLocaleString()})</small> : null}
                </span>
              )}
              {d.year && <span>{d.year}</span>}
              <span>{kindLabel(d.kind)}</span>
              {d.runtime ? <span>{formatRuntime(d.runtime)}</span> : null}
              {d.genres.map((g) => (
                <Link key={`${g.id}-${g.name}`} href={`/browse?type=${d.kind === "tv" ? "tv" : d.kind === "movie" ? "movie" : ""}&genre=${genreParam(d.kind, g)}`} className="chip">
                  {g.name}
                </Link>
              ))}
            </div>
            <p className="overview">{d.overview || "No synopsis available yet."}</p>
            <div className="featured-actions">
              <Link href={`/watch?kind=${d.kind}&id=${d.id}${d.kind === "tv" ? "&s=1&e=1" : d.kind === "anime" ? "&e=1" : ""}`} className="btn btn-light">
                <Play size={15} fill="currentColor" aria-hidden /> Watch
              </Link>
              <button className="btn btn-ghost" aria-pressed={saved} onClick={() => toggleWatchlist(d)}>
                <Heart size={16} fill={saved ? "currentColor" : "none"} aria-hidden /> {saved ? "In My List" : "Add to My List"}
              </button>
              {d.trailerUrl && (
                <a href="#trailer" className="btn btn-ghost">
                  <Clapperboard size={16} aria-hidden /> Trailer
                </a>
              )}
            </div>
          </div>
        </div>
      </motion.section>

      <section className="section" aria-label="Details">
        <dl className="facts">
          {facts
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k} className="fact">
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
        </dl>
      </section>

      {d.kind === "tv" && <SeriesEpisodes d={d} />}
      {d.kind === "anime" && <AnimeEpisodes d={d} />}

      <People title={d.kind === "anime" ? "Characters" : "Cast"} people={d.cast} />
      <People title="Crew" people={d.crew} />
      <Trailer d={d} />

      {d.related.length > 0 && (
        <section className="section" aria-label="Related anime">
          <div className="section-head">
            <h2 className="section-title display">Related</h2>
          </div>
          <div style={{ display: "grid", gap: 10, padding: "0 6px" }}>
            {d.related.map((r) => (
              <div key={r.relation} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <b style={{ minWidth: 110, fontSize: 13 }}>{r.relation}</b>
                {r.items.map((i) => (
                  <Link key={i.id} href={`/title?kind=anime&id=${i.id}`} className="chip chip-light">
                    {i.title}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </section>
      )}

      {d.similar.length > 0 && <Shelf title={`Similar ${d.kind === "tv" ? "Shows" : "Movies"}`} query={staticQuery(d.similar)} />}
      {d.recommendations.length > 0 && <Shelf title="Recommended" query={staticQuery(d.recommendations)} />}
    </>
  );
}
