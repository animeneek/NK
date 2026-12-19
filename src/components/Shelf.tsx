"use client";
import Link from "next/link";
import { useRef, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, ArrowUpRight } from "lucide-react";
import { PosterCard } from "./PosterCard";
import { Skeletons } from "./States";
import type { QueryState } from "@/hooks/useQuery";
import type { Paged, Title } from "@/types";

export function Shelf({
  title,
  query,
  href,
  showType,
  empty,
}: {
  title: string;
  query: QueryState<Paged<Title>>;
  href?: string;
  showType?: boolean;
  empty?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const scroll = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.85, behavior: "smooth" });
  const { data, loading, error, reload } = query;

  return (
    <section className="section" aria-label={title}>
      <div className="section-head">
        <h2 className="section-title display">{title}</h2>
        {href && (
          <Link href={href} className="link-more">
            See all <ArrowUpRight size={14} aria-hidden />
          </Link>
        )}
      </div>
      {error ? (
        <div className="inline-error" role="alert">
          <span>{error.code === "NOT_CONFIGURED" ? "Add your TMDB key in .env.local to load this row." : "Couldn’t load this row right now."}</span>
          {error.code !== "NOT_CONFIGURED" && (
            <button className="btn btn-outline btn-sm" onClick={reload}>
              Retry
            </button>
          )}
        </div>
      ) : loading || !data ? (
        <Skeletons count={8} grid={false} />
      ) : data.items.length === 0 ? (
        (empty ?? null)
      ) : (
        <div className="shelf-wrap">
          <button className="shelf-btn prev" onClick={() => scroll(-1)} aria-label={`Scroll ${title} left`}>
            <ChevronLeft size={22} />
          </button>
          <div className="shelf" ref={ref} tabIndex={-1}>
            {data.items.map((t, index) => (
              <PosterCard key={t.key} title={t} showType={showType} eager={index < 6} />
            ))}
          </div>
          <button className="shelf-btn next" onClick={() => scroll(1)} aria-label={`Scroll ${title} right`}>
            <ChevronRight size={22} />
          </button>
        </div>
      )}
    </section>
  );
}
