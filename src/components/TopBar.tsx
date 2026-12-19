"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useId, useRef, useState } from "react";
import { Clock, Instagram, Search, X } from "lucide-react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFilm, faRepeat, faToriiGate } from "@fortawesome/free-solid-svg-icons";
import { useModeSwitcher } from "@/hooks/useModeSwitcher";
import { useStore } from "@/lib/store";
import { searchService } from "@/services/searchService";
import { hrefFor, kindLabel } from "@/lib/utils";
import { SmartImage } from "./SmartImage";
import { MODES } from "@/config/modes";
import type { Title } from "@/types";

function SearchBox() {
  const router = useRouter();
  const params = useSearchParams();
  const { mode, searchHistory, addSearch, removeSearch, clearSearchHistory } = useStore();
  const [value, setValue] = useState(params.get("q") ?? "");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<Title[]>([]);
  const [active, setActive] = useState(-1);
  const wrap = useRef<HTMLDivElement>(null);
  const listId = useId();

  // keep the box in sync with /search?q=
  useEffect(() => setValue(params.get("q") ?? ""), [params]);

  // debounced suggestions
  useEffect(() => {
    const q = value.trim();
    if (q.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    const t = setTimeout(() => {
      searchService
        .suggest(mode, q)
        .then((r) => alive && setResults(r))
        .catch(() => alive && setResults([]))
        .finally(() => alive && setLoading(false));
    }, 350);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [value, mode]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const submit = (q: string) => {
    const s = q.trim();
    if (!s) return;
    addSearch(s);
    setOpen(false);
    router.push(`/search?q=${encodeURIComponent(s)}`);
  };

  const showHistory = value.trim().length < 2 && searchHistory.length > 0;
  const rows = showHistory ? searchHistory.length : results.length;

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((a) => (rows ? (a + 1) % rows : -1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (rows ? (a <= 0 ? rows - 1 : a - 1) : -1));
    } else if (e.key === "Escape") {
      setOpen(false);
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      if (showHistory) submit(searchHistory[active]);
      else {
        const t = results[active];
        setOpen(false);
        router.push(hrefFor(t));
      }
    }
  };

  return (
    <div className="search-wrap" ref={wrap}>
      <form
        className="search"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          submit(value);
        }}
      >
        <Search size={20} aria-hidden />
        <input
          type="search"
          value={value}
          placeholder={mode === "anime" ? "Search anime" : "Search"}
          aria-label={`Search ${MODES[mode].label}`}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          autoComplete="off"
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setValue(e.target.value);
            setActive(-1);
            setOpen(true);
          }}
          onKeyDown={onKey}
        />
        {value && (
          <button
            type="button"
            className="icon-btn"
            aria-label="Clear search"
            onClick={() => {
              setValue("");
              setResults([]);
            }}
          >
            <X size={16} />
          </button>
        )}
      </form>

      {open && (showHistory || value.trim().length >= 2) && (
        <div className="suggest" id={listId} role="listbox" aria-label="Search suggestions">
          {showHistory ? (
            <>
              <h4>
                Recent
                <button type="button" onClick={clearSearchHistory} style={{ color: "inherit", fontSize: 11 }}>
                  Clear
                </button>
              </h4>
              {searchHistory.map((h, i) => (
                <div key={h} style={{ display: "flex", alignItems: "center" }}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={active === i}
                    className="suggest-row"
                    onClick={() => submit(h)}
                  >
                    <Clock size={16} aria-hidden /> {h}
                  </button>
                  <button type="button" className="icon-btn" aria-label={`Remove ${h} from history`} onClick={() => removeSearch(h)}>
                    <X size={14} />
                  </button>
                </div>
              ))}
            </>
          ) : loading ? (
            <p style={{ margin: 12, opacity: 0.7 }} role="status">
              Searching…
            </p>
          ) : results.length === 0 ? (
            <p style={{ margin: 12, opacity: 0.7 }}>No matches for “{value.trim()}”. Press Enter to search anyway.</p>
          ) : (
            <>
              <h4>Suggestions</h4>
              {results.map((t, i) => (
                <Link
                  key={t.key}
                  href={hrefFor(t)}
                  role="option"
                  aria-selected={active === i}
                  className="suggest-row"
                  onClick={() => {
                    addSearch(value);
                    setOpen(false);
                  }}
                >
                  <span className="suggest-thumb" style={{ overflow: "hidden" }}>
                    <SmartImage src={t.poster} alt="" />
                  </span>
                  <span>
                    {t.title}
                    <small>
                      {kindLabel(t.kind)}
                      {t.year ? ` · ${t.year}` : ""}
                    </small>
                  </span>
                </Link>
              ))}
              <button type="button" className="suggest-row" onClick={() => submit(value)} style={{ color: "var(--nk-accent)", fontWeight: 700 }}>
                <Search size={16} aria-hidden /> See all results for “{value.trim()}”
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function ModeSwitch() {
  const { mode, toggle } = useModeSwitcher();
  const next = mode === "movies" ? MODES.anime.label : MODES.movies.label;
  return (
    <>
      <span className="mode-chip" aria-hidden>
        {MODES[mode].short}
      </span>
      <button
        type="button"
        className="switch"
        onClick={toggle}
        aria-label={`Current mode: ${MODES[mode].label}. Switch to ${next}`}
        title={`Switch to ${next}`}
      >
        <span className="switch-ico" key={mode} aria-hidden>
          <FontAwesomeIcon icon={mode === "anime" ? faToriiGate : faFilm} />
        </span>
        <span className="switch-badge" aria-hidden>
          <FontAwesomeIcon icon={faRepeat} />
        </span>
      </button>
    </>
  );
}

export function TopBar({ variant = "flat" }: { variant?: "flat" | "carve" }) {
  const cluster = (
    <div className="topbar-cluster">
      <Suspense fallback={<div className="search-wrap"><div className="search" /></div>}>
        <SearchBox />
      </Suspense>
      <ModeSwitch />
    </div>
  );
  const social = (
    <Link href="/social" className="social-tile" aria-label="NK Social" title="NK Social">
      <Instagram size={26} aria-hidden />
    </Link>
  );
  if (variant === "carve") {
    return (
      <div className="carve">
        {cluster}
        {social}
      </div>
    );
  }
  return (
    <div className="topbar">
      {cluster}
      {social}
    </div>
  );
}
