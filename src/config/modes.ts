import type { Mode } from "@/types";
import { HERO_BASE } from "./branding";

/**
 * Hero characters are loaded from the NK GitHub repo, so replacing the PNG there
 * (same file name) updates the site. Override with NEXT_PUBLIC_HERO_MOVIES / _ANIME.
 */

export interface ModeConfig {
  id: Mode;
  label: string;
  short: string;
  heroLines: [string, string];
  heroSub: string;
  /** Primary hero image (editable on GitHub) */
  character: string;
  /** Used only if the primary image fails to load */
  characterFallback: string;
  trendingLabel: string;
  featuredLabel: string;
  popularLabel: string;
  upcomingLabel: string;
  recommendedLabel: string;
}

export const MODES: Record<Mode, ModeConfig> = {
  movies: {
    id: "movies",
    label: "Movies & Series",
    short: "Movies",
    heroLines: ["EVERY FRAME", "A NEW WORLD"],
    heroSub: "Find Your World. Live Every Story.",
    character: process.env.NEXT_PUBLIC_HERO_MOVIES ?? HERO_BASE + "/movie_hm.png",
    characterFallback: "/assets/hero/movies-character.png",
    trendingLabel: "TOP TRENDING MOVIES",
    featuredLabel: "FEATURED THIS WEEK",
    popularLabel: "Popular Movies",
    upcomingLabel: "Upcoming Releases",
    recommendedLabel: "Top Rated",
  },
  anime: {
    id: "anime",
    label: "Anime",
    short: "Anime",
    heroLines: ["BEYOND LIMITS", "BEYOND WORLDS"],
    heroSub: "Legends are born here.",
    character: process.env.NEXT_PUBLIC_HERO_ANIME ?? HERO_BASE + "/anime_hm.png",
    characterFallback: "/assets/hero/anime-character.png",
    trendingLabel: "TOP TRENDING ANIME",
    featuredLabel: "ANIME SPOTLIGHT",
    popularLabel: "Popular Anime",
    upcomingLabel: "Upcoming Anime",
    recommendedLabel: "Top Ranked",
  },
};
