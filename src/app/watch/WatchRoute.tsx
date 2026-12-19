"use client";

import { useSearchParams } from "next/navigation";
import { WatchView } from "@/components/WatchView";
import type { Kind } from "@/types";

export function WatchRoute() {
  const params = useSearchParams();
  const kind = params.get("kind");
  const id = Number(params.get("id"));

  if (!["movie", "tv", "anime"].includes(kind ?? "") || !Number.isSafeInteger(id) || id <= 0) {
    return <main className="page"><p>Invalid watch link.</p></main>;
  }

  return <WatchView kind={kind as Kind} id={id} />;
}
