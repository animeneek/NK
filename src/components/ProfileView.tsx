"use client";
import Link from "next/link";
import { Download, Settings, Trash2 } from "lucide-react";
import { PageHeader } from "./Shell";
import { Toggle } from "./Toggle";
import { useState } from "react";
import { useModeSwitcher } from "@/hooks/useModeSwitcher";
import { PRESETS, DEFAULT_THEME } from "@/lib/theme";
import { ApiError } from "@/lib/fetcher";
import type { Mode } from "@/types";
import { useStore } from "@/lib/store";

const LANGS = [
  ["en", "English"],
  ["ar", "العربية"],
  ["es", "Español"],
  ["fr", "Français"],
  ["ja", "日本語"],
];

function AccountCard() {
  const { account, syncState, register, login, logout, syncNow } = useStore();
  const [tab, setTab] = useState<"login" | "register">("login");
  const [u, setU] = useState("");
  const [p, setP] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      await (tab === "login" ? login(u.trim(), p) : register(u.trim(), p));
      setP("");
    } catch (x) {
      setErr(x instanceof ApiError ? x.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };
  const status = { off: "", idle: "Ready", syncing: "Syncing…", synced: "All changes synced", error: "Sync failed — will retry on next change" }[syncState];

  return (
    <section className="form-card" aria-label="Account" style={{ margin: "var(--gap) 0 0" }}>
      <h3 className="display">Account &amp; sync</h3>
      {account ? (
        <>
          <p style={{ margin: 0 }}>
            Signed in as <b>{account.username}</b>
            {status && <span className="card-sub"> · {status}</span>}
          </p>
          <p className="card-sub" style={{ margin: 0 }}>
            Your profile, My List, history and colours sync to every device you sign in on.
          </p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button className="btn btn-accent btn-sm" onClick={syncNow}>
              Sync now
            </button>
            <button className="btn btn-outline btn-sm" onClick={logout}>
              Sign out
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="card-sub" style={{ margin: 0 }}>
            Optional. Create an account to keep your list, history and colours on all your devices. Your data is encrypted before it is stored.
          </p>
          <div style={{ display: "flex", gap: 8 }} role="tablist">
            <button className="pill" role="tab" aria-selected={tab === "login"} aria-pressed={tab === "login"} onClick={() => setTab("login")}>
              Sign in
            </button>
            <button className="pill" role="tab" aria-selected={tab === "register"} aria-pressed={tab === "register"} onClick={() => setTab("register")}>
              Create account
            </button>
          </div>
          <form onSubmit={submit} style={{ display: "grid", gap: 12, maxWidth: 420 }}>
            <div className="field">
              <label htmlFor="au">Username</label>
              <input id="au" className="input" value={u} onChange={(e) => setU(e.target.value)} autoComplete="username" required minLength={3} maxLength={24} />
            </div>
            <div className="field">
              <label htmlFor="ap">Password</label>
              <input id="ap" type="password" className="input" value={p} onChange={(e) => setP(e.target.value)} autoComplete={tab === "login" ? "current-password" : "new-password"} required minLength={8} />
            </div>
            {err && (
              <p role="alert" style={{ margin: 0, color: "#b3261e", fontWeight: 600 }}>
                {err}
              </p>
            )}
            <button className="btn btn-accent" disabled={busy} style={{ justifySelf: "start" }}>
              {busy ? "Please wait…" : tab === "login" ? "Sign in" : "Create account"}
            </button>
          </form>
        </>
      )}
    </section>
  );
}

