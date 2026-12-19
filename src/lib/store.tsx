"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { HistoryEntry, Mode, Profile, Title, WatchlistEntry } from "@/types";
import { watchlistService } from "@/services/local/watchlistService";
import { historyService, searchHistoryService } from "@/services/local/historyService";
import { accountService, type SyncPayload } from "@/services/accountService";
import { clearFetchCache } from "@/lib/fetcher";
import { applyTheme, DEFAULT_THEME } from "@/lib/theme";

const KEY = "nk:v1";

const DEFAULT_PROFILE: Profile = {
  name: "Guest",
  avatarColor: "#2f8f7d",
  theme: { movies: { ...DEFAULT_THEME.movies }, anime: { ...DEFAULT_THEME.anime } },
  favoriteGenres: [],
  language: "en",
  defaultMode: "movies",
  startup: "last",
  reducedMotion: false,
  saveHistory: true,
};

interface Persisted {
  mode: Mode;
  profile: Profile;
  watchlist: WatchlistEntry[];
  history: HistoryEntry[];
  searchHistory: string[];
}

export interface Toast {
  id: number;
  message: string;
}

export type SyncState = "off" | "idle" | "syncing" | "synced" | "error";

interface Store extends Persisted {
  ready: boolean;
  toasts: Toast[];
  account: { username: string } | null;
  syncState: SyncState;
  setMode: (m: Mode) => void;
  toggleMode: () => void;
  updateProfile: (p: Partial<Profile>) => void;
  toggleWatchlist: (t: Title) => void;
  inWatchlist: (key: string) => boolean;
  record: (t: Title, type?: HistoryEntry["type"], extra?: { season?: number; episode?: number }) => void;
  removeHistory: (key: string, at: number) => void;
  clearHistory: () => void;
  addSearch: (q: string) => void;
  removeSearch: (q: string) => void;
  clearSearchHistory: () => void;
  clearCache: () => void;
  resetAll: () => void;
  toast: (message: string) => void;
  dismissToast: (id: number) => void;
  register: (username: string, password: string) => Promise<void>;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  syncNow: () => Promise<void>;
}

const Ctx = createContext<Store | null>(null);

