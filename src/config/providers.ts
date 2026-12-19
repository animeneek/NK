/**
 * Streaming provider configuration (kept separate from TMDB / Jikan / AniList).
 *
 * NK ships with NO providers and NO playable URLs. When you have licensed or
 * authorised sources, add them here. Each provider supplies URL templates:
 *
 *   {tmdbId}  TMDB id (movies / series)
 *   {malId}   MyAnimeList id (anime)
 *   {season}  season number (series)
 *   {episode} episode number (series / anime)
 *
 * Example (illustrative only — do not point at unauthorised sources):
 *   {
 *     id: "my-provider",
 *     name: "My Provider",
 *     movie: "https://player.example.com/movie/{tmdbId}",
 *     tv: "https://player.example.com/tv/{tmdbId}/{season}/{episode}",
 *     anime: "https://player.example.com/anime/{malId}/{episode}",
 *   }
 */
export interface StreamProvider {
  id: string;
  name: string;
  movie?: string;
  tv?: string;
  anime?: string;
}

export const STREAM_PROVIDERS: StreamProvider[] = [];
