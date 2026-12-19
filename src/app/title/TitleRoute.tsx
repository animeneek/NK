"use client";

import { useSearchParams } from "next/navigation";
import { DetailView } from "@/components/DetailView";
import type { Kind } from "@/types";

export function TitleRoute() {
  const params = useSearchParams();
  const kind = params.get("kind");
  const id = Number(params.get("id"));

  if (!["movie", "tv", "anime"].includes(kind ?? "") || !Number.isSafeInteger(id) || id <= 0) {
    return <main className="page"><p>Invalid title link.</p></main>;
  }

  return <DetailView kind={kind as Kind} id={id} />;
}