export function ProfileView() {
  const { profile, updateProfile, watchlist, history, searchHistory, toast, resetAll } = useStore();
  const { mode, set: setMode } = useModeSwitcher();
  const count = (k: string) => watchlist.filter((e) => e.title.kind === k).length;

  const exportData = () => {
    const blob = new Blob([JSON.stringify({ profile, watchlist, history, searchHistory }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "nk-data.json";
    a.click();
    URL.revokeObjectURL(a.href);
    toast("Exported nk-data.json");
  };

  return (
    <>
      <PageHeader title="Profile" sub="Guest profile · saved on this device" />

      <section className="section" aria-label="Statistics">
        <div className="two-col" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))" }}>
          {[
            ["Saved movies", count("movie")],
            ["Saved series", count("tv")],
            ["Saved anime", count("anime")],
            ["History entries", history.length],
          ].map(([l, n]) => (
            <div key={l} className="stat">
              <b>{n}</b>
              <span>{l}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="two-col">
        <section className="form-card" aria-label="Identity">
          <h3 className="display">You</h3>
          <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
            <div className="side-avatar" style={{ width: 72, height: 72, fontSize: 30, background: profile.avatarColor }} aria-hidden>
              {(profile.name.trim()[0] ?? "G").toUpperCase()}
            </div>
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="dn">Display name</label>
              <input id="dn" className="input" value={profile.name} maxLength={24} onChange={(e) => updateProfile({ name: e.target.value })} />
            </div>
          </div>
          <div className="field">
            <span className="lbl">Avatar colour</span>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              {["#2f8f7d", "#3b82c4", "#7c5cc4", "#c45c9a", "#c4533b", "#c48a2f", "#4f9a3f", "#586470"].map((c) => (
                <button key={c} aria-label={`Avatar colour ${c}`} aria-pressed={profile.avatarColor === c} onClick={() => updateProfile({ avatarColor: c })} style={{ width: 36, height: 36, borderRadius: "50%", background: c, boxShadow: profile.avatarColor === c ? "0 0 0 3px var(--nk-canvas), 0 0 0 6px var(--nk-hero)" : "none" }} />
              ))}
              <label className="color-pick" title="Custom colour">
                <input type="color" value={profile.avatarColor} onChange={(e) => updateProfile({ avatarColor: e.target.value })} aria-label="Custom avatar colour" />
                <span>Custom</span>
              </label>
            </div>
          </div>
          <div className="field">
            <label htmlFor="dm">Default mode</label>
            <select
              id="dm"
              className="select"
              value={profile.defaultMode}
              onChange={(e) => {
                const m = e.target.value as "movies" | "anime";
                updateProfile({ defaultMode: m });
              }}
            >
              <option value="movies">Movies &amp; Series</option>
              <option value="anime">Anime</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="lg">Language</label>
            <select id="lg" className="select" value={profile.language} onChange={(e) => updateProfile({ language: e.target.value })}>
              {LANGS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
            <small className="card-sub" style={{ margin: 0 }}>
              Saved to your profile. Interface translation isn’t built yet.
            </small>
          </div>
        </section>

        <section className="form-card" aria-label="Accent colours">
          <h3 className="display">Accent colours</h3>
          <AccentRow mode="movies" />
          <AccentRow mode="anime" />
          <h3 className="display" style={{ marginTop: 10 }}>
            Active mode
          </h3>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="pill" aria-pressed={mode === "movies"} onClick={() => setMode("movies")}>
              Movies &amp; Series
            </button>
            <button className="pill" aria-pressed={mode === "anime"} onClick={() => setMode("anime")}>
              Anime
            </button>
          </div>
        </section>
      </div>

      <AccountCard />

      <section className="form-card" aria-label="Data" style={{ margin: "var(--gap) 0 0" }}>
        <h3 className="display">Your data</h3>
        <p className="card-sub" style={{ margin: 0 }}>
          Everything is kept on this device unless you sign in to sync.
        </p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link href="/settings" className="btn btn-dark btn-sm">
            <Settings size={14} aria-hidden /> Settings
          </Link>
          <button className="btn btn-accent btn-sm" onClick={exportData}>
            <Download size={14} aria-hidden /> Export my data
          </button>
          <button
            className="btn btn-outline btn-sm"
            onClick={() => {
              if (window.confirm("Reset your profile, My List and history on this device?")) resetAll();
            }}
          >
            <Trash2 size={14} aria-hidden /> Reset profile
          </button>
        </div>
      </section>
    </>
  );
}

function AccentRow({ mode }: { mode: Mode }) {
  const { profile, updateProfile } = useStore();
  const t = profile.theme[mode];
  const set = (patch: Partial<typeof t>) => updateProfile({ theme: { ...profile.theme, [mode]: { ...t, ...patch } } });
  const name = mode === "anime" ? "Anime" : "Movies & Series";
  return (
    <div className="field">
      <span className="lbl">{name}</span>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        {PRESETS[mode].map((p) => {
          const on = p.hero.toLowerCase() === t.hero.toLowerCase() && p.accent.toLowerCase() === t.accent.toLowerCase();
          return (
            <button key={p.id} aria-label={`${name} accent ${p.name}`} aria-pressed={on} title={p.name} onClick={() => set({ hero: p.hero, accent: p.accent })} style={{ width: 34, height: 34, borderRadius: "50%", background: p.hero, boxShadow: on ? "0 0 0 3px var(--nk-canvas), 0 0 0 6px var(--nk-hero)" : "none" }} />
          );
        })}
        <label className="color-pick" title={`Custom ${name} accent`}>
          <input type="color" value={t.hero} onChange={(e) => set({ hero: e.target.value })} aria-label={`Custom ${name} accent colour`} />
          <span>Custom</span>
        </label>
        <button className="btn btn-outline btn-sm" onClick={() => set({ ...DEFAULT_THEME[mode] })}>
          Reset
        </button>
      </div>
    </div>
  );
}

function ThemeEditor({ mode }: { mode: Mode }) {
  const { profile, updateProfile } = useStore();
  const t = profile.theme[mode];
  const set = (patch: Partial<typeof t>) => updateProfile({ theme: { ...profile.theme, [mode]: { ...t, ...patch } } });
  return (
    <section className="form-card" aria-label={`${mode === "anime" ? "Anime" : "Movies & Series"} colours`}>
      <h3 className="display">{mode === "anime" ? "Anime colours" : "Movies & Series colours"}</h3>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        {PRESETS[mode].map((p) => {
          const on = p.hero.toLowerCase() === t.hero.toLowerCase() && p.accent.toLowerCase() === t.accent.toLowerCase();
          return (
            <button key={p.id} className="swatch" aria-pressed={on} onClick={() => set({ hero: p.hero, accent: p.accent })} title={p.name}>
              <span style={{ background: p.hero }} />
              <span style={{ background: p.accent }} />
              <small>{p.name}</small>
            </button>
          );
        })}
      </div>
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center" }}>
        <label className="color-pick">
          <input type="color" value={t.hero} onChange={(e) => set({ hero: e.target.value })} aria-label="Main colour" />
          <span>Main</span>
        </label>
        <label className="color-pick">
          <input type="color" value={t.accent} onChange={(e) => set({ accent: e.target.value })} aria-label="Accent colour" />
          <span>Accent</span>
        </label>
        <button className="btn btn-outline btn-sm" onClick={() => set({ ...DEFAULT_THEME[mode] })}>
          Reset
        </button>
      </div>
      <p className="card-sub" style={{ margin: 0 }}>
        Applies when {mode === "anime" ? "Anime" : "Movies & Series"} mode is active.
      </p>
    </section>
  );
}

export function SettingsView() {
  const { profile, updateProfile, clearSearchHistory, clearHistory, clearCache, resetAll, toast } = useStore();
  const { mode, set: setMode } = useModeSwitcher();
  const row = (title: string, desc: string, control: React.ReactNode) => (
    <div className="toggle-row">
      <div>
        <b>{title}</b>
        <small>{desc}</small>
      </div>
      {control}
    </div>
  );
  return (
    <>
      <PageHeader title="Settings" sub="Make NK yours" />
      <div className="two-col" style={{ marginBottom: "var(--gap)" }}>
        <ThemeEditor mode="movies" />
        <ThemeEditor mode="anime" />
      </div>
      <div className="two-col">
        <section className="form-card" aria-label="Appearance">
          <h3 className="display">Appearance</h3>
          {row(
            "Theme",
            "Switches the whole app: Movies & Series (teal) or Anime (violet).",
            <select className="select" aria-label="Theme" value={mode} onChange={(e) => setMode(e.target.value as "movies" | "anime")}>
              <option value="movies">Movies &amp; Series</option>
              <option value="anime">Anime</option>
            </select>,
          )}
          {row(
            "Startup mode",
            "Which mode NK opens in.",
            <select className="select" aria-label="Startup mode" value={profile.startup} onChange={(e) => updateProfile({ startup: e.target.value as "last" | "movies" | "anime" })}>
              <option value="last">Last used</option>
              <option value="movies">Movies &amp; Series</option>
              <option value="anime">Anime</option>
            </select>,
          )}
          {row("Reduce motion", "Turns off the mode transition and entrance animations.", <Toggle checked={profile.reducedMotion} onChange={(v) => updateProfile({ reducedMotion: v })} label="Reduce motion" />)}
        </section>

        <section className="form-card" aria-label="Privacy">
          <h3 className="display">Privacy</h3>
          {row("Save history", "Remember titles you open and searches you make, on this device only.", <Toggle checked={profile.saveHistory} onChange={(v) => updateProfile({ saveHistory: v })} label="Save history" />)}
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button className="btn btn-outline btn-sm" onClick={clearSearchHistory}>
              Clear search history
            </button>
            <button className="btn btn-outline btn-sm" onClick={clearHistory}>
              Clear viewing history
            </button>
            <button className="btn btn-outline btn-sm" onClick={clearCache}>
              Clear cache
            </button>
          </div>
        </section>

        <section className="form-card" aria-label="Content">
          <h3 className="display">Content</h3>
          <p className="card-sub" style={{ margin: 0 }}>
            Adult titles are always excluded (TMDB <code>include_adult=false</code>, Jikan <code>sfw=true</code>). Metadata language follows TMDB’s default.
          </p>
        </section>

        <section className="form-card" aria-label="About">
          <h3 className="display">About NK</h3>
          <p className="card-sub" style={{ margin: 0, lineHeight: 1.6 }}>
            NK — Find Your World. Live Every Story. Metadata from TMDB, Jikan (MyAnimeList) and AniList. This product uses the TMDB API but is not endorsed or certified by TMDB.
          </p>
          <button
            className="btn btn-outline btn-sm"
            style={{ justifySelf: "start" }}
            onClick={() => {
              if (window.confirm("Erase all NK data on this device?")) resetAll();
              else toast("Nothing was changed");
            }}
          >
            Reset everything
          </button>
        </section>
      </div>
    </>
  );
}
