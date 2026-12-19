"use client";
import Link from "next/link";
import { Heart, Star } from "lucide-react";
import { SmartImage } from "./SmartImage";
import { useStore } from "@/lib/store";
import { hrefFor, kindLabel } from "@/lib/utils";
import type { Title } from "@/types";

type Lite = Pick<Title, "key" | "id" | "kind" | "title" | "poster" | "year" | "rating"> & Partial<Title>;

export function PosterCard({ title, showType = false, eager = false }: { title: Lite; showType?: boolean; eager?: boolean }) {
  const { inWatchlist, toggleWatchlist } = useStore();
  const saved = inWatchlist(title.key);
  return (
    <article className="card">
      <Link href={hrefFor(title)} aria-label={`${title.title}${title.year ? ` (${title.year})` : ""}`}>
        <div className="card-poster">
          <SmartImage src={title.poster} alt={`${title.title} poster`} label={title.title} eager={eager} />
          {showType && <span className="card-type">{kindLabel(title.kind)}</span>}
          {title.rating > 0 && (
            <span className="card-rating">
              <Star size={12} fill="currentColor" aria-hidden /> {title.rating.toFixed(1)}
            </span>
          )}
        </div>
        <h3 className="card-title">{title.title}</h3>
        <p className="card-sub">
          {[title.year, title.format].filter(Boolean).join(" · ") || kindLabel(title.kind)}
        </p>
      </Link>
      <button
        type="button"
        className="card-fav"
        aria-pressed={saved}
        aria-label={saved ? `Remove ${title.title} from My List` : `Add ${title.title} to My List`}
        onClick={() => toggleWatchlist(title as Title)}
      >
        <Heart size={16} fill={saved ? "currentColor" : "none"} aria-hidden />
      </button>
    </article>
  );
}
