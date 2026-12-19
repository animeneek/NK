import { STREAM_PROVIDERS, type StreamProvider } from "@/config/providers";
import type { Kind } from "@/types";

export function getProviders(kind: Kind): StreamProvider[] {
  return STREAM_PROVIDERS.filter((p) => Boolean(p[kind]));
}

export function resolveStreamUrl(
  provider: StreamProvider,
  kind: Kind,
  id: number,
  season = 1,
  episode = 1,
): string | null {
  const tpl = provider[kind];
  if (!tpl) return null;
  return tpl
    .replaceAll("{tmdbId}", String(id))
    .replaceAll("{malId}", String(id))
    .replaceAll("{season}", String(season))
    .replaceAll("{episode}", String(episode));
}
