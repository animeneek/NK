"use client";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Maximize, MonitorPlay, SkipForward, PlugZap } from "lucide-react";
import { ErrorState } from "./States";
import { SmartImage } from "./SmartImage";
import { useStore } from "@/lib/store";
import { useQuery } from "@/hooks/useQuery";
import { contentService } from "@/services/contentService";
import { tmdbService } from "@/services/tmdb/tmdbService";
import { useAnimeEpisodes } from "@/hooks/useAnimeEpisodes";
import { embedService, hexToRgbString } from "@/services/streaming/embedService";
import type { Kind } from "@/types";


export function WatchView({ kind, id }: { kind: Kind; id: number }) {
  const sp = useSearchParams();
  const router = useRouter();
  const { setMode, record, profile } = useStore();
  const season = Number(sp.get("s")) || 1;
  const episode = Number(sp.get("e")) || 1;
  const [lang, setLang] = useState<"sub" | "dub">("sub");
  const [pick, setPick] = useState<number | "stmp">(0);
  const player = useRef<HTMLDivElement>(null);

  const details = useQuery(`detail-${kind}-${id}`, () => contentService.details(kind, id));
  const epsTv = useQuery(kind === "tv" ? `season-${id}-${season}` : null, () => tmdbService.season(id, season));
  const epsAnime = useAnimeEpisodes(kind === "anime" ? id : null, details.data?.episodes);
  const embed = useQuery("embed-config", () => embedService.config());
  const stmpData = useQuery(kind === "anime" && embed.data?.stmp.enabled ? `stmp-${embed.data.stmp.dataUrl}` : null, () => embedService.stmp(embed.data!.stmp.dataUrl));
  const episodes = kind === "tv" ? epsTv.data : epsAnime.episodes;

  useEffect(() => setMode(kind === "anime" ? "anime" : "movies"), [kind, setMode]);
  const d = details.data;
  useEffect(() => {
    if (d) record(d, "watched", kind === "movie" ? {} : { season: kind === "tv" ? season : undefined, episode });
  }, [d, record, kind, season, episode]);

  const cfg = embed.data;
  const mode = kind === "anime" ? "anime" : "movies";
  const color = cfg ? hexToRgbString(profile.theme[mode][cfg.colorSource]) : "255,255,255";
  const stmpEntry = stmpData.data?.[String(id)]?.[String(episode)] ?? stmpData.data?.[String(id)]?.["S01"];
  const hasStmp = Boolean(kind === "anime" && cfg?.stmp.enabled && stmpData.data?.[String(id)]);
  const sources = cfg ? cfg[kind] : [];
  const stmpHasLanguageVariants = Boolean(stmpEntry && (
    stmpEntry.subStreamUrl || stmpEntry.subEmbedUrl || stmpEntry.subUrl || stmpEntry.streamUrls?.sub || stmpEntry.streams?.sub || stmpEntry.embed?.sub || stmpEntry.sub ||
    stmpEntry.dubStreamUrl || stmpEntry.dubEmbedUrl || stmpEntry.dubUrl || stmpEntry.streamUrls?.dub || stmpEntry.streams?.dub || stmpEntry.embed?.dub || stmpEntry.dub
  ));
  const active: number | "stmp" = pick === "stmp" ? (hasStmp ? "stmp" : 0) : Math.min(pick, Math.max(sources.length - 1, 0));

  let url: string | null = null;
  let note = "";
  if (cfg) {
    if (active === "stmp") {
      url = embedService.stmpUrl(stmpData.data!, id, episode, color, cfg.stmp.appendColor, lang);
      if (!url) note = `Episode ${episode} isn’t available on ${cfg.stmp.label}.`;
    } else if (sources[active]) {
      const vars = { tmdb: id, mal: id, season, episode, currentEpisode: episode, lang: lang === "dub" ? cfg.lang.dub : cfg.lang.sub, color };
      url = embedService.build(sources[active].url, vars);
    }
  }

  const hasNext = episodes ? episodes.some((e) => e.number === episode + 1 && !e.upcoming) : false;
  const go = (s: number, e: number) => router.replace(`/watch?kind=${kind}&id=${id}${kind === "tv" ? `&s=${s}` : ""}&e=${e}`, { scroll: false });

  if (details.error) return <ErrorState error={details.error} onRetry={details.reload} />;

  return (
    <>
      <Link href={`/title?kind=${kind}&id=${id}`} className="link-more" style={{ margin: "4px 8px" }}>
        <ArrowLeft size={14} aria-hidden /> Back to details
      </Link>
      <div className="watch-layout">
        <div>
          <div className="player" ref={player}>
            {url ? (
              <iframe key={url} src={url} title={`Watch ${d?.title ?? ""}`} allow="autoplay; fullscreen; picture-in-picture; encrypted-media; clipboard-write; web-share" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
            ) : (
              <>
                {d && (
                  <div style={{ position: "absolute", inset: 0, opacity: 0.25 }}>
                    <SmartImage src={d.backdrop ?? d.poster} alt="" />
                  </div>
                )}
                <div style={{ position: "relative", padding: 24, maxWidth: 520 }}>
                  <PlugZap size={52} aria-hidden style={{ color: "var(--nk-accent)" }} />
                  <h2 className="display" style={{ fontSize: "clamp(28px,4vw,48px)", margin: "10px 0 6px" }}>
                    {embed.loading ? "Loading player…" : note ? "Not available" : "No stream connected"}
                  </h2>
                  <p style={{ margin: 0, opacity: 0.8, lineHeight: 1.6 }}>
                    {note || (
                      <>
                        Add your embed URLs to <code>assets/embedlink.json</code> in the NK repo and refresh.
                      </>
                    )}
                  </p>
                </div>
              </>
            )}
          </div>

          <div className="player-bar">
            {kind === "anime" && (
              <div className="player-control-group" role="group" aria-label="Audio language">
                <span className="player-control-label">Audio</span>
                {(["sub", "dub"] as const).map((l) => (
                  <button
  type="button"
  key={l}
  className="pill"
  aria-pressed={lang === l && active !== "stmp"}
  onClick={() => {
    setLang(l);
    setPick(0);
  }}
>
  {l.toUpperCase()}
</button>
                ))}
              </div>
            )}
            {(sources.length > 1 || hasStmp) && (
              <div className="player-control-group" role="group" aria-label="Streaming server">
                <span className="player-control-label">Server</span>
                {sources.length > 1 &&
                  sources.map((src, i) => (
                    <button key={src.name + i} className="pill" aria-pressed={active === i} onClick={() => setPick(i)}>
                      {src.name}
                    </button>
                  ))}
                {hasStmp && (
                  <button className="pill" aria-pressed={active === "stmp"} onClick={() => setPick("stmp")}>
                    {cfg?.stmp.label}
                  </button>
                )}
              </div>
            )}
            {kind === "anime" && active === "stmp" && stmpEntry && !stmpHasLanguageVariants && (
              <span className="player-language-note" role="status">This STMP entry contains one stream URL, so SUB/DUB use the same stream. Add separate subStreamUrl and dubStreamUrl values to enable switching.</span>
            )}
            <button className="btn btn-dark btn-sm" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : player.current?.requestFullscreen?.())} style={{ marginLeft: "auto" }}>
              <Maximize size={15} aria-hidden /> Fullscreen
            </button>
            {kind !== "movie" && (
              <button className="btn btn-accent btn-sm" disabled={!hasNext} onClick={() => go(season, episode + 1)}>
                <SkipForward size={15} aria-hidden /> Next episode
              </button>
            )}
          </div>

          <div style={{ margin: "18px 6px" }}>
            <h1 className="display section-title" style={{ fontSize: "clamp(30px,4vw,56px)" }}>
              {d?.title ?? "Loading…"}
            </h1>
            <p className="card-sub" style={{ margin: "6px 0" }}>
              {kind === "tv" ? `Season ${season} · ` : ""}
              {kind !== "movie" ? `Episode ${episode}` : d?.year}
            </p>
            <p style={{ maxWidth: "70ch", lineHeight: 1.6 }}>{d?.overview}</p>
          </div>
        </div>

        <aside className="panel panel-dark" style={{ padding: 18 }} aria-label="Episodes">
          <h2 className="display" style={{ fontSize: 28, margin: "0 0 12px" }}>
            {kind === "movie" ? "Now playing" : "Episodes"}
          </h2>
          {kind === "movie" && (
            <p style={{ opacity: 0.8, lineHeight: 1.6 }}>
              <MonitorPlay size={16} aria-hidden style={{ display: "inline", verticalAlign: "-3px" }} /> Movies play as a single title. Progress is saved to your History.
            </p>
          )}
          {kind === "tv" && d && (
            <select className="select" aria-label="Season" value={season} onChange={(e) => go(Number(e.target.value), 1)} style={{ marginBottom: 12, width: "100%" }}>
              {d.seasonList.map((s) => (
                <option key={s.number} value={s.number}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
          {kind !== "movie" && (
            <div className="episode-list">
              {kind === "tv" && epsTv.error ? (
                <ErrorState error={epsTv.error} onRetry={epsTv.reload} />
              ) : !episodes ? (
                <div className="skeleton" style={{ height: 200, opacity: 0.2 }} aria-hidden />
              ) : (
                episodes.map((e) => (
                  <button key={e.number} className={`episode${e.number === episode ? " active" : ""}${e.upcoming ? " upcoming" : ""}`} disabled={e.upcoming} aria-current={e.number === episode ? "true" : undefined} onClick={() => go(season, e.number)} style={{ color: "var(--nk-ink)" }}>
                    <span className="n">{e.number}</span>
                    <span style={{ minWidth: 0, flex: 1, fontWeight: 700, fontSize: 14 }}>
                      {e.upcoming ? `Upcoming${e.airDate ? " · " + new Date(e.airDate).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : ""}` : e.title || `Episode ${e.number}`}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
