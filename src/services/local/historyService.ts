import type { HistoryEntry, Title } from "@/types";
import { snapshot } from "./watchlistService";

const MAX = 200;

export const historyService = {
  record(
    list: HistoryEntry[],
    t: Title,
    type: HistoryEntry["type"],
    extra: { season?: number; episode?: number } = {},
  ): HistoryEntry[] {
    const rest = list.filter((h) => !(h.title.key === t.key && h.type === type));
    return [{ title: snapshot(t), at: Date.now(), type, ...extra }, ...rest].slice(0, MAX);
  },
  remove: (list: HistoryEntry[], key: string, at: number) => list.filter((h) => !(h.title.key === key && h.at === at)),
};

export const searchHistoryService = {
  add(list: string[], q: string): string[] {
    const s = q.trim();
    if (!s) return list;
    return [s, ...list.filter((x) => x.toLowerCase() !== s.toLowerCase())].slice(0, 10);
  },
};
