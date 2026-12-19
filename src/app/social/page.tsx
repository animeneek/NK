import type { Metadata } from "next";
import { SocialView } from "@/components/SocialView";

export const metadata: Metadata = { title: "Social" };

export default function Page() {
  return <SocialView />;
}
