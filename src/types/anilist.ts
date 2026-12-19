import type { TitleDetail } from "@/types";

export interface AnimeMedia extends TitleDetail {
  nextEpisode: number | null;
  airingAt: number | null;
  episodeTitles: Record<string, string>;
}
