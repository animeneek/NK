"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { AlertTriangle, KeyRound, SearchX } from "lucide-react";
import { ApiError } from "@/lib/fetcher";

export function Skeletons({ count = 12, grid = true }: { count?: number; grid?: boolean }) {
  const items = Array.from({ length: count }, (_, i) => (
    <div key={i} aria-hidden>
      <div className="skeleton" style={{ aspectRatio: "2 / 3" }} />
      <div className="skeleton" style={{ height: 14, marginTop: 10, width: "80%", borderRadius: 8 }} />
      <div className="skeleton" style={{ height: 12, marginTop: 6, width: "45%", borderRadius: 8 }} />
    </div>
  ));
  return grid ? (
    <div className="grid" role="status" aria-label="Loading">
      {items}
    </div>
  ) : (
    <div className="shelf" role="status" aria-label="Loading">
      {items}
    </div>
  );
}

export function EmptyState({
  title,
  text,
  action,
  icon,
}: {
  title: string;
  text?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="state">
      {icon ?? <SearchX size={44} aria-hidden />}
      <h3 className="display">{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: ApiError; onRetry?: () => void }) {
  const notConfigured = error.code === "NOT_CONFIGURED";
  return (
    <div className="state" role="alert">
      {notConfigured ? <KeyRound size={44} aria-hidden /> : <AlertTriangle size={44} aria-hidden />}
      <h3 className="display">{notConfigured ? "Connect TMDB" : "Something went wrong"}</h3>
      <p>
        {notConfigured
          ? "Movies and series come from TMDB. Add TMDB_API_READ_TOKEN (or TMDB_API_KEY) to .env.local and restart the dev server. Anime works without a key."
          : error.message}
      </p>
      <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
        {onRetry && !notConfigured && (
          <button className="btn btn-accent" onClick={onRetry}>
            Try again
          </button>
        )}
        <Link href="/" className="btn btn-outline">
          Back home
        </Link>
      </div>
    </div>
  );
}
