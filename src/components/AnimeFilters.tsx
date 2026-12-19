"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { useQuery } from "@/hooks/useQuery";
import { anilistCatalogService } from "@/services/anilist/anilistService";

/** Themed checkbox (accent colour follows the active mode). */
export function AdultToggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className={`nk-check${checked ? " on" : ""}`}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="box" aria-hidden>
        <Check size={13} strokeWidth={3.5} />
      </span>
      Show Adult Content
    </label>
  );
}

/** Dropdown with a searchable, category-grouped multi-select list of AniList tags. */
export function TagPicker({ value, onChange, adult }: { value: string[]; onChange: (v: string[]) => void; adult: boolean }) {
  const taxonomy = useQuery("anime-taxonomy", () => anilistCatalogService.taxonomy());
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const groups = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const map = new Map<string, string[]>();
    for (const t of taxonomy.data?.tags ?? []) {
      if ((t.isAdult && !adult) || (needle && !t.name.toLowerCase().includes(needle))) continue;
      map.set(t.category, [...(map.get(t.category) ?? []), t.name]);
    }
    return [...map];
  }, [taxonomy.data, q, adult]);

  const toggle = (name: string) => onChange(value.includes(name) ? value.filter((v) => v !== name) : [...value, name]);

  return (
    <div className="tag-picker" ref={root}>
      <button type="button" className="select tag-trigger" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {value.length ? `Tags (${value.length})` : "Tags"}
        <ChevronDown size={16} aria-hidden style={{ transform: open ? "rotate(180deg)" : undefined, transition: "transform .2s" }} />
      </button>
      {open && (
        <div className="tag-menu" role="listbox" aria-multiselectable="true" aria-label="Anime tags">
          <div className="tag-search">
            <Search size={15} aria-hidden />
            <input autoFocus type="search" placeholder="Search tags…" aria-label="Search tags" value={q} onChange={(e) => setQ(e.target.value)} />
            {value.length > 0 && (
              <button type="button" className="tag-clear" onClick={() => onChange([])}>
                Clear
              </button>
            )}
          </div>
          <div className="tag-scroll">
            {taxonomy.loading ? (
              <p className="card-sub" style={{ padding: 12 }}>Loading tags…</p>
            ) : taxonomy.error ? (
              <p className="card-sub" style={{ padding: 12 }}>Tags are temporarily unavailable.</p>
            ) : groups.length === 0 ? (
              <p className="card-sub" style={{ padding: 12 }}>No tags match.</p>
            ) : (
              groups.map(([cat, names]) => (
                <div key={cat}>
                  <div className="tag-cat">{cat}</div>
                  {names.map((n) => (
                    <button key={n} type="button" role="option" aria-selected={value.includes(n)} className={`tag-opt${value.includes(n) ? " on" : ""}`} onClick={() => toggle(n)}>
                      <span className="box" aria-hidden>{value.includes(n) && <Check size={12} strokeWidth={3.5} />}</span>
                      {n}
                    </button>
                  ))}
                </div>
              ))
            )}
          </div>
        </div>
      )}
      {value.length > 0 && (
        <div className="tag-chips">
          {value.map((v) => (
            <button key={v} type="button" className="chip" onClick={() => toggle(v)} aria-label={`Remove tag ${v}`}>
              {v} <X size={12} aria-hidden />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
