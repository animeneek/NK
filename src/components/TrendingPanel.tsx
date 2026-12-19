"use client";
import Link from "next/link";
import { Star, ArrowUpRight } from "lucide-react";
import { SmartImage } from "./SmartImage";
import { useStore } from "@/lib/store";
import { useQuery } from "@/hooks/useQuery";
import { contentService } from "@/services/contentService";
import { MODES } from "@/config/modes";
import { hrefFor } from "@/lib/utils";

/** Compact "top trending" panel (the reference's vertical panel under the sidebar). */
export function TrendingPanel({ variant }: { variant: "rail" | "inline" }) {
  const { mode } = useStore();
  const q = useQuery(`trend-${mode}`, () => contentService.trending(mode));
  const item = q.data?.items[0];
  const label = MODES[mode].trendingLabel;

  if (variant === "inline") {
    return (
      <section className="hero-trend panel panel-deep" aria-label={label} style={{ padding: 18, borderRadius: "var(--r-xl)" }}>
        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <div className="trend-poster" style={{ width: 84, height: 120, flex: "none" }}>
            {item ? <SmartImage src={item.poster} alt={`${item.title} poster`} label={item.title} /> : <div className="skeleton" style={{ height: "100%" }} />}
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="featured-kicker">{label}</div>
            {item ? (
              <>
                <h3 className="display" style={{ fontSize: 30, margin: "6px 0", color: "#fff" }}>
                  {item.title}
                </h3>
                <p className="meta-row" style={{ margin: "0 0 10px" }}>
                  <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
                    <Star size={14} fill="currentColor" aria-hidden /> {item.rating.toFixed(1)}
                  </span>
                  {item.year && <span>{item.year}</span>}
                </p>
                <Link href={hrefFor(item)} className="btn btn-dark btn-sm">
                  Open <ArrowUpRight size={14} aria-hidden />
                </Link>
              </>
            ) : q.error ? (
              <p style={{ margin: 0, opacity: 0.8, fontSize: 13 }}>Trending unavailable right now.</p>
            ) : null}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="trend" aria-label={label}>
      <div className="trend-label">{label.replace(" TRENDING", "\nTRENDING").split("\n").map((l, i) => <span key={i} style={{ display: "block" }}>{l}</span>)}</div>
      {item ? (
        <Link href={hrefFor(item)} aria-label={`${item.title}, rated ${item.rating.toFixed(1)}`} style={{ display: "grid", gap: 6, justifyItems: "center" }}>
          <span className="trend-poster">
            <SmartImage src={item.poster} alt="" label={item.title} />
          </span>
          <span className="trend-name">{item.title}</span>
          <span className="trend-btn">
            <Star size={10} fill="currentColor" aria-hidden /> {item.rating.toFixed(1)}
          </span>
        </Link>
      ) : q.error ? (
        <span className="trend-name" title={q.error.message}>
          Unavailable
        </span>
      ) : (
        <div className="skeleton" style={{ width: 62, height: 84, borderRadius: 14 }} aria-hidden />
      )}
    </section>
  );
}
