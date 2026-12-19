import { Suspense } from "react";
import type { Metadata } from "next";
import { SearchView } from "@/components/SearchView";
import { Skeletons } from "@/components/States";

export const metadata: Metadata = { title: "Search" };

export default function Page() {
  return (
    <Suspense fallback={<Skeletons count={12} />}>
      <SearchView />
    </Suspense>
  );
}
