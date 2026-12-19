"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Eye, Heart, Play, Trash2, Compass } from "lucide-react";
import { PageHeader } from "./Shell";
import { PosterCard } from "./PosterCard";
import { EmptyState } from "./States";
import { SmartImage } from "./SmartImage";
import { useStore } from "@/lib/store";
import { formatDate, hrefFor, kindLabel } from "@/lib/utils";

export function MyListView() {
  const { mode, watchlist } = useStore();
  const [type, setType] = useState("all");
  const [sort, setSort] = useState("added");

  const inMode = watchlist.filter((e) => (mode === "anime" ? e.title.kind === "anime" : e.title.kind !== "anime"));
  const otherCount = watchlist.length - inMode.length;
  const shown = useMemo(() => {
    let r = inMode.filter((e) => type === "all" || e.title.kind === type);
    if (sort === "title") r = [...r].sort((a, b) => a.title.title.localeCompare(b.title.title));
    if (sort === "rating") r = [...r].sort((a, b) => b.title.rating - a.title.rating);
    if (sort === "added") r = [...r].sort((a, b) => b.addedAt - a.addedAt);
    return r;
  }, [inMode, type, sort]);

  return (
    <>
      <PageHeader title="My List" sub={mode === "anime" ? "Your anime watchlist" : "Your movies & series"} />
      <section className="section" aria-label="Saved titles">
        {inMode.length > 0 && (
          <div className="filters">
            {mode === "movies" && (
              <>
                {[
                  ["all", "All"],
                  ["movie", "Movies"],
                  ["tv", "Series"],
                ].map(([v, l]) => (
                  <button key={v} className="pill" aria-pressed={type === v} onClick={() => setType(v)}>
                    {l}
                  </button>
                ))}
              </>
            )}
            <select className="select" aria-label="Sort My List" value={sort} onChange={(e) => setSort(e.target.value)} style={{ marginLeft: "auto" }}>
              <option value="added">Recently added</option>
              <option value="title">Title A–Z</option>
              <option value="rating">Rating</option>
            </select>
          </div>
        )}
        {inMode.length === 0 ? (
          <EmptyState
            icon={<Heart size={44} />}
            title="Your list is empty"
            text={`Tap the heart on any ${mode === "anime" ? "anime" : "movie or series"} to save it here.${otherCount ? ` You have ${otherCount} saved in the other mode — switch with the three-line button.` : ""}`}
            action={
              <Link href="/browse" className="btn btn-accent">
                <Compass size={16} aria-hidden /> Browse titles
              </Link>
            }
          />
        ) : shown.length === 0 ? (
          <EmptyState title="Nothing here" text="No saved titles of this type." />
        ) : (
          <div className="grid">
            {shown.map((e) => (
              <PosterCard key={e.title.key} title={e.title} showType={mode === "movies"} />
            ))}
          </div>
        )}
        {otherCount > 0 && inMode.length > 0 && <p className="card-sub" style={{ margin: "18px 6px" }}>+ {otherCount} more saved in the other mode.</p>}
      </section>
    </>
  );
}

export function HistoryView() {
  const { mode, history, removeHistory, clearHistory, profile, updateProfile } = useStore();
  const rows = history.filter((h) => (mode === "anime" ? h.title.kind === "anime" : h.title.kind !== "anime"));

  return (
    <>
      <PageHeader title="History" sub="Recently viewed & watched">
        {rows.length > 0 && (
          <button className="btn btn-ghost btn-sm" style={{ marginTop: 18 }} onClick={clearHistory}>
            <Trash2 size={14} aria-hidden /> Clear history
          </button>
        )}
      </PageHeader>
      <section className="section" aria-label="History entries">
        {!profile.saveHistory && (
          <div className="state" style={{ marginBottom: 14, padding: 20 }}>
            <p style={{ margin: 0 }}>
              History recording is off.{" "}
              <button className="chip chip-light" onClick={() => updateProfile({ saveHistory: true })}>
                Turn it on
              </button>
            </p>
          </div>
        )}
        {rows.length === 0 ? (
          <EmptyState
            icon={<Eye size={44} />}
            title="Nothing yet"
            text="Open a title and it will appear here, with a resume link for anything you started watching."
            action={
              <Link href="/" className="btn btn-accent">
                Back home
              </Link>
            }
          />
        ) : (
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 10 }}>
            {rows.map((h) => (
              <li key={h.title.key + h.type + h.at} className="episode" style={{ cursor: "default" }}>
                <Link href={hrefFor(h.title)} style={{ width: 54, height: 78, borderRadius: 10, overflow: "hidden", flex: "none", background: "var(--nk-panel)" }} aria-label={`Open ${h.title.title}`}>
                  <SmartImage src={h.title.poster} alt="" label="" />
                </Link>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <Link href={hrefFor(h.title)} style={{ fontWeight: 800, display: "block" }}>
                    {h.title.title}
                  </Link>
                  <small className="card-sub" style={{ margin: 0 }}>
                    {kindLabel(h.title.kind)} · {h.type === "watched" ? "Watched" : h.type === "explored" ? "Explored" : "Viewed"}
                    {h.season ? ` · S${h.season}` : ""}
                    {h.episode ? ` E${h.episode}` : ""} · {formatDate(h.at)}
                  </small>
                </span>
                {h.type === "watched" && (
                  <Link
                    href={`/watch?kind=${h.title.kind}&id=${h.title.id}${h.title.kind === "tv" ? `&s=${h.season ?? 1}&e=${h.episode ?? 1}` : h.title.kind === "anime" ? `&e=${h.episode ?? 1}` : ""}`}
                    className="btn btn-accent btn-sm"
                  >
                    <Play size={13} fill="currentColor" aria-hidden /> Resume
                  </Link>
                )}
                <button className="icon-btn" aria-label={`Remove ${h.title.title} from history`} onClick={() => removeHistory(h.title.key, h.at)} style={{ color: "var(--nk-muted)" }}>
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
