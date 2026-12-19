# NK — Find Your World. Live Every Story.

Premium movie, TV series and anime discovery platform built with **Next.js (App Router) · React · TypeScript · Tailwind · Framer Motion · Lucide**.
Two full themes (Movies & Series = teal, Anime = violet) share one layout inspired by the reference composition.

## Features
- Reference-style home: rounded canvas, dark sidebar, carved search/mode/social bar, giant headline, hero character, trending panel, featured panel
- Mode switch (three-line button) changes theme, hero art, headline, content, genres and filters, with a wipe transition
- Pages: Home, Browse, Search, Movie, Series, Anime, Watch, My List, History, Profile, Social, Settings, 404
- Search with suggestions, history and results page
- Local guest profile, watchlist, history, preferences (localStorage; store is isolated for a future DB/auth)
- Mobile: sidebar becomes a floating bottom nav, hero re-stacks

## Setup
```bash
npm install
cp .env.example .env.local   # add TMDB_API_READ_TOKEN (or TMDB_API_KEY)
npm run dev                  # http://localhost:3000
npm run build && npm start
```

## Data sources
- **TMDB** (movies/series): called only through `/api/tmdb/*` server routes; the key never reaches the browser. Without a key the UI shows a "Connect TMDB" state and movie/series artwork cannot load. Copy `.env.example` to `.env.local`, set `TMDB_API_READ_TOKEN` (recommended) or `TMDB_API_KEY`, then restart the dev server.
- **AniList** (primary anime detail metadata and artwork): `/api/anilist/media/:malId` and `/api/anilist/images` are keyed strictly by MyAnimeList IDs. AniList's internal IDs are never used in routes or playback.
- **Jikan / MAL** (anime catalogue, character data and episode lists): `/api/jikan/*` proxy with caching, de-duplication and rate limiting. Episode numbers and anime routes remain MAL-based.
- Artwork priority: AniList cover/banner → Jikan image → NK fallback tile. The source is stored on each title (`posterSource`, `backdropSource`, `imageFallback`).

## Structure
`src/app` routes + API · `src/components` UI · `src/services/{tmdb,jikan,anilist}` providers · `src/services/imageService.ts` artwork rules · `src/services/local` watchlist/history · `src/lib` fetcher (cache/retry/dedupe) and store · `src/config` modes, social links, stream providers.

## Hero art
`public/assets/hero/{movies,anime}-character.png` are original **simple vector illustrations** (sources in `scripts/art`, rebuild with `node scripts/art/build-hero.mjs`). They are stand-ins: replace them with painted artwork (transparent PNG, ~900×1300+, subject cropped at the thigh, bottom-aligned).

## Streaming
No sources are bundled. Add authorised URL templates in `src/config/providers.ts`; the Watch page loads them in the player. Subtitle/quality buttons are placeholders until a provider supplies them.

## Known gaps
Language preference is stored but the UI isn't translated. Social URLs are empty until set in `src/config/social.ts`.

## Update: embeds, accounts, themes
- **Embed links** live in `assets/embedlink.json` and are loaded locally by default (`NEXT_PUBLIC_EMBED_CONFIG_URL` is an optional explicit override). Placeholders: `{tmdb} {mal} {season} {episode} {currentEpisode} {lang} {color}`; each of movie, tv and anime takes a list of named sources. Anime uses the MAL id and episode number in the supplied MegaPlay embed template. SUB / DUB switch the `{lang}` value.
- **Accounts** (optional): set `NK_SECRET`, `GITHUB_DATA_TOKEN`, `GITHUB_DATA_REPO` (a *private* repo). Passwords are scrypt-hashed, user data is AES-256-GCM encrypted server-side, the session is an httpOnly signed cookie. GitHub is a stop-gap store (rate limits, latency) — move to a real database for production scale.
- **Themes**: Settings → colour presets or custom main/accent colours per mode. Avatar colour in Profile.
- **Branding**: logo and hero characters load from `animeneek/NK/assets/branding/` (`logo.png`, `movie_hm.png`, `anime_hm.png`).
