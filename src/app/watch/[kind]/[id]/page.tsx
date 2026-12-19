import { Suspense } from "react";
import { notFound } from "next/navigation";
import { WatchView } from "@/components/WatchView";
import type { Kind } from "@/types";

export default async function Page({ params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  const n = Number(id);
  if (!["movie", "tv", "anime"].includes(kind) || !Number.isInteger(n) || n <= 0) notFound();
  return (
    <Suspense fallback={<div className="skeleton" style={{ height: 480 }} />}>
      <WatchView kind={kind as Kind} id={n} />
    </Suspense>
  );
}
