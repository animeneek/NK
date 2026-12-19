import { Suspense } from "react";
import type { Metadata } from "next";
import { BrowseView } from "@/components/BrowseView";
import { Skeletons } from "@/components/States";

export const metadata: Metadata = { title: "Browse" };

export default function Page() {
  return (
    <Suspense fallback={<Skeletons count={12} />}>
      <BrowseView />
    </Suspense>
  );
}