const mergeProfile = (p?: Partial<Profile>): Profile => ({
  ...DEFAULT_PROFILE,
  ...(p ?? {}),
  theme: {
    movies: { ...DEFAULT_THEME.movies, ...(p?.theme?.movies ?? {}) },
    anime: { ...DEFAULT_THEME.anime, ...(p?.theme?.anime ?? {}) },
  },
});

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Persisted>({
    mode: "movies",
    profile: DEFAULT_PROFILE,
    watchlist: [],
    history: [],
    searchHistory: [],
  });
  const [ready, setReady] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [account, setAccount] = useState<{ username: string } | null>(null);
  const [syncState, setSyncState] = useState<SyncState>("off");
  const toastId = useRef(0);
  const skipPush = useRef(false);
  const stateRef = useRef(state);
  stateRef.current = state;

  const toast = useCallback((message: string) => {
    const id = ++toastId.current;
    setToasts((t) => [...t.slice(-2), { id, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);
  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const payload = (s: Persisted): SyncPayload => ({ profile: s.profile, watchlist: s.watchlist, history: s.history, searchHistory: s.searchHistory });

  const applyRemote = useCallback((d: Partial<SyncPayload> | null) => {
    if (!d) return;
    skipPush.current = true;
    setState((s) => ({
      ...s,
      profile: mergeProfile(d.profile as Partial<Profile>),
      watchlist: (d.watchlist as WatchlistEntry[]) ?? [],
      history: (d.history as HistoryEntry[]) ?? [],
      searchHistory: (d.searchHistory as string[]) ?? [],
    }));
  }, []);

  // Load once on the client, then check for a signed-in session.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const p = JSON.parse(raw) as Partial<Persisted>;
        const profile = mergeProfile(p.profile);
        const mode: Mode = profile.startup === "last" ? (p.mode ?? profile.defaultMode) : profile.startup;
        setState({ mode, profile, watchlist: p.watchlist ?? [], history: p.history ?? [], searchHistory: p.searchHistory ?? [] });
      }
    } catch {
      /* corrupted or blocked storage → defaults */
    }
    setReady(true);
    accountService
      .me()
      .then(async (me) => {
        setAccount(me);
        setSyncState("syncing");
        const remote = await accountService.pull();
        applyRemote(remote.data);
        setSyncState("synced");
      })
      .catch(() => setSyncState("off"));
  }, [applyRemote]);

  // Persist locally.
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* storage full / blocked */
    }
  }, [state, ready]);

  // Debounced push to the account when signed in.
  useEffect(() => {
    if (!ready || !account) return;
    if (skipPush.current) {
      skipPush.current = false;
      return;
    }
    setSyncState("syncing");
    const t = setTimeout(() => {
      accountService
        .push(payload(stateRef.current))
        .then(() => setSyncState("synced"))
        .catch(() => setSyncState("error"));
    }, 2500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.profile, state.watchlist, state.history, state.searchHistory, account, ready]);

  // Theme + motion preference applied to <html>.
  useEffect(() => {
    document.documentElement.dataset.mode = state.mode;
    document.documentElement.dataset.motion = state.profile.reducedMotion ? "reduce" : "";
    applyTheme(state.mode, state.profile.theme[state.mode]);
  }, [state.mode, state.profile.reducedMotion, state.profile.theme]);

  const setMode = useCallback((mode: Mode) => setState((s) => (s.mode === mode ? s : { ...s, mode })), []);
  const toggleMode = useCallback(() => setState((s) => ({ ...s, mode: s.mode === "movies" ? "anime" : "movies" })), []);
  const updateProfile = useCallback((p: Partial<Profile>) => setState((s) => ({ ...s, profile: { ...s.profile, ...p } })), []);

  const watchlistRef = useRef(state.watchlist);
  watchlistRef.current = state.watchlist;
  const toggleWatchlist = useCallback(
    (t: Title) => {
      const has = watchlistService.has(watchlistRef.current, t.key);
      setState((s) => ({ ...s, watchlist: has ? watchlistService.remove(s.watchlist, t.key) : watchlistService.add(s.watchlist, t) }));
      toast(has ? `Removed “${t.title}” from My List` : `Added “${t.title}” to My List`);
    },
    [toast],
  );
  const inWatchlist = useCallback((key: string) => watchlistService.has(state.watchlist, key), [state.watchlist]);

  const record = useCallback(
    (t: Title, type: HistoryEntry["type"] = "viewed", extra = {}) =>
      setState((s) => (s.profile.saveHistory ? { ...s, history: historyService.record(s.history, t, type, extra) } : s)),
    [],
  );
  const removeHistory = useCallback((key: string, at: number) => setState((s) => ({ ...s, history: historyService.remove(s.history, key, at) })), []);
  const clearHistory = useCallback(() => {
    setState((s) => ({ ...s, history: [] }));
    toast("Viewing history cleared");
  }, [toast]);
  const addSearch = useCallback(
    (q: string) => setState((s) => (s.profile.saveHistory ? { ...s, searchHistory: searchHistoryService.add(s.searchHistory, q) } : s)),
    [],
  );
  const removeSearch = useCallback((q: string) => setState((s) => ({ ...s, searchHistory: s.searchHistory.filter((x) => x !== q) })), []);
  const clearSearchHistory = useCallback(() => {
    setState((s) => ({ ...s, searchHistory: [] }));
    toast("Search history cleared");
  }, [toast]);
  const clearCache = useCallback(() => {
    clearFetchCache();
    toast("Cache cleared");
  }, [toast]);
  const resetAll = useCallback(() => {
    setState({ mode: "movies", profile: DEFAULT_PROFILE, watchlist: [], history: [], searchHistory: [] });
    clearFetchCache();
    toast("All local data reset");
  }, [toast]);

  /* ── accounts ── */
  const register = useCallback(
    async (username: string, password: string) => {
      const res = await accountService.register(username, password, payload(stateRef.current));
      skipPush.current = true;
      setAccount({ username: res.username });
      setSyncState("synced");
      toast(`Account created — welcome, ${res.username}`);
    },
    [toast],
  );
  const login = useCallback(
    async (username: string, password: string) => {
      const res = await accountService.login(username, password);
      setAccount({ username: res.username });
      if (res.data) {
        applyRemote(res.data);
        setSyncState("synced");
      } else {
        setSyncState("idle");
      }
      toast(`Signed in as ${res.username}`);
    },
    [applyRemote, toast],
  );
  const logout = useCallback(async () => {
    await accountService.logout().catch(() => undefined);
    setAccount(null);
    setSyncState("off");
    toast("Signed out — your data stays on this device");
  }, [toast]);
  const syncNow = useCallback(async () => {
    setSyncState("syncing");
    try {
      await accountService.push(payload(stateRef.current));
      setSyncState("synced");
    } catch {
      setSyncState("error");
    }
  }, []);

  const value = useMemo<Store>(
    () => ({
      ...state, ready, toasts, account, syncState,
      setMode, toggleMode, updateProfile, toggleWatchlist, inWatchlist, record, removeHistory, clearHistory,
      addSearch, removeSearch, clearSearchHistory, clearCache, resetAll, toast, dismissToast,
      register, login, logout, syncNow,
    }),
    [state, ready, toasts, account, syncState, setMode, toggleMode, updateProfile, toggleWatchlist, inWatchlist, record, removeHistory, clearHistory, addSearch, removeSearch, clearSearchHistory, clearCache, resetAll, toast, dismissToast, register, login, logout, syncNow],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const c = useContext(Ctx);
  if (!c) throw new Error("useStore must be used inside <StoreProvider>");
  return c;
}
